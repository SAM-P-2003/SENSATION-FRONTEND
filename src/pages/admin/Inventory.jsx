import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Form } from '../../components/Form.jsx';
import { Field } from '../../components/Field.jsx';
import { id } from '../../utils/format.js';
export function Inventory({ data, online, busy, action }) {
    return <><Form title="Add ingredient" busy={!online || busy} onSubmit={async (v, f) => {
            if (await action('/ingredients', v))
                f.reset();
        }}>
    <Field name="name"/>
    <Field name="unit" title="Unit (g, ml, pcs)"/>
    <label>Minimum stock<input name="minimum" type="number" min="0" defaultValue="0" required/></label>
    </Form><div className="grid">
        {(data.ingredients || []).map(i => <article className="card" key={id(i)}>
        <h3>
        {i.name}
        </h3>
        <p>Stock {i.stock} {i.unit} · Reserved {i.reserved}
        </p>
        <b>Available {i.stock - i.reserved} {i.unit}
        </b>
        <p>Alert threshold: {i.minimum||0} {i.unit}</p><button disabled={!online||busy} onClick={()=>{const v=prompt('Minimum stock',String(i.minimum||0));if(v!==null&&Number(v)>=0)action(`/ingredients/${id(i)}`,{minimum:Number(v)},'PATCH');}}>Set threshold</button>
        <button disabled={!online || busy} onClick={() => {
                const quantity = Number(prompt('Quantity to purchase (whole units)')), amount = Number(prompt('Purchase cost in ₹'));
                if (quantity > 0 && amount >= 0)
                    action(`/ingredients/${id(i)}/restock`, { quantity, amount: Math.round(amount * 100) });
            }}>Restock</button>
        </article>)}
    </div></>;
}
