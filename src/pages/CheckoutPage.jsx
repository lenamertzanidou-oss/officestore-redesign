import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumbs, EmptyState, OrderProgress } from '../components/Common';
import ProductVisual from '../components/ProductVisual';
import { Icon } from '../components/Icons';
import { formatPrice } from '../data/catalog';
import { useStore } from '../context/StoreContext';
import { profileAddresses } from '../utils/accountProfile';
import { useCatalog } from '../context/CatalogContext';
import { orderAttempt } from '../utils/orderAttempt';
import { formatDeliveryDate } from '../utils/deliverySchedule';
import { accountApi, accountErrorMessage } from '../utils/accountApi';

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
  const [profile,setProfile] = useState(undefined);
  const [profileError,setProfileError]=useState(false);
  const {retry}=useCatalog();
  const savedAddress = profileAddresses(profile).find(a=>a.id===profile?.defaultAddressId) || profileAddresses(profile)[0];
  useEffect(()=>{const c=new AbortController();accountApi.me(c.signal).then(p=>{if(!c.signal.aborted)setProfile(p);}).catch(()=>{if(!c.signal.aborted){setProfileError(true);setProfile(null);}});return()=>c.abort();},[]);
  const [payment, setPayment] = useState('cash');
  const [order,setOrder] = useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [needsRefresh,setNeedsRefresh]=useState(false);
  const inFlight=useRef(false);

  const itemCount = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const payable = total;
  const selectedDelivery = deliveryOptions.find((option) => option.value === deliveryDate) || deliveryOptions[0];

  const submit = async e => {
    e.preventDefault();
    if(inFlight.current||profileError||!selectedDelivery)return;
    const form=new FormData(e.currentTarget);
    const get=k=>String(form.get(k)||'').trim();
    const payload={customerId:profile?.id||null,firstName:get('firstName'),lastName:get('lastName'),phone:get('phone'),email:get('email'),address:get('address'),city:get('city'),deliveryNotes:get('deliveryNotes'),deliveryDate:selectedDelivery.value,paymentMethod:payment,expectedTotalMinor:Math.round(total*100),lines:cartLines.map(l=>({id:l.id,quantity:l.quantity,expectedUnitPriceMinor:Math.round(l.product.price*100),expectedPackSize:l.product.packSize})).sort((a,b)=>String(a.id).localeCompare(String(b.id)))};
    inFlight.current=true;setBusy(true);setError('');setNeedsRefresh(false);
    try {
      const attempt=await orderAttempt(payload);
      const result=await accountApi.createOrder(attempt.body);
      if(!result?.orderNumber)throw new Error('Invalid order response');
      setOrder(result);clearCart();attempt.complete();
      window.scrollTo({top:0,behavior:'smooth'});
    } catch(err) {
      setError(err?.status?accountErrorMessage(err):'Պատվերի արդյունքը դեռ հայտնի չէ։ Նույն տվյալներով փորձեք նորից՝ կրկնակի պատվերից խուսափելու համար։');
      setNeedsRefresh(['PRICE_CHANGED','PRODUCT_UNAVAILABLE','INVALID_QUANTITY','OUT_OF_STOCK','DELIVERY_DATE_CHANGED','SESSION_CHANGED'].includes(err?.code));
    } finally {inFlight.current=false;setBusy(false);}
  };

  if (profile===undefined) return <div className="container checkout-page"><p role="status">Ստուգում ենք հաշվի տվյալները…</p></div>;
  if (profileError) return <div className="container checkout-page"><p role="alert">Չհաջողվեց ստուգել հաշիվը։</p><button className="btn btn-primary" onClick={()=>window.location.reload()}>Փորձել նորից</button></div>;

  if (order) {
    return (
      <div className="container checkout-confirmation-page">
        <Breadcrumbs items={[{label:'Զամբյուղ',to:'/cart'},{label:'Հաստատում'}]}/>
        <OrderProgress step={3}/>

        <section className="checkout-confirmation">
          <div className="checkout-confirmation-hero">
            <span className="checkout-confirmation-icon"><Icon name="check" size={26}/></span>
            <span className="checkout-confirmation-kicker">{order.isDemo?'Փորձնական կատալոգի պատվեր':'Պատվեր'}</span>
            <h1>Ձեր պատվերը պահպանվել է</h1>
            <p>Պատվերը պահպանվել է տվյալների բազայում և սպասում է հաստատման։ Վճարում չի կատարվել։</p>
          </div>

          <div className="checkout-confirmation-details">
            <div className="checkout-confirmation-number">
              <span className="checkout-confirmation-detail-icon"><Icon name="package" size={17}/></span>
              <span>
                <small>Պատվերի համարը</small>
                <strong>#{order.orderNumber}</strong>
              </span>
            </div>

            {order.deliveryDate && (
              <div className="checkout-confirmation-delivery">
                <span className="checkout-confirmation-detail-icon checkout-confirmation-detail-icon--delivery"><Icon name="calendar" size={16}/></span>
                <span><small>Ընտրված առաքման օր</small><strong>{formatDeliveryDate(order.deliveryDate)}</strong></span>
              </div>
            )}
          </div>

          <div className="checkout-confirmation-status">
            <span><Icon name="phone" size={16}/></span>
            <div>
              <strong>Սպասում է հաստատման · {formatPrice(order.totalMinor/100)}</strong>
              <small>Այս միջավայրում իրական առաքում և գանձում չեն կատարվում։</small>
            </div>
          </div>


          <div className="checkout-confirmation-actions">
            <Link className="btn btn-primary" to="/shop" onClick={retry}>Շարունակել գնումները <Icon name="arrow" size={15}/></Link>
            {profile && <Link className="btn btn-secondary" to="/account" onClick={retry}>Իմ էջը</Link>}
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
            <div className="checkout-form" inert={busy?true:undefined}>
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
                  <label><span>Հեռախոս *</span><input name="phone" defaultValue={profile?.phone || ""} required type="tel" autoComplete="tel" placeholder="0XX XX XX XX"/></label>
                  <label><span>Էլ․ հասցե <small className="field-optional">ըստ ցանկության</small></span><input name="email" defaultValue={profile?.email || ""} required={Boolean(profile)} type="email" autoComplete="email" placeholder="name@example.com"/></label>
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
                    <button type="button" key={id} className={payment===id?'is-active':''} disabled={busy||!['cash','bank'].includes(id)} onClick={()=>setPayment(id)}>
                      <PaymentMark id={id}/>
                      <span><strong>{title}</strong><small>{['cash','bank'].includes(id)?text:'Դեռ հասանելի չէ'}</small></span>
                      <span className="radio-dot"/>
                    </button>
                  ))}
                </div>
              </section>

                <p className="checkout-guest-footnote">Պատվերը պահպանվում է տեղական տվյալների բազայում։ Առցանց վճարումները դեռ միացված չեն։</p>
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
                      <ProductVisual type={line.product.visual} image={line.product.images[0]?.url} alt={line.product.name}/>
                      <b>{line.quantity}</b>
                    </div>
                    <div><strong>{line.product.name}</strong><span>{line.product.packSize>1?`${line.quantity} բլոկ × ${line.product.packSize} հատ`:line.product.unit}</span></div>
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


              {error&&<p className="ac19-error" role="alert">{error}</p>}
              {needsRefresh&&<button type="button" className="btn btn-secondary full-width" onClick={()=>window.location.reload()}>Թարմացնել էջը</button>}
              <button disabled={busy||!selectedDelivery||needsRefresh} className="btn btn-primary btn-lg full-width checkout-submit">
                {busy?'Պահպանվում է…':'Հաստատել պատվերը'}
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

