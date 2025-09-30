const store = new Map(); // key -> { value, exp }
export function putState(key, data, ttlSec=600){
  const exp = Date.now() + Math.max(60, ttlSec)*1000;
  store.set(key, { value:data, exp });
  return key;
}
export function getState(key){
  const item = store.get(key);
  if (!item) return null;
  if (Date.now() > item.exp){ store.delete(key); return null; }
  store.delete(key); // one‑time use
  return item.value;
}
