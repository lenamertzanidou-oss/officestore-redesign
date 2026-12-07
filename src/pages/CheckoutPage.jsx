import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumbs, EmptyState, OrderProgress } from '../components/Common';
import ProductVisual from '../components/ProductVisual';
import { Icon } from '../components/Icons';
import { formatPrice } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { saveStoredProfile, loadStoredProfile, loadDemoSession, openDemoSession, saveDemoOrder, accountEmail, profileAddresses } from '../utils/accountProfile';

import { paymentMethods } from '../data/paymentMethods';

function PaymentMark({ id }) {
  const iconName = {
    cash: 'banknote',
    card: 'card',
    idram: 'wallet',
    telcell: 'mobile',
    bank: 'building',
  }[id] || 'card';

  const label = {
    cash: 'CASH',
    card: 'VISA',
    idram: 'IDRAM',
    telcell: 'TELCELL',
    bank: 'BANK',
  }[id] || id.toUpperCase();

  return (
    <span className={`payment-method-mark payment-method-mark--${id}`} aria-hidden="true">
      <Icon name={iconName} size={15}/>
      <b>{label}</b>
    </span>
  );
}

export default function CheckoutPage() {
  const { cartLines, subtotal, deliveryFee, total, hasFreeDelivery, clearCart, deliveryDate, deliveryOptions } = useStore();
  const [profile] = useState(() => loadDemoSession());
  const [savedAddress] = useState(() => profileAddresses(profile).find(a=>a.id===profile?.defaultAddressId) || profileAddresses(profile)[0]);
  const [payment, setPayment] = useState('cash');
  const [ordered, setOrdered] = useState(false);
  const [orderId,setOrderId] = useState('');
  const [orderSaved,setOrderSaved] = useState(false);
  const [submitError,setSubmitError] = useState('');
  const [saveAsAccount, setSaveAsAccount] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

  const itemCount = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const payable = total;
  const selectedDelivery = deliveryOptions.find((option) => option.value === deliveryDate) || deliveryOptions[0];

  const submit = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    setSubmitError('');
    const email = accountEmail(data.get('email'));
    let owner = profile && email === accountEmail(profile.email) ? profile : null;
    if (profile && !owner) {
      setSubmitError('Հաշվում պատվերը պահպանելու համար օգտագործեք ձեր պրոֆիլի էլ․ հասցեն։');return;
    }
    if (saveAsAccount && !profile) {
      const stored = loadStoredProfile();
      if (stored?.email) {
        setSubmitError('Այս դիտարկիչում արդեն կա պրոֆիլ։ Մուտք գործեք «Իմ էջը» բաժնից կամ անջատեք տվյալների պահպանումը։');return;
      }
      owner = {type:'personal',firstName:String(data.get('firstName')||'').trim(),lastName:String(data.get('lastName')||'').trim(),phone:String(data.get('phone')||'').trim(),email};
    }
    const id = 'OS-'+new Date().getFullYear()+'-'+(globalThis.crypto?.randomUUID?.().slice(0,8) || Date.now().toString(36)).toUpperCase();
    try {
      if (owner && !profile) {saveStoredProfile(owner);openDemoSession(owner);setAccountCreated(true);}
      if (owner) {
        saveDemoOrder({id,createdAt:new Date().toISOString(),total,deliveryFee,deliveryLabel:selectedDelivery?.label||'',paymentLabel:paymentMethods.find(([key])=>key===payment)?.[1]||'',lines:cartLines.map(line=>({id:line.id,name:line.product.name,price:line.product.price,quantity:line.quantity}))},owner);
        setOrderSaved(true);
      }
    } catch {
      setSubmitError('Չհաջողվեց պահպանել տեղական պատվերը։ Փորձեք նորից։');return;
    }
    setOrderId(id);
    setOrdered(true);
    clearCart();
    window.scrollTo({top:0, behavior:'smooth'});
  };

  if (ordered) {
    return (
      <div className="container checkout-confirmation-page">
        <Breadcrumbs items={[{label:'Զամբյուղ',to:'/cart'},{label:'Հաստատում'}]}/>
        <OrderProgress step={3}/>

        <section className="checkout-confirmation">
          <div className="checkout-confirmation-hero">
            <span className="checkout-confirmation-icon"><Icon name="check" size={26}/></span>
            <span className="checkout-confirmation-kicker">Փորձնական պատվեր</span>
            <h1>Ձեր պատվերի ձևակերպումն ավարտված է</h1>
            <p>Սա փորձնական պատվեր է։ Տվյալները չեն ուղարկվել OfficeStore-ին և վճարում չի կատարվել։</p>
          </div>

          <div className="checkout-confirmation-details">
            <div className="checkout-confirmation-number">
              <span className="checkout-confirmation-detail-icon"><Icon name="package" size={17}/></span>
              <span>
                <small>Պատվերի համարը</small>
                <strong>#{orderId}</strong>
              </span>
            </div>

            {selectedDelivery && (
              <div className="checkout-confirmation-delivery">
                <span className="checkout-confirmation-detail-icon checkout-confirmation-detail-icon--delivery"><Icon name="calendar" size={16}/></span>
                <span><small>Ընտրված առաքման օր</small><strong>{selectedDelivery.label}</strong></span>
              </div>
            )}
          </div>

          <div className="checkout-confirmation-status">
            <span><Icon name="phone" defaultValue={profile?.phone || ""} size={16}/></span>
            <div>
              <strong>Փորձնական ձևակերպում</strong>
              <small>Իրական պատվերների հաստատման համար անհրաժեշտ է backend-ի միացում։</small>
            </div>
          </div>

          {accountCreated && (
            <div className="checkout-confirmation-account">
              <Icon name="user" size={16}/>
              <span>Այս դիտարկիչում պահպանվել է ձեր տեղական պրոֆիլը։</span>
            </div>
          )}

          <div className="checkout-confirmation-actions">
            <Link className="btn btn-primary" to="/shop">Շարունակել գնումները <Icon name="arrow" size={15}/></Link>
            {orderSaved && <Link className="btn btn-secondary" to="/account">Իմ էջը</Link>}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="container checkout-page">
      <Breadcrumbs items={[{label:'Զամբյուղ',to:'/cart'},{label:'Վճարում'}]}/>
      <OrderProgress step={2}/>

      {!cartLines.length ? (
        <EmptyState title="Զամբյուղը դատարկ է" text="Ավելացրեք ապրանք և վերադարձեք վճարման էջ։"/>
      ) : (
        <>
          <header className="checkout-page-head">
            <span>Պատվերի ձևակերպում</span>
            <h1>Վճարում և առաքում</h1>
            <p>Լրացրեք պատվերի համար անհրաժեշտ տվյալները և ընտրեք առաքման ու վճարման տարբերակը։</p>
          </header>

          <form className="checkout-layout" onSubmit={submit}>
            <div className="checkout-form">
              <div className="checkout-main-panel">
                <div className="checkout-login-note">
                <span><Icon name="user" size={16}/></span>
                <p>{profile ? <><strong>Ձեր պահպանված պրոֆիլը</strong> · <Link to="/account">Կառավարել տվյալները</Link></> : <><strong>Առանց գրանցման պատվեր</strong> · Կարող եք նաև <Link to="/account">մուտք գործել</Link>՝ պահպանված տվյալներն օգտագործելու համար։</>}</p>
              </div>

              <section className="checkout-section checkout-section--contact">
                <header className="checkout-section-head">
                  <span className="checkout-section-icon"><Icon name="user" size={17}/></span>
                  <div>
                    <h2>Կոնտակտային տվյալներ</h2>
                    <p>Պատվերի հաստատման և առաքման կապի համար</p>
                  </div>
                </header>

                <div className="form-grid">
                  <label><span>Անուն *</span><input name="firstName" defaultValue={profile?.firstName || ""} required autoComplete="given-name"/></label>
                  <label><span>Ազգանուն *</span><input name="lastName" defaultValue={profile?.lastName || ""} required autoComplete="family-name"/></label>
                  <label><span>Հեռախոս *</span><input name="phone" required type="tel" autoComplete="tel" placeholder="0XX XX XX XX"/></label>
                  <label><span>Էլ․ հասցե <small className="field-optional">ըստ ցանկության</small></span><input name="email" defaultValue={profile?.email || ""} required={saveAsAccount || Boolean(profile)} type="email" autoComplete="email" placeholder="name@example.com"/></label>
                </div>
              </section>

              <section className="checkout-section checkout-section--delivery">
                <header className="checkout-section-head">
                  <span className="checkout-section-icon"><Icon name="truck" size={17}/></span>
                  <div>
                    <h2>Առաքման եղանակ</h2>
                    <p>Առաքումը կատարվում է ձեր նշած հասցեով</p>
                  </div>
                </header>

                <div className="delivery-choice delivery-choice--single">
                  <div className="delivery-method-static">
                    <span className="choice-icon"><Icon name="truck" size={18}/></span>
                    <span><strong>Առաքում հասցեով</strong><small>{hasFreeDelivery ? 'Անվճար' : '600 ֏'} · {selectedDelivery?.shortLabel || 'ընտրված օր'}</small></span>
                    <span className="delivery-method-check"><Icon name="check" size={12}/></span>
                  </div>
                </div>

                {selectedDelivery && (
                  <div className="checkout-selected-delivery">
                    <span className="checkout-selected-delivery-icon"><Icon name="calendar" size={16}/></span>
                    <div>
                      <small>Ընտրված առաքման օր</small>
                      <strong>{selectedDelivery.label}</strong>
                    </div>
                    <Link to="/cart">Փոխել</Link>
                  </div>
                )}

                <div className="checkout-subform form-grid address-grid">
                    <label className="span-2"><span>Հասցե *</span><input name="address" defaultValue={savedAddress?.address || ""} required placeholder="Փողոց, շենք, բնակարան/գրասենյակ"/></label>
                    <label className="span-2"><span>Քաղաք *</span><select name="city" defaultValue={savedAddress?.city || "Երևան"} required><option>Երևան</option><option>Փարաքար</option><option>Աբովյան</option><option>Աշտարակ</option><option>Այլ</option>{savedAddress?.city&&!['Երևան','Փարաքար','Աբովյան','Աշտարակ','Այլ'].includes(savedAddress.city)&&<option>{savedAddress.city}</option>}</select></label>
                    <label className="span-2"><span>Առաքման նշումներ</span><textarea name="deliveryNotes" defaultValue={savedAddress?.notes || ""} rows="2" placeholder="Մուտք, հարկ կամ այլ օգտակար նշում"/></label>
                  </div>
              </section>

              <section className="checkout-section checkout-section--payment">
                <header className="checkout-section-head">
                  <span className="checkout-section-icon"><Icon name="lock" size={17}/></span>
                  <div>
                    <h2>Վճարման եղանակ</h2>
                    <p>Ընտրեք մեկ տարբերակ</p>
                  </div>
                </header>

                <div className="payment-list payment-list--compact">
                  {paymentMethods.map(([id,title,text]) => (
                    <button type="button" key={id} className={payment===id?'is-active':''} onClick={()=>setPayment(id)}>
                      <PaymentMark id={id}/>
                      <span><strong>{title}</strong><small>{text}</small></span>
                      <span className="radio-dot"/>
                    </button>
                  ))}
                </div>
              </section>

                {!profile && <section className="checkout-save-section">
                  <label className={`checkout-account-choice ${saveAsAccount ? 'is-active' : ''}`}>
                  <input
                    className="checkout-account-choice-input"
                    type="checkbox"
                    checked={saveAsAccount}
                    onChange={e=>setSaveAsAccount(e.target.checked)}
                  />
                  <span className="checkout-account-choice-icon"><Icon name="user" size={16}/></span>
                  <span className="checkout-account-choice-copy">
                    <span className="checkout-account-choice-title">
                      <strong>Պահպանել տեղական պրոֆիլը</strong>
                      <em>Ըստ ցանկության</em>
                    </span>
                    <small>Հաջորդ գնումների ժամանակ կոնտակտային տվյալները նորից լրացնելու կարիք չի լինի։</small>
                  </span>
                  <span className="checkout-account-choice-check" aria-hidden="true"><Icon name="check" size={13}/></span>
                </label>

                {saveAsAccount && <p>Տվյալները պահպանվում են միայն այս դիտարկիչում։ Իրական հաշիվ դեռ չի ստեղծվում։</p>}
                </section>}
              </div>
            </div>

            <aside className="order-summary checkout-summary">
              <div className="checkout-summary-head">
                <div>
                  <span className="checkout-summary-kicker">Պատվեր</span>
                  <h2>Ամփոփում</h2>
                </div>
                <span className="checkout-item-count">{itemCount} ապրանք</span>
              </div>

              <div className="checkout-lines">
                {cartLines.map(line => (
                  <div className="checkout-line" key={line.id}>
                    <div className="checkout-line-visual">
                      <ProductVisual type={line.product.visual} alt={line.product.name}/>
                      <b>{line.quantity}</b>
                    </div>
                    <div><strong>{line.product.name}</strong><span>{line.product.unit}</span></div>
                    <em>{formatPrice(line.product.price*line.quantity)}</em>
                  </div>
                ))}
              </div>

              <div className="summary-divider"/>
              <div className="summary-row"><span>Ապրանքներ</span><strong>{formatPrice(subtotal)}</strong></div>
              <div className="summary-row"><span>Առաքում</span><strong className={deliveryFee===0?'checkout-free':''}>{deliveryFee===0?'Անվճար':formatPrice(deliveryFee)}</strong></div>

              {selectedDelivery && (
                <div className="checkout-summary-delivery">
                  <span className="checkout-summary-delivery-icon"><Icon name="calendar" size={15}/></span>
                  <span>
                    <small>Առաքման օր</small>
                    <strong>{selectedDelivery.label}</strong>
                  </span>
                </div>
              )}

              <div className="summary-divider"/>
              <div className="summary-total"><span>Ընդհանուր</span><strong>{formatPrice(payable)}</strong></div>

              {submitError && <p role="alert" style={{color:"#a33232",padding:10}}>{submitError}</p>}
              <button className="btn btn-primary btn-lg full-width checkout-submit">
                Հաստատել պատվերը
                <Icon name="arrow" size={16}/>
              </button>

              <p className="checkout-guest-footnote"><Icon name="user" size={13}/> Գրանցում չի պահանջվում</p>
            </aside>
          </form>
        </>
      )}
    </div>
  );
}
