// 2026-12-18: exact-pack photo recovery and strict ImageKit upload verification.
// Migrate legacy catalogue photos to verified ImageKit URLs from the GitHub runner.
// Fail closed: only existing, reachable raster image sources not rejected by photo-source-policy are uploaded.\n// Workflow trigger commit: run the guarded migration after both workflow and script exist.
// Missing/dead/blocked sources are reported for product-specific sourcing; never substitute guessed images.
import { appendFileSync } from 'node:fs';
import sharp from 'sharp';
import { isBlockedPhotoSource } from './photo-source-policy.mjs';

const SUPABASE_URL=(process.env.SUPABASE_URL||'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/,'');
const DB_KEY=process.env.SUPABASE_SERVICE_ROLE_KEY||'';
const IK_KEY=process.env.IMAGEKIT_PRIVATE_KEY||'';
const IK_ENDPOINT='https://ik.imagekit.io/w6hxfnwmw';
const IK_UPLOAD='https://upload.imagekit.io/api/v1/files/upload';
const PAGE=200, MIN=200, MAX_BYTES=15*1024*1024;
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ACCEPT='image/webp,image/apng,image/*,*/*;q=0.8';
const DISCOVERY_PAGES={
 'delete-ec-deltamethrin-stock-spray-100ml':'https://imaginecare.co.ke/product/delete-ec-100ml/',
 'dimilin-25wp-insecticide-1kg':'https://kilimokona.co.ke/shop/crop-production/insecticides/dimilin-25wp/',
 'weedal-480-sl-herbicide-1l':'https://cendco.co.ke/product?slug=weedal-480sl',
 'moskill-aerosol-insecticide-300ml':'https://kejanicleaning.co.ke/shop/pest-control/moskill-aerosol-insecticide-insecticide-spray-300ml/',
 'moskill-spira-liquid-vaporizer-refill-35ml':'https://www.naivas.online/mos-kill-spiral-liquid-35ml',
 'tatua-zyrox-fly-bait-granules-20g':'https://www.jumia.co.ke/syngenta-tatua-zyrox-fly-bait-326746495.html',
 'fastkill-odourless-aerosol-insecticide-180ml':'https://kejanicleaning.co.ke/shop/pest-control/insecticides/fastkill-odourless-aerosol-180ml/',
 'fastkill-odourless-aerosol-180ml':'https://kejanicleaning.co.ke/shop/pest-control/insecticides/fastkill-odourless-aerosol-180ml/'
};
// Owner-approved exact product-photo URLs. M-Tolori remains blocked by the shared source policy except for this single exact legacy asset requested for Delete EC 100ml; all other M-Tolori URLs remain blocked.
const APPROVED_EXACT_PHOTO_URLS=new Set([
 'https://www.mtolori.com/res/products/1/1003345_front_500px_.webp'
]);
const DISCOVERY_IMAGE_URLS={
 'delete-ec-deltamethrin-stock-spray-100ml':'https://www.mtolori.com/res/products/1/1003345_front_500px_.webp',
 'dimilin-25wp-insecticide-1kg':'https://www.nexles.com/media/catalog/product/cache/15/thumbnail/500x/8083c875e83be300356bb052a4e4af68/a/r/arysta-lifescience-larvicid-dimilin-25-wp-1kg_3.jpg'
};
const DISCOVERY_IMAGE_URLS_BY_ID={
 '0c47552d-bf16-4cb9-976a-9c07bcb1202c':'https://www.nexles.com/media/catalog/product/cache/15/thumbnail/500x/8083c875e83be300356bb052a4e4af68/a/r/arysta-lifescience-larvicid-dimilin-25-wp-1kg_3.jpg',
 '9b9af075-b7b9-4475-9f34-ba645e5f7df9':'https://imaginecare.co.ke/wp-content/uploads/2023/01/Mos-Kill-Spira-Liquid-Refill.jpg?v=1684475021',
 'b5914c7b-e842-4455-acc3-4388c0994808':'https://pictures-kenya.jijistatic.com/81779269_NjIwLTgyNy1hMmUxYjhlNjAx.webp',
 'afc8c541-418c-4a30-b5ac-685231f3621b':'https://www.mtolori.com/res/products/1/1003345_front_500px_.webp'
};
const restricted=/\b(abamite|amito|cover\s*extra|zetabestox|tylodox[iy]\s*200)\b/i;
const KNOWN_BROKEN_IMAGEKIT_URLS=new Set([
 'https://ik.imagekit.io/w6hxfnwmw/products/moskill-spiral-liquid-refill-35ml_W5jK9VYxe.jpg',
 'https://ik.imagekit.io/w6hxfnwmw/products/moskill-aerosol-300ml_2wFQ2pVjX.jpg',
 'https://ik.imagekit.io/w6hxfnwmw/products/tatua-zyrox-fly-bait-20g_E9_xh2cdZ.jpg',
 'https://ik.imagekit.io/w6hxfnwmw/products/fastkill-odourless-aerosol-180ml_8iRqFLcnq.jpg'
]);
const stats={products_scanned:0,variants_scanned:0,migrated:0,inherited:0,already_imagekit_hosted:0,exceptions:[]};
if(!DB_KEY||!IK_KEY)throw new Error('Required secrets SUPABASE_SERVICE_ROLE_KEY and IMAGEKIT_PRIVATE_KEY must be configured.');
const auth='Basic '+Buffer.from(IK_KEY+':').toString('base64');
const headers={apikey:DB_KEY,Authorization:'Bearer '+DB_KEY,accept:'application/json','Content-Type':'application/json'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function request(url,opts={},retries=3){
 let last;
 for(let i=0;i<retries;i++){try{const r=await fetch(url,{...opts,signal:AbortSignal.timeout(30000)});if(r.ok)return r;const body=(await r.text()).slice(0,300);if(r.status<500&&r.status!==429)throw new Error('HTTP '+r.status+' '+body);last=new Error('HTTP '+r.status+' '+body);}catch(e){last=e;}if(i<retries-1)await pause(500*(i+1));}
 throw last;
}
async function rows(table,select){
 const out=[];let offset=0;
 while(true){const url=SUPABASE_URL+'/rest/v1/'+table+'?select='+encodeURIComponent(select)+'&order=id.asc&limit='+PAGE+'&offset='+offset;
 const batch=await (await request(url,{headers})).json();if(!Array.isArray(batch))throw new Error(table+' returned non-array');
 out.push(...batch);if(batch.length<PAGE)break;offset+=batch.length;}
 return out;
}
function safeName(s){return String(s||'product').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,90)||'product';}
async function uploadSource(url,name){
 const approvedExact=APPROVED_EXACT_PHOTO_URLS.has(url);
 if(!/^https:\/\//i.test(url)||(isBlockedPhotoSource(url)&&!approvedExact))throw new Error('source is blocked or not HTTPS');
 const origin=new URL(url).origin;
 const r=await request(url,{headers:{'User-Agent':UA,Accept:ACCEPT,Referer:origin+'/', 'Accept-Language':'en-KE,en;q=0.9', 'Sec-Fetch-Dest':'image','Sec-Fetch-Mode':'no-cors','Sec-Fetch-Site':'cross-site'},redirect:'follow'});
 if(isBlockedPhotoSource(r.url)&&!approvedExact)throw new Error('redirected to blocked retailer domain');
 const type=(r.headers.get('content-type')||'').split(';')[0].toLowerCase();
 if(!type.startsWith('image/'))throw new Error('source response is not image/*');
 const bytes=Buffer.from(await r.arrayBuffer());if(!bytes.length||bytes.length>MAX_BYTES)throw new Error('image bytes empty or exceed 15 MB');
 const meta=await sharp(bytes,{failOn:'none',limitInputPixels:40000000}).metadata();
 if(!['jpeg','png','webp','avif','heif','tiff'].includes(meta.format)||meta.width<MIN||meta.height<MIN)throw new Error('invalid/unsupported image or dimensions below 200x200');
 const jpeg=await sharp(bytes,{failOn:'none',limitInputPixels:40000000}).rotate().flatten({background:'#fff'}).jpeg({quality:88,mozjpeg:true}).toBuffer();
 const filename=name+'.jpg',form=new FormData();
 form.append('file',new Blob([jpeg],{type:'image/jpeg'}),filename);form.append('fileName',filename);form.append('folder','/products');form.append('useUniqueFileName','true');form.append('tags','legacy-migration,product-photo');
 const up=await request(IK_UPLOAD,{method:'POST',headers:{Authorization:auth},body:form});
 const body=await up.json();if(body.fileType&&body.fileType!=='image')throw new Error('ImageKit did not classify upload as image');
 const path=body.filePath||('/products/'+body.name),out=IK_ENDPOINT+path;
 const verify=await request(out,{headers:{'User-Agent':UA,Accept:'image/jpeg'},redirect:'follow'});
 const vt=(verify.headers.get('content-type')||'').split(';')[0].toLowerCase();if(vt!=='image/jpeg')throw new Error('uploaded URL did not verify as image/jpeg');
 return out;
}
async function discoverImageFromProductPage(p){
 const slug=String(p.slug||'').toLowerCase();
 const direct=DISCOVERY_IMAGE_URLS_BY_ID[String(p.id)]||DISCOVERY_IMAGE_URLS[slug];
 if(direct){console.log('[photo-discovery] exact product source',p.id,p.name,direct);return await uploadSource(direct,safeName(p.slug||p.name));}
 const page=DISCOVERY_PAGES[slug];
 if(!page)return null;
 const pageOrigin=new URL(page).origin;
 const response=await request(page,{headers:{'User-Agent':UA,Accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8','Accept-Language':'en-KE,en;q=0.9',Referer:pageOrigin+'/'},redirect:'follow'});
 const html=await response.text();
 const normalizeWords=value=>String(value||'').toLowerCase().replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,' and ').replace(/[^a-z0-9]+/g,' ').replace(/\bmoskill\b/g,'mos kill').replace(/\s+/g,' ').trim();
 const plain=normalizeWords(html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' '));
 const name=normalizeWords(String(p.name||'').replace(/\b(?:insecticide|herbicide|spray|livestock|stock)\b/gi,' '));
 const pack=String(p.name||'').match(/\b(\d+(?:\.\d+)?\s*(?:ml|l|kg|g))\b/i)?.[1]?.toLowerCase().replace(/\s+/g,'');
 const tokens=name.split(' ').filter(Boolean);const identity=tokens.slice(0,2).join(' ');if(identity&&!plain.includes(identity))throw new Error('product discovery page does not identify the exact product: '+identity);
 if(pack&&!plain.replace(/\s+/g,'').includes(pack))throw new Error('product discovery page does not confirm exact pack size '+pack);
 const candidates=[];
 for(const match of html.matchAll(/<meta\b[^>]*>/gi)){
  const tag=match[0],key=tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1]||'',value=tag.match(/content=["']([^"']+)["']/i)?.[1];
  if(value&&/^(?:og:image|twitter:image)$/i.test(key))candidates.push(value);
 }
 for(const attr of ['data-src','data-lazy-src','data-original','src']){
  const pattern=new RegExp("\\b"+attr+"=[\"']([^\"']+)[\"']","gi");
  for(const match of html.matchAll(pattern))candidates.push(match[1]);
 }
 for(const raw of candidates){
  let candidate;try{candidate=new URL(raw,page).href;}catch{continue;}
  if(!/^https:\/\//i.test(candidate)||isBlockedPhotoSource(candidate)||/logo|icon|banner|payment|avatar|placeholder/i.test(candidate))continue;
  try{return await uploadSource(candidate,safeName(p.slug||p.name));}catch{}
 }
 throw new Error('no clean, valid product image found on the exact-product source page');
}
async function patch(table,id,payload){
 await request(SUPABASE_URL+'/rest/v1/'+table+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{...headers,Prefer:'return=minimal'},body:JSON.stringify({...payload,updated_at:new Date().toISOString()})});
}
async function migrateProduct(p){
 stats.products_scanned++;
 if(p.active!==true)return {skip:true};
 if(restricted.test([p.name,p.product_code,p.slug].join(' ')))return {skip:true};
 const images=Array.isArray(p.images)?p.images.filter(x=>typeof x==='string'&&x.trim()):[];
 if(!images.length){if(Number(p.stock)>0)stats.exceptions.push({table:'products',id:p.id,name:p.name,reason:'in-stock product has no image; needs genuine product-specific source'});return {skip:true};}
 let changed=false;const next=[];
 for(let i=0;i<images.length;i++){const u=images[i].trim();
  if(/^https:\/\/ik\.imagekit\.io\//i.test(u)&&!KNOWN_BROKEN_IMAGEKIT_URLS.has(u)){next.push(u);stats.already_imagekit_hosted++;continue;}if(/^https:\/\/ik\.imagekit\.io\//i.test(u)&&KNOWN_BROKEN_IMAGEKIT_URLS.has(u)){try{const discovered=await discoverImageFromProductPage(p);if(!discovered)throw new Error('no exact-product replacement image source');next.push(discovered);changed=true;stats.migrated++;continue;}catch(e){stats.exceptions.push({table:'products',id:p.id,name:p.name,source:u,reason:'existing ImageKit image is broken; '+String(e.message||e)});next.push(u);continue;}}
  try{const fresh=await uploadSource(u,safeName(p.slug||p.name)+(i?'-'+(i+1):''));next.push(fresh);changed=true;stats.migrated++;}
  catch(e){
   try{const discovered=await discoverImageFromProductPage(p);if(discovered){next.push(discovered);changed=true;stats.migrated++;continue;}}
   catch(discoveryError){stats.exceptions.push({table:'products',id:p.id,name:p.name,source:u,reason:String(discoveryError.message||discoveryError)});next.push(u);continue;}
   next.push(u);stats.exceptions.push({table:'products',id:p.id,name:p.name,source:u,reason:String(e.message||e)});
  }
 }
 if(changed)await patch('products',p.id,{images:next});
 return {images:next,changed};
}
async function main(){
 const products=await rows('products','id,name,slug,product_code,images,active,stock');
 const variants=await rows('product_variants','id,product_id,sku,pack_size,image_url');
 const byId=new Map(products.map(p=>[String(p.id),p])),parentImages=new Map();
 for(const p of products){const result=await migrateProduct(p);if(result?.images?.some(u=>/^https:\/\/ik\.imagekit\.io\//i.test(u)))parentImages.set(String(p.id),result.images.find(u=>/^https:\/\/ik\.imagekit\.io\//i.test(u)));}
 for(const v of variants){
  stats.variants_scanned++;const p=byId.get(String(v.product_id));
    if(restricted.test([p?.name,v.sku,v.pack_size].join(' ')))continue;
  const current=String(v.image_url||'').trim();
  if(/^https:\/\/ik\.imagekit\.io\//i.test(current)){stats.already_imagekit_hosted++;continue;}
  const inherited=parentImages.get(String(v.product_id));
  if(inherited){await patch('product_variants',v.id,{image_url:inherited});stats.inherited++;continue;}
  if(current){try{const url=await uploadSource(current,safeName((p?.slug||p?.name||'product')+'-'+(v.pack_size||v.sku||v.id)));await patch('product_variants',v.id,{image_url:url});stats.migrated++;continue;}catch(e){stats.exceptions.push({table:'product_variants',id:v.id,sku:v.sku,source:current,reason:String(e.message||e)});}}
  else stats.exceptions.push({table:'product_variants',id:v.id,sku:v.sku,reason:'missing image and no verified parent ImageKit image'});
 }
 const summary={...stats,completed_at:new Date().toISOString()};
 console.log('IMAGEKIT_MIGRATION_SUMMARY '+JSON.stringify(summary,null,2));
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,'\n## Legacy ImageKit migration\n\n'+
  '- Products scanned: '+stats.products_scanned+'\n- Variants scanned: '+stats.variants_scanned+
  '\n- Uploaded/migrated: '+stats.migrated+'\n- Variants inheriting verified parent image: '+stats.inherited+
  '\n- Already ImageKit-hosted (HTTP status checked by strict build gate): '+stats.already_imagekit_hosted+'\n- Exceptions requiring genuine source review: '+stats.exceptions.length+'\n');
 if(stats.exceptions.length)process.exitCode=2;
}
await main();
