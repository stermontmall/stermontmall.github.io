// Build support data from the active Supabase database; Neon is not required while its quota is exhausted.
import { writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
const BASE=(process.env.SUPABASE_URL||'https://wuuufrmsngawrmgxzlfm.supabase.co').replace(/\/$/,'')+'/rest/v1/';
const KEY=process.env.SUPABASE_SERVICE_ROLE_KEY;
const outDir=process.argv[2]||'.';
if(!KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required to load catalogue history.');
async function getJson(path){
 let last='no attempt';
 for(let attempt=1;attempt<=3;attempt++){
  try{const r=await fetch(BASE+path,{headers:{apikey:KEY,Authorization:'Bearer '+KEY,accept:'application/json'},signal:AbortSignal.timeout(30000)});
   if(r.ok)return await r.json();
   last='Supabase HTTP '+r.status+': '+(await r.text()).replace(/\s+/g,' ').slice(0,250);
   if([401,403,404].includes(r.status))break;
  }catch(e){last=String(e?.message||e).slice(0,250);}
  if(attempt<3)await new Promise(resolve=>setTimeout(resolve,700*attempt));
 }
 throw new Error(last);
}
const slugs=await getJson('product_slug_redirects?select=old_slug,product_id&order=old_slug.asc&limit=5000');
if(!Array.isArray(slugs)||!slugs.length)throw new Error('Supabase returned no historical product slugs; refusing to build without them.');
if(slugs.length>=1000)console.warn('Slug list has 1000+ rows; confirm Supabase Data API is not truncating it.');
writeFileSync(join(outDir,'slug-redirects.json'),JSON.stringify(slugs));
console.log('Historical slug mappings from Supabase: '+slugs.length+'.');
let reviews=[];
try{const payload=await getJson('reviews?status=eq.approved&select=product_name,rating,body,reviewer,created_at&order=created_at.desc&limit=1000');if(Array.isArray(payload))reviews=payload;}
catch(e){console.warn('Could not read reviews from Supabase (continuing without review markup): '+e.message);}
writeFileSync(join(outDir,'reviews.json'),JSON.stringify(reviews));
console.log('Approved reviews from Supabase: '+reviews.length+'.');
if(process.env.GITHUB_ENV)appendFileSync(process.env.GITHUB_ENV,'SLUG_REDIRECTS_JSON='+join(outDir,'slug-redirects.json')+'\nREVIEWS_JSON='+join(outDir,'reviews.json')+'\n');
