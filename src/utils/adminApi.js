const base='/api/v1/admin';
export class AdminError extends Error{
  constructor(status,code){super(code||'REQUEST_FAILED');this.status=status;this.code=code;}
}
async function call(path,{method='GET',body,signal}={}){
  const response=await fetch(base+path,{method,signal,credentials:'same-origin',cache:'no-store',headers:method==='GET'?{}:{'X-OfficeStore-Request':'1',...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  let result;try{result=await response.json();}catch{throw new AdminError(response.status,'REQUEST_FAILED');}
  if(!response.ok)throw new AdminError(response.status,result?.code);
  return result;
}
const qs=params=>'?'+new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined)).toString();
export const adminApi={
  me:signal=>call('/me',{signal}),login:body=>call('/login',{method:'POST',body}),logout:()=>call('/logout',{method:'POST'}),
  dashboard:signal=>call('/dashboard',{signal}),categories:signal=>call('/categories',{signal}),createCategory:body=>call('/categories',{method:'POST',body}),
  products:(params,signal)=>call('/products'+qs(params),{signal}),saveProduct:(id,body)=>call('/products'+(id?'/'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',body}),
  orders:(params,signal)=>call('/orders'+qs(params),{signal}),orderAction:(id,body)=>call('/orders/'+encodeURIComponent(id)+'/action',{method:'POST',body}),
  audit:signal=>call('/audit',{signal}),
};
export function adminError(err){
  return ({
    INVALID_CREDENTIALS:'Incorrect administrator email or password. Use your separate admin account, not your customer account.',INVALID_SESSION:'Your session has expired. Please sign in again.',INVALID_INPUT:'Check the required fields, prices, quantities and links.',
    STALE_EDIT:'The data has changed. Close the editor, refresh the list and try again.',STOCK_BELOW_RESERVED:'Stock on hand cannot be lower than reserved stock.',
    DUPLICATE_CODE:'This SKU or URL slug is already in use.',CATEGORY_UNAVAILABLE:'The selected category is unavailable.',IMMUTABLE_PRODUCT_CODE:'The SKU and URL slug cannot be changed.',
    ORDER_TRANSITION_REJECTED:'This action is not available for the current order status.',ORDER_STOCK_CONFLICT:'Reserved inventory does not match the order.',ORDER_NOT_MANAGEABLE:'This order cannot be managed in the current workflow.',
    TRY_LATER:'Too many attempts. Please wait and try again.',ADMIN_RETRY:'The server is busy. Please try again.',ORIGIN_REJECTED:'The request was rejected. Refresh the page.',
  })[err?.code]||'Could not connect to the server. Check that the backend is running and try again.';
}
