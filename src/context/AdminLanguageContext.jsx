import {createContext,useContext,useState} from 'react';
import {translateAdmin} from '../utils/adminLanguage';
const AdminLanguageContext=createContext(null);
const key='officestore-admin-language';
export function AdminLanguageProvider({children}){
  const [lang,setLang]=useState(()=>{try{return localStorage.getItem(key)==='hy'?'hy':'en';}catch{return 'en';}});
  const changeLanguage=next=>{if(!['en','hy'].includes(next))return;setLang(next);try{localStorage.setItem(key,next);}catch{}};
  return <AdminLanguageContext.Provider value={{lang,setLang:changeLanguage,t:(k,values)=>translateAdmin(lang,k,values)}}>{children}</AdminLanguageContext.Provider>;
}
export const useAdminLanguage=()=>useContext(AdminLanguageContext);
export function AdminLanguageSwitch(){const {lang,setLang,t}=useAdminLanguage();return <div className="osadm-language" role="group" aria-label={t('Language')}><button type="button" aria-pressed={lang==='en'} onClick={()=>setLang('en')}>EN</button><button type="button" aria-pressed={lang==='hy'} onClick={()=>setLang('hy')}>ՀԱՅ</button></div>}
