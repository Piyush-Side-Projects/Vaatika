import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {empty,uid,today,recordCare,type Garden} from './model';
import './style.css';
import {Plants} from './Plants';
import {Planner} from './Planner';
const pages=['Overview','My Plants','Garden Zones','Care Calendar','Journal','Growth & Harvest','Inventory & Tools','Settings'];
function App(){
 const [g,S]=useState<Garden>(()=>{try{return JSON.parse(localStorage.getItem('vaatika')||'null')||empty}catch{return empty}});
 const [focus,F]=useState('');
 const [page,P]=useState('Overview'),[theme,T]=useState(localStorage.getItem('theme')||'system'),[selected,Q]=useState<string[]>([]),[error,E]=useState('');
 const save=(v:Garden)=>{localStorage.setItem('vaatika',JSON.stringify(v));S(v)};
 const submit=(fn:(f:FormData)=>void)=>(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();try{fn(new FormData(e.currentTarget));e.currentTarget.reset();E('')}catch(err){E(String(err))}};
 const val=(f:FormData,k:string)=>String(f.get(k)||'').trim();
 const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n);
 const careForm=<form onSubmit={submit(f=>{save(recordCare(g,selected,val(f,'activity'),val(f,'notes'),val(f,'product')||undefined,Number(f.get('dose'))));Q([])})}><h3>Record bulk care</h3>{g.plants.filter(p=>!p.archived).map(p=><label key={p.id}><input type="checkbox" checked={selected.includes(p.id)} onChange={e=>Q(e.target.checked?[...selected,p.id]:selected.filter(i=>i!==p.id))}/>{p.name}</label>)}<select name="activity">{['Water','Fertilize','Prune','Spray','Repot'].map(a=><option key={a}>{a}</option>)}</select><select name="product"><option value="">No product</option>{g.products.map(p=><option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select><input name="dose" type="number" min="0" step="any" placeholder="Quantity per plant"/><textarea name="notes" placeholder="Notes / dilution / method"/><button>Record care</button></form>;
 return <div className="shell" data-theme={theme}><aside><h1>Vaatika <small>GARDEN JOURNAL</small></h1>{pages.map(p=><button className={p===page?'active':''} key={p} onClick={()=>{P(p);F('');E('')}}>{p}</button>)}</aside><main><header><div><small>YOUR FAMILY GARDEN</small><h2>{page}</h2></div><select aria-label="Theme" value={theme} onChange={e=>{T(e.target.value);localStorage.setItem('theme',e.target.value)}}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></header><p className="notice">Development mode · data stays on this browser; family sync is not connected.</p>{error&&<p role="alert">{error}</p>}
 {page==='Overview'&&<><div className="metrics">{[['Total invested',money(g.expenses.reduce((s,e)=>s+e.amount,0))],['Plants',g.plants.filter(p=>!p.archived).length],['Zones',g.zones.length],['Care records',g.care.length]].map(([k,v])=><article key={k}><small>{k}</small><h2>{v}</h2></article>)}</div>{careForm}</>}
 {page==='Garden Zones'&&<Planner garden={g} save={save} openPlant={id=>{F(id);P('My Plants')}}/>}
 {page==='My Plants'&&<Plants garden={g} save={save} focus={focus}/>}
 {page==='Inventory & Tools'&&<><form onSubmit={submit(f=>save({...g,products:[...g.products,{id:uid(),name:val(f,'name'),quantity:Number(f.get('qty')),unit:val(f,'unit')}]}))}><h3>Add inventory</h3><input name="name" required placeholder="Product"/><input name="qty" required type="number" min="0" step="any" placeholder="Stock"/><select name="unit"><option>g</option><option>ml</option><option>kg</option><option>L</option><option>pieces</option></select><button>Add product</button></form>{g.products.map(p=><article key={p.id}>{p.name} · {p.quantity} {p.unit}</article>)}<form onSubmit={submit(f=>save({...g,expenses:[...g.expenses,{id:uid(),description:val(f,'description'),category:val(f,'category'),amount:Number(f.get('amount')),date:today()}]}))}><h3>Record expense</h3><input name="description" required placeholder="Purchase description"/><select name="category">{['Plants','Pots','Fertilizers','Soil','Equipment','Other'].map(c=><option key={c}>{c}</option>)}</select><input name="amount" required type="number" min=".01" step=".01" placeholder="Amount ₹"/><button>Save expense</button></form><article><h3>Total invested: {money(g.expenses.reduce((s,e)=>s+e.amount,0))}</h3>{g.expenses.map(e=><p key={e.id}>{e.date} · {e.category} · {e.description} · {money(e.amount)}</p>)}</article></>}
 {page==='Journal'&&<article>{g.care.length===0?'No care recorded':g.care.slice().reverse().map(c=><p key={c.id}>{c.date} · {g.plants.find(p=>p.id===c.plantId)?.name} · {c.activity} · {c.notes}</p>)}</article>}
 {page==='Care Calendar'&&<>{careForm}<article>Smart scheduling is not implemented yet.</article></>}
 {page==='Growth & Harvest'&&<article>Growth and harvest recording is not implemented yet.</article>}
 {page==='Settings'&&<article><h3>Garden data</h3><button onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(g,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='vaatika.json';a.click();URL.revokeObjectURL(url)}}>Export for ChatGPT</button><p>Family accounts and push notifications require cloud configuration.</p></article>}
 </main></div>
}
createRoot(document.getElementById('root')!).render(<App/>);