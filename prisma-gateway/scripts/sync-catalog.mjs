import pg from "pg";
import { createHash } from "node:crypto";

const { Client } = pg;
const PRODUCT_COLUMNS = [
  "id","slug","name","category_id","description","price","cost","old_price","stock","low_at",
  "featured","active","images","unit","variant_group","variant_label","product_code","meta_title",
  "meta_description","alt_text","keywords","description_backup","attributes","created_at","updated_at",
  "seo_name","seo_title","stock_status","gtin","mpn","seller_id","content_updated_at","priority_score"
];
const CATEGORY_COLUMNS = [
  "id","name","slug","parent_id","description","meta_title","meta_description","keywords",
  "sort_order","is_promo","active","created_at","updated_at","legacy_id","top_label","top_sort","image_url"
];
const SELLER_COLUMNS = ["id","name","email","phone","active","created_at","updated_at"];

function stable(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
  }
  return value;
}

function fingerprint(rows) {
  const hash = createHash("sha256");
  for (const row of rows) hash.update(JSON.stringify(stable(row)) + "\n");
  return hash.digest("hex");
}

async function readRows(client, table, columns) {
  const projection = columns.join(", ");
  if (table === "categories") {
    const result = await client.query(
      "WITH RECURSIVE category_tree AS (" +
      " SELECT " + projection + ", 0 AS depth FROM public.categories WHERE parent_id IS NULL" +
      " UNION ALL" +
      " SELECT c." + columns.join(", c.") + ", p.depth + 1 FROM public.categories c" +
      " JOIN category_tree p ON c.parent_id = p.id" +
      ") SELECT " + projection + " FROM category_tree ORDER BY depth, id"
    );
    return result.rows;
  }
  return (await client.query("SELECT " + projection + " FROM public." + table + " ORDER BY id")).rows;
}

async function upsertRows(client, table, columns, rows, batchSize = 100) {
  if (!rows.length) return;
  const mutable = columns.filter(column => column !== "id");
  for (let start = 0; start < rows.length; start += batchSize) {
    const batch = rows.slice(start, start + batchSize);
    const values = [];
    const tuples = batch.map((row, rowIndex) => {
      const placeholders = columns.map((column, colIndex) => {
        values.push(row[column]);
        return "$" + values.length;
      });
      return "(" + placeholders.join(",") + ")";
    });
    const sql = "INSERT INTO public." + table + " (" + columns.join(",") + ") VALUES " +
      tuples.join(",") + " ON CONFLICT (id) DO UPDATE SET " +
      mutable.map(column => column + " = EXCLUDED." + column).join(", ");
    await client.query(sql, values);
  }
}

async function assertColumns(client, table, expected) {
  const result = await client.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
    [table]
  );
  const actual = result.rows.map(row => row.column_name);
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error("Schema mismatch for public." + table + "; refusing to sync");
  }
}

