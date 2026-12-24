import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Icon} from './Icons';
import LimitedDealCard from './LimitedDealCard';

// Preserve the approved two-card feature on the home page. Only show genuine
// discounted catalog products; do not synthesize review scores or countdowns.
const PAGE_SIZE=2;
export default function LimitedDealsSection({products}){
  const [page,setPage]=useState(0);
  const last=Math.max(0,Math.ceil(products.length/PAGE_SIZE)-1);
  const current=Math.min(page,last);
  const visible=products.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE);
  return <section className="fig-section fig-limited-section" aria-labelledby="limited-deals-title">
    <div className="container">
      <div className="limited-deals-heading">
        <h2 id="limited-deals-title">Սահմանափակ առաջարկներ</h2>
        <div className="limited-deals-controls">
          {products.length>0&&<Link className="limited-deals-all" to="/discounts">Բոլոր զեղչերը</Link>}
          <button type="button" className="limited-nav limited-nav-prev" disabled={current===0} onClick={()=>setPage(current-1)} aria-label="Նախորդ առաջարկները" aria-controls="limited-deals-grid"><Icon name="chevron" size={17}/></button>
          <button type="button" className="limited-nav limited-nav-next" disabled={current===last} onClick={()=>setPage(current+1)} aria-label="Հաջորդ առաջարկները" aria-controls="limited-deals-grid"><Icon name="arrow" size={17}/></button>
        </div>
      </div>
      <div className="limited-deals-grid" id="limited-deals-grid" aria-live="polite">
        {visible.map(product=><LimitedDealCard key={product.id} product={product}/>)}
        {!visible.length&&<div className="limited-deals-empty"><p>Այս պահին գործող զեղչեր չկան։</p><Link to="/shop">Դիտել ապրանքները <Icon name="arrow" size={15}/></Link></div>}
      </div>
    </div>
  </section>;
}
