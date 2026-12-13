import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {empty,uid,today,recordCare,type Garden} from './model';
import './style.css';
import {Plants} from './Plants';
import {Planner} from './Planner';
import {Inventory} from './Inventory';
import {convert} from './inventory';
import {CareCalendar} from './CareCalendar';
import {GardenRecords} from './GardenRecords';
const pages=['Overview','My Plants','Garden Zones','Care Calendar','Journal','Growth & Harvest','Inventory & Tools','Settings'];
function App(){
 const [g,S]=useState<Garden>(()=>{try{return JSON.parse(localStorage.getItem('vaatika')||'null')||empty}catch{return empty}});
 const [focus,F]=useState('');
 const [activity,ACT]=useState('Water'),[product,PROD]=useState('');
 const [page,P]=useState('Overview'),[theme,T]=useState(localStorage.getItem('theme')||'system'),[selected,Q]=useState<string[]>([]),[error,E]=useState('');
 const save=(v:Garden)=>{localStorage.setItem('vaatika',JSON.stringify(v));S(v)};
 const submit=(fn:(f:FormData)=>void)=>(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();try{fn(new FormData(e.currentTarget));e.currentTarget.reset();E('')}catch(err){E(String(err))}};
 const val=(f:FormData,k:string)=>String(f.get(k)||'').trim();
 const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n);
 const careForm=<form onSubmit={submit(f=>{save(recordCare(g,selected,val(f,'activity'),val(f,'notes'),val(f,'product')||undefined,val(f,'product')?convert(Number(f.get('dose')),val(f,'doseUnit')||g.products.find(p=>p.id===val(f,'product'))!.unit,g.products.find(p=>p.id===val(f,'product'))!.unit):undefined));Q([]);ACT('Water');PROD('')})}><h3>Record bulk care</h3>{g.plants.filter(p=>!p.archived).map(p=><label key={p.id}><input type="checkbox" checked={selected.includes(p.id)} onChange={e=>Q(e.target.checked?[...selected,p.id]:selected.filter(i=>i!==p.id))}/>{p.name}</label>)}<select name="activity" value={activity} onChange={e=>ACT(e.target.value)}>{['Water','Fertilize','Prune','Spray','Repot'].map(a=><option key={a}>{a}</option>)}</select><select name="product" value={product} onChange={e=>PROD(e.target.value)}><option value="">No product</option>{g.products.map(p=><option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select><input name="dose" type="number" min="0" step="any" placeholder="Quantity per plant"/><select name="doseUnit"><option value="">Product stock unit</option>{["g","kg","ml","L","pieces"].map(u=><option key={u}>{u}</option>)}</select><textarea name="notes" placeholder="Notes / dilution / method"/><button>Record care</button></form>;
 return <div className="shell" data-theme={theme}><aside><h1>Vaatika <small>GARDEN JOURNAL</small></h1>{pages.map(p=><button className={p===page?'active':''} key={p} onClick={()=>{P(p);F('');E('')}}>{p}</button>)}</aside><main><header><div><small>YOUR FAMILY GARDEN</small><h2>{page}</h2></div><select aria-label="Theme" value={theme} onChange={e=>{T(e.target.value);localStorage.setItem('theme',e.target.value)}}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></header><p className="notice">Development mode · data stays on this browser; family sync is not connected.</p>{error&&<p role="alert">{error}</p>}
 {page==='Overview'&&<><div className="metrics">{[['Total invested',money(g.expenses.reduce((s,e)=>s+e.amount,0))],['Plants',g.plants.filter(p=>!p.archived).length],['Zones',g.zones.length],['Care records',g.care.length]].map(([k,v])=><article key={k}><small>{k}</small><h2>{v}</h2></article>)}</div>{careForm}</>}
 {page==='Garden Zones'&&<Planner garden={g} save={save} openPlant={id=>{F(id);P('My Plants')}}/>}
 {page==='My Plants'&&<Plants garden={g} save={save} focus={focus}/>}
 {page==='Inventory & Tools'&&<Inventory garden={g} save={save}/>}
 {page==='Journal'&&<><GardenRecords garden={g} save={save} journal/><article>{g.care.length===0?'No care recorded':g.care.slice().reverse().map(c=><p key={c.id}>{c.date} · {g.plants.find(p=>p.id===c.plantId)?.name} · {c.activity} · {c.notes}</p>)}</article></>}
 {page==='Care Calendar'&&<><CareCalendar garden={g} save={save} prepare={(ids,a,p)=>{Q(ids);ACT(a);PROD(p||'');document.getElementById('care-entry')?.scrollIntoView({behavior:'smooth'})}}/><div id="care-entry">{careForm}</div></>}
 {page==='Growth & Harvest'&&<GardenRecords garden={g} save={save}/>}
 {page==='Settings'&&<article><h3>Garden data</h3><button onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(g,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='vaatika.json';a.click();URL.revokeObjectURL(url)}}>Export for ChatGPT</button><p>Family accounts and push notifications require cloud configuration.</p></article>}
 </main></div>
}
createRoot(document.getElementById('root')!).render(<App/>);