import { createContext, useContext, useEffect, useState } from 'react';
import { fetchCatalog } from '../utils/catalogApi';
const CatalogContext=createContext(null);
const empty={products:[],categories:[],subcategories:[],mode:'empty'};
export function CatalogProvider({children}){
  const [data,setData]=useState(empty);
  const [status,setStatus]=useState('loading');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const c=new AbortController();setStatus('loading');
    fetchCatalog(c.signal).then(result=>{if(!c.signal.aborted){setData(result);setStatus('ready');}}).catch(()=>{if(!c.signal.aborted){setData(empty);setStatus('error');}});
    return()=>c.abort();
  },[attempt]);
  return <CatalogContext.Provider value={{...data,status,retry:()=>setAttempt(i=>i+1)}}>{children}</CatalogContext.Provider>;
}
export const useCatalog=()=>useContext(CatalogContext);
export function CatalogGate({children,requireWater=false}){
  const {status,products,retry}=useCatalog();
  if(status==='loading')return <div className="container catalog-state" role="status"><h1>Բեռնվում է կատալոգը…</h1></div>;
  if(status==='error')return <div className="container catalog-state" role="alert"><h1>Չհաջողվեց բեռնել կատալոգը</h1><p>Ստուգեք Backend-ի և տվյալների բազայի աշխատանքը։</p><button className="btn btn-primary" onClick={retry}>Փորձել նորից</button></div>;
  if(requireWater&&!products.some(p=>p.slug==='aparan-water-18-9'))return <div className="container catalog-state"><h1>Ջրի ապրանքը հասանելի չէ</h1><p>Ցուցադրական գրաֆիկը հնարավոր կլինի բացել, երբ ապրանքը ավելացվի կատալոգում։</p></div>;
  return children;
}
