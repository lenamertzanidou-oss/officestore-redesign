export const PROFILE_STORAGE_KEY = 'officestore-demo-profile';

export function loadStoredProfile() {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(window.localStorage.getItem(PROFILE_STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

export function saveStoredProfile(profile) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

const SESSION_KEY = 'os-demo-account-session';
const ORDERS_KEY = 'os-demo-account-orders';
export const accountEmail = value => String(value || '').trim().toLowerCase();
const phoneKey = value => String(value || '').replace(/\D/g,'').replace(/^374(?=\d{8}$)/,'0');
export function sameAccountContact(profile, customer) {
  if (!profile || !customer) return false;
  const email = accountEmail(profile.email);
  const otherEmail = accountEmail(customer.email);
  if (email && otherEmail) return email === otherEmail;
  const phone = phoneKey(profile.phone);
  return Boolean(phone && phone === phoneKey(customer.phone));
}
export function openDemoSession(profile) {
  if (accountEmail(profile?.email)) sessionStorage.setItem(SESSION_KEY,accountEmail(profile.email));
}
export function closeDemoSession() {
  sessionStorage.removeItem(SESSION_KEY);
}
export function loadDemoSession() {
  try {
    const profile = loadStoredProfile();
    return profile && accountEmail(profile.email) && sessionStorage.getItem(SESSION_KEY) === accountEmail(profile.email) ? profile : null;
  } catch { return null; }
}
export function readDemoOrders(profile) {
  if (!profile?.email) return [];
  try {
    const orders = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
    return Array.isArray(orders) ? orders.filter(order => order.owner === accountEmail(profile.email)) : [];
  } catch { return []; }
}
export function saveDemoOrder(order, profile) {
  if (!profile?.email) return;
  let orders = [];
  try {
    const stored = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
    if (Array.isArray(stored)) orders = stored;
  } catch {}
  localStorage.setItem(ORDERS_KEY, JSON.stringify([{...order,owner:accountEmail(profile.email)},...orders]));
}
export function profileAddresses(profile) {
  return Array.isArray(profile?.addresses) ? profile.addresses : [];
}
