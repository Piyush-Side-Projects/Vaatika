import { useMemo, useState } from 'react';
import { type Garden, type Plant, uid, today } from './model';
import { parseProfile, speciesPresets, stages } from './plant-profile';

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const index = text.toLocaleLowerCase().indexOf(query.trim().toLocaleLowerCase());
  if (index < 0) return <>{text}</>;
  return <>{text.slice(0, index)}<mark>{text.slice(index, index + query.trim().length)}</mark>{text.slice(index + query.trim().length)}</>;
}

export function Plants({ garden: g, save, focus }: { garden: Garden; save: (g: Garden) => void; focus?: string }) {
  const [query, Q] = useState(focus ? g.plants.find(p => p.id === focus)?.name || '' : ''), [zone, Z] = useState(''), [archived, A] = useState(false), [editing, E] = useState<Plant | null>(null), [adding, B] = useState(false), [error, X] = useState('');
  const [searchOpen, setSearchOpen] = useState(false), [activeSuggestion, setActiveSuggestion] = useState(0);
  const update = (p: Plant) => save({ ...g, plants: g.plants.map(x => x.id === p.id ? p : x) });
  const photo = async (p: Plant, file?: File) => {
    if (!file) return;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 500000) throw Error('Choose a JPEG, PNG or WebP image under 500 KB');
      const url = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
      update({ ...p, photos: [...(p.photos || []), { date: today(), url }] }); X('');
    } catch (e) { X(String(e)); }
  };
  const suggestions = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return [];
    const catalog = [...speciesPresets, ...g.plants.flatMap(p => [p.name, p.species, p.variety || ''])];
    return [...new Set(catalog.filter(Boolean))].filter(name => name.toLocaleLowerCase().includes(needle)).slice(0, 7);
  }, [query, g.plants]);
  const chooseSuggestion = (value: string) => { Q(value); setSearchOpen(false); setActiveSuggestion(0); };
  const filtered = g.plants.filter(p => !!p.archived === archived && (!zone || p.zoneId === zone) && [p.name, p.species, p.variety].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase()));

  return <section>
    <div className="plant-toolbar">
      <div className="plant-search-wrap">
        <label className="search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg><input aria-label="Search plants" role="combobox" aria-autocomplete="list" aria-expanded={searchOpen && suggestions.length > 0} aria-controls="plant-search-options" aria-activedescendant={searchOpen && suggestions[activeSuggestion] ? `plant-suggestion-${activeSuggestion}` : undefined} placeholder="Search plants or varieties" value={query} onFocus={() => setSearchOpen(true)} onBlur={() => setTimeout(() => setSearchOpen(false), 120)} onChange={e => { Q(e.target.value); setSearchOpen(true); setActiveSuggestion(0); }} onKeyDown={e => {
        if (e.key === 'ArrowDown' && suggestions.length) { e.preventDefault(); setSearchOpen(true); setActiveSuggestion(i => (i + 1) % suggestions.length); }
        else if (e.key === 'ArrowUp' && suggestions.length) { e.preventDefault(); setActiveSuggestion(i => (i - 1 + suggestions.length) % suggestions.length); }
        else if (e.key === 'Enter' && searchOpen && suggestions[activeSuggestion]) { e.preventDefault(); chooseSuggestion(suggestions[activeSuggestion]); }
        else if (e.key === 'Escape') setSearchOpen(false);
      }} /></label>
      {searchOpen && suggestions.length > 0 && <div className="suggestion-menu" id="plant-search-options" role="listbox" aria-label="Plant suggestions">
        <p className="suggestion-caption">SUGGESTED PLANTS</p>
        {suggestions.map((item, index) => <button id={`plant-suggestion-${index}`} key={item} type="button" role="option" aria-selected={index === activeSuggestion} className={index === activeSuggestion ? 'suggestion-active' : ''} onMouseDown={e => e.preventDefault()} onClick={() => chooseSuggestion(item)}>
          <span className="suggestion-leaf" aria-hidden="true">✿</span><span><strong><Highlight text={item} query={query} /></strong><small>{g.plants.some(p => p.name === item) ? 'In your garden' : 'Plant type'}</small></span><span className="suggestion-arrow" aria-hidden="true">↗</span>
        </button>)}
      </div>}
      <select aria-label="Filter zone" value={zone} onChange={e => Z(e.target.value)}><option value="">All zones</option>{g.zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select>
      <label className="archived-filter"><input type="checkbox" checked={archived} onChange={e => A(e.target.checked)} /> Archived</label>
      <button className="primary-button" onClick={() => { E(null); B(true); }}>＋ <span>Add plant</span></button>
    </div>
    {error && <p role="alert" className="error-message">{error}</p>}
    {(adding || editing) && <form key={editing?.id || 'new'} className="plant-form" onSubmit={e => { e.preventDefault(); try { const p = parseProfile(new FormData(e.currentTarget), g.zones, editing?.id || uid()); save({ ...g, plants: editing ? g.plants.map(x => x.id === p.id ? { ...x, ...p, ...(x.zoneId !== p.zoneId || x.potDiameter !== p.potDiameter ? { x: undefined, y: undefined } : {}) } : x) : [...g.plants, p] }); E(null); B(false); X(''); } catch (err) { X(String(err)); } }}>
      <div className="form-heading"><div><p className="eyebrow">PLANT PROFILE</p><h3>{editing ? 'Edit plant' : 'Add a plant'}</h3></div><button className="quiet-button" type="button" onClick={() => { E(null); B(false); }}>Close</button></div>
      <div className="form-grid">
        <label>Name<input name="name" required placeholder="e.g. Balcony lemon" defaultValue={editing?.name} /></label>
        <label>Species<input name="species" list="species-presets" required placeholder="Start typing a plant name" defaultValue={editing?.species} /></label>
        <datalist id="species-presets">{speciesPresets.map(s => <option key={s} value={s} />)}</datalist>
        <label>Variety<input name="variety" placeholder="e.g. Kagzi" defaultValue={editing?.variety} /></label>
        <label>Zone<select name="zoneId" required defaultValue={editing?.zoneId || ''}><option value="">Select zone</option>{g.zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
        <label>Growth stage<select name="stage" defaultValue={editing?.stage || 'Unknown'}>{stages.map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Planting date<input name="plantedOn" type="date" defaultValue={editing?.plantedOn} /></label>
        <label>Pot volume (L)<input name="potLitres" type="number" min=".1" step="any" defaultValue={editing?.potLitres} /></label>
        <label>Pot diameter (cm)<input name="potDiameter" type="number" min=".1" step="any" defaultValue={editing?.potDiameter} /></label>
        <label>Soil pH<input name="soilPh" type="number" min="0" max="14" step=".1" defaultValue={editing?.soilPh} /></label>
        <label className="span-two">Soil mix<textarea name="soilMix" defaultValue={editing?.soilMix} /></label>
        <label>Sunlight<select name="sunlight" defaultValue={editing?.sunlight || ''}><option value="">Unknown</option><option>Full sun</option><option>Partial sun</option><option>Shade</option></select></label>
        <label className="span-two">Notes<textarea name="notes" defaultValue={editing?.notes} /></label>
      </div>
      <div className="form-actions"><button className="primary-button">Save profile</button><button className="quiet-button" type="button" onClick={() => { E(null); B(false); }}>Cancel</button></div>
    </form>}
    {filtered.length === 0 ? <article className="empty-state"><span aria-hidden="true">🌱</span><h3>{query ? 'No matching plants yet' : archived ? 'No archived plants' : 'Your garden starts here'}</h3><p>{query ? 'Try another plant name or choose a suggestion while typing.' : 'Add your plants to keep their care and growth in one place.'}</p>{!query && !archived && <button className="primary-button" onClick={() => { E(null); B(true); }}>＋ Add plant</button>}</article> : <div className="plant-card-grid">{filtered.map(p => <article className="plant-card" key={p.id}>
      <div className="plant-card-top"><span className="plant-avatar" aria-hidden="true">♧</span><span className="stage-pill">{p.stage}</span></div>
      <h3>{p.name}</h3><p className="plant-subtitle">{p.species}{p.variety ? ` · ${p.variety}` : ''}</p>
      <div className="plant-detail-row"><span>⌂ {g.zones.find(z => z.id === p.zoneId)?.name}</span><span>◉ {p.potLitres ?? '—'} L pot</span></div>
      {p.soilMix && <p className="plant-note">{p.soilMix}</p>}
      <div className="plant-card-actions"><button className="quiet-button" onClick={() => { E(p); B(false); }}>Edit</button><button className="quiet-button" onClick={() => { try { update({ ...p, archived: !p.archived }); } catch (e) { X(String(e)); } }}>{p.archived ? 'Restore' : 'Archive'}</button></div>
      <details className="plant-more"><summary>Plant details & care history</summary><p>Planted: {p.plantedOn || 'Unknown'} · Soil pH: {p.soilPh ?? 'Not tested'}</p><p>{p.sunlight} {p.notes}</p><h4>Photo timeline</h4><input aria-label="Add plant photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => void photo(p, e.target.files?.[0])} /><div className="plant-photos">{(p.photos || []).map((a, i) => <figure key={i}><img src={a.url} alt={p.name} /><figcaption>{a.date}</figcaption></figure>)}</div><h4>Care history</h4>{g.care.filter(c => c.plantId === p.id).slice().reverse().map(c => <p key={c.id}>{c.date} · {c.activity} {g.products.find(x => x.id === c.productId)?.name} {c.quantity ?? ''} {g.products.find(x => x.id === c.productId)?.unit} · {c.notes}</p>)}</details>
    </article>)}</div>}
  </section>;
}
