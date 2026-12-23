import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumbs } from '../components/Common';
import { Icon } from '../components/Icons';
import ProductCard from '../components/ProductCard';
import { useCatalog } from '../context/CatalogContext';
import { useStore } from '../context/StoreContext';
import { accountEmail, profileAddresses } from '../utils/accountProfile';
import { accountApi, accountErrorMessage } from '../utils/accountApi';
import { formatPrice } from '../data/catalog';
import { formatDeliveryDate } from '../utils/deliverySchedule';
import './account-redesign.css';

const tabs = [
  ['overview','grid','Ամփոփում'],
  ['orders','package','Իմ պատվերները'],
  ['water','droplet','Պարբերական ջուր'],
  ['favorites','heart','Նախընտրելիներ'],
  ['addresses','location','Առաքման հասցեներ'],
  ['profile','user','Հաշվի տվյալներ'],
];
const field = (data,key) => String(data.get(key) || '').trim();
const fullName = p => [p?.firstName,p?.lastName].filter(Boolean).join(' ');

function Notice({children}) {
  return <div className="ac19-notice" role="note"><Icon name="info" size={18}/><span>{children}</span></div>;
}
function Panel({title,description,action,children,className=''}) {
  return <section className={'ac19-panel '+className}>
    <div className="ac19-panel-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}
  </section>;
}
function Empty({icon,title,text,to,label}) {
  return <div className="ac19-empty"><span><Icon name={icon} size={28}/></span><h3>{title}</h3><p>{text}</p>{to && <Link className="ac19-primary" to={to}>{label}<Icon name="arrow" size={16}/></Link>}</div>;
}
function ProfileFields({profile={},corporate=false,edit=false}) {
  return <>
    {corporate && <fieldset className="ac19-fieldset"><legend>Կազմակերպության տվյալներ</legend>
      <label>Կազմակերպության անվանում *<input name="organization" defaultValue={profile.organization} required autoComplete="organization"/></label>
      <div className="ac19-fields">
        <label>ՀՎՀՀ *<input name="taxId" defaultValue={profile.taxId} required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} title="8 թվանշան"/></label>
        <label>Իրավաբանական հասցե *<input name="legalAddress" defaultValue={profile.legalAddress} required autoComplete="street-address"/></label>
      </div></fieldset>}
    <fieldset className="ac19-fieldset"><legend>{corporate?'Կոնտակտային անձ':'Անձնական տվյալներ'}</legend>
      <div className="ac19-fields">
        <label>Անուն *<input name="firstName" required defaultValue={profile.firstName} autoComplete="given-name"/></label>
        <label>Ազգանուն *<input name="lastName" required defaultValue={profile.lastName} autoComplete="family-name"/></label>
      </div>
      <label>Էլ․ հասցե *<input name="email" required type="email" defaultValue={profile.email} readOnly={edit} autoComplete="email"/></label>
      <label>Հեռախոս *<input name="phone" required type="tel" defaultValue={profile.phone} autoComplete="tel" placeholder="0XX XX XX XX"/></label>
    </fieldset>
  </>;
}
function readProfile(data,type,previous={}) {
  return {...previous,type,firstName:field(data,'firstName'),lastName:field(data,'lastName'),email:accountEmail(field(data,'email')),phone:field(data,'phone'),
    ...(type==='corporate'?{organization:field(data,'organization'),taxId:field(data,'taxId'),legalAddress:field(data,'legalAddress')}:{})};
}

