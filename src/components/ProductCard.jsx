import { Link } from 'react-router-dom';
import ProductVisual from './ProductVisual';
import { Icon } from './Icons';
import { formatPrice } from '../data/catalog';
import { isPurchasable } from '../utils/catalogApi';
import { useStore } from '../context/StoreContext';

export default function ProductCard({ product, compact = false }) {
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const wished = wishlist.includes(product.id);
  const badgeLabel = product.badge || '';
  const normalizedBadge = badgeLabel.toLocaleLowerCase('hy-AM');
  const badgeTone = badgeLabel.includes('%') || normalizedBadge.includes('զեղչ') || normalizedBadge.includes('sale')
    ? 'badge-sale'
    : normalizedBadge.includes('նոր') || normalizedBadge.includes('new')
      ? 'badge-new'
      : 'badge-info';

  return (
    <article className={`product-card market-product-card ${compact ? 'product-card-compact' : ''}`}>
      <div className="product-media">
        <Link to={`/product/${product.slug}`} aria-label={product.name}><ProductVisual type={product.visual} image={product.images[0]?.url} alt={product.name}/></Link>
        <div className="product-badges">
          {product.badge && <span className={`badge ${badgeTone}`}>{product.badge}</span>}
          {!isPurchasable(product) && <span className="badge badge-stockout">Առկա չէ</span>}
        </div>
        <button className={`wishlist-btn ${wished ? 'is-active' : ''}`} onClick={() => toggleWishlist(product.id)} aria-label={wished ? 'Հեռացնել ցանկից' : 'Ավելացնել ցանկին'}><Icon name="heart" size={16}/></button>
      </div>

      <div className="product-card-body">
        <Link className="product-title" to={`/product/${product.slug}`}>{product.name}</Link>
        <div className="product-meta">{product.unit}</div>
        <div className="price-row"><strong>{formatPrice(product.price)}</strong>{product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}</div>
        {compact && <small>{isPurchasable(product)?`Առկա է՝ ${product.stock}`:'Առկա չէ'}</small>}
        <button className="product-add-btn market-add-btn" disabled={!isPurchasable(product)} onClick={() => addToCart(product, product.minQty || 1)}>
          <Icon name="cart" size={15}/><span>{!isPurchasable(product) ? 'Սպառված է' : 'Ավելացնել զամբյուղ'}</span>
        </button>
      </div>
    </article>
  );
}

