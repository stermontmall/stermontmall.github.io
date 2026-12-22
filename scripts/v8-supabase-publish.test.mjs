import assert from 'node:assert/strict';
import { publishBatch } from './v8-supabase-publish.mjs';

const baseUrl = 'https://wuuufrmsngawrmgxzlfm.supabase.co';
const product = {
  name: 'Test Pest Control Product', slug: 'test-pest-control-product',
  category_id: 'cat-1', description: 'useful '.repeat(800), price: 1300, cost: 500,
  unit: '500 ml', meta_title: 'Test Product Price in Kenya',
  meta_description: 'Test product for Kenyan pest control buyers.',
  keywords: ['pest control','insecticide','Kenya','product','Stermont'],
  alt_text: 'Test Pest Control Product bottle', variant_group: 'test-pest-control-family', variant_label: '500 ml',
  images: ['https://ik.imagekit.io/w6hxfnwmw/products/test.jpg'],
  attributes: { source_type: 'online_shop_price_benchmark', source_url: 'https://supplier.example/product', image_source_url: 'https://supplier.example/test.jpg' }
};
function response(data, status=200, headers={}) {
  return new Response(data === null ? '' : JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
}
async function mockFetchFactory({ duplicate=false, failAudit=false }={}) {
  const calls = [];
  let active = false;
  const fetchImpl = async (url, init={}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : undefined });
    if (String(url).startsWith(product.images[0])) return new Response(null,{status:200,headers:{'content-type':'image/jpeg'}});
    const path = String(url).split('/rest/v1/')[1] || '';
    if (path.startsWith('categories?')) return response([{id:'cat-1',active:true}]);
    if (path.startsWith('products?slug=')) return response(duplicate ? [{id:'old'}] : []);
    if (path.startsWith('products?name=')) return response([]);
    if (path.startsWith('products?variant_group=')) return response([]);
    if (path.startsWith('products?select=')) return response([{id:'new-id',slug:product.slug,name:product.name,price:1300,cost:500,stock:1000,low_at:50,active:false,images:product.images}]);
    if (path.startsWith('products?id=') && init.method === 'PATCH') { active = !!JSON.parse(init.body).active; return response([{id:'new-id',slug:product.slug,active,stock:1000,low_at:50,price:1300,cost:500,images:product.images}]); }
    if (path.startsWith('products?id=') && (init.method === 'GET' || !init.method)) return response([{id:'new-id',slug:product.slug,name:product.name,active:true,stock:1000,low_at:50,price:1300,cost:500,images:product.images}]);
    if (path.startsWith('admin_audit_log')) return failAudit ? response({message:'audit unavailable'},500) : response(null,201);
    return response({message:'unexpected request '+path},500);
  };
  return { fetchImpl, calls, get active(){return active;} };
}
{
 const mock=await mockFetchFactory();
 const result=await publishBatch([product],{baseUrl,key:'test-secret',fetchImpl:mock.fetchImpl});
 assert.equal(result.length,1);
 assert.equal(result[0].active,true);
 assert.equal(mock.calls.find(x=>x.method==='POST' && x.url.includes('/products?')).body.active,false);
 assert.ok(mock.calls.some(x=>x.method==='PATCH' && x.body.active===true));
 assert.ok(mock.calls.some(x=>x.url.includes('/admin_audit_log')));
 assert.equal(mock.calls.find(x=>x.method==='POST' && x.url.includes('/products?')).body.variant_group,'test-pest-control-family');
 assert.equal(mock.calls.find(x=>x.method==='POST' && x.url.includes('/products?')).body.variant_label,'500 ml');
}
{
 const mock=await mockFetchFactory({duplicate:true});
 await assert.rejects(()=>publishBatch([product],{baseUrl,key:'test-secret',fetchImpl:mock.fetchImpl}),/Duplicate slug/);
 assert.equal(mock.calls.some(x=>x.method==='POST'),false);
}
{
 const mock=await mockFetchFactory({failAudit:true});
 await assert.rejects(()=>publishBatch([product],{baseUrl,key:'test-secret',fetchImpl:mock.fetchImpl}),/Audit log write failed/);
 assert.ok(mock.calls.some(x=>x.method==='PATCH' && x.body.active===false));
}
await assert.rejects(()=>publishBatch([product],{baseUrl:'https://wrong-project.supabase.co',key:'x'}),/approved fallback project/);
console.log('v8 Supabase publisher tests passed');
