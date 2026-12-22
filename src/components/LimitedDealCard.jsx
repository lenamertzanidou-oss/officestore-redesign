import { Link } from 'react-router-dom';
import ProductVisual from './ProductVisual';
import { Icon } from './Icons';
import { formatPrice } from '../data/catalog';
import { isPurchasable } from '../utils/catalogApi';
import { useStore } from '../context/StoreContext';

export default function LimitedDealCard({ product }) {
  const { addToCart } = useStore();
  const available = product.stock;
  const badgeLabel = product.badge || '';
  const normalizedBadge = badgeLabel.toLocaleLowerCase('hy-AM');
  const badgeTone = badgeLabel.includes('%') || normalizedBadge.includes('զեղչ') || normalizedBadge.includes('sale')
    ? 'badge-sale'
    : normalizedBadge.includes('նոր') || normalizedBadge.includes('new')
      ? 'badge-new'
      : 'badge-info';

  return (
    <article className="limited-deal-card">
      <div className="limited-deal-media">
        <Link to={`/product/${product.slug}`} aria-label={product.name}>
          <ProductVisual type={product.visual} image={product.images[0]?.url} alt={product.name}/>
        </Link>
        {product.badge && <span className={`limited-deal-badge ${badgeTone}`}>{product.badge}</span>}
      </div>

      <div className="limited-deal-body">
        <Link className="limited-deal-title" to={`/product/${product.slug}`}>{product.name}</Link>
        <div className="limited-deal-price">
          <strong>{formatPrice(product.price)}</strong>
          {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
        </div>

        <button className="limited-deal-add" disabled={!isPurchasable(product)} onClick={() => addToCart(product, product.minQty || 1)}>
          <Icon name="cart" size={15}/>
          <span>{!isPurchasable(product) ? 'Սպառված է' : 'Ավելացնել զամբյուղ'}</span>
        </button>

        <div className="limited-deal-divider"/>
        <div className="limited-deal-stock"><span>Առկա է՝</span><strong>{available}</strong></div>
      </div>
    </article>
  );
}

