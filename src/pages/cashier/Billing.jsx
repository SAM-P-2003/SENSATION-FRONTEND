import React, { useState, useEffect, useRef, useCallback } from 'react';
import { money, id, short, label, tableName } from '../../utils/format.js';
export function Billing({ data, online, busy, action, tell }) {
    const [selected, setSelected] = useState(''), [approval, setApproval] = useState(''), [method, setMethod] = useState('UPI'), [receipt, setReceipt] = useState(null);
    const bookings = [...new Set((data.floor || []).map(t => t.bookingId).filter(Boolean))], orders = (data.orders || []).filter(o => o.bookingId === selected && o.status !== 'CANCELLED'), gross = orders.reduce((n, o) => n + o.items.reduce((a, i) => a + i.quantity * i.price, 0), 0), table = data.floor?.find(t => t.bookingId === selected);
    return <div className="billing">
    <section className="card">
    <h2>Active tables</h2>
        {bookings.map(b => <button className={'booking ' + (selected === b ? 'selected' : 'quiet')} key={b} onClick={() => {
                setSelected(b);
                setApproval('');
                setReceipt(null);
            }}>
        {tableName(data.floor, b)}
        <small>
        {label(data.floor.find(t => t.bookingId === b)?.state)}
        </small>
        </button>)}
    </section>
    <section className="card">
    <h2>
    {selected ? tableName(data.floor, selected) : 'Select a table'}
    </h2>
        {orders.map(o => <div key={id(o)}>
        <h3>#{short(id(o))} · {label(o.status)}
        </h3>
            {o.items.map((i, j) => <div className="row line" key={j}>
            <span>{i.quantity} × {i.name}
            </span>
            <b>
            {money(i.price * i.quantity)}
            </b>
            </div>)}
        </div>)}
    <h2>Running total {money(gross)}
    </h2>
        {selected && <><button disabled={!online || busy || !gross || table?.state === 'PAID_AWAITING_RELEASE'} className="quiet" onClick={async () => {
                const amount = prompt('Discount amount in rupees'), reason = amount && prompt('Reason');
                if (reason && Number(amount) > 0) {
                    const v = await action('/requests', {
                        kind: 'DISCOUNT',
                        bookingId: selected,
                        amount: Math.round(Number(amount) * 100),
                        reason
                    });
                    if (v) {
                        setApproval(id(v));
                        tell('Approval requested. Wait for Admin before payment.');
                    }
                }
            }}>Request discount</button><label>Approved discount request ID (optional)<input value={approval} onChange={e => setApproval(e.target.value)}/>
        </label><label>Payment method<select value={method} onChange={e => setMethod(e.target.value)}>
            {['UPI', 'CASH', 'CARD'].map(x => <option key={x}>
            {x}
            </option>)}
        </select>
        </label><button disabled={!online || busy || table?.state !== 'BILL_REQUESTED' || !orders.length || orders.some(o => o.status !== 'SERVED')} onClick={async () => {
                if (confirm('Confirm payment received?')) {
                    const v = await action(`/bookings/${selected}/pay`, { method, ...(approval ? { discountRequestId: approval } : {}) });
                    if (v) {
                        setReceipt(v);
                        tell('Payment recorded. Waiter must release table.');
                    }
                }
            }}>Confirm payment</button></>}
        {receipt && <div className="receipt">
        <h2>Payment recorded</h2>
        <p>Bill {short(id(receipt))}
        </p>
        <p>Gross {money(receipt.gross)} · Discount {money(receipt.discount)}
        </p>
        <h3>Paid {money(receipt.net)}
        </h3>
        <button onClick={() => window.print()}>Print receipt</button>
        </div>}
    </section>
    </div>;
}
