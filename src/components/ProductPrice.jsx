import {formatPrice} from '../data/catalog';
import {hasProductDiscount} from '../utils/catalogApi';

// Use the same current/previous price treatment on every storefront product card.
export default function ProductPrice({product,className='price-row'}){
  const discounted=hasProductDiscount(product);
  return <div className={`${className} product-price${discounted?' product-price--discounted':''}`}>
    <strong className="product-price-current" aria-label={discounted?`Զեղչված գին՝ ${formatPrice(product.price)}${product.packSize>1?' / բլոկ':''}`:undefined}>
      {formatPrice(product.price)}{product.packSize>1&&<small className="purchase-price-unit"> / բլոկ</small>}
    </strong>
    {discounted&&<del className="product-price-previous" aria-label={`Հին գին՝ ${formatPrice(product.oldPrice)}`}>{formatPrice(product.oldPrice)}</del>}
  </div>
}
