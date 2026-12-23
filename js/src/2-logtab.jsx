// Heldenbuch — Abenteuerlog eines einzelnen Helden (Reiter "Log").

// ── Gemeinsam mit dem Abenteuerlog (4-app.jsx) ──────────────────
// Die Bereiche als Marken: einmal klicken heisst „nur", zweimal „ohne",
// dreimal wieder egal. Gehalten wird {bereich: 'nur' | 'ohne'}.
const logNur = (marken) => Object.keys(marken).filter(t => marken[t] === 'nur');
const logZeit = (ts) => new Date(ts.replace(' ','T')+'Z').toLocaleString('de-DE',
  {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});

const LogMarken = ({ marken, onMarken }) => (
  <div className="marken-reihe" style={{display:'flex',flexWrap:'wrap',gap:4}}>
    {LOG_TABS.map(t => {
      const an = marken[t];
      return (
        <button key={t} className={'log-marke' + (an ? ' ' + an : '')}
          title={an === 'nur' ? 'Klicken zum Ausschließen' : an ? 'Klicken zum Zurücksetzen' : 'Klicken zum Einschließen'}
          onClick={() => {
            const neu = {...marken, [t]: an === 'nur' ? 'ohne' : 'nur'};
            if (an === 'ohne') delete neu[t];
            onMarken(neu);
          }}>{(LOG_TAB_ICONS[t]||'📌') + ' ' + t}</button>
      );
    })}
  </div>
);

const LogZeile = ({ e, kopf }) => (
  <div className="log-zeile" style={{borderLeftColor: LOG_TAB_FARBEN[e.tab] || 'var(--border-bright)'}}>
    <div style={{fontSize:13,flexShrink:0}}>{LOG_TAB_ICONS[e.tab]||'📌'}</div>
    <div style={{flex:1,minWidth:0}}>
      {kopf && <div className="log-kopf">{kopf}</div>}
      <div className="log-was">{e.action}</div>
      {e.details && Object.keys(e.details).length>0 && (
        <div className="log-mehr">{logEinzelheiten(e.details).join(' · ')}</div>
      )}
    </div>
    {/* Rechts steht, wann — und darunter, wer. Fehlt die Kennung, ist die
        Zeile aelter als die Konten oder das Konto ist geloescht. */}
    <div className="log-wann">
      <div>{logZeit(e.created_at)}</div>
      {e.user_name && <div className="log-wer">{e.user_name}</div>}
    </div>
  </div>
);

const LogTab = ({charId, isDmMode}) => {
  const [entries, setEntries] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [search,  setSearch]  = React.useState('');
  const [marken, setMarken] = React.useState({});

  React.useEffect(() => {
    if (!charId) return;
    setLoading(true);
    const {url, code, pass} = serverCreds();
    // Seit Stufe 7 gibt es kein Gruppenpasswort mehr — serverCreds gibt
    // fuer pass immer einen leeren Text zurueck. Diese Zeile fragte
    // danach und stieg jedes Mal aus: der Reiter war seitdem leer, ohne
    // dass irgendwo ein Fehler stand. Die Kennung haengt apiRequest von
    // selbst an; hier reicht, ob ueberhaupt ein Server dasteht.
    if (!url || !code) { setLoading(false); return; }
    apiLoadLogs(url, code, pass, charId, {limit:100,offset:0,search:'',tabFilter:[]})
      .then(d => { setEntries(d.logs||[]); setLoading(false); })
      .catch(()=>setLoading(false));
  }, [charId]);

  const q = search.toLowerCase();
  // We need to know which chars are DM-only — check from the chars list via closure
  const dmCharIds = new Set(
    JSON.parse(localStorage.getItem('dnd_chars')||'[]')
      .filter(c=>c.dmOnly===true).map(c=>c.id)
  );
  const nur = logNur(marken);
  const filtered = entries.filter(e => {
    if (!isDmMode && dmCharIds.has(e.char_id)) return false;
    if (marken[e.tab] === 'ohne' || (nur.length && !nur.includes(e.tab))) return false;
    if (q && !e.action.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div>
      <div className="section-title" style={{marginBottom:10}}>📋 Änderungslog</div>
      <div style={{display:'flex',gap:6,marginBottom:8}}>
        <input className="form-input" style={{flex:1,padding:'5px 10px',fontSize:12}}
          placeholder="Suchen..." value={search} onChange={e=>setSearch(e.target.value)} />
      </div>
      <div style={{marginBottom:10}}><LogMarken marken={marken} onMarken={setMarken} /></div>
      {loading && <div style={{color:'var(--text-muted)',fontStyle:'italic',fontSize:13}}>Lade...</div>}
      {!loading && filtered.length===0 && <div style={{color:'var(--text-muted)',fontStyle:'italic',fontSize:13}}>Keine Einträge gefunden.</div>}
      <div style={{display:'flex',flexDirection:'column',gap:4}}>
        {filtered.map((e,i)=><LogZeile key={e.id||i} e={e} />)}
      </div>
    </div>
  );
};
