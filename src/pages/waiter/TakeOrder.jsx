import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { cacheGet, cachePut, queueGet, queuePut, newKey } from '../../api.js';
import { Floor } from '../../components/Floor.jsx';
import { Queue } from './Queue.jsx';
import { Kitchen } from '../kitchen/Kitchen.jsx';
import {DishSearch,dishMatches} from '../../components/DishSearch.jsx';
import {Ticket} from '../../components/Ticket.jsx';
import {BillView} from './Bill.jsx';
import { money, id, tableName } from '../../utils/format.js';
export function TakeOrder({ data, user, booking, back, online, busy, action, call, token, queue, setQueue, sync, setError, tell,lang,billSignal }) {
    const [billing,setBilling]=useState(false),[releasing,setReleasing]=useState(false);
    const releaseDialog=useRef(null);
    const [cart, setCart] = useState({}), [search, setSearch] = useState(''), [loaded, setLoaded] = useState(false), [sending, setSending] = useState(false);
    const key = `draft:${user.id}:${booking}`;
    useEffect(() => {
        cacheGet(key).then(v => {
            setCart(v || {});
            setLoaded(true);
        }).catch(e => setError(e.message));
    }, [key]);
    useEffect(() => {
        if (loaded)
            cachePut(key, cart).catch(e => setError(e.message));
    }, [cart, loaded, key]);
    const menu=data.menu||[],dishes=useMemo(()=>menu.flatMap(c=>c.dishes),[menu]),dishMap=useMemo(()=>new Map(dishes.map(d=>[d.id,d])),[dishes]);
    const items=Object.entries(cart).filter(([,v])=>v.quantity>0),invalid=items.some(([k])=>!dishMap.get(k)?.available),total=items.reduce((n,[k,v])=>n+(dishMap.get(k)?.price||0)*v.quantity,0),table=data.floor?.find(t=>t.bookingId===booking),open=table&&['BLOCKED','OCCUPIED','BILL_REQUESTED'].includes(table.state);
    const currentOrders=(data.orders||[]).filter(o=>o.bookingId===booking&&o.status!=='PAID');
    const currentLines=currentOrders.flatMap(o=>o.items);
    const chargeable=currentLines.some(i=>i.quantity>(i.cancelledQuantity||0));
    const outstanding=currentLines.some(i=>i.quantity-(i.cancelledQuantity||0)-(i.servedQuantity||0)>0);
    const approvalPending=(data.requests||[]).some(r=>r.bookingId===booking&&r.status==='PENDING');
    const discountPending=(data.requests||[]).some(r=>r.bookingId===booking&&r.status==='PENDING'&&r.kind==='DISCOUNT');
    const canAdd=open&&!approvalPending&&!busy&&!releasing;
    function change(d, delta) {
        setCart(c => ({ ...c, [d.id]: { quantity: Math.max(0, (c[d.id]?.quantity || 0) + delta), instructions: c[d.id]?.instructions || '' } }));
    }
    async function place() {
        if (sending || invalid || !items.length || !canAdd)
            return;
        setSending(true);
        try {
            const orderKey = newKey(), payload = {
                bookingId: booking,
                key: orderKey,
                items: items.map(([dishId, v]) => ({ dishId, ...v }))
            };
            await queuePut({
                key: orderKey,
                user: user.id,
                payload,
                state: 'pending',
                created: Date.now()
            });
            await cachePut(key, {});
            setCart({});
            setQueue(await queueGet(user.id));
            tell('Order saved locally; awaiting server confirmation');
            await sync();
        }
        catch (e) {
            setError(e.message);
        }
        finally {
            setSending(false);
        }
    }
    const releaseAllowed=online&&!busy&&!releasing&&!queue.some(x=>x.payload.bookingId===booking)&&!items.length&&!chargeable&&!approvalPending&&open;
    const requestSignal=(data.requests||[]).filter(r=>r.bookingId===booking&&r.kind==='DISCOUNT').map(r=>id(r)+':'+r.status+':'+r.amount).join('|');
    if(billing)return <BillView booking={booking} back={()=>setBilling(false)} done={back} call={call} token={token} online={online} busy={busy} action={action} tell={tell} requestSignal={requestSignal} billSignal={billSignal} lang={lang}/>;
    return <><div className="row">
    <button className="quiet" onClick={back}>← Floor</button>
    <h2>
    {tableName(data.floor, booking)}
    </h2>
    </div><div className="row actions">
    <button disabled={!online || busy || (!open&&table?.state!=='BILL_REQUESTED') || queue.some(x => x.payload.bookingId === booking) || items.length > 0 || !chargeable || outstanding || (approvalPending&&!discountPending)} onClick={async()=>{if(discountPending&&table?.state==='BILL_REQUESTED'){setBilling(true);return;}if(await action(`/bookings/${booking}/bill-request`,{}))setBilling(true);}}>{lang==='kn'?'ಬಿಲ್ ಪಡೆಯಿರಿ':'Get Bill'}</button>
    <button className="quiet" disabled={!releaseAllowed} onClick={()=>releaseDialog.current?.showModal()}>{lang==='kn'?'ಖಾಲಿ ಟೇಬಲ್ ಬಿಡುಗಡೆ':'Release empty table'}</button>
    <dialog ref={releaseDialog} className="confirmation-dialog" aria-labelledby="release-title" onCancel={e=>{if(releasing)e.preventDefault();}}>
        <h2 id="release-title">{lang==='kn'?'ಟೇಬಲ್ ಬಿಡುಗಡೆ ಮಾಡಬೇಕೇ?':'Release table?'}</h2>
        <p>{lang==='kn'?'ಅತಿಥಿಗಳು ಹೊರಟ ನಂತರ ಮಾತ್ರ ಬಿಡುಗಡೆ ಮಾಡಿ.':'Confirm the guests have left. This will release the booked table(s).'}</p>
        <div className="actions"><button disabled={releasing} onClick={()=>releaseDialog.current?.close()}>{lang==='kn'?'ರದ್ದು':'Cancel'}</button><button className="release-confirm" disabled={!releaseAllowed} onClick={async()=>{if(!releaseAllowed)return;setReleasing(true);try{if(await action(`/bookings/${booking}/release`,{})){releaseDialog.current?.close();back();}else releaseDialog.current?.close();}finally{setReleasing(false);}}}>{releasing?'Releasing…':lang==='kn'?'ಬಿಡುಗಡೆ':'Release'}</button></div>
    </dialog>
    </div>{approvalPending?<p className="warning">{lang==='kn'?'ಅನುಮೋದನೆ ಬಾಕಿ ಇದೆ.':'Waiting for approval.'}</p>:outstanding?<p className="settled-note">{lang==='kn'?'ಬಾಕಿ ಖಾದ್ಯಗಳನ್ನು ಪಡೆದುಕೊಳ್ಳಿ ಅಥವಾ ರದ್ದತಿ ಅನುಮೋದನೆ ಪಡೆಯಿರಿ.':'Collect remaining dishes or obtain cancellation approval before billing.'}</p>:null}{currentLines.length>0&&!chargeable&&!approvalPending&&<p className="settled-note">{lang==='kn'?'ಎಲ್ಲಾ ಖಾದ್ಯಗಳು ರದ್ದಾಗಿವೆ. ಹೊಸ ಖಾದ್ಯಗಳನ್ನು ಸೇರಿಸಿ ಅಥವಾ ಖಾಲಿ ಟೇಬಲ್ ಬಿಡುಗಡೆ ಮಾಡಿ.':'All dishes cancelled. Add new items or release the empty table. No payment needed.'}</p>}{currentOrders.map(o=><Ticket key={id(o)} o={o} data={data} role="WAITER" online={online} busy={busy} action={action} lang={lang} workspace/>)}<DishSearch dishes={dishes} query={search} onQuery={setSearch} lang={lang} availableOnly onSelect={d=>{if(d.available&&canAdd){change(d,1);setSearch(d.name);}}}/><div className="order-layout">
    <div>
        {menu.map(c => {
            const rows = c.dishes.filter(d => dishMatches(d,search));
            return rows.length ? <details key={id(c)} open={search ? true : undefined}>
            <summary>
            {lang==='kn'?c.nameKn||c.name:c.name}
            <small>{rows.filter(d => d.available).length}/{rows.length} available</small>
            </summary>
                {rows.map(d => <div key={d.id} className={'dish ' + (!d.available ? 'unavailable' : '')}>
                <div>
                <b>
                {lang==='kn'?d.nameKn||d.name:d.name}
                </b>
                <small>{money(d.price)} {!d.available ? ' · Unavailable' : ''}
                </small>
                </div>
                <div className="qty">
                <button disabled={!(cart[d.id]?.quantity)} onClick={() => change(d, -1)}>−</button>
                <b>
                {cart[d.id]?.quantity || 0}
                </b>
                <button disabled={!d.available || !canAdd} onClick={() => change(d, 1)}>+</button>
                </div>
                </div>)}
            </details> : null;
        })}
    </div>
    <div className="card cart">
    <h2>{lang==='kn'?'ಹೊಸ ಖಾದ್ಯಗಳು':'Add items'}</h2>
    {!items.length && <p>No dishes selected.</p>}
        {items.map(([k, v]) => {
            const d = dishMap.get(k);
            return <div key={k} className={'cart-line ' + (!d?.available ? 'unavailable' : '')}>
            <div className="row">
            <b>{v.quantity} × {d?.name || 'Removed dish'}
            </b>
            <button className="quiet" onClick={() => setCart(c => {
                    const copy = { ...c };
                    delete copy[k];
                    return copy;
                })}>Remove</button>
            </div>
            <input placeholder="Cooking instructions" value={v.instructions} onChange={e => setCart(c => ({ ...c, [k]: { ...v, instructions: e.target.value } }))}/>
            </div>;
        })}
    <h3>
    {money(total)}
    </h3>
    {invalid && <p className="error">Remove unavailable dishes before placing.</p>}
    <button disabled={!loaded || !canAdd || invalid || !items.length || sending} onClick={place}>
    {sending ? 'Saving…' : online ? 'Place order' : 'Queue order offline'}
    </button>
    <small>Kitchen receives orders only after server acceptance.</small>
    </div>
    </div></>;
}
