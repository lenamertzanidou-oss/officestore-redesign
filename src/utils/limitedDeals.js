import {hasProductDiscount} from './catalogApi.js';

export function activeLimitedDeals(products,now){
  return products.filter(p=>hasProductDiscount(p)&&(!p.limitedDealEndsAt||Date.parse(p.limitedDealEndsAt)>now));
}
export function dealCountdown(endsAt,now){
  if(!endsAt||!Number.isFinite(Date.parse(endsAt)))return null;
  const seconds=Math.max(0,Math.ceil((Date.parse(endsAt)-now)/1000));
  return [Math.floor(seconds/86400),Math.floor(seconds%86400/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0'));
}
// Admin input is always Armenia time, not the browser's local timezone.
export function toYerevanInput(iso){
  if(!iso||!Number.isFinite(Date.parse(iso)))return '';
  const fields=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Yerevan',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  const parts=Object.fromEntries(fields.map(({type,value})=>[type,value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
export function fromYerevanInput(value){
  if(!value)return null;
  // Armenia uses UTC+04:00 for current and future offers.
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new Error('Invalid offer deadline.');
  const date=new Date(value+'+04:00');
  if(!Number.isFinite(date.getTime())||toYerevanInput(date.toISOString())!==value)throw new Error('Invalid offer deadline.');
  return date.toISOString();
}
