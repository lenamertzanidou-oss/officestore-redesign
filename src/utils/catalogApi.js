function validProduct(p) {
  return p && ['number','string'].includes(typeof p.id) &&
    typeof p.slug==='string' && typeof p.name==='string' && typeof p.sku==='string' &&
    Number.isFinite(p.price) && p.price>=0 &&
    (p.oldPrice===null || Number.isFinite(p.oldPrice) && p.oldPrice>p.price) &&
    (p.limitedDealEndsAt==null || typeof p.limitedDealEndsAt==='string' && Number.isFinite(Date.parse(p.limitedDealEndsAt))) &&
    Number.isInteger(p.stock) && p.stock>=0 &&
    Number.isInteger(p.minQty) && p.minQty>=1 &&
    Number.isInteger(p.quantityStep) && p.quantityStep>=1 && p.minQty%p.quantityStep===0 &&
    Number.isInteger(p.packSize) && p.packSize>=1 &&
    Array.isArray(p.categoryPath) && Array.isArray(p.specs) &&
    Array.isArray(p.images) && p.images.every(i=>i&&typeof i.url==='string') &&
    typeof p.createdAt==='string';
}
function validCategory(c){return c&&typeof c.slug==='string'&&typeof c.name==='string'&&Number.isInteger(c.count)&&c.count>=0;}
export async function fetchCatalog(signal){
  const response=await fetch('/api/v1/catalog',{signal,cache:'no-store',credentials:'same-origin'});
  if(!response.ok)throw new Error(`CATALOG_HTTP_${response.status}`);
  const data=await response.json();
  if(!['demo','database','empty'].includes(data?.mode)||!Array.isArray(data.categories)||!Array.isArray(data.subcategories)||!Array.isArray(data.products)||!data.categories.every(validCategory)||!data.subcategories.every(validCategory)||!data.products.every(validProduct))throw new Error('CATALOG_INVALID_RESPONSE');
  return data;
}

// Stock, prices, minimum and step are expressed in sellable units, not
// individual contents of a block. A block of 12 uses quantity 1.
export const quantityRules=p=>({min:p?.minQty||1,step:p?.quantityStep||1});
export function maxOrderQuantity(product,alreadyInCart=0) {
  const {step}=quantityRules(product);
  return Math.max(0,Math.floor((Number(product?.stock||0)-alreadyInCart)/step)*step);
}
export const isPurchasable=product=>Boolean(product&&maxOrderQuantity(product)>=quantityRules(product).min);
export function isValidQuantity(product,quantity,alreadyInCart=0){
  const {min,step}=quantityRules(product);
  return Boolean(product&&Number.isSafeInteger(quantity)&&quantity>=min&&quantity%step===0&&quantity<=maxOrderQuantity(product,alreadyInCart));
}
export function normalizeQuantity(product,quantity,alreadyInCart=0){
  const {min,step}=quantityRules(product);
  const max=maxOrderQuantity(product,alreadyInCart);
  if(max<min)return 0;
  const amount=Number.isFinite(quantity)?Math.floor(quantity/step)*step:min;
  return Math.min(max,Math.max(min,amount));
}
export const sellingUnit=product=>product?.packSize>1?'բլոկ':'հատ';
export const hasProductDiscount=product=>Boolean(product&&Number.isFinite(product.price)&&product.price>=0&&Number.isFinite(product.oldPrice)&&product.oldPrice>product.price);
export function quantityNotice(product){
  const {min,step}=quantityRules(product);
  return [product.packSize>1?`1 բլոկ = ${product.packSize} հատ`:'',min>1?`Նվազ.՝ ${min} ${sellingUnit(product)}`:'',step>1?`Քայլ՝ ${step}`:''].filter(Boolean).join(' · ');
}
export function reconcileCart(cart,products){
  const map=new Map(products.map(p=>[p.id,p]));const quantities=new Map();
  for(const line of Array.isArray(cart)?cart:[]){
    const p=map.get(line?.id);if(!p||!Number.isFinite(line.quantity)||line.quantity<=0)continue;
    quantities.set(p.id,(quantities.get(p.id)||0)+line.quantity);
  }
  return [...quantities].flatMap(([id,quantity])=>{
    const valid=normalizeQuantity(map.get(id),quantity);
    return valid?[{id,quantity:valid}]:[];
  });
}
