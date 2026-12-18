// Fail closed when an in-stock catalogue item cannot safely become a crawlable product page.
// Supabase is the active catalogue source; Neon is intentionally not required while its quota is exhausted.
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { DESC_MIN, DESC_MAX } from './seo-meta.mjs';
const SUPABASE_URL=(process.env.SUPABASE_URL||'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/,'');
const PAGE_SIZE=200, pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const inStock=p=>Number(p?.stock)>0, nonblank=v=>typeof v==='string'&&v.trim().length>0;
export function auditProducts(products=[]) {
 const errors=[],warnings=[],rows=Array.isArray(products)?products.filter(inStock):[],ids=new Set(),slugs=new Map();
 for(const p of rows){
  const id=nonblank(p?.id)?p.id.trim():'(missing id)',name=nonblank(p?.name)?p.name.trim():'';
  if(!nonblank(p?.id))errors.push(id+': missing stable product id');
  if(!name)errors.push(id+': missing product name');
  if(ids.has(id))errors.push(id+': duplicate product id in active catalogue'); ids.add(id);
  const price=Number(p?.price); if(!Number.isFinite(price)||price<=0)errors.push(id+': in-stock product must have a positive numeric price');
  if(!(nonblank(p?.category_id)||nonblank(p?.categories?.slug)||nonblank(p?.categories?.name)))errors.push(id+': in-stock product has no category');
  const images=Array.isArray(p?.images)?p.images.filter(nonblank):[];
  if(!images.length)errors.push(id+': missing product image; an in-stock product cannot be published without a verified ImageKit image');
  for(const image of images)if(!/^https:\/\/ik\.imagekit\.io\/[^/]+\//i.test(image))errors.push(id+': product image is not hosted on the verified ImageKit CDN: '+image.slice(0,160));
  if(!nonblank(p?.description))warnings.push(id+': missing product description; review before requesting Google indexing');
  const slug=nonblank(p?.slug)?p.slug.trim().toLowerCase():'';
  if(!slug)warnings.push(id+': no custom slug; generator will use the stable product id');
  else if(slugs.has(slug)&&slugs.get(slug)!==id)errors.push(id+': duplicate product slug also used by '+slugs.get(slug)); else slugs.set(slug,id);
  if(!nonblank(p?.seo_name))warnings.push(id+': seo_name absent; generated H1 fallback will be used');
  if(!nonblank(p?.seo_title)&&!nonblank(p?.meta_title))warnings.push(id+': stored SEO title absent; generated title fallback will be used');
  if(!nonblank(p?.meta_description))warnings.push(id+': stored meta description absent; generated description fallback will be used');
  else if(String(p.meta_description).trim().length<DESC_MIN||String(p.meta_description).trim().length>DESC_MAX)warnings.push(id+': stored meta description outside the 145-155 character standard; generated metadata will be used');
  if(!nonblank(p?.alt_text))warnings.push(id+': image alt text absent; generated product-name fallback will be used');
 }
 return {count:rows.length,errors,warnings};
}
async function fetchActiveProducts(){
 if(process.env.PRODUCTS_JSON){const parsed=JSON.parse(readFileSync(process.env.PRODUCTS_JSON,'utf8'));if(!Array.isArray(parsed))throw new Error('PRODUCTS_JSON must contain an array of product records.');return parsed;}
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!nonblank(key))throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for the active Supabase catalogue audit.');
 const columns='id,slug,name,category_id,description,price,stock,images,seo_name,seo_title,meta_title,meta_description,alt_text,categories(slug,name)';
 const products=[];let offset=0;
 while(true){let batch=null,lastError='No request attempted';
  for(let attempt=1;attempt<=3;attempt++){try{
   const url=SUPABASE_URL+'/rest/v1/products?active=eq.true&select='+encodeURIComponent(columns)+'&order=created_at.asc,id.asc&limit='+PAGE_SIZE+'&offset='+offset;
   const r=await fetch(url,{headers:{apikey:key,Authorization:'Bearer '+key,accept:'application/json'},signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw new Error('Supabase products HTTP '+r.status+' at offset '+offset+': '+(await r.text()).slice(0,300));
   const p=await r.json();if(!Array.isArray(p))throw new Error('Supabase products API returned a non-array payload at offset '+offset);batch=p;break;
  }catch(e){lastError=String(e?.message||e).slice(0,350);if(attempt<3)await pause(700*attempt);}}
  if(batch===null)throw new Error('Could not load complete active Supabase catalogue: '+lastError);
  products.push(...batch);if(batch.length<PAGE_SIZE)break;offset+=batch.length;
 }
 if(!products.length)throw new Error('Supabase returned zero active products; refusing to pass an empty indexing audit.');
 return products;
}
export function checkCatalogueVolume({inStock=0,baseline=0}={}){const current=Number(inStock)||0,prior=Number(baseline)||0;return {ok:prior<=5||current>=Math.ceil(prior/2),inStock:current,baseline:prior};}
export async function verifyImageKitImages(products=[]){
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY, urls=new Set();
 for(const p of products)for(const u of Array.isArray(p?.images)?p.images:[])if(nonblank(u))urls.add(u.trim());
 if(key){
  const r=await fetch(SUPABASE_URL+'/rest/v1/product_variants?select=id,image_url&limit=5000',{headers:{apikey:key,Authorization:'Bearer '+key,accept:'application/json'},signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw new Error('Could not audit product_variants image URLs: Supabase HTTP '+r.status);
  const variants=await r.json();
  const missingVariants=variants.filter(v=>!nonblank(v?.image_url));
  if(missingVariants.length)throw new Error('ImageKit image gate blocked '+missingVariants.length+' product_variants row(s) with no image_url.');
  for(const v of variants)urls.add(v.image_url.trim());
 }
 const invalid=[...urls].filter(u=>!/^https:\/\/ik\.imagekit\.io\/[^/]+\//i.test(u));
 if(invalid.length)throw new Error('ImageKit image gate blocked '+invalid.length+' non-ImageKit image URL(s). Replace them with clean verified ImageKit uploads before publishing.');
 const queue=[...urls],failures=[];let cursor=0;
 const workers=Array.from({length:20},async()=>{
  while(cursor<queue.length){const url=queue[cursor++];try{
   const response=await fetch(url,{method:'HEAD',redirect:'follow',signal:AbortSignal.timeout(12000)});
   if(!response.ok)failures.push(url+' returned HTTP '+response.status);
  }catch(e){failures.push(url+' failed verification: '+String(e?.message||e).slice(0,140));}}
 });
 await Promise.all(workers);
 if(failures.length)throw new Error('ImageKit HTTP verification blocked publishing for '+failures.length+' image(s): '+failures.slice(0,8).join('; '));
 console.log('ImageKit gate: '+urls.size+' unique product/variant image URLs returned HTTP 2xx.');
 return {checked:urls.size,failed:0};
}
export async function runCatalogueAudit(products){const rows=products||await fetchActiveProducts(),r=auditProducts(rows);if(!r.errors.length)await verifyImageKitImages(rows);\n const sitemap=existsSync('sitemap-products.xml')?readFileSync('sitemap-products.xml','utf8'):'';const baseline=[...sitemap.matchAll(/<loc>[^<]*\/p\/[^<]+<\/loc>/g)].length;const volume=checkCatalogueVolume({inStock:r.count,baseline});if(!volume.ok)r.errors.push('in-stock catalogue collapsed to '+volume.inStock+' products from '+volume.baseline+' product URLs in the previous sitemap; refusing to rebuild and delete existing pages');console.log('Product indexing readiness: '+r.count+' in-stock products audited from Supabase; '+r.errors.length+' blockers; '+r.warnings.length+' warnings; prior sitemap baseline '+baseline+'.');for(const x of r.warnings)console.warn('[index-readiness] '+x);for(const x of r.errors)console.error('[index-readiness] BLOCKER: '+x);if(r.errors.length)throw new Error('Product indexing readiness failed with '+r.errors.length+' blocker(s).');return r;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{await runCatalogueAudit();}catch(e){console.error(e?.stack||e);process.exitCode=1;}}
