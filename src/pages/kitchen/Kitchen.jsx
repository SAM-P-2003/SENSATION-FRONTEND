import React,{useEffect,useRef,useState} from 'react';
const labels={'STARTERS':'ಸ್ಟಾರ್ಟರ್ಸ್','SOUPS':'ಸೂಪ್','MAIN COURSE':'ಮುಖ್ಯ ಖಾದ್ಯಗಳು','BREADS':'ರೊಟ್ಟಿ','RICE & NOODLES':'ಅನ್ನ ಮತ್ತು ನೂಡಲ್ಸ್','OTHER':'ಇತರೆ'};
export function Kitchen({data,online,lang}) {
  const sections=data.kitchen?.sections||[];
  const previous=useRef(null), [delta,setDelta]=useState({});
  const t=(en,kn)=>lang==='kn'?kn:en;
  useEffect(()=>{
    if(!online||!data.kitchen){previous.current=null;setDelta({});return;}
    const current=Object.fromEntries(sections.flatMap(s=>s.items.map(i=>[i.key,i.pendingQuantity])));
    if(previous.current){
      const changes=Object.fromEntries(Object.entries(current).filter(([k,v])=>v>(previous.current[k]||0)).map(([k,v])=>[k,v-(previous.current[k]||0)]));
      if(Object.keys(changes).length)setDelta(changes);
      else {const before=previous.current;setDelta(old=>{const entries=Object.entries(old).filter(([k])=>current[k]===before[k]);return entries.length===Object.keys(old).length?old:Object.fromEntries(entries);});}
    }
    previous.current=current;
  },[data.kitchen,online]);
  useEffect(()=>{if(!Object.keys(delta).length)return;const timer=setTimeout(()=>setDelta({}),6000);return()=>clearTimeout(timer);},[delta]);
  const render=s=><section className={'kds-section '+(s.name==='STARTERS'?'kds-starters':'')} key={s.name}>
    <h2>{lang==='kn'?labels[s.name]||s.name:s.name}</h2>
    {s.items.map(i=><div className="kds-line" key={i.key}>
      <div className="kds-dish"><strong>{lang==='kn'?(i.nameKn||i.name):i.name}</strong>{i.instructions&&<small>{i.instructions}</small>}</div>
      <div className="kds-count"><b>{i.pendingQuantity}</b>{delta[i.key]>0&&<span className="kds-delta">+{delta[i.key]}</span>}</div>
    </div>)}
    {!s.items.length&&<p className="kds-empty">{t('No pending starters','ಬಾಕಿ ಸ್ಟಾರ್ಟರ್ಸ್ ಇಲ್ಲ')}</p>}
  </section>;
  const others=sections.filter(s=>s.name!=='STARTERS'&&s.items.length);
  if(!data.kitchen)return <div className="kds-wait" role="status">{online?t('Loading kitchen…','ಅಡುಗೆಮನೆ ಮಾಹಿತಿ ಬರುತ್ತಿದೆ…'):t('Connecting to kitchen…','ಅಡುಗೆಮನೆಗೆ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ…')}</div>;
  return <><div className={'kds-status '+(!online?'kds-offline':'')} role="status">{online?t('PORTIONS TO COLLECT','ತೆಗೆದುಕೊಳ್ಳಬೇಕಾದ ಖಾದ್ಯಗಳು'):t('CONNECTION LOST — DO NOT RELY ON THESE QUANTITIES','ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದೆ — ಈ ಸಂಖ್ಯೆಗಳು ಹಳೆಯದಾಗಿರಬಹುದು')}</div>
    <div className="kds-grid">{render(sections.find(s=>s.name==='STARTERS')||{name:'STARTERS',items:[]})}
      <div className="kds-other">{others.length?others.map(render):<p className="kds-empty kds-other-empty">{t('No other pending dishes','ಇತರೆ ಬಾಕಿ ಖಾದ್ಯಗಳಿಲ್ಲ')}</p>}</div>
    </div></>;
}
