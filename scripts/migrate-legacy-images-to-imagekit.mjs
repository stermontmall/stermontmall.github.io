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
const UA='Mozilla/5.0 (compatible; StermontImageMigration/1.0)';
const restricted=/\b(abamite|amito|cover\s*extra|zetabestox|tylodox[iy]\s*200)\b/i;
const stats={products_scanned:0,variants_scanned:0,migrated:0,inherited:0,already_valid:0,exceptions:[]};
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
 if(!/^https:\/\//i.test(url)||isBlockedPhotoSource(url))throw new Error('source is blocked or not HTTPS');
 const r=await request(url,{headers:{'User-Agent':UA,Accept:'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.9'},redirect:'follow'});
 if(isBlockedPhotoSource(r.url))throw new Error('redirected to blocked retailer domain');
 const type=(r.headers.get('content-type')||'').split(';')[0].toLowerCase();
 if(!type.startsWith('image/'))throw new Error('source response is not image/*');
 const bytes=Buffer.from(await r.arrayBuffer());if(!bytes.length||bytes.length>MAX_BYTES)throw new Error('image bytes empty or exceed 15 MB');
 const meta=await sharp(bytes,{failOn:'error',limitInputPixels:40000000}).metadata();
 if(!['jpeg','png','webp','avif','heif','tiff'].includes(meta.format)||meta.width<MIN||meta.height<MIN)throw new Error('invalid/unsupported image or dimensions below 200x200');
 const jpeg=await sharp(bytes).rotate().flatten({background:'#fff'}).jpeg({quality:88,mozjpeg:true}).toBuffer();
 const filename=name+'.jpg',form=new FormData();
 form.append('file',new Blob([jpeg],{type:'image/jpeg'}),filename);form.append('fileName',filename);form.append('folder','/products');form.append('useUniqueFileName','true');form.append('tags','legacy-migration,product-photo');
 const up=await request(IK_UPLOAD,{method:'POST',headers:{Authorization:auth},body:form});
 const body=await up.json();if(body.fileType&&body.fileType!=='image')throw new Error('ImageKit did not classify upload as image');
 const path=body.filePath||('/products/'+body.name),out=IK_ENDPOINT+path;
 const verify=await request(out,{headers:{'User-Agent':UA,Accept:'image/jpeg'},redirect:'follow'});
 const vt=(verify.headers.get('content-type')||'').split(';')[0].toLowerCase();if(vt!=='image/jpeg')throw new Error('uploaded URL did not verify as image/jpeg');
 return out;
}
async function patch(table,id,payload){
 await request(SUPABASE_URL+'/rest/v1/'+table+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{...headers,Prefer:'return=minimal'},body:JSON.stringify({...payload,updated_at:new Date().toISOString()})});
}
async function migrateProduct(p){
 stats.products_scanned++;
 if(restricted.test([p.name,p.product_code,p.slug].join(' ')))return {skip:true};
 const images=Array.isArray(p.images)?p.images.filter(x=>typeof x==='string'&&x.trim()):[];
 if(!images.length){stats.exceptions.push({table:'products',id:p.id,name:p.name,reason:'missing gallery image; needs genuine product-specific source'});return {skip:true};}
 let changed=false;const next=[];
 for(let i=0;i<images.length;i++){const u=images[i].trim();
  if(/^https:\/\/ik\.imagekit\.io\//i.test(u)){try{await request(u,{method:'HEAD',headers:{'User-Agent':UA}});next.push(u);stats.already_valid++;continue;}catch{}}
  try{const fresh=await uploadSource(u,safeName(p.slug||p.name)+(i?'-'+(i+1):''));next.push(fresh);changed=true;stats.migrated++;}
  catch(e){next.push(u);stats.exceptions.push({table:'products',id:p.id,name:p.name,source:u,reason:String(e.message||e)});}
 }
 if(changed)await patch('products',p.id,{images:next});
 return {images:next,changed};
}
async function main(){
 const products=await rows('products','id,name,slug,product_code,images,active');
 const variants=await rows('product_variants','id,product_id,sku,pack_size,image_url');
 const byId=new Map(products.map(p=>[String(p.id),p])),parentImages=new Map();
 for(const p of products){const result=await migrateProduct(p);if(result?.images?.some(u=>/^https:\/\/ik\.imagekit\.io\//i.test(u)))parentImages.set(String(p.id),result.images.find(u=>/^https:\/\/ik\.imagekit\.io\//i.test(u)));}
 for(const v of variants){
  stats.variants_scanned++;const p=byId.get(String(v.product_id));
  if(restricted.test([p?.name,v.sku,v.pack_size].join(' ')))continue;
  const current=String(v.image_url||'').trim();
  if(/^https:\/\/ik\.imagekit\.io\//i.test(current)){try{await request(current,{method:'HEAD',headers:{'User-Agent':UA}});stats.already_valid++;continue;}catch{}}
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
  '\n- Already valid: '+stats.already_valid+'\n- Exceptions requiring genuine source review: '+stats.exceptions.length+'\n');
 if(stats.exceptions.length)process.exitCode=2;
}
await main();
