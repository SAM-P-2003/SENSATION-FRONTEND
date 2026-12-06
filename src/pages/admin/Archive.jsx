import React, { useState } from 'react';
import { download } from '../../api.js';
import { verifyArchive } from '../../api/archive.js';
const dateString = d => d.toISOString().slice(0, 10);
function previousMonths(count) {
    const today = new Date(Date.now() + 19800000);
    const y = today.getUTCFullYear(), m = today.getUTCMonth();
    return [dateString(new Date(Date.UTC(y, m - count, 1))), dateString(new Date(Date.UTC(y, m, 0)))];
}
export function Archive({ call, token, online, refresh, setError, tell }) {
    const initial = previousMonths(1);
    const [from, setFrom] = useState(initial[0]), [to, setTo] = useState(initial[1]);
    const [ticket, setTicket] = useState(null), [verified, setVerified] = useState(false);
    const [file, setFile] = useState(null), [confirmation, setConfirmation] = useState('');
    const [busy, setBusy] = useState(false), [deleted, setDeleted] = useState(null);
    const reset = () => { setTicket(null); setVerified(false); setFile(null); setConfirmation(''); setDeleted(null); };
    function preset(months) { const [a,b] = previousMonths(months); setFrom(a); setTo(b); reset(); }
    async function run(fn) {
        setBusy(true); setError('');
        try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
    }
    const locked = !online || busy;
    return <section className="archive-page">
        <div className="card"><h2>Data archival & cleanup</h2><p>Free database space by backing up and removing completed history. This is permanent. Archived sales will no longer appear in live reports.</p><p className="muted">Dates use IST. Booking selection is based on table release date; all associated orders and bills are kept together. Expenses use their creation date. Current bookings, menu, crew, stock balances and security audit records are retained.</p>
        <div className="actions">{[1,3,6].map(n => <button key={n} disabled={busy} onClick={() => preset(n)}>Last {n === 1 ? 'month' : `${n} months`}</button>)}</div>
        <div className="actions"><label>From<input type="date" value={from} disabled={busy} onChange={e => {setFrom(e.target.value); reset();}}/></label><label>To<input type="date" value={to} disabled={busy} onChange={e => {setTo(e.target.value); reset();}}/></label><button disabled={locked || !from || !to || from > to} onClick={() => run(async () => {reset(); setTicket(await call('/admin/archives','POST',{from,to}));})}>Preview eligible history</button></div></div>
        {ticket && <><div className="card"><h3>1. Download backup</h3><p>{ticket.from} to {ticket.to} · {Math.ceil(ticket.bytes / 1024)} KiB JSON backup</p><div className="archive-counts">{Object.entries(ticket.counts).map(([k,v]) => <div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div><p>Skipped unsafe bookings: {ticket.skippedBookings}. Verification expires at {new Date(ticket.expiresAt).toLocaleString()}.</p><button disabled={locked} onClick={() => run(async () => {await download(`/admin/archives/${ticket.id}/download`, token, `Sensation_Archive_${ticket.from}_${ticket.to}_${ticket.id}.json`); tell('Save the backup, then select the saved file below.');})}>Download JSON backup</button><p className="muted">Excel and PDF business reports are available separately under Reports; they are not complete backups.</p></div>
        <div className="card"><h3>2. Verify downloaded file</h3><p>Select the actual saved JSON file. The server compares its SHA-256 checksum to the exact archive.</p><input key={ticket.id} type="file" accept=".json,application/json" disabled={locked} onChange={e => {setFile(e.target.files[0] || null);setVerified(false);setConfirmation('');}}/><button disabled={locked || !file} onClick={() => run(async () => {setVerified(false); await verifyArchive(ticket.id,file,token);setVerified(true);tell('Backup verified');})}>Verify saved backup</button>{verified && <p role="status">✓ Backup verified by server</p>}</div>
        <div className="card archive-danger"><h3>3. Permanently delete history</h3><p>Keep the backup in a safe location. Deletion is blocked if the archive changed or the verification expired.</p><label>Type DELETE HISTORY<input disabled={locked || !verified} value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><button className="danger" disabled={locked || !verified || confirmation !== 'DELETE HISTORY'} onClick={() => {if (!window.confirm('Permanently delete the verified historical records?')) return;run(async () => {const result = await call(`/admin/archives/${ticket.id}/purge`,'POST',{confirmation});reset();setDeleted(result.deleted);tell('History archived and deleted');await refresh();});}}>Delete verified history</button></div></>}
        {deleted && <div className="card" role="status"><h3>Cleanup complete</h3>{Object.entries(deleted).map(([k,v])=><p key={k}>{k}: {v} removed</p>)}</div>}
    </section>;
}
