function validProduct(p){return p&&(['number','string'].includes(typeof p.id))&&typeof p.slug==='string'&&typeof p.name==='string'&&typeof p.sku==='string'&&Number.isFinite(p.price)&&p.price>=0&&(p.oldPrice===null||Number.isFinite(p.oldPrice)&&p.oldPrice>p.price)&&Number.isInteger(p.stock)&&p.stock>=0&&Number.isInteger(p.minQty)&&p.minQty>=1&&Array.isArray(p.categoryPath)&&Array.isArray(p.specs)&&Array.isArray(p.images)&&p.images.every(i=>i&&typeof i.url==='string')&&typeof p.createdAt==='string';}
function validCategory(c){return c&&typeof c.slug==='string'&&typeof c.name==='string'&&Number.isInteger(c.count)&&c.count>=0;}
export async function fetchCatalog(signal){
  const response=await fetch('/api/v1/catalog',{signal,cache:'no-store',credentials:'same-origin'});
  if(!response.ok)throw new Error(`CATALOG_HTTP_${response.status}`);
  const data=await response.json();
  if(!['demo','database','empty'].includes(data?.mode)||!Array.isArray(data.categories)||!Array.isArray(data.subcategories)||!Array.isArray(data.products)||!data.categories.every(validCategory)||!data.subcategories.every(validCategory)||!data.products.every(validProduct))throw new Error('CATALOG_INVALID_RESPONSE');
  return data;
}
export const isPurchasable=product=>Boolean(product&&product.stock>=(product.minQty||1));
export function reconcileCart(cart,products){
  const map=new Map(products.map(p=>[p.id,p]));const quantities=new Map();
  for(const line of Array.isArray(cart)?cart:[]){const p=map.get(line?.id);if(!isPurchasable(p)||!Number.isFinite(line.quantity)||line.quantity<=0)continue;const qty=Math.min(p.stock,Math.max(p.minQty||1,Math.floor(line.quantity)));quantities.set(p.id,Math.min(p.stock,(quantities.get(p.id)||0)+qty));}
  return [...quantities].map(([id,quantity])=>({id,quantity}));
}
