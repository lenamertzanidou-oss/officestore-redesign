import { useState } from 'react';
import { Quantity } from './Common';
import { Icon } from './Icons';
import { useStore } from '../context/StoreContext';
import { isValidQuantity, maxOrderQuantity, normalizeQuantity, quantityNotice, quantityRules, sellingUnit } from '../utils/catalogApi';

export default function ProductPurchase({product, variant='card'}) {
  const {cartLines,addToCart}=useStore();
  const {min,step}=quantityRules(product);
  const inCart=cartLines.find(line=>line.id===product.id)?.quantity||0;
  const max=maxOrderQuantity(product,inCart);
  const available=max>=min;
  const [selected,setSelected]=useState(min);
  const [inputValid,setInputValid]=useState(true);
  const quantity=normalizeQuantity(product,selected,inCart)||min;
  const notice=quantityNotice(product);
  const unit=sellingUnit(product);
  const add=()=>{
    if(inputValid&&isValidQuantity(product,quantity,inCart)&&addToCart(product,quantity)){
      setSelected(min);
      setInputValid(true);
    }
  };
  return <div className={`product-purchase product-purchase--${variant}`}>
    <div className={`purchase-quantity-note${!inputValid&&available?' is-invalid':''}`} aria-live="polite">{!inputValid&&available?`Քանակ՝ ${min}–${max}${step>1?`, քայլը՝ ${step}`:''}`:notice||'\u00A0'}</div>
    <div className="purchase-controls">
      <Quantity value={quantity} min={min} max={max} step={step} disabled={!available}
        label={`${product.name} — քանակ (${unit})`}
        onChange={setSelected} onValidityChange={setInputValid}/>
      <button type="button" className="purchase-add" disabled={!available||!inputValid} onClick={add}>
        <Icon name="cart" size={16}/>
        <span>{available?'Ավելացնել զամբյուղ':inCart?'Ավել քանակ չկա':product.stock>0?'Անբավարար քանակ':'Սպառված է'}</span>
      </button>
    </div>
  </div>;
}
