import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useCatalog } from './CatalogContext';
import { isPurchasable, reconcileCart } from '../utils/catalogApi';
import { getDeliveryCalendar, getDeliveryOptions } from '../utils/deliverySchedule';

const StoreContext = createContext(null);
const readStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export function StoreProvider({ children }) {
  const {products,status:catalogStatus}=useCatalog();
  const [cart, setCart] = useState(() => {const saved=readStorage('os-cart', []);return Array.isArray(saved)?saved:[];});
  const [wishlist, setWishlist] = useState(() => {const saved=readStorage('os-wishlist', []);return Array.isArray(saved)?saved:[];});
  const [toast, setToast] = useState('');
  const [language, setLanguage] = useState('HY');
  const deliveryOptions = useMemo(() => getDeliveryOptions(), []);
  const deliveryCalendar = useMemo(() => getDeliveryCalendar(), []);
  const [deliveryDate, setDeliveryDateState] = useState(() => {
    const stored = readStorage('os-delivery-date', '');
    return deliveryOptions.some((option) => option.value === stored)
      ? stored
      : deliveryOptions[0]?.value || '';
  });

  useEffect(() => localStorage.setItem('os-cart', JSON.stringify(cart)), [cart]);
  useEffect(() => localStorage.setItem('os-wishlist', JSON.stringify(wishlist)), [wishlist]);
  useEffect(() => localStorage.setItem('os-delivery-date', JSON.stringify(deliveryDate)), [deliveryDate]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(()=>{
    if(catalogStatus!=='ready')return;
    const next=reconcileCart(cart,products);
    if(JSON.stringify(next)!==JSON.stringify(cart)){setCart(next);setToast('Զամբյուղը թարմացվել է ըստ կատալոգի հասանելի քանակների։');}
  },[catalogStatus,products,cart]);

  const addToCart = (product, quantity = 1) => {
    const currentProduct=products.find(p=>p.id===product?.id);
    if(catalogStatus!=='ready'||!isPurchasable(currentProduct)){setToast('Ապրանքը տվյալ պահին հասանելի չէ։');return;}
    const qty=Math.max(currentProduct.minQty||1,Math.floor(Number(quantity)||1));
    if((cart.find(item=>item.id===currentProduct.id)?.quantity||0)+qty>currentProduct.stock){setToast('Պահեստում բավարար քանակ չկա։');return;}
    setCart(current=>{
      const found=current.find(item=>item.id===currentProduct.id);
      if(found)return current.map(item=>item.id===currentProduct.id?{...item,quantity:Math.min(currentProduct.stock,item.quantity+qty)}:item);
      return [...current,{id:currentProduct.id,quantity:Math.min(currentProduct.stock,qty)}];
    });
    setToast(`«${currentProduct.name}» ավելացվեց զամբյուղ`);
  };
  const updateQty = (id, quantity) => {
    const p=products.find(item=>item.id===id);
    if(catalogStatus!=='ready'||!isPurchasable(p)||!Number.isInteger(quantity)||quantity<(p.minQty||1)||quantity>p.stock)return;
    setCart(current=>current.map(item=>item.id===id?{...item,quantity}:item));
  };

  const removeFromCart = (id) => setCart((current) => current.filter((item) => item.id !== id));
  const setDeliveryDate = (value) => {
    if (deliveryOptions.some((option) => option.value === value)) {
      setDeliveryDateState(value);
    }
  };
  const clearCart = () => setCart([]);
  const toggleWishlist = (id) => {
    setWishlist((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  };

  const cartLines = useMemo(() => reconcileCart(cart,products).map((line) => ({ ...line, product: products.find((p) => p.id === line.id) })).filter((x) => x.product), [cart,products]);
  const subtotal = useMemo(() => cartLines.reduce((sum, line) => sum + line.product.price * line.quantity, 0), [cartLines]);
  const hasFreeDelivery = cartLines.some((line) => line.product.slug === 'aparan-water-18-9');
  const deliveryFee = cartLines.length === 0 || hasFreeDelivery ? 0 : 600;
  const total = subtotal + deliveryFee;
  const itemCount = cartLines.reduce((sum, item) => sum + item.quantity, 0);

  const value = {
    cart, cartLines, wishlist, language, setLanguage, toast,
    addToCart, updateQty, removeFromCart, clearCart, toggleWishlist,
    subtotal, deliveryFee, hasFreeDelivery, total, itemCount,
    deliveryDate, setDeliveryDate, deliveryOptions, deliveryCalendar,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);

