import React, { useState } from 'react';
import { money, id, tableName } from '../utils/format.js';

// CANCELLATION REASONS

const reasons = {
    UNAVAILABLE: ['Dish unavailable', 'ಖಾದ್ಯ ಲಭ್ಯವಿಲ್ಲ'],
    DECLINED: ['Customer declined', 'ಗ್ರಾಹಕರು ನಿರಾಕರಿಸಿದ್ದಾರೆ'],
    INCORRECT: ['Incorrect order', 'ತಪ್ಪಾದ ಆರ್ಡರ್'],
    CHANGED_MIND: ['Customer changed their mind', 'ಗ್ರಾಹಕರು ನಿರ್ಧಾರ ಬದಲಿಸಿದ್ದಾರೆ'],
    DELAY: ['Preparation taking too long', 'ತಯಾರಿಸಲು ಹೆಚ್ಚು ಸಮಯ'],
    QUALITY: ['Quality issue', 'ಗುಣಮಟ್ಟದ ಸಮಸ್ಯೆ'],
    DUPLICATE: ['Duplicate order', 'ನಕಲಿ ಆರ್ಡರ್'],
    OTHER: ['Others', 'ಇತರೆ']
};

export function Ticket({
    o,
    data,
    role,
    online,
    busy,
    action,
    openBooking,
    lang = 'en',
    workspace = false
}) {
    const [cancel, setCancel] = useState(null);
    const [reason, setReason] = useState('UNAVAILABLE');
    const [detail, setDetail] = useState('');
    const [qty, setQty] = useState(1);

    // CALCULATE OUTSTANDING QUANTITY

    const pendingOf = i => Math.max(
        0,
        i.quantity -
        (i.servedQuantity || 0) -
        (i.cancelledQuantity || 0)
    );

    // WHOLE ORDER CANCELLATION ELIGIBILITY

    const canCancelWhole =
        o.items.some(i => pendingOf(i) > 0) &&
        o.items.every(i => !(i.servedQuantity || 0));

    // USE LATEST SERVER STATE

    const selectedLine =
        cancel && !cancel.whole
            ? o.items.find(i => id(i) === id(cancel))
            : null;

    const maxCancel = selectedLine
        ? pendingOf(selectedLine)
        : 0;

    // LANGUAGE HELPER

    const t = (e, k) => lang === 'kn' ? k : e;

    // WAITER ACTION ELIGIBILITY

    const active =
        !['PAID', 'CANCELLED'].includes(o.status) &&
        role === 'WAITER';

    // PENDING CANCELLATION REQUESTS

    const pendingApproval = (data.requests || []).some(
        r =>
            r.orderId === id(o) &&
            r.status === 'PENDING' &&
            ['CANCEL', 'CANCEL_DISH'].includes(r.kind)
    );

    return (
        <article className="ticket card">

            {/* ORDER HEADER */}

            <div className="row">
                {active && !workspace ? (
                    <button
                        className="quiet"
                        onClick={() => openBooking(o.bookingId)}
                    >
                        {o.tableCodes?.join(', ') ||
                            tableName(data.floor, o.bookingId)}
                    </button>
                ) : (
                    <b>
                        {o.tableCodes?.join(', ') ||
                            tableName(data.floor, o.bookingId)}
                    </b>
                )}

                <span className="pill">
                    {o.status}
                </span>
            </div>

            {/* PENDING APPROVAL WARNING */}

            {pendingApproval && (
                <p className="warning">
                    {t(
                        'Cancellation pending',
                        'ರದ್ದತಿ ಬಾಕಿ'
                    )}
                </p>
            )}

            {/* OPEN EXISTING ORDER */}

            {active && !workspace && (
                <button
                    onClick={() => openBooking(o.bookingId)}
                >
                    {t(
                        'Open order / Add items',
                        'ಆರ್ಡರ್ ತೆರೆಯಿರಿ / ಸೇರಿಸಿ'
                    )}
                </button>
            )}

            {/* INDIVIDUAL DISHES */}

            {o.items.map(i => {
                const pending =
                    i.quantity -
                    (i.servedQuantity || 0) -
                    (i.cancelledQuantity || 0);

                const cancelled =
                    i.quantity === (i.cancelledQuantity || 0);

                return (
                    <div
                        key={id(i)}
                        className={
                            'ticket-line' +
                            (cancelled ? ' cancelled-line' : '')
                        }
                    >

                        {/* DISH NAME */}

                        <b>
                            {i.quantity} × {
                                lang === 'kn'
                                    ? i.nameKn || i.name
                                    : i.name
                            }
                        </b>

                        {/* BILLABLE AMOUNT */}

                        <span>
                            {money(
                                i.price *
                                (
                                    i.quantity -
                                    (i.cancelledQuantity || 0)
                                )
                            )}
                        </span>

                        {/* DISH STATUS */}

                        {cancelled ? (
                            <small className="settled-note">
                                {t(
                                    'Cancelled — no serving required',
                                    'ರದ್ದು — ನೀಡುವ ಅಗತ್ಯವಿಲ್ಲ'
                                )}
                            </small>
                        ) : (
                            <small>
                                {t('Served', 'ನೀಡಲಾಗಿದೆ')}:
                                {' '}{i.servedQuantity || 0}
                                {' · '}
                                {t('Cancelled', 'ರದ್ದು')}:
                                {' '}{i.cancelledQuantity || 0}
                                {' · '}
                                {t('Pending', 'ಬಾಕಿ')}:
                                {' '}{pending}
                            </small>
                        )}

                        {/* COOKING INSTRUCTIONS */}

                        {i.instructions && (
                            <small>{i.instructions}</small>
                        )}

                        {/* DISH ACTIONS */}

                        {active && pending > 0 && (
                            <div className="actions">

                                {/* SERVE ONE PORTION */}

                                <button
                                    disabled={
                                        !online ||
                                        busy ||
                                        pendingApproval
                                    }
                                    onClick={() =>
                                        action(
                                            `/orders/${id(o)}/lines/${id(i)}/serve`,
                                            {
                                                servedQuantity:
                                                    (i.servedQuantity || 0) + 1
                                            }
                                        )
                                    }
                                >
                                    {t('Serve 1', '1 ನೀಡಲಾಗಿದೆ')}
                                </button>

                                {/* SERVE ALL REMAINING */}

                                {pending > 1 && (
                                    <button
                                        disabled={
                                            !online ||
                                            busy ||
                                            pendingApproval
                                        }
                                        onClick={() =>
                                            action(
                                                `/orders/${id(o)}/lines/${id(i)}/serve`,
                                                {
                                                    servedQuantity:
                                                        (i.servedQuantity || 0) +
                                                        pending
                                                }
                                            )
                                        }
                                    >
                                        {t(
                                            'Serve all',
                                            'ಎಲ್ಲಾ ನೀಡಲಾಗಿದೆ'
                                        )}
                                    </button>
                                )}

                                {/* CANCEL UNSERVED PORTIONS */}

                                <button
                                    className="quiet"
                                    disabled={
                                        !online ||
                                        busy ||
                                        pendingApproval
                                    }
                                    onClick={() => {
                                        setCancel(i);
                                        setQty(1);
                                    }}
                                >
                                    {t(
                                        'Cancel dish',
                                        'ಖಾದ್ಯ ರದ್ದು'
                                    )}
                                </button>

                            </div>
                        )}

                    </div>
                );
            })}

            {/* WHOLE ORDER CANCELLATION */}

            {active && canCancelWhole && (
                <button
                    className="quiet"
                    disabled={
                        !online ||
                        busy ||
                        pendingApproval
                    }
                    onClick={() =>
                        setCancel({ whole: true })
                    }
                >
                    {t(
                        'Request cancellation',
                        'ರದ್ದತಿ ವಿನಂತಿ'
                    )}
                </button>
            )}
                      {/* CANCELLATION REQUEST FORM */}

            {cancel && (
                <form
                    className="form card"
                    onSubmit={async e => {
                        e.preventDefault();

                        // REVALIDATE CURRENT STATE

                        if (
                            !active ||
                            !online ||
                            busy ||
                            pendingApproval ||
                            (
                                cancel.whole
                                    ? !canCancelWhole
                                    : !Number.isSafeInteger(Number(qty)) ||
                                      Number(qty) < 1 ||
                                      Number(qty) > maxCancel
                            )
                        ) {
                            return;
                        }

                        const result = await action(
                            '/requests',
                            {
                                kind: cancel.whole
                                    ? 'CANCEL'
                                    : 'CANCEL_DISH',

                                bookingId: o.bookingId,

                                orderId: id(o),

                                lineId: cancel.whole
                                    ? undefined
                                    : id(cancel),

                                quantity: cancel.whole
                                    ? undefined
                                    : Number(qty),

                                reasonCode: reason,

                                reason: detail
                            }
                        );

                        if (result) {
                            setCancel(null);
                        }
                    }}
                >

                    {/* CANCELLATION QUANTITY */}

                    {!cancel.whole && (
                        <label>
                            {t('Quantity', 'ಪ್ರಮಾಣ')}

                            <input
                                type="number"
                                min="1"
                                max={maxCancel}
                                value={qty}
                                onChange={e =>
                                    setQty(e.target.value)
                                }
                                required
                            />
                        </label>
                    )}

                    {/* CANCELLATION REASON DROPDOWN */}

                    <select
                        value={reason}
                        onChange={e =>
                            setReason(e.target.value)
                        }
                    >
                        {Object.entries(reasons).map(
                            ([k, v]) => (
                                <option
                                    key={k}
                                    value={k}
                                >
                                    {v[lang === 'kn' ? 1 : 0]}
                                </option>
                            )
                        )}
                    </select>

                    {/* CUSTOM CANCELLATION REASON */}

                    {reason === 'OTHER' && (
                        <input
                            required
                            value={detail}
                            onChange={e =>
                                setDetail(e.target.value)
                            }
                            placeholder={
                                t('Reason', 'ಕಾರಣ')
                            }
                        />
                    )}

                    {/* SUBMIT CANCELLATION REQUEST */}

                    <button
                        disabled={
                            busy ||
                            !online ||
                            !active ||
                            pendingApproval ||
                            (
                                cancel.whole
                                    ? !canCancelWhole
                                    : !Number.isSafeInteger(Number(qty)) ||
                                      Number(qty) < 1 ||
                                      Number(qty) > maxCancel
                            )
                        }
                    >
                        {t(
                            'Send request',
                            'ವಿನಂತಿ ಕಳುಹಿಸಿ'
                        )}
                    </button>

                    {/* CLOSE CANCELLATION FORM */}

                    <button
                        type="button"
                        className="quiet"
                        onClick={() =>
                            setCancel(null)
                        }
                    >
                        {t('Back', 'ಹಿಂದೆ')}
                    </button>

                </form>
            )}

        </article>
    );
}
