import React,{useState,useId} from 'react';
import {money,id} from '../utils/format.js';
export function dishMatches(d,q){const t=q.trim().toLocaleLowerCase();return [d.name,d.nameKn].some(n=>String(n||'').toLocaleLowerCase().includes(t));}
export function DishSearch({dishes,query,onQuery,onSelect,lang='en',availableOnly=false}){
 const uid=useId(),[open,setOpen]=useState(false);
 const rank=d=>{const q=query.trim().toLocaleLowerCase(),names=[d.name,d.nameKn].map(v=>String(v||'').toLocaleLowerCase());return names.includes(q)?0:names.some(n=>n.startsWith(q))?1:2;};
 const found=query.trim()?dishes.filter(d=>dishMatches(d,query)).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name)).slice(0,30):[];
 return <div className="dish-search"><div className="row"><input className="search" aria-label="Search dishes" role="combobox" aria-expanded={open&&!!found.length} aria-controls={uid} placeholder={lang==='kn'?'ಖಾದ್ಯ ಹುಡುಕಿ…':'Search dishes…'} value={query} onFocus={()=>setOpen(true)} onChange={e=>{onQuery(e.target.value);setOpen(true);}} onKeyDown={e=>{if(e.key==='Escape')setOpen(false);if(e.key==='Enter'&&found.length===1&&(!availableOnly||found[0].available)){e.preventDefault();onSelect(found[0]);setOpen(false);}}}/>{query&&<button type="button" className="quiet" onClick={()=>{onQuery('');setOpen(false);}}>Clear</button>}</div>
 {open&&query.trim()&&<div id={uid} className="search-results" role="listbox">{found.length?found.map(d=><button role="option" aria-selected={false} type="button" key={id(d)} disabled={availableOnly&&!d.available} onClick={()=>{onSelect(d);setOpen(false);}}><span>{lang==='kn'?d.nameKn||d.name:d.name}</span><small>{d.price==null?'Price pending':money(d.price)}{d.available===false?' · Unavailable':''}</small></button>):<p>No matching dishes</p>}</div>}</div>;
}
