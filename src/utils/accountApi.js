// Only use the same-origin API proxy. Authentication cookies are set by the
// server and are never read by JavaScript or saved in browser storage.
class AccountApiError extends Error {
  constructor(status, code) { super(code || 'REQUEST_FAILED'); this.status=status;this.code=code; }
}
async function request(path, {method='GET',body,signal}={}) {
  const response=await fetch(`/api/v1${path}`,{
    method,signal,credentials:'same-origin',cache:'no-store',
    headers:{...(method!=='GET'?{'X-OfficeStore-Request':'1'}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},
    ...(body!==undefined?{body:JSON.stringify(body)}:{}),
  });
  let data;try{data=await response.json();}catch{throw new AccountApiError(response.status,'REQUEST_FAILED');}
  if(!response.ok)throw new AccountApiError(response.status,data?.code);
  return data;
}
export const accountApi={
  me:async signal=>{try{return await request('/auth/me',{signal});}catch(err){if(err.status===401)return null;throw err;}},
  register:body=>request('/auth/register',{method:'POST',body}),
  login:body=>request('/auth/login',{method:'POST',body}),
  logout:()=>request('/auth/logout',{method:'POST'}),
  editProfile:body=>request('/account/profile',{method:'PATCH',body}),
  createAddress:body=>request('/account/addresses',{method:'POST',body}),
  editAddress:(id,body)=>request(`/account/addresses/${encodeURIComponent(id)}`,{method:'PATCH',body}),
  deleteAddress:id=>request(`/account/addresses/${encodeURIComponent(id)}`,{method:'DELETE'}),
  defaultAddress:id=>request(`/account/addresses/${encodeURIComponent(id)}/default`,{method:'POST'}),
};
const messages={
  INVALID_CREDENTIALS:'Էլ․ հասցեն կամ գաղտնաբառը սխալ է։',
  INVALID_INPUT:'Ստուգեք մուտքագրված տվյալներն ու պարտադիր դաշտերը։',
  REGISTER_UNAVAILABLE:'Այս տվյալներով գրանցվել չհաջողվեց։ Եթե արդեն հաշիվ ունեք, փորձեք մուտք գործել։',
  INVALID_SESSION:'Մուտքի ժամկետն ավարտվել է։ Նորից մուտք գործեք։',
  TRY_LATER:'Չափազանց շատ փորձեր։ Խնդրում ենք սպասել և նորից փորձել։',
  ADDRESS_LIMIT:'Պահպանված հասցեների առավելագույն քանակը 20 է։',
  ADDRESS_NOT_FOUND:'Հասցեն այլևս հասանելի չէ։',
  ORIGIN_REJECTED:'Հարցումը մերժվեց։ Թարմացրեք էջը և փորձեք նորից։',
  DATABASE_UNAVAILABLE:'Տվյալների բազան հասանելի չէ։',
};
export function accountErrorMessage(error){return messages[error?.code]||'Չհաջողվեց կապվել սերվերի հետ։ Ստուգեք, որ Backend-ը գործարկված է, ապա փորձեք նորից։';}
