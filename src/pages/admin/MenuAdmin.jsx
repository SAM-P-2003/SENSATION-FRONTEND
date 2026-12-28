import React, { useState, useEffect, useRef, useCallback } from 'react';
import {DishSearch,dishMatches} from '../../components/DishSearch.jsx';
import { Form } from '../../components/Form.jsx';
import { Field } from '../../components/Field.jsx';
import { money, id, label } from '../../utils/format.js';
export function MenuAdmin({ data, action, online, busy, role }) {
    const [edit, setEdit] = useState(null);
    const [search,setSearch]=useState(''),[selected,setSelected]=useState(null);
    const admin=role==='ADMIN';const disabled = !online || busy;
    return <><DishSearch dishes={data.dishes||[]} query={search} onQuery={v=>{setSearch(v);setSelected(null);}} onSelect={d=>{setSearch(d.name);setSelected(id(d));}}/>{admin&&<div className="grid">
    <Form title="Add category" busy={disabled} onSubmit={async (v, f) => {
            if (await action('/categories', { name: v.name,nameKn:v.nameKn,kitchenSection:v.kitchenSection, displayOrder: Number(v.displayOrder) }))
                f.reset();
        }}>
    <Field name="name" title="Category name"/><label>Kannada category name<input name="nameKn"/></label><label>Kitchen section<select name="kitchenSection">{["STARTERS","SOUPS","MAIN COURSE","BREADS","RICE & NOODLES","OTHER"].map(x=><option key={x}>{x}</option>)}</select></label>
    <Field name="displayOrder" title="Display order" type="number" min="0" defaultValue="0"/>
    </Form>
    <Form key={edit?._id || 'new'} title={edit ? 'Edit dish' : 'Add dish'} busy={disabled} onSubmit={async (v, f) => {
            const payload = {
                name: v.name,nameKn:v.nameKn,
                categoryId: v.categoryId,
                price: Math.round(Number(v.price) * 100)
            };
            if (await action('/dishes' + (edit ? '/' + id(edit) : ''), payload, edit ? 'PATCH' : 'POST')) {
                setEdit(null);
                f.reset();
            }
        }}>
    <Field name="name" title="Dish name" defaultValue={edit?.name}/><label>Kannada name<input name="nameKn" defaultValue={edit?.nameKn||''}/></label>
    <label>Category<select name="categoryId" required defaultValue={edit?.categoryId || ''}>
    <option value="">Select category</option>
        {(data.categories || []).map(c => <option key={id(c)} value={id(c)}>
        {c.name}
        </option>)}
    </select>
    </label>
    <Field name="price" title="Price (₹)" type="number" min="0" step="0.01" defaultValue={edit?.price!=null ? edit.price / 100 : undefined}/>
        {edit && <button type="button" className="quiet" onClick={() => {
                setEdit(null);
            }}>Cancel edit</button>}
    </Form>
    </div>}{(data.categories || []).filter(c=>(data.dishes||[]).some(d=>d.categoryId===id(c)&&(!selected||id(d)===selected)&&dishMatches(d,search))||!search).map(c => <section key={id(c)}>
        <div className="row">
        <h2>{c.name} {!c.active ? '(Disabled)' : ''}
        </h2>
        {admin&&<div className="actions"><select aria-label="Kitchen section" value={c.kitchenSection||"OTHER"} disabled={disabled} onChange={e=>action(`/categories/${id(c)}`,{kitchenSection:e.target.value},"PATCH")}>{["STARTERS","SOUPS","MAIN COURSE","BREADS","RICE & NOODLES","OTHER"].map(x=><option key={x}>{x}</option>)}</select>
        <button className="quiet" disabled={disabled} onClick={() => {
                const name = prompt('Category name', c.name);
                if (name)
                    action(`/categories/${id(c)}`, { name }, 'PATCH');
            }}>Rename</button>
        <button className="quiet" disabled={disabled} onClick={() => action(`/categories/${id(c)}`, { active: !c.active }, 'PATCH')}>
        {c.active ? 'Remove from menu' : 'Restore to menu'}
        </button>
        </div>}
        </div>
        <div className="grid">
            {(data.dishes || []).filter(d => d.categoryId === id(c)&&(!selected||id(d)===selected)&&dishMatches(d,search)).map(d => <article className="card" key={id(d)}>
            <b>
            {d.name}
            </b>
            <p>{d.price==null?'Price pending':money(d.price)} · {d.active ? 'Enabled' : 'Disabled'}
            </p>
            {d.seedNote&&<small>{d.seedNote}</small>}
            {admin&&<div className="actions">
            <button className="quiet" onClick={() => {
                    setEdit(d);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }}>Edit</button>
            <button className="quiet" disabled={disabled||(!d.active&&d.price==null)} onClick={() => action(`/dishes/${id(d)}`, { active: !d.active }, 'PATCH')}>
            {d.active ? 'Remove from menu' : 'Restore to menu'}
            </button>
            </div>}
            </article>)}
        </div>
        </section>)}</>;
}