function Auth({onLogin}) {
  const [mode,setMode]=useState('login');
  const [type,setType]=useState('personal');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const switchMode=value=>{setMode(value);setError('');};
  const submit=async e=>{
    e.preventDefault();if(busy)return;setError('');
    const data=new FormData(e.currentTarget);
    const password=String(data.get('password')||'');
    if(mode==='register'&&password!==String(data.get('confirmPassword')||'')){setError('Գաղտնաբառերը չեն համընկնում։');return;}
    setBusy(true);
    try {
      const profile=mode==='login'
        ? await accountApi.login({email:field(data,'email'),password})
        : await accountApi.register({...readProfile(data,type),password,termsAccepted:data.get('termsAccepted')==='on'});
      onLogin(profile);
    } catch(err){setError(accountErrorMessage(err));}
    finally{setBusy(false);}
  };
  return <div className="container ac19 ac19-auth">
    <Breadcrumbs items={[{label:'Իմ էջը'}]}/>
    <div className="ac19-auth-layout">
      <section className="ac19-welcome">
        <div className="ac19-kicker"><Icon name="user" size={17}/> OfficeStore</div>
        <h1>{mode==='register'&&type==='corporate'?'Ձեր կազմակերպության գնումները՝ մեկ վայրում':'Ձեր գնումները՝ միշտ ձեռքի տակ'}</h1>
        <p>Պահպանեք հաճախ օգտագործվող տվյալները, դիտեք պատվերները և կառավարեք ջրի առաքման գրաֆիկը մեկ հարմար տարածքում։</p>
        <div className="ac19-benefits">
          {[['package','Պատվերների պատմություն','Պատվերների պատմությունը կմիանա հաջորդ փուլում'],['droplet','Պարբերական ջուր','Կառավարեք առաքման օրերը'],['location','Հարմար առաքում','Պահպանեք ձեր հասցեները'],['heart','Նախընտրելի ապրանքներ','Արագ գտեք անհրաժեշտը']].map(([icon,title,desc])=><div key={icon}><span><Icon name={icon} size={22}/></span><div><strong>{title}</strong><small>{desc}</small></div></div>)}
        </div>
        <div className="ac19-welcome-foot"><Icon name="phone" size={19}/><span>Հարցե՞ր ունեք։ <a href="tel:+37410338833">010 33 88 33</a></span></div>
      </section>
      <section className="ac19-auth-card">
        <div className="ac19-switch" role="group" aria-label="Հաշվի գործողություն">
          <button type="button" aria-pressed={mode==='login'} disabled={busy} onClick={()=>switchMode('login')}>Մուտք</button>
          <button type="button" aria-pressed={mode==='register'} disabled={busy} onClick={()=>switchMode('register')}>Գրանցում</button>
        </div>
        <h2>{mode==='login'?'Բարի վերադարձ':'Ստեղծեք ձեր պրոֆիլը'}</h2>
        <p className="ac19-lead">{mode==='login'?'Մուտք գործեք էլ․ հասցեով և գաղտնաբառով։':'Ընտրեք հաճախորդի տեսակը և լրացրեք տվյալները։'}</p>
        <Notice>Կարգավորման տարբերակ․ գրանցումը և հասցեները պահպանվում են տվյալների բազայում։ Օգտագործեք միայն փորձնական տվյալներ։ Էլ․ հասցեի հաստատումը և գաղտնաբառի վերականգնումը դեռ հասանելի չեն։</Notice>
        <form className="ac19-form" onSubmit={submit} key={mode}>
          {mode==='login'?<label>Էլ․ հասցե<input type="email" name="email" required autoComplete="email" placeholder="name@example.com"/></label>:<>
            <div className="ac19-types" role="group" aria-label="Հաճախորդի տեսակ">
              {[['personal','user','Ֆիզիկական անձ'],['corporate','building','Իրավաբանական անձ']].map(([id,icon,label])=><button key={id} type="button" disabled={busy} aria-pressed={type===id} onClick={()=>{setType(id);setError('');}}><Icon name={icon} size={20}/>{label}</button>)}
            </div>
            <ProfileFields corporate={type==='corporate'}/>
            <label className="ac19-consent"><input required name="termsAccepted" type="checkbox"/><span>Համաձայն եմ <Link to="/terms">օգտագործման պայմաններին</Link> և <Link to="/privacy">գաղտնիության քաղաքականությանը</Link>։</span></label>
          </>}
          <label>Գաղտնաբառ *<input type="password" name="password" required minLength={mode==='register'?15:1} maxLength={128} autoComplete={mode==='register'?'new-password':'current-password'}/></label>
          {mode==='register'&&<><p className="ac19-lead">Օգտագործեք առնվազն 15 նիշ։</p><label>Կրկնել գաղտնաբառը *<input type="password" name="confirmPassword" required minLength={15} maxLength={128} autoComplete="new-password"/></label></>}
          {error&&<p className="ac19-error" role="alert">{error}</p>}
          <button className="ac19-primary" type="submit" disabled={busy}>{busy?'Խնդրում ենք սպասել…':mode==='login'?'Մուտք գործել':'Գրանցվել'}<Icon name="arrow" size={17}/></button>
        </form>
        {mode==='login'&&<p className="ac19-alt">Դեռ պրոֆիլ չունե՞ք։ <button disabled={busy} onClick={()=>switchMode('register')}>Գրանցվել</button></p>}
        {mode==='register'&&<p className="ac19-alt">Արդեն ունե՞ք հաշիվ։ <button disabled={busy} onClick={()=>switchMode('login')}>Մուտք</button></p>}
        <Link className="ac19-back" to="/shop">Շարունակել առանց գրանցման <Icon name="arrow" size={15}/></Link>
      </section>
    </div>
  </div>;
}
function Addresses({profile,busy,onAction}) {
  const [editing,setEditing]=useState(null);
  const addresses=profileAddresses(profile);
  const save=async e=>{
    e.preventDefault();const data=new FormData(e.currentTarget);
    const address={label:field(data,'label'),city:field(data,'city'),address:field(data,'address'),notes:field(data,'notes')};
    const saved=await onAction(()=>editing?.id?accountApi.editAddress(editing.id,address):accountApi.createAddress(address));
    if(saved)setEditing(null);
  };
  return <Panel title="Առաքման հասցեներ" description="Պահպանեք տունը, գրասենյակը կամ այլ հաճախ օգտագործվող հասցեներ։" action={<button className="ac19-secondary" disabled={busy} onClick={()=>setEditing({})}><Icon name="plus" size={16}/> Ավելացնել</button>}>
    {editing&&<form className="ac19-form ac19-address-form" onSubmit={save} key={editing.id||'new'}>
      <div className="ac19-fields"><label>Անվանում *<input name="label" defaultValue={editing.label} maxLength={100} required placeholder="Տուն / Գրասենյակ"/></label><label>Քաղաք *<input name="city" defaultValue={editing.city||'Երևան'} maxLength={100} required/></label></div>
      <label>Հասցե *<input name="address" defaultValue={editing.address} maxLength={500} required/></label>
      <label>Լրացուցիչ նշում<textarea name="notes" rows={2} maxLength={500} defaultValue={editing.notes}/></label>
      <div className="ac19-actions"><button disabled={busy} className="ac19-primary">Պահպանել</button><button disabled={busy} type="button" className="ac19-secondary" onClick={()=>setEditing(null)}>Չեղարկել</button></div>
    </form>}
    {!addresses.length&&!editing&&<Empty icon="location" title="Դեռ հասցեներ չկան" text="Ավելացրեք առաջին առաքման հասցեն։"/>}
    <div className="ac19-addresses">{addresses.map(a=><article key={a.id} className="ac19-address"><span className="ac19-icon"><Icon name="location"/></span><div><h3>{a.label}</h3><p>{a.city}, {a.address}</p>{a.notes&&<small>{a.notes}</small>}{profile.defaultAddressId===a.id&&<span className="ac19-chip">Հիմնական հասցե</span>}</div><div className="ac19-actions"><button disabled={busy} className="ac19-text" onClick={()=>setEditing(a)}>Խմբագրել</button>{profile.defaultAddressId!==a.id&&<button disabled={busy} className="ac19-text" onClick={()=>onAction(()=>accountApi.defaultAddress(a.id))}>Դարձնել հիմնական</button>}<button disabled={busy} className="ac19-danger" onClick={async()=>{if(!window.confirm('Հեռացնե՞լ այս հասցեն։'))return;const saved=await onAction(()=>accountApi.deleteAddress(a.id));if(saved&&editing?.id===a.id)setEditing(null);}}>Հեռացնել</button></div></article>)}</div>
  </Panel>;
}
function Profile({profile,busy,onAction}) {
  return <Panel title="Հաշվի տվյալներ" description="Թարմացրեք կոնտակտային և կազմակերպության տվյալները։">
    <form className="ac19-form" onSubmit={e=>{e.preventDefault();const {type,email,...details}=readProfile(new FormData(e.currentTarget),profile.type);onAction(()=>accountApi.editProfile(details));}}>
      <ProfileFields profile={profile} corporate={profile.type==='corporate'} edit/>
      <p className="ac19-lead">Էլ․ հասցեի հաստատումը, փոփոխությունը և գաղտնաբառի վերականգնումը դեռ մշակման փուլում են։</p>
      <button disabled={busy} className="ac19-primary">Պահպանել փոփոխությունները <Icon name="check" size={16}/></button>
    </form>
  </Panel>;
}
const orderStatuses={PENDING:'Սպասում է հաստատման',CONFIRMED:'Հաստատված',PROCESSING:'Մշակվում է',OUT_FOR_DELIVERY:'Առաքման ճանապարհին',DELIVERED:'Առաքված',CANCELLED:'Չեղարկված'};
const paymentLabels={CASH:'Կանխիկ',BANK_TRANSFER:'Բանկային փոխանցում',CARD:'Բանկային քարտ',IDRAM:'Idram',TELCELL:'TelCell'};
function Orders({history,error,reload,onCancel}) {
  const [confirmId,setConfirmId]=useState(null);
  const [busy,setBusy]=useState(false);
  const [cancelError,setCancelError]=useState('');
  const cancel=async id=>{if(busy)return;setBusy(true);setCancelError('');try{await onCancel(id);setConfirmId(null);}catch(e){setCancelError(accountErrorMessage(e));}finally{setBusy(false);}};
  return <Panel title="Իմ պատվերները" description="Ձեր պատվերները և դրանց ընթացքը">
    {error?<><p className="ac19-error" role="alert">{error}</p><button className="ac19-primary" onClick={reload}>Փորձել նորից</button></>:!history?<p role="status">Բեռնվում են պատվերները…</p>:!history.orders.length?<Empty icon="package" title="Դեռ պատվերներ չկան" text="Ձեր առաջին պատվերը կհայտնվի այստեղ։" to="/shop" label="Դիտել ապրանքները"/>:<>
    {cancelError&&<p className="ac19-error" role="alert">{cancelError}</p>}
    <div className="ac19-orders">{history.orders.map(o=><article className="ac19-order" key={o.id}>
      <div className="ac19-order-head"><div><strong>#{o.orderNumber}</strong><small>{new Date(o.createdAt).toLocaleDateString('hy-AM',{timeZone:'Asia/Yerevan'})}{o.isDemo?' · Փորձնական կատալոգ':''}</small></div><span className="ac19-chip">{orderStatuses[o.status]||o.status}</span><strong>{formatPrice(o.totalMinor/100)}</strong></div>
      <details><summary>Պատվերի մանրամասները</summary>
        {o.lines.map(l=><div className="ac19-order-line" key={l.id}><span>{l.name}<small>{l.quantity} {l.packSize>1?`բլոկ × ${l.packSize} հատ`:l.unit||'հատ'} × {formatPrice(l.unitPriceMinor/100)}</small></span><strong>{formatPrice(l.lineTotalMinor/100)}</strong></div>)}
        <div className="ac19-order-line"><span>Առաքում · {formatDeliveryDate(o.deliveryDate)}</span><strong>{o.deliveryMinor?formatPrice(o.deliveryMinor/100):'Անվճար'}</strong></div>
        <p className="ac19-lead">Վճարում՝ {paymentLabels[o.paymentMethod]||o.paymentMethod} · {o.paymentStatus==='PENDING'?'Չվճարված':o.paymentStatus==='CANCELLED'?'Չեղարկված':o.paymentStatus==='PAID'?'Վճարված':'Ստուգման ենթակա'}</p>
        {o.status==='PENDING'&&o.paymentStatus==='PENDING'&&(confirmId===o.id?<div className="ac19-order-confirm"><span>Չեղարկե՞լ այս պատվերը։</span><button disabled={busy} className="btn btn-secondary" onClick={()=>cancel(o.id)}>Այո, չեղարկել</button><button disabled={busy} className="btn btn-secondary" onClick={()=>setConfirmId(null)}>Ոչ</button></div>:<button disabled={busy} className="btn btn-secondary" onClick={()=>setConfirmId(o.id)}>Չեղարկել պատվերը</button>)}
      </details>
    </article>)}</div>
    {history.total>history.orders.length&&<p>Ցուցադրվում են վերջին {history.orders.length} պատվերները։</p>}
    </>}
  </Panel>;
}
function Water() {
  return <Panel className="ac19-water-panel" title="Պարբերական ջուր" description="Ապարան 18,9 լ · Առաքման գրաֆիկ"><Empty icon="droplet" title="Բաժանորդագրությունների կապը դեռ մշակվում է" text="Կարող եք դիտել պլանավորման փորձնական էջը։ Իրական պարբերական պատվեր չի ստեղծվի։" to="/water-subscription" label="Դիտել պլանավորումը"/></Panel>;
}
function Dashboard({profile,onProfileChange,onLogout,onExpired}) {
  const [history,setHistory]=useState(null);
  const [ordersError,setOrdersError]=useState('');
  const [orderAttempt,setOrderAttempt]=useState(0);
  const reloadOrders=()=>setOrderAttempt(n=>n+1);
  useEffect(()=>{const c=new AbortController();setOrdersError('');accountApi.orders(c.signal).then(data=>{if(!c.signal.aborted)setHistory(data);}).catch(e=>{if(!c.signal.aborted)setOrdersError(accountErrorMessage(e));});return()=>c.abort();},[profile.id,orderAttempt]);
  const cancelOrder=async id=>{const cancelled=await accountApi.cancelOrder(id);retryCatalog();setHistory(h=>h?{...h,orders:h.orders.map(o=>o.id===id?cancelled:o)}:h);};
  const ordersPanel=<Orders history={history} error={ordersError} reload={reloadOrders} onCancel={cancelOrder}/>;
  const [tab,setTab]=useState('overview');
  const [feedback,setFeedback]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const {wishlist}=useStore();
  const {products,status:catalogStatus,retry:retryCatalog}=useCatalog();
  const favorites=products.filter(p=>wishlist.includes(p.id));
  const corporate=profile.type==='corporate';
  const run=async action=>{
    if(busy)return false;setBusy(true);setError('');setFeedback('');
    try {const next=await action();onProfileChange(next);setFeedback('Փոփոխությունները պահպանվել են։');return true;}
    catch(err){if(err.status===401)onExpired();else setError(accountErrorMessage(err));return false;}
    finally{setBusy(false);}
  };
  const logout=async()=>{
    if(busy)return;setBusy(true);setError('');
    try{await onLogout();}catch(err){setError(accountErrorMessage(err));}finally{setBusy(false);}
  };
  const navigateTab=id=>{if(!busy){setTab(id);setFeedback('');setError('');}};
  const displayName=corporate?profile.organization:fullName(profile);
  const initial=(displayName||'O').charAt(0).toUpperCase();
  return <div className="container ac19 ac19-dashboard">
    <Breadcrumbs items={[{label:'Իմ էջը'}]}/>
    <header className="ac19-dashboard-hero"><div className="ac19-identity"><span className="ac19-avatar">{initial}</span><div><span className="ac19-kicker">{corporate?'OfficeStore Business':'Իմ OfficeStore'}</span><h1>{corporate?displayName:'Բարի վերադարձ, '+(profile.firstName||'հաճախորդ')}</h1><p>{corporate?'ՀՎՀՀ՝ '+(profile.taxId||'—')+' · ':''}Ձեր գնումներն ու առաքումները մեկ տեղում</p></div></div><button disabled={busy} className="ac19-logout" onClick={logout}><Icon name="logout" size={18}/> Դուրս գալ</button></header>
    <div className="ac19-dashboard-layout">
      <aside className="ac19-sidebar"><div className="ac19-sidebar-profile"><strong>{displayName||'Իմ հաշիվը'}</strong><small>{profile.email}</small><span className="ac19-chip">{corporate?'Իրավաբանական անձ':'Ֆիզիկական անձ'}</span></div><nav aria-label="Հաշվի բաժիններ">{tabs.map(([id,icon,label])=><button disabled={busy} key={id} aria-current={tab===id?'page':undefined} onClick={()=>navigateTab(id)}><Icon name={icon} size={19}/><span>{label}</span>{id==='favorites'&&<b>{favorites.length}</b>}</button>)}</nav><div className="ac19-sidebar-help"><Icon name="phone" size={18}/><div><strong>Օգնության կարիք ունե՞ք</strong><Link to="/contact">Կապ մեզ հետ</Link></div></div></aside>
      <div className="ac19-content">
        {feedback&&<p className="ac19-feedback" role="status">{feedback}</p>}
        {error&&<p className="ac19-error" role="alert">{error}</p>}
        {busy&&<p role="status" className="ac19-lead">Խնդրում ենք սպասել…</p>}
        {tab==='overview'&&<>
          <div className="ac19-overview-title"><div><h2>Հաշվի ամփոփում</h2><p>Ձեր հաշիվն ու պահպանված տվյալները</p></div><Link className="ac19-primary" to="/shop">Նոր գնում <Icon name="arrow" size={16}/></Link></div>
          <div className="ac19-stats">{[['package','Պատվերներ',history?.total??'—','Պահպանված պատվերներ'],['location','Առաքման հասցեներ',profileAddresses(profile).length,'Պահպանված հասցեներ'],['heart','Նախընտրելիներ',catalogStatus==='ready'?favorites.length:'—','Այս դիտարկիչում']].map(([icon,label,value,desc],i)=><div className={'ac19-stat ac19-stat-'+i} key={label}><span><Icon name={icon} size={23}/></span><small>{label}</small><strong>{value}</strong><p>{desc}</p></div>)}</div>
          {ordersPanel}<Water/>
          <Panel title="Արագ գործողություններ"><div className="ac19-quick">{[['location','Ավելացնել հասցե','addresses'],['heart','Նախընտրելիներ','favorites'],[corporate?'building':'user','Խմբագրել տվյալները','profile']].map(([icon,label,id])=><button key={id} onClick={()=>navigateTab(id)}><Icon name={icon} size={21}/><strong>{label}</strong><Icon name="arrow" size={15}/></button>)}</div></Panel>
        </>}
        {tab==='orders'&&ordersPanel}
        {tab==='water'&&<Water/>}
        {tab==='favorites'&&<Panel title="Նախընտրելիներ" description="Այս դիտարկիչում պահպանված ապրանքները։">{catalogStatus!=='ready'?<p role="status">Կատալոգը դեռ հասանելի չէ։</p>:favorites.length?<div className="ac19-favorites">{favorites.map(p=><ProductCard key={p.id} product={p}/>)}</div>:<Empty icon="heart" title="Դեռ նախընտրելիներ չկան" text="Սեղմեք ապրանքի սրտիկին՝ այստեղ պահպանելու համար։" to="/shop" label="Դիտել ապրանքները"/>}</Panel>}
        {tab==='addresses'&&<Addresses profile={profile} busy={busy} onAction={run}/>}
        {tab==='profile'&&<Profile profile={profile} busy={busy} onAction={run}/>}
        <Notice>Տվյալները պահպանվում են սերվերում։ Օգտագործեք միայն փորձնական հաշիվ․ էլ․ հասցեի հաստատումը, առցանց վճարումները և իրական առաքումները դեռ միացված չեն։</Notice>
      </div>
    </div>
  </div>;
}
export default function AccountPage(){
  const [profile,setProfile]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError('');
    accountApi.me(controller.signal).then(p=>{if(!controller.signal.aborted)setProfile(p);})
      .catch(err=>{if(!controller.signal.aborted)setError(accountErrorMessage(err));})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[attempt]);
  if(loading||error)return <div className="container ac19"><Breadcrumbs items={[{label:'Իմ էջը'}]}/><Panel title="Իմ էջը">{loading?<p role="status">Ստուգում ենք մուտքը…</p>:<><p className="ac19-error" role="alert">{error}</p><button className="ac19-primary" onClick={()=>setAttempt(a=>a+1)}>Փորձել նորից</button></>}</Panel></div>;
  return profile?<Dashboard profile={profile} onProfileChange={setProfile} onExpired={()=>setProfile(null)} onLogout={async()=>{await accountApi.logout();setProfile(null);window.scrollTo(0,0);}}/>:<Auth onLogin={p=>{setProfile(p);window.scrollTo(0,0);}}/>;
}

