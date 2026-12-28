import assert from "node:assert/strict";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const manifest = JSON.parse(read("./admin/manifest.webmanifest"));
const shell = read("./admin/index.html");
const sw = read("./admin/sw.js");
const products = read("./neon-admin-products.html");
const orders = read("./neon-admin-orders.html");
const v8 = read("./neon-admin-v8.html");
const track = read("./track.html");
const emails = read("./order-emails.js");
const overview = read("./neon-admin.html");
const twa = JSON.parse(read("./android/twa-manifest.template.json"));
const androidManifest = read("./android/app/src/main/AndroidManifest.xml");
const androidActivity = read("./android/app/src/main/java/co/ke/stermontarcade/admin/MainActivity.java");
const apkWorkflow = read("./.github/workflows/build-admin-apk.yml");

assert.equal(manifest.scope, "/admin/");
assert.equal(manifest.start_url, "/admin/");
assert.equal(manifest.display, "standalone");
assert.ok(manifest.icons.some((x) => x.sizes === "512x512" && x.purpose === "maskable"));
assert.match(shell, /href="\/admin\/manifest\.webmanifest"/);
assert.match(shell, /register\('\/admin\/sw\.js',\{scope:'\/admin\/'\}\)/);
assert.match(shell, /neon-admin-products\.html/);
assert.match(shell, /neon-admin-orders\.html/);
assert.match(shell, /Stermont (Arcade )?Admin/i);
assert.match(sw, /Cache-Control.*no-store/);
assert.doesNotMatch(sw, /caches\.open|cache\.put/i);
assert.doesNotMatch(overview, /neon-admin-manifest\.json|admin-sw\.js/);

assert.match(products, /method:"PATCH"/);
assert.match(products, /product\.photo\.reorder/);
assert.match(products, /product\.photo\.detach/);
assert.match(products, /attachVerifiedPhoto/);
assert.match(products, /ik\.imagekit\.io/);
assert.match(products, /neon-admin-v8\.html/);
assert.match(products, /meta_description/);
assert.match(products, /variant_group/);
assert.match(products, /content_updated_at/);
assert.match(products, /Selling price \(calculated\)/);
assert.match(products, /\["owner","admin","editor"\]/);
assert.match(v8, /\["owner","admin","editor"\]/);
assert.match(v8, /id="logout"/);
assert.match(v8, /auth\.signOut\(\)/);

assert.match(orders, /Approve/);
assert.ok(orders.includes("rpc/record_sale"));
assert.match(orders, /Payment verification is missing/);
assert.match(orders, /Record sale & update stock/);
assert.match(orders, /Verify receipt & reconcile sale/);
assert.match(orders, /hasUnmappedProductLines/);
assert.match(orders, /product lines without catalogue IDs/);
assert.match(orders, /Verify M-Pesa receipt only/);
assert.match(orders, /Safaricom M-Pesa statement/);
assert.match(orders, /order\.payment\.reconciled/);
assert.match(orders, /Reject/);
assert.match(orders, /Tracking & updates/);
assert.match(orders, /dispatched/);
assert.match(orders, /order_events/);
assert.match(orders, /tracking_code/);
assert.match(orders, /\["owner","admin","editor"\]/);
assert.match(track, /stermont-aiven-read-gateway\.stermontarcade\.workers\.dev\/track/);
assert.match(track, /timeline/);
assert.match(track, /tracking/);
assert.match(emails, /dispatched/);

assert.equal(twa.packageId, "co.ke.stermontarcade.admin");
assert.equal(twa.host, "stermontarcade.co.ke");
assert.equal(twa.startUrl, "/admin/");
assert.match(androidManifest, /android\.permission\.INTERNET/);
assert.match(androidManifest, /android:name="\.MainActivity"/);
assert.match(androidActivity, /https:\/\/stermontarcade\.co\.ke\/admin\//);
assert.match(androidActivity, /onShowFileChooser/);
assert.match(apkWorkflow, /ADMIN_ANDROID_KEYSTORE_BASE64/);
assert.match(apkWorkflow, /ADMIN_ANDROID_KEY_ALIAS/);
assert.match(apkWorkflow, /assetlinks\.json/);
assert.match(apkWorkflow, /Verify deployed admin PWA before packaging/);
assert.match(apkWorkflow, /cp icon-admin-512\.png/);
assert.match(apkWorkflow, /actions\/upload-artifact@v4/);
assert.doesNotMatch(apkWorkflow, /path:\s*android\/app\/admin-release\.keystore/);

assert.match(v8, /photo-queue\.txt/);
assert.match(v8, /photo-results\.json/);
assert.match(v8, /old\.endsWith\("\\n"\)/);
assert.match(v8, /active:false/);
assert.match(v8, /method:"PATCH",body:JSON\.stringify\(\{active:true,low_at:50\}\)/);
assert.match(v8, /stock:1000/);
assert.match(v8, /catalog-changed/);
assert.match(v8, /ImageKit/);
assert.match(v8, /ik\\.imagekit\\.io/);
assert.match(v8, /priceVerified/);
assert.match(v8, /admin_audit_log/);

const syntaxFiles = ["./admin/sw.js", "./order-emails.js"];
for (const path of syntaxFiles) {
  const result = spawnSync(process.execPath, ["--check", new URL(path, import.meta.url).pathname], { encoding: "utf8" });
  assert.equal(result.status, 0, path + ": " + result.stderr);
}
for (const [path, html] of [["admin/index.html", shell], ["neon-admin-products.html", products], ["neon-admin-orders.html", orders], ["neon-admin-v8.html", v8], ["neon-admin.html", overview], ["track.html", track]]) {
  const scripts = [...html.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((s) => s.trim());
  for (let i = 0; i < scripts.length; i++) {
    const tmp = join(tmpdir(), "stm-admin-check-" + process.pid + "-" + i + ".mjs");
    writeFileSync(tmp, scripts[i]);
    const result = spawnSync(process.execPath, ["--check", tmp], { encoding: "utf8" });
    unlinkSync(tmp);
    assert.equal(result.status, 0, path + " inline script " + i + ": " + result.stderr);
  }
}
console.log("Admin app quality checks passed: isolated PWA scope, product editing, order tracking, Version 8 pipeline and inline JavaScript syntax.");
