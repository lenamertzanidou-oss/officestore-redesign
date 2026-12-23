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
    INVALID_CREDENTIALS:'Էլ․ հասցեն կամ ադմինի գաղտնաբառը սխալ է։',INVALID_SESSION:'Մուտքի ժամկետն ավարտվել է։',INVALID_INPUT:'Ստուգեք պարտադիր դաշտերը, գինը, քանակը և հղումները։',
    STALE_EDIT:'Տվյալները փոխվել են։ Փակեք խմբագրումը, թարմացրեք ցուցակը և փորձեք կրկին։',STOCK_BELOW_RESERVED:'Պահեստի քանակը չի կարող պակաս լինել ամրագրված քանակից։',
    DUPLICATE_CODE:'Այս SKU-ն կամ URL անվանումն արդեն օգտագործվում է։',CATEGORY_UNAVAILABLE:'Ընտրված կատեգորիան հասանելի չէ։',IMMUTABLE_PRODUCT_CODE:'SKU-ն և URL անվանումը չեն կարող փոխվել։',
    ORDER_TRANSITION_REJECTED:'Այս գործողությունը տվյալ կարգավիճակում հասանելի չէ։',ORDER_STOCK_CONFLICT:'Պահեստի ամրագրումը չի համապատասխանում պատվերին։',ORDER_NOT_MANAGEABLE:'Այս պատվերը տվյալ փուլում հնարավոր չէ կառավարել։',
    TRY_LATER:'Չափազանց շատ փորձեր։ Սպասեք և փորձեք նորից։',ADMIN_RETRY:'Սերվերը զբաղված է։ Փորձեք նորից։',ORIGIN_REJECTED:'Հարցումը մերժվեց։ Թարմացրեք էջը։',
  })[err?.code]||'Չհաջողվեց կապվել սերվերի հետ։ Ստուգեք Backend-ը և փորձեք նորից։';
}
