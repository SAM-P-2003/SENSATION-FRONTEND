import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Form } from '../../components/Form.jsx';
import { Field } from '../../components/Field.jsx';
import { label } from '../../utils/format.js';
export function Expenses({ online, busy, action, tell }) {
    return <Form title="Record expense" busy={!online || busy} onSubmit={async (v, f) => {
            if (await action('/expenses', { ...v, amount: Math.round(Number(v.amount) * 100) })) {
                f.reset();
                tell('Expense recorded');
            }
        }}>
    <label>Type<select name="kind">
    <option>EXPENSE</option>
    <option>PURCHASE</option>
    </select>
    </label>
    <Field name="description"/>
    <Field name="amount" title="Amount (₹)" type="number" min="0" step="0.01"/>
    </Form>;
}