async function main() {
  const sourceUrl = process.env.NEON_DATABASE_URL;
  const targetUrl = process.env.PRISMA_STANDBY_DIRECT_URL;
  if (!sourceUrl || !targetUrl) throw new Error("Required database connection secrets are missing");

  const source = new Client({ connectionString: sourceUrl, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  const target = new Client({ connectionString: targetUrl, connectionTimeoutMillis: 10000, query_timeout: 30000 });
  try {
    await source.connect();
    await target.connect();
    await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const sellers = await readRows(source, "sellers", SELLER_COLUMNS);
    const categories = await readRows(source, "categories", CATEGORY_COLUMNS);
    const categoryTotal = Number((await source.query("SELECT count(*)::int AS count FROM public.categories")).rows[0].count);
    if (categories.length !== categoryTotal) throw new Error("Category hierarchy contains an orphan or cycle; refusing incomplete standby sync");
    const products = await readRows(source, "products", PRODUCT_COLUMNS);
    const sourceCounts = {
      sellers: sellers.length,
      categories: categories.length,
      activeCategories: categories.filter(row => row.active).length,
      products: products.length,
      activeProducts: products.filter(row => row.active).length
    };
    if (!sourceCounts.products || !sourceCounts.activeProducts || !sourceCounts.categories || !sourceCounts.activeCategories) {
      throw new Error("Neon source returned an empty active catalogue; refusing to overwrite standby");
    }

    await assertColumns(target, "sellers", SELLER_COLUMNS);
    await assertColumns(target, "categories", CATEGORY_COLUMNS);
    await assertColumns(target, "products", PRODUCT_COLUMNS);

    await target.query("BEGIN");
    try {
      await target.query("LOCK TABLE public.sellers, public.categories, public.products IN SHARE ROW EXCLUSIVE MODE");
      const disabledBefore = await target.query(
        "SELECT count(*)::int AS disabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('products','categories') AND NOT t.tgisinternal AND t.tgenabled='D'"
      );
      if (disabledBefore.rows[0].disabled !== 0) throw new Error("Target already has disabled user triggers; refusing to change trigger state");
      await target.query("ALTER TABLE public.categories DISABLE TRIGGER USER");
      await target.query("ALTER TABLE public.products DISABLE TRIGGER USER");

      await upsertRows(target, "sellers", SELLER_COLUMNS, sellers);
      await upsertRows(target, "categories", CATEGORY_COLUMNS, categories);
      await upsertRows(target, "products", PRODUCT_COLUMNS, products);

      const sellerIds = sellers.map(row => row.id);
      const categoryIds = categories.map(row => row.id);
      const productIds = products.map(row => row.id);
      await target.query(
        "UPDATE public.categories SET active=FALSE WHERE NOT (id = ANY($1::uuid[])) AND active=TRUE",
        [categoryIds]
      );
      await target.query(
        "UPDATE public.products SET active=FALSE WHERE NOT (id = ANY($1::text[])) AND active=TRUE",
        [productIds]
      );

      await target.query("ALTER TABLE public.products ENABLE TRIGGER USER");
      await target.query("ALTER TABLE public.categories ENABLE TRIGGER USER");

      const targetSellers = (await target.query(
        "SELECT " + SELLER_COLUMNS.join(", ") + " FROM public.sellers WHERE id = ANY($1::uuid[]) ORDER BY id",
        [sellerIds]
      )).rows;
      const targetCategories = (await target.query(
        "SELECT " + CATEGORY_COLUMNS.join(", ") + " FROM public.categories WHERE id = ANY($1::uuid[]) ORDER BY id",
        [categoryIds]
      )).rows;
      const targetProducts = (await target.query(
        "SELECT " + PRODUCT_COLUMNS.join(", ") + " FROM public.products WHERE id = ANY($1::text[]) ORDER BY id",
        [productIds]
      )).rows;
      const activeCounts = await target.query(
        "SELECT (SELECT count(*)::int FROM public.categories WHERE active=TRUE) AS categories, (SELECT count(*)::int FROM public.products WHERE active=TRUE) AS products"
      );
      if (activeCounts.rows[0].categories !== sourceCounts.activeCategories ||
          activeCounts.rows[0].products !== sourceCounts.activeProducts) {
        throw new Error("Prisma active catalogue counts do not match Neon");
      }

      const expectedSellerRows = [...sellers].sort((a,b) => String(a.id).localeCompare(String(b.id)));
      const expectedCategoryRows = [...categories].sort((a,b) => String(a.id).localeCompare(String(b.id)));
      const expectedProductRows = [...products].sort((a,b) => String(a.id).localeCompare(String(b.id)));
      if (fingerprint(targetSellers) !== fingerprint(expectedSellerRows)) throw new Error("Prisma seller verification fingerprint mismatch");
      if (fingerprint(targetCategories) !== fingerprint(expectedCategoryRows)) throw new Error("Prisma category verification fingerprint mismatch");
      if (fingerprint(targetProducts) !== fingerprint(expectedProductRows)) throw new Error("Prisma product verification fingerprint mismatch");

      const triggerCheck = await target.query(
        "SELECT count(*)::int AS disabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('products','categories') AND NOT t.tgisinternal AND t.tgenabled='D'"
      );
      if (triggerCheck.rows[0].disabled !== 0) throw new Error("One or more Prisma user triggers remain disabled");

      await target.query("COMMIT");
      await source.query("COMMIT");
      process.stdout.write(JSON.stringify({
        ok: true,
        source: "neon",
        target: "prisma",
        counts: sourceCounts,
        fingerprints: { sellers: fingerprint(expectedSellerRows), products: fingerprint(expectedProductRows), categories: fingerprint(expectedCategoryRows) }
      }) + "\n");
    } catch (error) {
      await target.query("ROLLBACK");
      throw error;
    }
  } finally {
    try { await source.end(); } catch {}
    try { await target.end(); } catch {}
  }
}

main().catch(error => {
  process.stderr.write("Prisma catalogue sync failed: " + (error?.message || "unknown error") + "\n");
  process.exitCode = 1;
});
