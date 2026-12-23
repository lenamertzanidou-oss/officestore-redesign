import { Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import AdminPage from './pages/AdminPage';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import CategoryPage from './pages/CategoryPage';
import ProductPage from './pages/ProductPage';
import ServicePage from './pages/ServicePage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import DeliveryPage from './pages/DeliveryPage';
import WaterSubscriptionPage from './pages/WaterSubscriptionPage';
import BlogPage from './pages/BlogPage';
import BlogArticlePage from './pages/BlogArticlePage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import AccountPage from './pages/AccountPage';
import LegalPage from './pages/LegalPage';
import DiscountsPage from './pages/DiscountsPage';
import NotFoundPage from './pages/NotFoundPage';
import ScrollToTop from './components/ScrollToTop';
import { CatalogGate } from './context/CatalogContext';

export default function App() {
  const {pathname}=useLocation();
  if(pathname==='/admin'||pathname.startsWith('/admin/'))return <AdminPage/>;
  return <Layout><ScrollToTop/><Routes>
    <Route path="/" element={<CatalogGate><HomePage/></CatalogGate>}/>
    <Route path="/shop" element={<CatalogGate><ShopPage/></CatalogGate>}/>
    <Route path="/category/:slug" element={<CatalogGate><CategoryPage/></CatalogGate>}/>
    <Route path="/product/:slug" element={<CatalogGate><ProductPage/></CatalogGate>}/>
    <Route path="/services/dispenser-maintenance" element={<ServicePage/>}/>
    <Route path="/about" element={<AboutPage/>}/>
    <Route path="/contact" element={<ContactPage/>}/>
    <Route path="/delivery" element={<DeliveryPage/>}/>
    <Route path="/water-subscription" element={<CatalogGate requireWater><WaterSubscriptionPage/></CatalogGate>}/>
    <Route path="/blog" element={<BlogPage/>}/>
    <Route path="/blog/:slug" element={<BlogArticlePage/>}/>
    <Route path="/cart" element={<CatalogGate><CartPage/></CatalogGate>}/>
    <Route path="/checkout" element={<CatalogGate><CheckoutPage/></CatalogGate>}/>
    <Route path="/account" element={<AccountPage/>}/>
    <Route path="/discounts" element={<CatalogGate><DiscountsPage/></CatalogGate>}/>
    <Route path="/privacy" element={<LegalPage type="privacy"/>}/>
    <Route path="/terms" element={<LegalPage type="terms"/>}/>
    <Route path="/data-deletion" element={<LegalPage type="deletion"/>}/>
    <Route path="*" element={<NotFoundPage/>}/>
  </Routes></Layout>;
}

