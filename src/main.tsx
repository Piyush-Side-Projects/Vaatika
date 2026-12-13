import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { empty, uid, today, recordCare, type Garden } from './model';
import './style.css';
import { Plants } from './Plants';
import { Planner } from './Planner';
import { Inventory } from './Inventory';
import { convert } from './inventory';
import { CareCalendar } from './CareCalendar';
import { GardenRecords } from './GardenRecords';

const pages = ['Overview', 'My Plants', 'Garden Zones', 'Care Calendar', 'Journal', 'Growth & Harvest', 'Inventory & Tools', 'Settings'];
const navigationIcons: Record<string, string> = {
  Overview: 'M3 10.5 12 3l9 7.5M5 9v11h14V9M9 20v-6h6v6',
  'My Plants': 'M12 21c-5-2-8-6-8-11 5 0 9 2 10 7 1-4 3-7 7-9 1 7-3 12-9 13ZM12 21V12',
  'Garden Zones': 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  'Care Calendar': 'M5 4v3M19 4v3M4 8h16v12H4zM8 12h3M8 16h8',
  Journal: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4',
  'Growth & Harvest': 'M4 19h16M6 16l4-5 3 2 5-8M16 5h2v2',
  'Inventory & Tools': 'M4 7h16v13H4zM8 7V4h8v3M8 12h8M8 16h5',
  Settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM19 12l2-1-1-3-2 .3-1.4-1.4.3-2-3-1-1 2h-2l-1-2-3 1 .3 2L5.8 7.3 4 7 3 10l2 1v2l-2 1 1 3 2-.3 1.4 1.4-.3 2 3 1 1-2h2l1 2 3-1-.3-2 1.4-1.4 2 .3 1-3-2-1z',
};
function Icon({ path, className = '' }: { path: string; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

function App() {
  const [g, S] = useState<Garden>(() => { try { return JSON.parse(localStorage.getItem('vaatika') || 'null') || empty; } catch { return empty; } });
  const [focus, F] = useState('');
  const [gardenName, GN] = useState(localStorage.getItem('vaatika.gardenName') || 'Your family garden');
  const [notice, NT] = useState(localStorage.getItem('vaatika.notice') !== 'hidden');
  const [activity, ACT] = useState('Water'), [product, PROD] = useState('');
  const [page, P] = useState('Overview'), [theme, T] = useState(localStorage.getItem('theme') || 'system'), [selected, Q] = useState<string[]>([]), [error, E] = useState('');
  const [sidebarCollapsed, toggleSidebar] = useState(localStorage.getItem('vaatika.sidebarCollapsed') === 'true');
  const save = (v: Garden) => { localStorage.setItem('vaatika', JSON.stringify(v)); S(v); };
  const submit = (fn: (f: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); try { fn(new FormData(e.currentTarget)); e.currentTarget.reset(); E(''); } catch (err) { E(String(err)); } };
  const val = (f: FormData, k: string) => String(f.get(k) || '').trim();
  const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
  const careForm = <form onSubmit={submit(f => { save(recordCare(g, selected, val(f, 'activity'), val(f, 'notes'), val(f, 'product') || undefined, val(f, 'product') ? convert(Number(f.get('dose')), val(f, 'doseUnit') || g.products.find(p => p.id === val(f, 'product'))!.unit, g.products.find(p => p.id === val(f, 'product'))!.unit) : undefined)); Q([]); ACT('Water'); PROD(''); })}>
    <h3>Record bulk care</h3>
    <div className="bulk-plant-list">{g.plants.filter(p => !p.archived).map(p => <label key={p.id}><input type="checkbox" checked={selected.includes(p.id)} onChange={e => Q(e.target.checked ? [...selected, p.id] : selected.filter(i => i !== p.id))} />{p.name}</label>)}</div>
    <select name="activity" value={activity} onChange={e => ACT(e.target.value)}>{['Water', 'Fertilize', 'Prune', 'Spray', 'Repot'].map(a => <option key={a}>{a}</option>)}</select>
    <select name="product" value={product} onChange={e => PROD(e.target.value)}><option value="">No product</option>{g.products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select>
    <input name="dose" type="number" min="0" step="any" placeholder="Quantity per plant" />
    <select name="doseUnit"><option value="">Product stock unit</option>{['g', 'kg', 'ml', 'L', 'pieces'].map(u => <option key={u}>{u}</option>)}</select>
    <textarea name="notes" placeholder="Notes / dilution / method" /><button>Record care</button>
  </form>;

  const setSidebarCollapsed = (value: boolean) => {
    toggleSidebar(value);
    localStorage.setItem('vaatika.sidebarCollapsed', String(value));
  };

  return <div className={`shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}`} data-theme={theme}>
    <aside aria-label="Main navigation">
      <div className="brand-row">
        <div className="brand-mark" aria-hidden="true"><Icon path={navigationIcons['My Plants']} /></div>
        <h1><span>Vaatika</span><small>GARDEN JOURNAL</small></h1>
      </div>
      <nav className="side-nav">{pages.map((p, index) => <button className={p === page ? 'active' : ''} key={p} onClick={() => { P(p); F(''); E(''); }} aria-current={p === page ? 'page' : undefined} title={sidebarCollapsed ? p : undefined}>
        <Icon path={navigationIcons[p]} /><span className="nav-label">{p}</span>{index === 1 && g.plants.filter(plant => !plant.archived).length > 0 && <span className="nav-count">{g.plants.filter(plant => !plant.archived).length}</span>}
      </button>)}</nav>
      <div className="sidebar-footer"><span className="garden-avatar">✿</span><span className="garden-profile"><strong>{gardenName}</strong><small>Family garden</small></span></div>
    </aside>
    <main>
      <header className="topbar">
        <button className="sidebar-toggle" type="button" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!sidebarCollapsed} onClick={() => setSidebarCollapsed(!sidebarCollapsed)}><span aria-hidden="true">{sidebarCollapsed ? '☰' : '☰'}</span></button>
        <div className="page-heading"><small>{gardenName}</small><h2>{page}</h2></div>
        <button className="settings-shortcut" onClick={() => P('Settings')}><Icon path={navigationIcons.Settings} /><span>Settings</span></button>
      </header>
      <div className="page-content">
        {notice && <p className="notice"><span aria-hidden="true">✦</span> Development mode · data stays on this browser; family sync is not connected.</p>}
        {error && <p role="alert" className="error-message">{error}</p>}
        {page === 'Overview' && <><div className="welcome-panel"><div><p className="eyebrow">YOUR GARDEN, AT A GLANCE</p><h1>A little more green, every day.</h1><p>Keep your plants thriving with simple care notes and helpful reminders.</p></div><span className="welcome-sprout" aria-hidden="true">🌿</span></div><div className="metrics">{[['Total invested', money(g.expenses.reduce((s, e) => s + e.amount, 0)), '↗'], ['Plants', g.plants.filter(p => !p.archived).length, '♧'], ['Zones', g.zones.length, '⌂'], ['Care records', g.care.length, '◷']].map(([k, v, icon]) => <article key={String(k)} className="metric-card"><span className="metric-icon">{icon}</span><small>{k}</small><h2>{v}</h2></article>)}</div>{careForm}</>}
        {page === 'Garden Zones' && <Planner garden={g} save={save} openPlant={id => { F(id); P('My Plants'); }} />}
        {page === 'My Plants' && <Plants garden={g} save={save} focus={focus} />}
        {page === 'Inventory & Tools' && <Inventory garden={g} save={save} />}
        {page === 'Journal' && <><GardenRecords garden={g} save={save} journal /><article><h3>Recent care</h3>{g.care.length === 0 ? <p>No care recorded yet. Your notes will appear here.</p> : g.care.slice().reverse().map(c => <p key={c.id}>{c.date} · {g.plants.find(p => p.id === c.plantId)?.name} · {c.activity} · {c.notes}</p>)}</article></>}
        {page === 'Care Calendar' && <><CareCalendar garden={g} save={save} prepare={(ids, a, p) => { Q(ids); ACT(a); PROD(p || ''); document.getElementById('care-entry')?.scrollIntoView({ behavior: 'smooth' }); }} /><div id="care-entry">{careForm}</div></>}
        {page === 'Growth & Harvest' && <GardenRecords garden={g} save={save} />}
        {page === 'Settings' && <><article><h3>Appearance</h3><p>Choose the theme for this device.</p><div className="plant-toolbar">{['light', 'dark', 'system'].map(t => <button key={t} aria-pressed={theme === t} onClick={() => { T(t); localStorage.setItem('theme', t); }}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div></article><form onSubmit={submit(f => { const name = val(f, 'gardenName'); if (!name) throw Error('Enter a garden name'); GN(name); localStorage.setItem('vaatika.gardenName', name); })}><h3>Garden preferences</h3><label>Garden name<input name="gardenName" defaultValue={gardenName} required maxLength={80} /></label><button>Save preferences</button></form><article><h3>Display preferences</h3><label><input type="checkbox" checked={notice} onChange={e => { NT(e.target.checked); localStorage.setItem('vaatika.notice', e.target.checked ? 'shown' : 'hidden'); }} />Show development notice</label><p>Units: metric · Currency: INR · Time zone: Asia/Kolkata</p></article><article><h3>Garden data</h3><button onClick={() => { const url = URL.createObjectURL(new Blob([JSON.stringify(g, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'vaatika.json'; a.click(); URL.revokeObjectURL(url); }}>Export for ChatGPT</button><p>Family accounts and push notifications require cloud configuration.</p></article></>}
      </div>
    </main>
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
