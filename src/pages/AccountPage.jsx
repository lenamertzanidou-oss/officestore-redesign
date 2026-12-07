import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumbs } from '../components/Common';
import { Icon } from '../components/Icons';
import ProductCard from '../components/ProductCard';
import { products, formatPrice } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { loadStoredProfile, saveStoredProfile, loadDemoSession, openDemoSession, closeDemoSession, readDemoOrders, accountEmail, profileAddresses, sameAccountContact } from '../utils/accountProfile';
import { buildUpcomingDeliveries, formatSubscriptionDate, loadWaterSubscriptions, saveWaterSubscription } from '../utils/waterSubscriptions';
import { recurringPaymentLabel } from '../data/paymentMethods';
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
const newId = () => globalThis.crypto?.randomUUID?.() || String(Date.now());
const dateLabel = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('hy-AM');
};
const ownSubscriptions = p => loadWaterSubscriptions().filter(s => s.customerType === p.type && sameAccountContact(p,s.customer));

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
  const stored=loadStoredProfile();
  const switchMode=value=>{setMode(value);setError('');};
  const submit=e=>{
    e.preventDefault();setError('');
    const data=new FormData(e.currentTarget);
    if(mode==='login'){
      const saved=loadStoredProfile();
      if(!saved || accountEmail(saved.email)!==accountEmail(field(data,'email'))){
        setError('Այս էլ․ հասցեով տվյալ դիտարկիչում պահպանված պրոֆիլ չկա։');return;
      }
      try{onLogin(saved);}catch{setError('Չհաջողվեց բացել տեղական պրոֆիլը։ Ստուգեք դիտարկիչի կարգավորումները։');}return;
    }
    const profile=readProfile(data,type);
    if(!profile.firstName || !profile.lastName || !profile.phone || (type==='corporate'&&(!profile.organization||!profile.legalAddress))){
      setError('Լրացրեք բոլոր պարտադիր դաշտերը։');return;
    }
    if(loadStoredProfile()?.email){
      setError('Այս դիտարկիչում արդեն կա պահպանված պրոֆիլ։ Օգտագործեք տեղական մուտքը՝ այն կառավարելու համար։');return;
    }
    try{saveStoredProfile(profile);onLogin(profile);}catch{setError('Չհաջողվեց պահպանել տվյալները։ Ստուգեք դիտարկիչի պահեստը։');}
  };
  return <div className="container ac19 ac19-auth">
    <Breadcrumbs items={[{label:'Իմ էջը'}]}/>
    <div className="ac19-auth-layout">
      <section className="ac19-welcome">
        <div className="ac19-kicker"><Icon name="user" size={17}/> OfficeStore</div>
        <h1>{mode==='register'&&type==='corporate'?'Ձեր կազմակերպության գնումները՝ մեկ վայրում':'Ձեր գնումները՝ միշտ ձեռքի տակ'}</h1>
        <p>Պահպանեք հաճախ օգտագործվող տվյալները, դիտեք պատվերները և կառավարեք ջրի առաքման գրաֆիկը մեկ հարմար տարածքում։</p>
        <div className="ac19-benefits">
          {[['package','Պատվերների պատմություն','Դիտեք և կրկնեք տեղական պատվերները'],['droplet','Պարբերական ջուր','Կառավարեք առաքման օրերը'],['location','Հարմար առաքում','Պահպանեք ձեր հասցեները'],['heart','Նախընտրելի ապրանքներ','Արագ գտեք անհրաժեշտը']].map(([icon,title,desc])=><div key={icon}><span><Icon name={icon} size={22}/></span><div><strong>{title}</strong><small>{desc}</small></div></div>)}
        </div>
        <div className="ac19-welcome-foot"><Icon name="phone" size={19}/><span>Հարցե՞ր ունեք։ <a href="tel:+37410338833">010 33 88 33</a></span></div>
      </section>
      <section className="ac19-auth-card">
        <div className="ac19-switch" role="group" aria-label="Հաշվի գործողություն">
          <button type="button" aria-pressed={mode==='login'} onClick={()=>switchMode('login')}>Մուտք</button>
          <button type="button" aria-pressed={mode==='register'} onClick={()=>switchMode('register')}>Գրանցում</button>
        </div>
        <h2>{mode==='login'?'Բարի վերադարձ':'Ստեղծեք ձեր պրոֆիլը'}</h2>
        <p className="ac19-lead">{mode==='login'?'Բացեք այս դիտարկիչում պահպանված պրոֆիլը։':'Ընտրեք հաճախորդի տեսակը և լրացրեք տվյալները։'}</p>
        <Notice>Փորձնական տարբերակ․ տվյալները պահպանվում են այս դիտարկիչում։ Իրական նույնականացումը, գաղտնաբառով և Google-ով մուտքը դեռ միացված չեն։</Notice>
        <form className="ac19-form" onSubmit={submit} key={mode}>
          {mode==='login'?<label>Էլ․ հասցե<input type="email" name="email" required autoComplete="email" placeholder="name@example.com"/></label>:<>
            <div className="ac19-types" role="group" aria-label="Հաճախորդի տեսակ">
              {[['personal','user','Ֆիզիկական անձ'],['corporate','building','Իրավաբանական անձ']].map(([id,icon,label])=><button key={id} type="button" aria-pressed={type===id} onClick={()=>{setType(id);setError('');}}><Icon name={icon} size={20}/>{label}</button>)}
            </div>
            <ProfileFields corporate={type==='corporate'}/>
            <label className="ac19-consent"><input required type="checkbox"/><span>Համաձայն եմ <Link to="/terms">օգտագործման պայմաններին</Link> և <Link to="/privacy">գաղտնիության քաղաքականությանը</Link>։</span></label>
          </>}
          {error&&<p className="ac19-error" role="alert">{error}</p>}
          <button className="ac19-primary" type="submit">{mode==='login'?'Բացել պրոֆիլը':'Պահպանել պրոֆիլը'}<Icon name="arrow" size={17}/></button>
        </form>
        {mode==='login'&&<p className="ac19-alt">Դեռ պրոֆիլ չունե՞ք։ <button onClick={()=>switchMode('register')}>Գրանցվել</button></p>}
        {mode==='register'&&stored?.email&&<p className="ac19-alt">Արդեն ունեք տեղական պրոֆիլ։ <button onClick={()=>switchMode('login')}>Մուտք</button></p>}
        <Link className="ac19-back" to="/shop">Շարունակել առանց գրանցման <Icon name="arrow" size={15}/></Link>
      </section>
    </div>
  </div>;
}
function Addresses({profile,onSave}) {
  const [editing,setEditing]=useState(null);
  const [error,setError]=useState('');
  const addresses=profileAddresses(profile);
  const save=e=>{
    e.preventDefault();const data=new FormData(e.currentTarget);
    const address={id:editing?.id||newId(),label:field(data,'label'),city:field(data,'city'),address:field(data,'address'),notes:field(data,'notes')};
    if(!address.label||!address.city||!address.address){setError('Լրացրեք բոլոր պարտադիր դաշտերը։');return;}
    const next=addresses.some(a=>a.id===address.id)?addresses.map(a=>a.id===address.id?address:a):[...addresses,address];
    if(onSave({...profile,addresses:next,defaultAddressId:profile.defaultAddressId||address.id})){setEditing(null);setError('');}
  };
  return <Panel title="Առաքման հասցեներ" description="Պահպանեք տունը, գրասենյակը կամ այլ հաճախ օգտագործվող հասցեներ։" action={<button className="ac19-secondary" onClick={()=>{setEditing({});setError('');}}><Icon name="plus" size={16}/> Ավելացնել</button>}>
    {editing&&<form className="ac19-form ac19-address-form" onSubmit={save} key={editing.id||'new'}>
      <div className="ac19-fields"><label>Անվանում *<input name="label" defaultValue={editing.label} required placeholder="Տուն / Գրասենյակ"/></label><label>Քաղաք *<input name="city" defaultValue={editing.city||'Երևան'} required/></label></div>
      <label>Հասցե *<input name="address" defaultValue={editing.address} required/></label>
      <label>Լրացուցիչ նշում<textarea name="notes" rows={2} defaultValue={editing.notes}/></label>
      {error&&<p className="ac19-error" role="alert">{error}</p>}
      <div className="ac19-actions"><button className="ac19-primary">Պահպանել</button><button type="button" className="ac19-secondary" onClick={()=>setEditing(null)}>Չեղարկել</button></div>
    </form>}
    {!addresses.length&&!editing&&<Empty icon="location" title="Դեռ հասցեներ չկան" text="Ավելացրեք առաջին առաքման հասցեն։"/>}
    <div className="ac19-addresses">{addresses.map(a=><article key={a.id} className="ac19-address"><span className="ac19-icon"><Icon name="location"/></span><div><h3>{a.label}</h3><p>{a.city}, {a.address}</p>{a.notes&&<small>{a.notes}</small>}{profile.defaultAddressId===a.id&&<span className="ac19-chip">Հիմնական հասցե</span>}</div><div className="ac19-actions"><button className="ac19-text" onClick={()=>{setEditing(a);setError('');}}>Խմբագրել</button>{profile.defaultAddressId!==a.id&&<button className="ac19-text" onClick={()=>onSave({...profile,defaultAddressId:a.id})}>Դարձնել հիմնական</button>}<button className="ac19-danger" onClick={()=>{if(!window.confirm('Հեռացնե՞լ այս հասցեն։'))return;const next=addresses.filter(x=>x.id!==a.id);onSave({...profile,addresses:next,defaultAddressId:profile.defaultAddressId===a.id?next[0]?.id||null:profile.defaultAddressId});if(editing?.id===a.id)setEditing(null);}}>Հեռացնել</button></div></article>)}</div>
  </Panel>;
}
function Profile({profile,onSave}) {
  const [error,setError]=useState('');
  return <Panel title="Հաշվի տվյալներ" description="Թարմացրեք կոնտակտային և կազմակերպության տվյալները։">
    <form className="ac19-form" onSubmit={e=>{e.preventDefault();const next=readProfile(new FormData(e.currentTarget),profile.type,profile);if(!next.firstName||!next.lastName||!next.phone||(profile.type==='corporate'&&(!next.organization||!next.legalAddress))){setError('Լրացրեք բոլոր պարտադիր դաշտերը։');return;}setError('');onSave(next);}}>
      <ProfileFields profile={profile} corporate={profile.type==='corporate'} edit/>
      <p className="ac19-lead">Էլ․ հասցեի փոփոխությունը և հաշվի անվտանգության կարգավորումները հասանելի կլինեն իրական նույնականացման համակարգը միացնելուց հետո։</p>
      {error&&<p className="ac19-error" role="alert">{error}</p>}
      <button className="ac19-primary">Պահպանել փոփոխությունները <Icon name="check" size={16}/></button>
    </form>
  </Panel>;
}
function Orders({orders}) {
  const {addToCart}=useStore();
  const [expanded,setExpanded]=useState(null);
  const [message,setMessage]=useState('');
  const repeat=order=>{
    const available=order.lines.filter(line=>products.some(p=>p.id===line.id&&p.stock>0));
    available.forEach(line=>addToCart(products.find(p=>p.id===line.id),line.quantity));
    setMessage(available.length===0?'Այս պատվերի ապրանքներն այժմ հասանելի չեն։':available.length<order.lines.length?'Հասանելի ապրանքներն ավելացվել են զամբյուղում։ Մնացածը հասանելի չեն։':'Ապրանքներն ավելացվել են զամբյուղում՝ ընթացիկ գներով։');
  };
  return <Panel title="Իմ պատվերները" description="Այս դիտարկիչում պահպանված փորձնական պատվերները։">
    {!orders.length?<Empty icon="package" title="Դեռ պատվերներ չկան" text="Կատարեք առաջին պատվերը կատալոգից։" to="/shop" label="Բացել կատալոգը"/>:<div className="ac19-orders">
      {orders.map(o=><article className="ac19-order" key={o.id}><div className="ac19-order-row"><span className="ac19-icon"><Icon name="package"/></span><div><strong>{o.id}</strong><small>{dateLabel(o.createdAt)} · {o.lines.length} ապրանքատեսակ</small></div><div><span className="ac19-chip ac19-chip-warm">Փորձնական</span><strong>{formatPrice(o.total)}</strong></div></div>
      <div className="ac19-actions"><button className="ac19-secondary" aria-expanded={expanded===o.id} onClick={()=>setExpanded(expanded===o.id?null:o.id)}>Մանրամասներ</button><button className="ac19-primary" onClick={()=>repeat(o)}>Կրկնել պատվերը</button></div>
      {expanded===o.id&&<div className="ac19-order-detail">{o.lines.map(l=><div key={l.id}><span>{l.name} × {l.quantity}</span><strong>{formatPrice(l.price*l.quantity)}</strong></div>)}<div><span>Առաքում</span><strong>{formatPrice(o.deliveryFee)}</strong></div><div><span>Նախատեսված օր</span><strong>{o.deliveryLabel||'—'}</strong></div><div><span>Վճարման եղանակ</span><strong>{o.paymentLabel||'—'}</strong></div></div>}</article>)}
    </div>}
    {message&&<p role="status" className="ac19-feedback">{message} <Link to="/cart">Բացել զամբյուղը</Link></p>}
  </Panel>;
}
function Water({subscriptions,onRefresh}) {
  const [error,setError]=useState('');
  return <Panel className="ac19-water-panel" title="Պարբերական ջուր" description="Ապարան 18,9 լ · Ձեր առաքման գրաֆիկը" action={<Link className="ac19-secondary" to="/water-subscription"><Icon name="calendar" size={16}/> {subscriptions.length?'Բացել օրացույցը':'Ստեղծել գրաֆիկ'}</Link>}>
    {!subscriptions.length?<Empty icon="droplet" title="Դեռ գրաֆիկ չունեք" text="Նշեք ամսվա հարմար օրերը և ջրի անհրաժեշտ քանակը։" to="/water-subscription" label="Պլանավորել առաքումը"/>:subscriptions.map(s=>{
      const dates=buildUpcomingDeliveries(s.schedule);
      return <article className="ac19-water-card" key={s.id}><div className="ac19-order-row"><span className="ac19-icon"><Icon name="droplet" size={24}/></span><div><strong>Ապարան ջուր 18,9 լ</strong><small>{s.quantity} տարա · {recurringPaymentLabel(s.customerType,s.paymentMethod)}</small></div><span className={'ac19-chip '+(s.status==='paused'?'ac19-chip-warm':'')}>{s.status==='paused'?'Դադարեցված':'Պահպանված գրաֆիկ'}</span></div>
        <div className="ac19-water-meta"><div><small>Հաջորդ պլանավորված օրը</small><strong>{s.status==='paused'?'—':formatSubscriptionDate(dates[0])||'—'}</strong></div><div><small>Առաքման հասցե</small><strong>{s.address}</strong></div></div>
        <div className="ac19-actions"><Link className="ac19-primary" to={'/water-subscription?edit='+encodeURIComponent(s.id)}>Խմբագրել գրաֆիկը</Link><button className="ac19-secondary" onClick={()=>{if(s.status!=='paused'&&!window.confirm('Դադարեցնե՞լ պարբերական գրաֆիկը։'))return;try{saveWaterSubscription({...s,status:s.status==='paused'?'active':'paused',updatedAt:new Date().toISOString()});setError('');onRefresh();}catch{setError('Չհաջողվեց պահպանել գրաֆիկը։');}}}>{s.status==='paused'?'Վերսկսել':'Դադարեցնել'}</button></div>
      </article>;
    })}
    {error&&<p className="ac19-error" role="alert">{error}</p>}
    <Notice>Գրաֆիկի փոփոխությունները պահպանվում են տեղական տվյալներում։ Ավտոմատ պատվերների ուղարկումը դեռ չի գործում առանց backend-ի։</Notice>
  </Panel>;
}
function Dashboard({profile,onSave,onLogout}) {
  const [tab,setTab]=useState('overview');
  const [feedback,setFeedback]=useState('');
  const [,refresh]=useState(0);
  const {wishlist}=useStore();
  const favorites=products.filter(p=>wishlist.includes(p.id));
  const orders=readDemoOrders(profile);
  const subscriptions=ownSubscriptions(profile).filter(s=>['active','paused'].includes(s.status));
  const corporate=profile.type==='corporate';
  const save=next=>{try{onSave(next);setFeedback('Փոփոխությունները պահպանվել են։');return true;}catch{setFeedback('Չհաջողվեց պահպանել տվյալները։');return false;}};
  const navigateTab=id=>{setTab(id);setFeedback('');};
  const displayName=corporate?profile.organization:fullName(profile);
  const initial=(displayName||'O').charAt(0).toUpperCase();
  const currentMonth=new Date();
  const monthlyTotal=orders.filter(o=>{const d=new Date(o.createdAt);return d.getMonth()===currentMonth.getMonth()&&d.getFullYear()===currentMonth.getFullYear();}).reduce((sum,o)=>sum+o.total,0);
  return <div className="container ac19 ac19-dashboard">
    <Breadcrumbs items={[{label:'Իմ էջը'}]}/>
    <header className="ac19-dashboard-hero"><div className="ac19-identity"><span className="ac19-avatar">{initial}</span><div><span className="ac19-kicker">{corporate?'OfficeStore Business':'Իմ OfficeStore'}</span><h1>{corporate?displayName:'Բարի վերադարձ, '+(profile.firstName||'հաճախորդ')}</h1><p>{corporate?'ՀՎՀՀ՝ '+(profile.taxId||'—')+' · ':''}Ձեր գնումներն ու առաքումները մեկ տեղում</p></div></div><button className="ac19-logout" onClick={onLogout}><Icon name="logout" size={18}/> Դուրս գալ</button></header>
    <div className="ac19-dashboard-layout">
      <aside className="ac19-sidebar"><div className="ac19-sidebar-profile"><strong>{displayName||'Իմ հաշիվը'}</strong><small>{profile.email}</small><span className="ac19-chip">{corporate?'Իրավաբանական անձ':'Ֆիզիկական անձ'}</span></div><nav aria-label="Հաշվի բաժիններ">{tabs.map(([id,icon,label])=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>navigateTab(id)}><Icon name={icon} size={19}/><span>{label}</span>{id==='orders'&&<b>{orders.length}</b>}{id==='favorites'&&<b>{favorites.length}</b>}</button>)}</nav><div className="ac19-sidebar-help"><Icon name="phone" size={18}/><div><strong>Օգնության կարիք ունե՞ք</strong><Link to="/contact">Կապ մեզ հետ</Link></div></div></aside>
      <div className="ac19-content">
        {feedback&&<p className="ac19-feedback" role="status">{feedback}</p>}
        {tab==='overview'&&<>
          <div className="ac19-overview-title"><div><h2>Հաշվի ամփոփում</h2><p>Ձեր տեղական գործունեությունը</p></div><Link className="ac19-primary" to="/shop">Նոր գնում <Icon name="arrow" size={16}/></Link></div>
          <div className="ac19-stats">{[['package','Պատվերներ',orders.length,'Այս դիտարկիչում'],['wallet','Այս ամսվա գումար',formatPrice(monthlyTotal),'Փորձնական պատվերներ'],['heart','Նախընտրելիներ',favorites.length,'Պահպանված ապրանքներ']].map(([icon,label,value,desc],i)=><div className={'ac19-stat ac19-stat-'+i} key={label}><span><Icon name={icon} size={23}/></span><small>{label}</small><strong>{value}</strong><p>{desc}</p></div>)}</div>
          <Panel title="Վերջին պատվերը" action={<button className="ac19-text" onClick={()=>navigateTab('orders')}>Բոլոր պատվերները <Icon name="arrow" size={15}/></button>}>{orders.length?<div className="ac19-order-row"><span className="ac19-icon"><Icon name="package"/></span><div><strong>{orders[0].id}</strong><small>{dateLabel(orders[0].createdAt)}</small></div><strong>{formatPrice(orders[0].total)}</strong></div>:<Empty icon="package" title="Դեռ պատվերներ չկան" text="Ձեր պահպանված պատվերները կհայտնվեն այստեղ։" to="/shop" label="Սկսել գնումները"/>}</Panel>
          <Water subscriptions={subscriptions} onRefresh={()=>refresh(v=>v+1)}/>
          <Panel title="Արագ գործողություններ"><div className="ac19-quick">{[['location','Ավելացնել հասցե','addresses'],['heart','Նախընտրելիներ','favorites'],[corporate?'building':'user','Խմբագրել տվյալները','profile']].map(([icon,label,id])=><button key={id} onClick={()=>navigateTab(id)}><Icon name={icon} size={21}/><strong>{label}</strong><Icon name="arrow" size={15}/></button>)}</div></Panel>
        </>}
        {tab==='orders'&&<Orders orders={orders}/>}
        {tab==='water'&&<Water subscriptions={subscriptions} onRefresh={()=>refresh(v=>v+1)}/>}
        {tab==='favorites'&&<Panel title="Նախընտրելիներ" description="Այս դիտարկիչում պահպանված ապրանքները։">{favorites.length?<div className="ac19-favorites">{favorites.map(p=><ProductCard key={p.id} product={p}/>)}</div>:<Empty icon="heart" title="Դեռ նախընտրելիներ չկան" text="Սեղմեք ապրանքի սրտիկին՝ այստեղ պահպանելու համար։" to="/shop" label="Դիտել ապրանքները"/>}</Panel>}
        {tab==='addresses'&&<Addresses profile={profile} onSave={save}/>}
        {tab==='profile'&&<Profile profile={profile} onSave={save}/>}
        <Notice>Տեղական փորձնական հաշիվ․ իրական պատվերների կարգավիճակները, ամպային համաժամացումը և անվտանգ մուտքը կաշխատեն backend-ի միացումից հետո։</Notice>
      </div>
    </div>
  </div>;
}
export default function AccountPage(){
  const [profile,setProfile]=useState(()=>loadDemoSession());
  const login=p=>{openDemoSession(p);setProfile(p);window.scrollTo(0,0);};
  const save=p=>{saveStoredProfile(p);openDemoSession(p);setProfile(p);};
  return profile?<Dashboard profile={profile} onSave={save} onLogout={()=>{closeDemoSession();setProfile(null);window.scrollTo(0,0);}}/>:<Auth onLogin={login}/>;
}
