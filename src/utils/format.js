const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const money = n => inr.format((Number(n) || 0) / 100);
export const date = v => v ? new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
export const id = x => x?._id || x?.id;
export const short = x => String(x || '').slice(-8).toUpperCase();
export const label = s => String(s || '').replaceAll('_', ' ');
export const tableName = (floor, b) => floor?.filter(t => t.bookingId === b).map(t => t.code).join(' + ') || `Booking ${short(b)}`;
