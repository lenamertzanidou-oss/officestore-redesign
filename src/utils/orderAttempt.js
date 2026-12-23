// Store only a request digest and random key, never contact/address data.
const inMemory = new Map();
export async function orderAttempt(payload, storage = globalThis.sessionStorage, crypto = globalThis.crypto) {
  const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)))), b=>b.toString(16).padStart(2,'0')).join('');
  const storageKey='os-order-attempt:'+fingerprint;
  let key=inMemory.get(storageKey);
  try{key=storage.getItem(storageKey)||key;}catch{}
  if(!key){key=crypto.randomUUID();try{storage.setItem(storageKey,key);}catch{}}
  inMemory.set(storageKey,key);
  return {body:{...payload,idempotencyKey:key},complete:()=>{inMemory.delete(storageKey);try{storage.removeItem(storageKey);}catch{}}};
}
