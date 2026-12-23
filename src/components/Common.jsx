import { Link } from 'react-router-dom';
import { Icon } from './Icons';
import { useState } from 'react';

export function SectionHeading({ eyebrow, title, text, action, actionTo = '/shop' }) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <div className="eyebrow"><i/>{eyebrow}</div>}
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      {action && <Link className="text-link" to={actionTo}>{action}<span><Icon name="arrow" size={16}/></span></Link>}
    </div>
  );
}

export function Breadcrumbs({ items = [] }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <Link to="/">Գլխավոր</Link>
      {items.map((item, i) => <span key={`${item.label}-${i}`}><span className="crumb-sep">/</span>{item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</span>)}
    </nav>
  );
}

export function OrderProgress({ step = 1 }) {
  const steps = ['Զամբյուղ', 'Վճարում', 'Հաստատում'];

  return (
    <div className="order-flow" aria-label="Պատվերի քայլեր">
      {steps.map((label, index) => {
        const number = index + 1;
        const isDone = number < step;
        const isActive = number === step;

        return (
          <div className="order-flow-part" key={label}>
            <div className={`order-flow-step ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`} aria-current={isActive ? 'step' : undefined}>
              <span className="order-flow-number">{isDone ? <Icon name="check" size={12}/> : number}</span>
              <span>{label}</span>
            </div>
            {index < steps.length - 1 && <span className={`order-flow-line ${number < step ? 'is-done' : ''}`} aria-hidden="true"/>}
          </div>
        );
      })}
    </div>
  );
}

export function Quantity({ value, onChange, min = 1, max = Infinity, step = 1, disabled = false, label = 'Քանակ', onValidityChange }) {
  const [draft,setDraft]=useState(null);
  const unavailable=disabled||max<min;
  const shown=draft??String(value);
  const valid=raw=>/^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Number(raw)>=min&&Number(raw)<=max&&(Number(raw)-min)%step===0;
  const commit=next=>{setDraft(null);onValidityChange?.(true);onChange(next);};
  return (
    <div className="quantity quantity-entry" role="group" aria-label={label}>
      <button type="button" disabled={unavailable||value-step<min} onClick={()=>commit(value-step)} aria-label={`${label} — պակասեցնել`}><Icon name="minus" size={15}/></button>
      <input type="number" inputMode="numeric" min={min} max={Number.isFinite(max)?max:undefined} step={step} value={shown}
        aria-label={label} aria-invalid={!valid(shown)&&!unavailable} disabled={unavailable}
        onChange={event=>{const raw=event.target.value;setDraft(raw);const ok=valid(raw);onValidityChange?.(ok);if(ok)onChange(Number(raw));}}
        onBlur={()=>{if(valid(shown)||!onValidityChange){setDraft(null);onValidityChange?.(true);}}}
        onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}}/>
      <button type="button" disabled={unavailable||value+step>max} onClick={()=>commit(value+step)} aria-label={`${label} — ավելացնել`}><Icon name="plus" size={15}/></button>
    </div>
  );
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(0);
  return <div className="accordion">{items.map((item, i) => (
    <div className={`accordion-item ${open === i ? 'is-open' : ''}`} key={item.q || item[0]}>
      <button className="accordion-trigger" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
        <span>{item.q || item[0]}</span><Icon name="chevron" size={18}/>
      </button>
      {open === i && <div className="accordion-panel"><p>{item.a || item[1]}</p></div>}
    </div>
  ))}</div>;
}

export function EmptyState({ title, text, action = 'Դիտել ապրանքները', to = '/shop', icon = 'package' }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name={icon} size={30}/></div><h2>{title}</h2><p>{text}</p><Link className="btn btn-primary" to={to}>{action}<Icon name="arrow" size={18}/></Link></div>;
}

export function PageHero({ eyebrow, title, text, children, variant = 'default', benefits = ['Արագ ընտրություն', 'Հարմար պատվեր', 'Վստահելի առաքում'] }) {
  return (
    <section className={`page-hero page-hero--${variant}`}>
      <div className="container page-hero-inner">
        <div className="page-hero-copy">
          {eyebrow && <div className="eyebrow"><i/>{eyebrow}</div>}
          <h1>{title}</h1>
          {text && <p>{text}</p>}
          {benefits?.length > 0 && (
            <div className="page-hero-benefits" aria-label="OfficeStore առավելություններ">
              {benefits.map((benefit) => <span key={benefit}><Icon name="check" size={13}/> {benefit}</span>)}
            </div>
          )}
        </div>
        {children || (
          <div className="page-hero-visual" aria-hidden="true">
            <div className="page-hero-glow"/>
            <div className="page-hero-ring page-hero-ring-a"/>
            <div className="page-hero-ring page-hero-ring-b"/>
            <div className="page-hero-mini-card page-hero-mini-card-a">
              <span><Icon name="grid" size={17}/></span>
              <div><strong>OfficeStore</strong><small>Ամեն ինչ մեկ տեղում</small></div>
            </div>
            <div className="page-hero-mini-card page-hero-mini-card-b">
              <span><Icon name="package" size={16}/></span>
              <div><strong>Արագ</strong><small>պատվեր և առաքում</small></div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

