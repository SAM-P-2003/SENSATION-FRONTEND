import { openDB } from 'idb';
const db = openDB('sensation-local', 1, { upgrade(d) {
        d.createObjectStore('cache');
        d.createObjectStore('queue', { keyPath: 'key' });
    } });
export async function cacheGet(key) {
    return (await db).get('cache', key);
}
export async function cachePut(key, value) {
    return (await db).put('cache', value, key);
}
export async function queueGet(user) {
    return (await (await db).getAll('queue')).filter(x => x.user === user).sort((a, b) => a.created - b.created);
}
export async function queuePut(row) {
    return (await db).put('queue', row);
}
export async function queueDelete(key) {
    return (await db).delete('queue', key);
}
export function newKey() {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
}
