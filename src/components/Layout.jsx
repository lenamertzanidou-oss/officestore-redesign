import { useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Icon } from './Icons';
import { useCatalog } from '../context/CatalogContext';
import { useStore } from '../context/StoreContext';
import { siteAssets } from '../data/siteAssets';
import { brandLogo } from '../data/brand';

const categoryIconBySlug = {
  bulk: 'grid',
  water: 'droplet',
  dispenser: 'dispenser',
  coffee: 'coffee',
  tea: 'tea',
  sweets: 'cookie',
  stationery: 'edit',
  household: 'cleaning',
  disposable: 'cup',
};

const nav = [
  ['/shop', 'Բոլոր ապրանքները'],
  ['/category/water', 'Ջուր'],
  ['/water-subscription', 'Պարբերական ջուր'],
  ['/category/coffee', 'Սուրճ'],
  ['/category/stationery', 'Գրենական'],
  ['/category/household', 'Տնտեսական'],
  ['/discounts', 'Զեղչեր'],
];

export default function Layout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const {categories,products,mode,status}=useCatalog();
  const { itemCount, language, setLanguage, toast } = useStore();

  const suggestions = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('hy-AM');
    if (!q) return [];
    return products.filter((p) => `${p.name} ${p.sku} ${p.description} ${p.categoryPath.join(" ")}`.toLocaleLowerCase('hy-AM').includes(q)).slice(0, 6);
  }, [search,products]);

  const submitSearch = (e) => {
    e.preventDefault();
    const q = search.trim();
    if (!q) return;
    setSearchOpen(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
  };

  const openProduct = (product) => {
    setSearch('');
    setSearchOpen(false);
    navigate(`/product/${product.slug}`);
  };

  return (
    <div className="app-shell market-shell">
      <a className="skip-link" href="#main">Անցնել հիմնական բովանդակությանը</a>

      <div className="announcement market-announcement">
        <div className="container announcement-inner">
          <span><i className="announcement-dot"/> Անվճար առաքում՝ 18,9 լ Ապարան ջրով պատվերի դեպքում</span>
          <div className="announcement-links"><a href="tel:+37410338833">010 33 88 33</a><span>Երկ–Շաբ · 09:00–18:00</span></div>
        </div>
      </div>

      <header className="site-header market-site-header">
        <div className="container market-header-main">
          <button className="icon-btn mobile-only market-mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Բացել մենյուն"><Icon name="menu"/></button>

          <Link to="/" className="brand market-brand" aria-label="OfficeStore գլխավոր էջ">
            <img className="market-brand-logo" src={brandLogo} alt="OfficeStore"/>
          </Link>

          <div className="market-search-wrap desktop-only">
            <form className="market-search" onSubmit={submitSearch}>
              <Icon name="search" size={18}/>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Որոնել ապրանքներ, բրենդներ և կատեգորիաներ" aria-label="Որոնում"/>
              <button type="submit" aria-label="Որոնել"><Icon name="arrow" size={16}/></button>
            </form>
            {suggestions.length > 0 && <div className="market-search-suggestions">
              {suggestions.map((p) => <button key={p.id} onClick={() => openProduct(p)}><span><small>{p.unit}</small><strong>{p.name}</strong></span><b>{p.price.toLocaleString('hy-AM')} ֏</b></button>)}
            </div>}
          </div>

          <div className="header-actions market-header-actions">
            <button className="header-round-btn mobile-only" onClick={() => setSearchOpen(true)} aria-label="Որոնել"><Icon name="search" size={18}/></button>
            <Link className="market-action-link desktop-only" to="/account"><Icon name="user" size={18}/><span>Իմ էջը</span></Link>
            <Link className="market-action-link cart-action" to="/cart"><Icon name="cart" size={19}/><span className="desktop-only">Զամբյուղ</span>{itemCount > 0 && <b>{itemCount}</b>}</Link>
          </div>
        </div>

        <div className="container market-nav-row desktop-only">
          <button className="market-category-trigger" onClick={() => setMenuOpen(true)}><Icon name="grid" size={17}/> Կատեգորիաներ <Icon name="chevron" size={14}/></button>
          <nav aria-label="Հիմնական նավիգացիա">{nav.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'is-active' : ''}>{label}</NavLink>)}</nav>
          <Link className="market-service-link" to="/services/dispenser-maintenance"><Icon name="spark" size={15}/> Դիսպենսերի սպասարկում</Link>
        </div>
      </header>

      <main id="main">{status==='ready'&&mode==='demo'&&<div className="catalog-demo-note" role="note">Փորձնական կատալոգ․ գները և պահեստի քանակները նախատեսված են մշակման համար։</div>}{children}</main>

      <footer className="site-footer market-footer">
        <div className="footer-trust-wrap">
          <div className="container footer-trust-grid">
            <div className="footer-trust-item"><span><Icon name="truck" size={19}/></span><div><strong>Արագ առաքում</strong><small>Հարմար պայմաններով Երևանում</small></div></div>
            <div className="footer-trust-item"><span><Icon name="lock" size={18}/></span><div><strong>Անվտանգ վճարում</strong><small>Վստահելի վճարային եղանակներ</small></div></div>
            <div className="footer-trust-item"><span><Icon name="building" size={19}/></span><div><strong>Կորպորատիվ սպասարկում</strong><small>Լուծումներ բիզնես հաճախորդների համար</small></div></div>
            <div className="footer-trust-item"><span><Icon name="phone" size={18}/></span><div><strong>Աջակցություն</strong><small>Երկ–Շաբ · 09:00–18:00</small></div></div>
          </div>
        </div>

        <div className="container footer-grid market-footer-grid">
          <div className="footer-brand-col">
            <Link to="/" className="brand market-brand market-brand-footer" aria-label="OfficeStore գլխավոր էջ">
              <img className="market-brand-logo-footer" src={brandLogo} alt="OfficeStore"/>
            </Link>
            <p>Գրասենյակի ամենօրյա գնումները՝ մեկ վստահելի վայրում։ Ջուր, սուրճ, գրենական և անհրաժեշտ պարագաներ՝ արագ և պարզ պատվերով։</p>
            <div className="footer-social-icons" aria-label="Սոցիալական ցանցեր">
              <a href="#" aria-label="Instagram"><Icon name="instagram" size={18}/></a>
              <a href="#" aria-label="Facebook"><Icon name="facebook" size={17}/></a>
              <a href="#" aria-label="LinkedIn"><Icon name="linkedin" size={17}/></a>
            </div>
          </div>

          <div className="footer-column">
            <h3>Կատեգորիաներ</h3>
            <Link to="/category/water">Ջուր</Link>
            <Link to="/category/coffee">Սուրճ</Link>
            <Link to="/category/stationery">Գրենական</Link>
            <Link to="/category/household">Տնտեսական</Link>
            <Link to="/category/sweets">Քաղցրավենիք</Link>
          </div>

          <div className="footer-column">
            <h3>Օգնություն</h3>
            <Link to="/delivery">Առաքում և վճարում</Link>
            <Link to="/water-subscription">Պարբերական ջրի առաքում</Link>
            <Link to="/services/dispenser-maintenance">Դիսպենսերի սպասարկում</Link>
            <Link to="/contact">Կապ մեզ հետ</Link>
            <Link to="/blog">Օգտակար նյութեր</Link>
            <Link to="/terms">Օգտագործման պայմաններ</Link>
          </div>

          <div className="footer-contact-col">
            <h3>Կապ և վճարում</h3>
            <a className="footer-contact-row" href="tel:+37410338833"><span><Icon name="phone" size={17}/></span><div><small>Հեռախոս</small><strong>010 33 88 33</strong></div></a>
            <a className="footer-contact-row" href="mailto:info@officestore.am"><span><Icon name="mail" size={17}/></span><div><small>Էլ․ հասցե</small><strong>info@officestore.am</strong></div></a>
            <div className="footer-contact-row"><span><Icon name="clock" size={17}/></span><div><small>Աշխատանքային ժամեր</small><strong>Երկ–Շաբ · 09:00–18:00</strong></div></div>

            <div className="footer-payment-block">
              <span>Ընդունվող վճարումներ</span>
              <div className="footer-payments">
                <span><img src={siteAssets.payments.visa} alt="Visa"/></span>
                <span><img src={siteAssets.payments.mastercard} alt="Mastercard"/></span>
                <span><img src={siteAssets.payments.arca} alt="ArCa"/></span>
                <span><img src={siteAssets.payments.idram} alt="Idram"/></span>
                <span><img src={siteAssets.payments.telcell} alt="Telcell"/></span>
              </div>
            </div>
          </div>
        </div>

        <div className="container footer-bottom">
          <span>© 2026 OfficeStore. Բոլոր իրավունքները պաշտպանված են։</span>
          <div><Link to="/privacy">Գաղտնիության քաղաքականություն</Link><Link to="/terms">Պայմաններ</Link></div>
        </div>
      </footer>

      <nav className="mobile-bottom-nav mobile-only" aria-label="Mobile navigation">
        <NavLink to="/"><Icon name="home" size={19}/><span>Գլխավոր</span></NavLink>
        <NavLink to="/shop"><Icon name="grid" size={19}/><span>Խանութ</span></NavLink>
        <NavLink to="/cart" className="mobile-cart"><Icon name="cart" size={19}/><span>Զամբյուղ</span>{itemCount > 0 && <b>{itemCount}</b>}</NavLink>
        <NavLink to="/account"><Icon name="user" size={19}/><span>Իմ էջը</span></NavLink>
      </nav>

      {menuOpen && <div className="drawer-layer" role="dialog" aria-modal="true" aria-label="Կատեգորիաներ">
        <button className="drawer-backdrop" onClick={() => setMenuOpen(false)} aria-label="Փակել"/>
        <aside className="drawer market-drawer">
          <div className="drawer-head">
            <div className="drawer-head-copy">
              <img className="drawer-brand-logo" src={brandLogo} alt="OfficeStore"/>
              <div>
                <h2>Կատեգորիաներ</h2>
                <p>Գտեք անհրաժեշտ բաժինը</p>
              </div>
            </div>
            <button className="icon-btn drawer-close" onClick={() => setMenuOpen(false)} aria-label="Փակել"><Icon name="close"/></button>
          </div>

          <div className="drawer-categories">
            <NavLink to="/shop" onClick={() => setMenuOpen(false)} className={({ isActive }) => `drawer-category-row ${isActive ? 'is-active' : ''}`}>
              <span className="drawer-category-icon"><Icon name="grid" size={19}/></span>
              <span className="drawer-category-copy"><strong>Բոլոր ապրանքները</strong><small>{products.length} ապրանք</small></span>
              <span className="drawer-category-arrow"><Icon name="arrow" size={17}/></span>
            </NavLink>

            {categories.map((c) => (
              <NavLink
                key={c.slug}
                to={`/category/${c.slug}`}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) => `drawer-category-row ${isActive ? 'is-active' : ''}`}
              >
                <span className="drawer-category-icon"><Icon name={categoryIconBySlug[c.slug] || 'grid'} size={19}/></span>
                <span className="drawer-category-copy"><strong>{c.name}</strong><small>{c.count} ապրանք</small></span>
                <span className="drawer-category-arrow"><Icon name="arrow" size={17}/></span>
              </NavLink>
            ))}
          </div>

          <div className="drawer-footer">
            <div className="drawer-footer-links">
              <Link to="/delivery" onClick={() => setMenuOpen(false)}>Առաքում</Link>
              <Link to="/water-subscription" onClick={() => setMenuOpen(false)}>Պարբերական ջուր</Link>
              <Link to="/contact" onClick={() => setMenuOpen(false)}>Կապ</Link>
              <Link to="/about" onClick={() => setMenuOpen(false)}>Մեր մասին</Link>
            </div>
            <div className="language-switch">{['HY','EN','RU'].map((l) => <button className={language === l ? 'is-active' : ''} onClick={() => setLanguage(l)} key={l}>{l}</button>)}</div>
          </div>
        </aside>
      </div>}

      {searchOpen && <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Որոնում">
        <button className="search-overlay-backdrop" onClick={() => setSearchOpen(false)} aria-label="Փակել որոնումը"/>
        <div className="search-modal">
          <div className="search-modal-top"><span>Ի՞նչ եք փնտրում</span><button className="icon-btn" onClick={() => setSearchOpen(false)}><Icon name="close"/></button></div>
          <form className="search-modal-form" onSubmit={submitSearch}><Icon name="search" size={23}/><input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Օր.՝ Ապարան ջուր, A4 թուղթ, սուրճ…"/><button className="search-submit" aria-label="Որոնել"><Icon name="arrow"/></button></form>
          <div className="search-modal-content">{suggestions.length ? suggestions.map((p) => <button key={p.id} onClick={() => openProduct(p)}><span><small>{p.unit}</small><strong>{p.name}</strong></span><b>{p.price.toLocaleString('hy-AM')} ֏</b><Icon name="arrow" size={17}/></button>) : <div className="search-start"><span>Արագ բաժիններ</span><div><Link to="/category/water" onClick={() => setSearchOpen(false)}>Ջուր</Link><Link to="/category/coffee" onClick={() => setSearchOpen(false)}>Սուրճ</Link><Link to="/category/stationery" onClick={() => setSearchOpen(false)}>Գրենական</Link><Link to="/category/household" onClick={() => setSearchOpen(false)}>Տնտեսական</Link></div></div>}</div>
        </div>
      </div>}

      {toast && <div className="toast"><span><Icon name="check" size={17}/></span>{toast}</div>}
    </div>
  );
}

