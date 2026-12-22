import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatPrice } from '../data/catalog';
import { useCatalog } from '../context/CatalogContext';
import { isPurchasable } from '../utils/catalogApi';
import ProductVisual from '../components/ProductVisual';
import ProductCard from '../components/ProductCard';
import { Breadcrumbs, Quantity } from '../components/Common';
import { Icon } from '../components/Icons';
import { useStore } from '../context/StoreContext';

export default function ProductPage() {
  const { slug } = useParams();
  const {products,categories}=useCatalog();
  const product = products.find(p => p.slug === slug);
  const [qty, setQty] = useState(product?.minQty || 1);
  const [photo,setPhoto]=useState(0);
  useEffect(()=>{setQty(product?.minQty||1);setPhoto(0);},[product?.id,product?.minQty]);
  const [tab, setTab] = useState('details');
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const related = useMemo(() => product ? products.filter(p => p.category === product.category && p.id !== product.id).slice(0,4) : [], [product,products]);
  if (!product) return <div className="container missing-product"><h1>Ապրանքը չի գտնվել</h1><Link className="btn btn-primary" to="/shop">Վերադառնալ խանութ</Link></div>;
  const category = categories.find(c => c.slug === product.category);
  const wished = wishlist.includes(product.id);

  return <>
    <div className="container product-page">
      <Breadcrumbs items={[{label:'Ապրանքներ',to:'/shop'},{label:category?.name || 'Կատեգորիա',to:`/category/${product.category}`},{label:product.name}]}/>
      <div className="product-detail-grid">
        <div className="product-gallery">
          <div className="product-gallery-main"><ProductVisual type={product.visual} image={product.images[photo]?.url} alt={product.name} size="detail"/><div className="gallery-badges">{product.badge && <span className="badge">{product.badge}</span>}{!isPurchasable(product) && <span className="badge badge-muted">Առկա չէ</span>}</div></div>
          {product.images.length>1&&<div className="gallery-thumbs">{product.images.map((image,index)=><button key={image.url+index} className={photo===index?'is-active':''} onClick={()=>setPhoto(index)} aria-label={`Պատկեր ${index+1}`}><ProductVisual type={product.visual} image={image.url} alt={image.alt||product.name}/></button>)}</div>}
        </div>
        <div className="purchase-panel">
          <div className="product-detail-meta"><Link to={`/category/${product.category}`}>{category?.name}</Link><span>SKU {product.sku}</span></div>
          <h1>{product.name}</h1>
          <div className="detail-price"><strong>{formatPrice(product.price)}</strong>{product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}</div>
          <p className="detail-description">{product.description}</p>
          <div className={`stock-line ${!isPurchasable(product) ? 'out' : ''}`}><span className="stock-dot"/>{isPurchasable(product) ? `Առկա է · ${product.stock} հատ պահեստում` : 'Ժամանակավորապես առկա չէ'}</div>
          {product.minQty>1 && <div className="notice"><Icon name="info" size={18}/><span>Այս ապրանքի նվազագույն պատվերը՝ <strong>{product.minQty} հատ</strong>։</span></div>}
          <div className="buy-row"><Quantity value={Math.min(qty,Math.max(product.minQty,product.stock))} onChange={setQty} min={product.minQty || 1} max={product.stock}/><button className="btn btn-primary btn-lg buy-btn" disabled={!isPurchasable(product)} onClick={() => addToCart(product, Math.min(qty,product.stock))}><Icon name="cart"/> {!isPurchasable(product)?'Սպառված է':'Ավելացնել զամբյուղ'}</button><button className={`icon-btn icon-btn-lg ${wished?'is-active':''}`} onClick={() => toggleWishlist(product.id)} aria-label="Ցանկ"><Icon name="heart"/></button></div>
          <div className="delivery-card"><div><Icon name="truck"/><span><strong>{product.slug === 'aparan-water-18-9' ? 'Անվճար առաքում' : 'Առաքում՝ հաջորդ աշխատանքային օրը'}</strong><small>{product.slug === 'aparan-water-18-9' ? 'Այս ապրանքը զամբյուղում ունենալու դեպքում' : 'Երկուշաբթի–շաբաթ, ըստ հասանելիության'}</small></span></div><Link to="/delivery">Պայմաններ</Link></div>
          
        </div>
      </div>

      <div className="product-info-tabs">
        <div className="tabs" role="tablist"><button className={tab==='details'?'is-active':''} onClick={() => setTab('details')}>Նկարագրություն</button><button className={tab==='specs'?'is-active':''} onClick={() => setTab('specs')}>Բնութագրեր</button><button className={tab==='delivery'?'is-active':''} onClick={() => setTab('delivery')}>Առաքում</button></div>
        <div className="tab-panel">{tab==='details' && <div><h2>Ապրանքի մասին</h2><p>{product.description}</p></div>}{tab==='specs' && <div><h2>Բնութագրեր</h2><dl className="spec-list">{product.specs.map((s,i) => <div key={s}><dt>Բնութագիր {i+1}</dt><dd>{s}</dd></div>)}<div><dt>Կատեգորիա</dt><dd>{category?.name}</dd></div></dl></div>}{tab==='delivery' && <div><h2>Առաքման պայմաններ</h2><p>Մինչև ժամը 18:00-ը ձևակերպված պատվերները սովորաբար առաքվում են հաջորդ աշխատանքային օրը։ Շաբաթ և կիրակի ձևակերպված պատվերների ընթացքը կախված է գործող գրաֆիկից։</p><Link className="text-link" to="/delivery">Դիտել ամբողջական առաքման էջը <Icon name="arrow" size={17}/></Link></div>}</div>
      </div>
    </div>
    {related.length > 0 && <section className="section section-soft"><div className="container"><div className="section-heading"><div><div className="eyebrow">Հարակից</div><h2>Կարող է նաև պետք գալ</h2></div></div><div className="product-grid product-grid-4">{related.map(p => <ProductCard key={p.id} product={p}/>)}</div></div></section>}
  </>;
}

