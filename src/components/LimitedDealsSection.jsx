import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Icon} from './Icons';
import LimitedDealCard from './LimitedDealCard';
import {activeLimitedDeals,dealCountdown} from '../utils/limitedDeals';

const PAGE_SIZE=2;

export default function LimitedDealsSection({products}){
  const [page,setPage]=useState(0);
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    const tick=()=>setNow(Date.now());
    tick();
    const timer=setInterval(tick,1000);
    return ()=>clearInterval(timer);
  },[]);
  const offers=activeLimitedDeals(products,now);
  const earliest=offers.reduce((end,p)=>p.limitedDealEndsAt&&(!end||Date.parse(p.limitedDealEndsAt)<Date.parse(end))?p.limitedDealEndsAt:end,null);
  const countdown=dealCountdown(earliest,now);
  const last=Math.max(0,Math.ceil(offers.length/PAGE_SIZE)-1);
  const current=Math.min(page,last);
  const visible=offers.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE);
  return <section className="fig-section fig-limited-section" aria-labelledby="limited-deals-title">
    <div className="container">
      <div className="limited-deals-heading">
        <h2 id="limited-deals-title">Սահմանափակ առաջարկներ</h2>
        <div className="limited-deals-controls">
          {offers.length>0&&<><Link className="limited-deals-all" to="/discounts">Բոլոր զեղչերը</Link>
            <div className="limited-deals-end" role="timer" aria-live="off">{countdown?<><span>Մոտակա ավարտը՝</span><strong>{Number(countdown[0])>0?countdown[0]+' օր ':''}{countdown.slice(1).join(' : ')}</strong></>:<span>Ժամկետ սահմանված չէ</span>}</div>
          </>}
          <button type="button" className="limited-nav limited-nav-prev" disabled={current===0} onClick={()=>setPage(current-1)} aria-label="Նախորդ առաջարկները" aria-controls="limited-deals-grid"><Icon name="chevron" size={17}/></button>
          <button type="button" className="limited-nav limited-nav-next" disabled={current===last} onClick={()=>setPage(current+1)} aria-label="Հաջորդ առաջարկները" aria-controls="limited-deals-grid"><Icon name="arrow" size={17}/></button>
        </div>
      </div>
      <div className="limited-deals-grid" id="limited-deals-grid">
        {visible.map(product=><LimitedDealCard key={product.id} product={product} countdown={dealCountdown(product.limitedDealEndsAt,now)}/>)}
        {!visible.length&&<div className="limited-deals-empty"><p>Այս պահին գործող սահմանափակ առաջարկներ չկան։</p><Link to="/shop">Դիտել ապրանքները <Icon name="arrow" size={15}/></Link></div>}
      </div>
    </div>
  </section>;
}
