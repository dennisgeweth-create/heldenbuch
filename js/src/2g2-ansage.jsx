// Heldenbuch — der Spieler sagt an.
//
// Drei Schritte: was, womit, auf wen — und der Wurf gleich dazu. Danach
// antwortet die Spielleitung, und ihr Urteil steht oben im Fenster:
// daneben, oder Treffer samt den Feldern für den Schaden. Dort kommt auch
// dazu, was es erst bei einem Treffer gibt, das Niederstrecken etwa.
//
// Gewürfelt wird am Tisch. Hier tippt man an, was gefallen ist; den Bonus
// kennt der Bogen. Was der Gegner aushält, steht nirgends — das weiß nur
// die Spielleitung.
//
// Die Rechnung und die Phasen einer Ansage stehen in 2c3-ansage.jsx.
const ANSAGE_SCHRITTE = [
  {k: 'was',   titel: 'Was'},
  {k: 'womit', titel: 'Womit'},
  {k: 'ziel',  titel: 'Ziel & Wurf'},
];
const ANSAGE_ARTEN = [
  {k: 'angriff',    sym: '⚔',  l: 'Angriff',    wort: (n) => n + (n === 1 ? ' Waffe' : ' Waffen')},
  {k: 'zauber',     sym: '✨', l: 'Zauber',     wort: (n) => n + ' Zauber'},
  {k: 'gegenstand', sym: '🧪', l: 'Gegenstand', wort: (n) => n + ' zur Hand'},
  {k: 'merkmal',    sym: '⭐', l: 'Merkmal',    wort: (n) => n + (n === 1 ? ' Merkmal' : ' Merkmale')},
  {k: 'frei',       sym: '✍',  l: 'Nur beschreiben', wort: () => 'in eigenen Worten'},
];

// ── Der Vorrat ───────────────────────────────────────────────
// Ansagen, die man vorbereitet, solange die anderen dran sind — und mit
// einem Griff abschickt, wenn man selbst dran ist. Oder angefangen und
// liegen gelassen: dann geht es dort weiter, wo man aufgehoert hat.
// Sie liegen auf diesem Geraet, je Held, und gehen niemanden etwas an,
// bis sie abgeschickt sind.
// Gemerkt wird das Gewaehlte ueber den Namen und nicht die Stelle in der
// Liste: ein Trank weniger, und die Stelle zeigt auf etwas anderes.
const speicherLesen = (k) => {
  try {
    const d = JSON.parse(localStorage.getItem(k) || '{}');
    return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
  } catch { return {}; }
};
const speicherSchreiben = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ANSAGE_VORRAT = 'hb_ansage_vorrat';
const ansageVorratLesen = () => speicherLesen(ANSAGE_VORRAT);
const ansageVorratSchreiben = (v) => speicherSchreiben(ANSAGE_VORRAT, v);
// Und was man zuletzt angesagt hat, je Held: der nächste Zug ist meistens
// derselbe Hieb. Ein Tipp darauf führt gleich zum Wurf.
const ANSAGE_ZULETZT = 'hb_ansage_zuletzt';
const ansageMerken = (charId, a) => {
  if (!charId || !a.was) return;
  const alle = speicherLesen(ANSAGE_ZULETZT);
  const neu = {typ: a.typ, art: a.art, was: a.was, grad: a.grad || 0, waffe: a.waffe || '', zielIds: a.zielIds || []};
  const gleich = (x) => x.art === neu.art && x.was === neu.was && (x.waffe || '') === neu.waffe;
  speicherSchreiben(ANSAGE_ZULETZT, {...alle, [charId]: [neu, ...(alle[charId] || []).filter(x => !gleich(x))].slice(0, 4)});
};

const ansageZielName = (t, helden) => !t ? '' : t.art === 'held'
  ? (((helden || []).find(h => h.id === t.charId) || {}).name || 'Held')
  : (t.name || 'Gegner');

// Was hinausgeht. Aus dem Fenster und aus dem Vorrat dieselbe Rechnung;
// Ziele, die nicht mehr im Kampf stehen, fallen weg. `reihe` sind die
// Würfe: je Angriff einer, sonst einer je Ziel — {id, nat, wurf}.
const ansageBauen = (held, {typ, wahl, reihe, text, geheim, teile, ohneWurf}, liste, helden) => {
  const stand = aktionsStand(held, wahl);
  const {gegenstand, grundGrad, grad, waffe, dazu} = stand;
  const drin = (reihe || []).filter(r => (liste || []).some(t => t.id === r.id));
  const ids = [...new Set(drin.map(r => r.id))];
  const name = (id) => ansageZielName(liste.find(t => t.id === id), helden);
  const zauberGrad = (wahl.art === 'zauber' && gegenstand) ? grad : 0;
  const p = ansagePruefung(stand, wahl.art, null, null);
  const pruef = (ohneWurf && p.pruef === 'wurf') ? '' : p.pruef;
  return {
    typ: typ || 'aktion',
    art: wahl.art,
    was: gegenstand ? (gegenstand.name || '') : '',
    grad: (wahl.art === 'zauber' && grad > grundGrad) ? grad : 0,
    waffe: waffe ? (waffe.name || '') : '',
    dazu: (dazu || []).map(d => ({was: d.was, grad: d.grad})),
    // Der Platz des Zaubers geht beim Ansagen ab (onPlatz). Damit das
    // Zugfenster ihn nicht noch einmal abhakt, steht hier, welcher es war.
    bezahlt: zauberGrad > 0
      ? (zauberplatzWahl((held || {}).spellSlots, zauberGrad, typ === 'reaktion') || 0) : 0,
    // Beides: die Namen zum Lesen und die Kennungen zum Weitergeben.
    ziele: ids.map(name),
    zielIds: ids,
    text: (text || '').trim(),
    // Auf welchem Grad wirklich gezaubert wird — daran haengt der Platz.
    stufe: zauberGrad,
    geheim: !!geheim,
    pruef, wert: p.wert,
    wuerfe: !pruef ? [] : drin.map(r => ({id: r.id, ziel: name(r.id),
      wurf: pruef === 'wurf' && r.wurf != null ? r.wurf : null, nat: pruef === 'wurf' ? (r.nat || 0) : 0})),
    teile: pruef === 'wurf' ? [] : (teile || []),
  };
};

// Ob ein Entwurf so abgehen kann: bis zum letzten Schritt gekommen, und
// was gewaehlt war, steht noch im Bogen. Ein Angriff wird dabei erst noch
// gewuerfelt (`wuerfeln`). `v: 2` heisst drei Schritte; aeltere Entwuerfe
// zaehlen noch fuenf.
const entwurfSchritt = (e, n) => (+e.v || 0) >= 2 ? Math.max(0, Math.min(2, +n || 0))
  : ([0, 0, 1, 2, 2][Math.max(0, Math.min(4, +n || 0))]);
const entwurfReihe = (e, liste) => (e.reihe || (e.zielIds || []).map(id => ({id, nat: 0, wurf: null})))
  .filter(r => (liste || []).some(t => t.id === r.id));
const entwurfStand = (held, e, liste) => {
  const wahl = wahlAus(held, e);
  const stand = aktionsStand(held, wahl);
  const {gegenstand, mitWaffe, waffe} = stand;
  const fehlt = (e.art !== 'frei' && e.was && !gegenstand) ? e.was + ' steht nicht mehr im Bogen'
    : (mitWaffe && !waffe) ? 'die Waffe dazu fehlt' : '';
  const ids = e.zielIds || [];
  const weg = ids.filter(id => !(liste || []).some(t => t.id === id)).length;
  const etwas = !!gegenstand || !!(e.text || '').trim() || ids.length - weg > 0;
  return {wahl, fehlt, weg, reihe: entwurfReihe(e, liste),
          wuerfeln: !e.ohneWurf && ansagePruefung(stand, e.art, null, null).pruef === 'wurf',
          fertig: entwurfSchritt(e, e.weit) >= 2 && !fehlt && etwas};
};

// Die Liste des Vorrats: im Kampffenster mit „Abschicken“, im ersten
// Schritt der Ansage nur zum Weitermachen.
const AnsageVorrat = ({ held, vorrat, liste, onSenden, onWeiter, onWeg }) => (
  <div className="an-liste av-liste">
    {(vorrat || []).map(e => {
      const st = entwurfStand(held, e, liste);
      const artL = (ANSAGE_ARTEN.find(x => x.k === e.art) || {}).l || '';
      const stand = st.fehlt ? '⚠ ' + st.fehlt
        : st.fertig ? 'bereit' + (st.weg ? ' · ' + st.weg + (st.weg === 1 ? ' Ziel ist' : ' Ziele sind') + ' nicht mehr im Kampf' : '')
        : 'angefangen — weiter bei „' + ANSAGE_SCHRITTE[entwurfSchritt(e, e.schritt)].titel + '“';
      return (
        <div className={'av-zeile' + (st.fertig ? ' bereit' : '') + (st.fehlt ? ' fehlt' : '')} key={e.id}>
          <AnsageZeile a={{...e, was: e.was || artL, phase: 'entwurf', wuerfe: [], teile: [],
            grad: e.art === 'zauber' ? e.grad : 0, ziele: e.zielNamen}} />
          <em className="av-stand">{stand}</em>
          <span className="av-knoepfe">
            {onSenden && st.fertig && (
              <button type="button" className="av-senden" onClick={() => onSenden(e)}
                title={st.wuerfeln ? 'Würfle, und tipp den Wurf ein' : 'So, wie es vorbereitet ist, an die Spielleitung'}>
                {st.wuerfeln ? '🎲 Würfeln' : '📣 Abschicken'}</button>
            )}
            {!(onSenden && st.fertig && st.wuerfeln) && (
              <button type="button" className="btn-icon" onClick={() => onWeiter(e)}
                title="Im Ansagefenster öffnen — dort, wo du aufgehört hast">
                {st.fertig && onSenden ? '✎' : '✎ Weiter'}</button>
            )}
            {onWeg && (
              <button type="button" className="fx-del" title="Wegwerfen"
                onClick={() => onWeg(e.id)}>✕</button>
            )}
          </span>
        </div>
      );
    })}
  </div>
);

// ── Der Schaden ──────────────────────────────────────────────────
// Je Teil ein Feld: die Waffe, der Zauber, das Niederstrecken. Die Würfel
// stehen daneben, bei einem kritischen Treffer schon verdoppelt. Getippt
// wird das Ergebnis samt festem Teil.
const SCHADEN_LEER = {zahl: {}, eigene: [], dazu: []};
const schadenStand = (held, a, s, setDefs) => {
  const stand = aktionsStand(held, {...wahlAus(held, a), dazu: s.dazu});
  return {stand, vorlage: schadensVorlage(stand, a.art, charWerte(held, setDefs))};
};
const schadenTeile = (vorlage, s) => [
  ...vorlage.map(p => ({k: p.k, quelle: p.quelle || '', art: p.art || '', wert: zahlRund(s.zahl[p.k])})),
  ...s.eigene.map((x, i) => ({k: 'eigen:' + i, quelle: '', art: x.art || '', wert: zahlRund(x.wert)})),
].filter(p => p.wert > 0);

const SchadenFelder = ({ held, a, s, setS, setDefs, krit, mitDazu, verbraucht }) => {
  const {stand, vorlage} = schadenStand(held, a, s, setDefs);
  const heilt = !!(stand.wirkung && (stand.wirkung.art === 'heilung' || stand.wirkung.art === 'temp'));
  const moeglich = mitDazu && stand.mitTreffer ? trefferDazu(held) : [];
  // Was andere Hiebe derselben Ansage an Plätzen schon nehmen, ist weg.
  const frei = (g) => zauberplatzFrei(held.spellSlots, g)
    - [...(verbraucht || []), ...s.dazu].filter(d => d.grad === g).length;
  const zahl = (k, v) => setS({...s, zahl: {...s.zahl, [k]: v}});
  const feld = (wert, setzen, name) => (
    <ZahlFeld className="sf-zahl" sofort min={0} max={999} inputMode="numeric" wert={wert || ''} leerWert={0}
      placeholder="?" aria-label={name} onWert={setzen} />
  );
  return (
    <div className="sf">
      {vorlage.map(p => {
        const d = p.k.startsWith('dazu:') ? s.dazu.findIndex((x, i) => dazuPlatz(s.dazu, i) === p.k) : -1;
        const m = d >= 0 ? moeglich.find(x => x.was === s.dazu[d].was) : null;
        return (
          <div className={'sf-teil' + (d >= 0 ? ' dazu' : '')} key={p.k}>
            <span className="sf-name"><b>{(p.quelle || 'Schaden').replace(/ · \d\. Grad$/, '')}</b>
              <i>{[krit ? wuerfelDoppelt(p.wurf) : p.wurf, p.art].filter(Boolean).join(' ')}</i></span>
            {m && m.platz && (
              <span className="sf-grade" role="group" aria-label="Zauberplatz">
                {dazuGrade(held, m).map(g => (
                  <button type="button" key={g} className={'zug-grad-taste' + (s.dazu[d].grad === g ? ' an' : '')}
                    title={frei(g) + ' frei — ' + m.wurf(g)} disabled={s.dazu[d].grad !== g && frei(g) < 1}
                    onClick={() => setS({...s, dazu: s.dazu.map((x, i) => i === d ? {...x, grad: g} : x)})}>
                    {g}<i>{Math.max(0, frei(g))}</i></button>
                ))}
              </span>
            )}
            {feld(s.zahl[p.k], v => zahl(p.k, v), p.quelle || 'Schaden')}
            {d >= 0 && (
              <button type="button" className="fx-del" title="Doch nicht" onClick={() => {
                const {[p.k]: _, ...rest} = s.zahl;
                setS({...s, zahl: rest, dazu: s.dazu.filter((x, i) => i !== d)});
              }}>✕</button>
            )}
          </div>
        );
      })}
      {s.eigene.map((x, i) => (
        <div className="sf-teil" key={i}>
          <select className="zug-art" value={x.art} aria-label="Schadensart"
            onChange={e => setS({...s, eigene: s.eigene.map((y, j) => j === i ? {...y, art: e.target.value} : y)})}>
            <option value="">Welche Art?</option>
            {SCHADENSARTEN.map(y => <option key={y}>{y}</option>)}
          </select>
          {feld(x.wert, v => setS({...s, eigene: s.eigene.map((y, j) => j === i ? {...y, wert: v} : y)}), 'Weiterer Schaden')}
          <button type="button" className="fx-del" title="Weg"
            onClick={() => setS({...s, eigene: s.eigene.filter((_, j) => j !== i)})}>✕</button>
        </div>
      ))}
      {!heilt && (
        <div className="sf-mehr">
          {moeglich.filter(m => !s.dazu.some(d => d.was === m.was)).map(m => {
            const mr = merkmalRessource(held, m.f);
            const g = m.platz ? (dazuGrade(held, m).find(x => frei(x) > 0) || 0) : 0;
            const leer = (m.platz && !g) || (mr && !mr.reicht);
            return (
              <button type="button" className="sf-dazu" key={m.was} disabled={leer}
                title={leer ? 'Dafür ist nichts mehr übrig' : 'Bei diesem Treffer dazu'}
                onClick={() => setS({...s, dazu: [...s.dazu, {was: m.was, grad: g}]})}>
                <b>＋ {m.was}</b><i>{leer ? 'nichts mehr frei' : [m.wurf(g || m.abGrad), m.art].filter(Boolean).join(' ')}</i>
              </button>
            );
          })}
          <button type="button" className="sf-dazu schlicht"
            onClick={() => setS({...s, eigene: [...s.eigene, {art: '', wert: 0}]})}>＋ anderer Schaden</button>
        </div>
      )}
    </div>
  );
};

// ── Was läuft ────────────────────────────────────────────────────
// Die eigene Ansage, solange sie unterwegs ist: der Wurf liegt bei der
// Spielleitung — Treffer, jetzt der Schaden — gemeldet — eingetragen.
const AnsageLauf = ({ a, held, setDefs, karte, onFolge, onZurueck, onWeg }) => {
  const {pruef, wuerfe = []} = a;
  // Für wen gewürfelt wird: bei Angriffen je Treffer, sonst einmal für alle.
  const felder = pruef === 'wurf'
    ? wuerfe.map((w, i) => ({w, i})).filter(x => x.w.u === 'treffer' || x.w.u === 'krit') : [{w: null, i: 'alle'}];
  const [s, setS] = React.useState(() => ({[felder.length ? felder[0].i : 'alle']: {...SCHADEN_LEER, dazu: a.dazu || []}}));
  const [laeuft, setLaeuft] = React.useState(false);
  const von = (i) => s[i] || SCHADEN_LEER;
  const fragt = brauchtSchaden(a) && !!held;
  const teileJe = !fragt ? [] : felder.map(f => ({...f, teile: schadenTeile(schadenStand(held, a, von(f.i), setDefs).vorlage, von(f.i))}));
  const summe = teileJe.reduce((x, f) => x + teileSumme(f.teile), 0);
  const w = (held && fragt) ? aktionsStand(held, wahlAus(held, a)).wirkung : null;
  const heilt = !!w && (w.art === 'heilung' || w.art === 'temp');

  const melden = async () => {
    // Zweimal Niederstrecken in einer Ansage: der zweite Hieb zählt seine
    // Plätze hinter denen des ersten.
    const alle = [], wuerfeRaus = {};
    let teile = [];
    teileJe.forEach(f => {
      const eigen = von(f.i).dazu, ab = alle.length;
      alle.push(...eigen);
      const t = f.teile.map(p => {
        const j = eigen.findIndex((_, n) => dazuPlatz(eigen, n) === p.k);
        return j < 0 ? p : {...p, k: dazuPlatz(alle, ab + j)};
      });
      if (f.i === 'alle') teile = t; else wuerfeRaus[f.i] = {teile: t};
    });
    setLaeuft(true);
    await onFolge(a, pruef === 'wurf' ? {dazu: alle, wuerfe: wuerfeRaus} : {dazu: alle, teile});
    setLaeuft(false);
  };

  const urteile = wuerfe.filter(x => x.u);
  const trafen = urteile.filter(x => URTEIL_GUT[x.u]).length;
  const krit = urteile.some(x => x.u === 'krit');
  const vorbei = urteile.length > 0 && !trafen;
  const titel = a.phase === 'offen' ? (fragt ? 'Würfle den Schaden' : 'Trifft das?')
    : vorbei ? (pruef === 'rettung' ? 'Alle haben bestanden' : 'Daneben')
    : ansageSumme(a) > 0 && a.phase !== 'schaden' ? (a.phase === 'fertig' ? 'Eingetragen' : heilt ? 'Heilung gemeldet' : 'Schaden gemeldet')
    : pruef === 'wurf' && urteile.length ? (urteile.length > 1 ? trafen + ' von ' + urteile.length + ' treffen' : krit ? 'Kritischer Treffer!' : 'Treffer!')
    : a.phase === 'schaden' ? (heilt ? 'Würfle die Heilung' : 'Würfle den Schaden')
    : a.phase === 'fertig' ? 'Eingetragen' : 'Gemeldet';
  const farbe = vorbei ? 'daneben' : krit ? 'krit' : (trafen || a.phase === 'schaden' || a.phase === 'fertig') ? 'treffer' : 'offen';

  return (
    <div className={'lauf ' + farbe + (fragt ? ' fragt' : '')} role="status">
      <div className="lauf-kopf">
        <span className="lauf-titel" key={titel}>{titel}</span>
        {a.phase === 'offen' && !fragt && <span className="lauf-warten">Die Spielleitung schaut …</span>}
        {a.phase === 'offen' && !urteile.length && onZurueck && (
          <button type="button" className="btn-icon" onClick={() => onZurueck(a)}
            title="Die Ansage zurücknehmen — ein gestrichener Zauberplatz kommt zurück">↩ Zurücknehmen</button>
        )}
        {a.phase === 'fertig' && onWeg && (
          <button type="button" className="fx-del" title="Ausblenden" onClick={() => onWeg(a)}>✕</button>
        )}
      </div>
      <AnsageZeile a={a} karte={karte} />
      {fragt && (<>
        {teileJe.map(f => (
          <div className="lauf-feld" key={f.i}>
            {felder.length > 1 && <div className="zug-label">{(f.w.u === 'krit' ? 'Krit → ' : 'Treffer → ') + nameMitKuerzel(f.w.ziel, karte, f.w.id)}</div>}
            <SchadenFelder held={held} a={a} s={von(f.i)} setS={(n) => setS(x => ({...x, [f.i]: n}))} setDefs={setDefs}
              krit={!!f.w && f.w.u === 'krit'} mitDazu={pruef === 'wurf'}
              verbraucht={felder.filter(x => x.i !== f.i).flatMap(x => von(x.i).dazu)} />
          </div>
        ))}
        <button type="button" className="btn-save lauf-melden" disabled={!summe || laeuft} onClick={melden}>
          {laeuft ? 'Wird gesendet…' : summe ? '📣 ' + summe + (heilt ? ' Heilung' : ' Schaden') + ' melden'
            : heilt ? 'Trag die Heilung ein' : 'Trag den Schaden ein'}</button>
      </>)}
    </div>
  );
};

// ── Der Wurf ─────────────────────────────────────────────────────
// Zwanzig Felder statt einer Tastatur: antippen, was gefallen ist. Die
// Zahl daneben ist die ganze — wer Segen hat oder den Bonus lieber selbst
// rechnet, schreibt sie hinein.
const W20Feld = ({ nat, onNat }) => (
  <div className="w20" role="group" aria-label="Was der W20 zeigt">
    {Array.from({length: 20}, (_, i) => i + 1).map(n => (
      <button type="button" key={n} aria-pressed={nat === n}
        className={'w20-n' + (nat === n ? ' an' : '') + (n === 20 ? ' zwanzig' : n === 1 ? ' eins' : '')}
        onClick={() => onNat(n)}>{n}</button>
    ))}
  </div>
);

// ── Das Fenster ──────────────────────────────────────────────────
const AnsageFenster = ({ held, kampf, helden, runde, setDefs, klassen, eigeneIds, onAbbrechen, onSenden, onPlatz,
                         onFolge, onZurueck,
                         entwurf, vorrat, onParken, onLaden, onEntwurfWeg, eingebettet, onVorratSenden }) => {
  const waffen   = (held && held.weapons) || [];
  const liste = (kampf && kampf.teilnehmer) || [];
  const karte = kampf && kampf.karte;
  const ich = liste.find(t => t.art === 'held' && held && t.charId === held.id);
  const gegner = liste.filter(t => t.art !== 'held' && t.lager !== 'verbuendet');
  const lebend = gegner.filter(t => !t.tot);
  const einziger = lebend.length === 1 ? lebend[0].id : '';
  const werte = React.useMemo(() => held ? charWerte(held, setDefs) : null, [held, setDefs]);
  const zw = zauberWerte(held, werte, klassen);

  // Kommt das Fenster aus dem Vorrat, steht alles wieder so da, wie es
  // liegen gelassen wurde — auch der Schritt. Fehlt das Gewaehlte
  // inzwischen im Bogen, faengt es bei der Auswahl wieder an.
  const anfang = (() => {
    if (!entwurf) return {wahl: {art: waffen.length ? 'angriff' : 'zauber', i: null, grad: 0, suche: ''}, reihe: [], schritt: 0};
    const w = wahlAus(held, entwurf);
    const s = entwurfSchritt(entwurf, entwurf.schritt);
    return {wahl: w, reihe: entwurfReihe(entwurf, liste),
            schritt: s === 2 && entwurf.art !== 'frei' && !aktionsStand(held, w).gegenstand ? 1 : s};
  })();
  const [wahl, setWahl] = React.useState(anfang.wahl);
  const [reihe, setReihe] = React.useState(anfang.reihe);
  const [aktiv, setAktiv] = React.useState(0);
  const [text, setText]   = React.useState(entwurf ? (entwurf.text || '') : '');
  const [typ, setTyp] = React.useState(entwurf ? (entwurf.typ || 'aktion') : 'aktion');
  // Heimlich: nur die Spielleitung sieht die Ansage. Die Mitspieler
  // bekommen sie vom Server gar nicht erst.
  const [geheim, setGeheim] = React.useState(!!(entwurf && entwurf.geheim));
  const [ohneWurf, setOhneWurf] = React.useState(!!(entwurf && entwurf.ohneWurf));
  const [vorab, setVorab] = React.useState(SCHADEN_LEER);     // schon gewuerfelt, ohne Angriffswurf
  const [entwurfId, setEntwurfId] = React.useState(entwurf ? entwurf.id : null);
  const [schritt, setSchritt] = React.useState(anfang.schritt);
  const [weit, setWeit] = React.useState(anfang.schritt);
  const [laeuft, setLaeuft] = React.useState(false);
  // Was dieses Fenster abgeschickt hat: der Abgleich braucht einen Moment,
  // und die letzte bleibt oben stehen, bis man sie wegnimmt.
  const [eigene, setEigene] = React.useState([]);
  const [zuletztId, setZuletztId] = React.useState(null);
  const [platz, setPlatz] = React.useState(null);
  const [auchFreunde, setAuchFreunde] = React.useState(false);

  const stand = aktionsStand(held, wahl);
  const {gegenstand, grundGrad, grad, wurf, mitWaffe, waffe, wirkung} = stand;
  const p = ansagePruefung(stand, wahl.art, werte, zw);
  const pruef = ohneWurf && p.pruef === 'wurf' ? '' : p.pruef;
  const mitWurf = pruef === 'wurf';
  const zielName = (id) => { const t = liste.find(x => x.id === id);
    return t ? nameMitKuerzel(ansageZielName(t, helden), karte, id) : ''; };
  const gehe = (n) => { setSchritt(n); setWeit(w => Math.max(w, n)); };

  // Zum Ziel: beim Angriff steht schon ein Wurf da, und gibt es nur noch
  // einen Gegner, ist er es. Zweiter Atem gilt einem selbst.
  const zumZiel = (w, ids) => {
    const st = aktionsStand(held, w);
    const q = ansagePruefung(st, w.art, null, null);
    const alt = (ids || reihe.map(r => r.id)).filter(id => liste.some(t => t.id === id && !t.tot));
    setWahl(w); setOhneWurf(false); setVorab(SCHADEN_LEER); setAktiv(0);
    setReihe(q.pruef === 'wurf' ? [{id: alt[0] || einziger, nat: 0, wurf: null}]
      : alt.length ? [...new Set(alt)].map(id => ({id, nat: 0, wurf: null}))
      : q.heilt && w.art !== 'zauber' && ich ? [{id: ich.id, nat: 0, wurf: null}] : []);
    gehe(2);
  };
  // Die Karte antippen fuehrt gleich weiter; Suchen tut es nicht.
  const waehlen = (w) => {
    if (w.i === null || w.i === undefined) {
      if (gegenstand && w.i === null && w.suche === wahl.suche) zumZiel(wahl); else setWahl(w);
      return;
    }
    if (w.i === wahl.i && w.suche !== wahl.suche) { setWahl(w); return; }
    zumZiel(w);
  };

  const wurfSetzen = (i, was) => setReihe(l => l.map((r, j) => j === i ? {...r, ...was} : r));
  const natSetzen = (n) => {
    wurfSetzen(aktiv, {nat: n, wurf: n + (p.bonus || 0)});
    const naechster = reihe.findIndex((r, j) => j !== aktiv && !r.nat && r.wurf == null);
    if (naechster >= 0) setAktiv(naechster);
  };
  const zielTipp = (id) => {
    if (mitWurf) { wurfSetzen(aktiv, {id}); return; }
    setReihe(l => l.some(r => r.id === id) ? l.filter(r => r.id !== id) : [...l, {id, nat: 0, wurf: null}]);
  };

  // Was unterwegs ist: die eigenen Ansagen, vom Server und eben hinaus.
  const meine = (() => {
    const ids = new Set([...(eigeneIds || []), held && held.id]);
    const server = ((kampf && kampf.ansagen) || []).filter(a => ids.has(a.charId));
    const drin = new Set(server.map(a => a.id));
    return [...server, ...eigene.filter(a => !drin.has(a.id) && !(kampf && kampf.ansagen))];
  })();
  const laufende = meine.filter(a => a.phase !== 'fertig' || a.id === zuletztId)
    .sort((x, y) => (brauchtSchaden(y) ? 1 : 0) - (brauchtSchaden(x) ? 1 : 0));
  const erledigt = meine.filter(a => !laufende.includes(a));
  const andereEntwuerfe = (vorrat || []).filter(e => e.id !== entwurfId);
  const zuletzt = (speicherLesen(ANSAGE_ZULETZT)[(held || {}).id] || [])
    .map(e => ({e, w: wahlAus(held, e)})).filter(x => x.w.i !== null);

  const teileVorab = pruef === 'wurf' || !p.wert ? []
    : schadenTeile(schadenStand(held, {art: wahl.art, was: (gegenstand || {}).name, grad: wahl.grad, waffe: wahl.waffe}, vorab, setDefs).vorlage, vorab);
  const fehlt = mitWaffe && !waffe ? 'Wähle die Waffe dazu.'
    : mitWurf && reihe.some(r => !r.id) ? 'Tipp an, wen du angreifst.'
    : !gegenstand && !text.trim() ? 'Schreib, was du tust.' : '';

  const senden = async () => {
    setLaeuft(true);
    const a = ansageBauen(held, {typ, wahl, reihe, text, geheim, teile: teileVorab, ohneWurf}, liste, helden);
    const raus = await onSenden(a);
    setLaeuft(false);
    if (!raus) return;
    setEigene(e => [...e, raus]);
    setZuletztId(raus.id);
    ansageMerken(held && held.id, a);
    // Abgeschickt ist abgeschickt: aus dem Vorrat damit.
    if (entwurfId) { if (onEntwurfWeg) onEntwurfWeg(entwurfId); setEntwurfId(null); }
    // Der Platz geht erst ab, wenn die Ansage durch ist. Bei einer Reaktion
    // springt der naechsthoehere ein, wenn der gewaehlte leer ist.
    setPlatz(onPlatz && wahl.art === 'zauber' && gegenstand && grad > 0 ? onPlatz(grad, typ === 'reaktion') : null);
    // Und gleich bereit fuer das Naechste: die Bonusaktion, der zweite Hieb.
    setReihe([]); setText(''); setGeheim(false); setVorab(SCHADEN_LEER);
    setWahl(w => ({...w, i: null, grad: 0, suche: '', waffe: '', dazu: []}));
    setSchritt(0); setWeit(0);
  };
  // Fuer spaeter: so, wie es gerade steht, in den Vorrat — und zu.
  const parken = () => {
    const ids = [...new Set(reihe.map(r => r.id).filter(Boolean))];
    onParken({
      v: 2, id: entwurfId || ('e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      typ, art: wahl.art, was: gegenstand ? (gegenstand.name || '') : '',
      grad: (wahl.art === 'zauber' && gegenstand) ? (wahl.grad || 0) : 0,
      waffe: waffe ? (waffe.name || '') : '', dazu: [], ohneWurf,
      // Gewuerfelt wird erst am eigenen Zug — nur die Ziele bleiben.
      reihe: reihe.filter(r => r.id).map(r => ({id: r.id, nat: 0, wurf: null})),
      zielIds: ids, zielNamen: ids.map(zielName), text, geheim, schritt, weit, runde, zeit: Date.now(),
    });
    onAbbrechen();
  };

  const wertVon = (n) => n === 0 ? (ANSAGE_ARTEN.find(x => x.k === wahl.art) || {}).l
    : n === 1 ? (gegenstand ? gegenstand.name : '') : '';
  const sichtbar = ANSAGE_SCHRITTE.map((s, n) => ({...s, n})).filter(s => !(wahl.art === 'frei' && weit > 0 && s.k === 'womit'));
  const duDran = (() => {
    if (!kampf || kampf.phase === 'vorbereitung' || !held) return false;
    const i = kampf.zwischen ? liste.findIndex(t => t.id === kampf.zwischen) : (+kampf.zug || 0);
    const a = liste[i];
    return !!(a && a.art === 'held' && a.charId === held.id);
  })();
  const anzahl = {angriff: waffen.length, zauber: sortierteSprueche(held).length,
                  gegenstand: kampfGegenstaende(held).length, merkmal: kampfMerkmale(held).length, frei: 1};

  const zielBlock = () => {
    const heilt = p.heilt || /heil|segn|schutz|schild/i.test((gegenstand && gegenstand.name) || '');
    const gruppen = [
      {k: 'feind', titel: 'Gegner', leute: gegner},
      {k: 'freund', titel: 'Verbündete', leute: liste.filter(t => !gegner.includes(t))},
    ].filter(g => g.leute.length);
    if (heilt) gruppen.reverse();
    // Wer angreift, meint die Gegner. Die eigenen Leute stehen hinter einem
    // Knopf, damit der Wuerfel ohne Rollen zu sehen ist.
    const zu = mitWurf && gegner.length > 0 && !auchFreunde
      && !reihe.some(r => liste.some(t => t.id === r.id && !gegner.includes(t)));
    const anZahl = (id) => reihe.filter(r => r.id === id).length;
    return (
      <div className="zug-block">
        <div className="zug-label">{mitWurf ? 'Wen greifst du an' + (reihe.length > 1 ? ' — Angriff ' + (aktiv + 1) : '')
          : 'Auf wen — mehrere gehen, keiner auch'}</div>
        {gruppen.filter(g => !zu || g.k === 'feind').map(g => (
          <div className="ziel-gruppe" key={g.k}>
            {gruppen.length > 1 && !zu && <div className="ziel-gruppe-titel">{g.titel}</div>}
            <div className="zug-ziele frei">
              {g.leute.map(t => (
                <button type="button" key={t.id} onClick={() => zielTipp(t.id)}
                  aria-pressed={anZahl(t.id) > 0}
                  className={'zug-ziel' + (anZahl(t.id) && (!mitWurf || (reihe[aktiv] || {}).id === t.id) ? ' an' : '')
                    + (t.art === 'held' ? ' held' : '') + (t.tot ? ' tot' : '')}>
                  <span className="zug-ziel-kopf"><b>{zielName(t.id)}</b>{anZahl(t.id) > 1 ? <i>{anZahl(t.id)}×</i> : null}</span>
                  <span className="zug-ziel-tp">
                    {t.art === 'held' ? (t.charId === (held || {}).id ? 'du' : 'Held') : (t.zustand || '')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {zu && gruppen.length > 1 && (
          <button type="button" className="ziel-mehr" onClick={() => setAuchFreunde(true)}>Verbündete zeigen</button>
        )}
      </div>
    );
  };

  const wurfBlock = () => {
    const r = reihe[aktiv] || {};
    return (
      <div className="zug-block wurf-block">
        <div className="zug-label">🎲 Zum Treffen {p.bonus != null
          ? <span className="wurf-bonus">W20 {p.bonus >= 0 ? '+ ' + p.bonus : '− ' + Math.abs(p.bonus)}</span> : null}</div>
        {reihe.length > 1 && (
          <div className="wurf-reihen">
            {reihe.map((x, i) => (
              <span className={'wurf-reihe' + (i === aktiv ? ' an' : '')} key={i}>
                <button type="button" onClick={() => setAktiv(i)}>
                  <i>{i + 1}.</i> {zielName(x.id) || 'Wen?'} <b>{x.wurf != null ? x.wurf : '–'}</b></button>
                <button type="button" className="fx-del" title="Diesen Angriff weglassen" onClick={() => {
                  setReihe(l => l.filter((_, j) => j !== i)); setAktiv(k => Math.max(0, k > i || k === reihe.length - 1 ? k - 1 : k)); }}>✕</button>
              </span>
            ))}
          </div>
        )}
        <div className="wurf-feld">
          <W20Feld nat={r.nat} onNat={natSetzen} />
          <label className={'wurf-summe' + (r.nat === 20 ? ' zwanzig' : r.nat === 1 ? ' eins' : '')}>
            <span>{r.nat ? r.nat + (p.bonus ? (p.bonus > 0 ? ' + ' : ' − ') + Math.abs(p.bonus) : '') : 'gesamt'}</span>
            <ZahlFeld key={aktiv + ':' + r.nat} sofort min={-20} max={99} inputMode="numeric" wert={r.wurf == null ? '' : r.wurf} leerWert={null}
              placeholder="?" aria-label="Gesamter Wurf zum Treffen" onWert={v => wurfSetzen(aktiv, {wurf: v})} />
            <em>{r.nat === 20 ? 'Natürliche 20!' : r.nat === 1 ? 'Natürliche 1' : 'Segen & Co. hier dazu'}</em>
          </label>
        </div>
        <button type="button" className="sf-dazu schlicht" disabled={reihe.length >= 12}
          onClick={() => { setReihe(l => [...l, {id: (l[l.length - 1] || {}).id || '', nat: 0, wurf: null}]); setAktiv(reihe.length); }}>
          ＋ noch ein Angriff</button>
      </div>
    );
  };

  const womitBlock = () => (
    <div className="womit">
      <span className="womit-name">{(ANSAGE_ARTEN.find(x => x.k === wahl.art) || {}).sym} <b>{gegenstand.name}</b>
        {wurf ? <i>{wurf}{wirkung && wirkung.schadensart ? ' ' + wirkung.schadensart : ''}</i>
          : wahl.art === 'angriff' ? <i>{waffeWerte(gegenstand, werte).dmgStr}{gegenstand.damageType ? ' ' + gegenstand.damageType : ''}</i> : null}</span>
      {mitWaffe && (
        <span className="womit-waffe" role="group" aria-label="Mit welcher Waffe">
          {kampfWaffen(held).length ? kampfWaffen(held).map(w => (
            <button type="button" key={w.id || w.name} className={'womit-taste' + (w === waffe ? ' an' : '')}
              onClick={() => setWahl({...wahl, waffe: w.name || ''})}>⚔ {w.name}</button>
          )) : <i>Keine Waffe im Bogen.</i>}
        </span>
      )}
      <GradWahl held={held} wahl={wahl} setWahl={setWahl} />
      {gegenstand.description && (
        <details className="zug-beschreibung">
          <summary>Was es tut</summary>
          <div className="zug-beschreibung-text" dangerouslySetInnerHTML={{__html: sanitizeHtml(gegenstand.description)}} />
        </details>
      )}
    </div>
  );

  const vorratBlock = andereEntwuerfe.length > 0 && (
    <div className={'zug-block ks-vorrat' + (duDran ? ' dran' : '')}>
      <div className="zug-label">📥 Vorbereitet{duDran ? ' — du bist dran' : ''}</div>
      <AnsageVorrat held={held} vorrat={andereEntwuerfe} liste={liste}
        onSenden={eingebettet ? onVorratSenden : undefined} onWeiter={onLaden} onWeg={onEntwurfWeg} />
    </div>
  );

  // Im Vollbild des Kampfes steht die Ansage rechts im Fenster und nicht
  // als Dialog darueber — sonst verdeckte sie die Reihe, um die es geht.
  const leib = (
    <div className={'zug-fenster ansage-schritte' + (eingebettet ? ' eingebettet' : '')} onClick={e=>e.stopPropagation()}>
      {!eingebettet && (
        <div className="zug-kopf">
          <span className="zug-titel">✍ {held ? held.name : 'Ansage'}</span>
          <span className="zug-wer">Runde {runde} · was hast du vor?</span>
        </div>
      )}
      <div className="ansage-rolle">
        {laufende.length > 0 && (
          <div className="laeufe">
            {laufende.map(a => (
              <AnsageLauf key={a.id + ':' + (a.wuerfe || []).map(w => w.u).join()} a={a} setDefs={setDefs} karte={karte}
                held={(helden || []).find(h => h.id === a.charId) || held}
                onFolge={onFolge} onZurueck={onZurueck} onWeg={() => setZuletztId(null)} />
            ))}
            {platz && (
              <div className={'zug-platz' + (platz.gestrichen ? '' : ' leer')}>
                {platz.gestrichen
                  ? '◈ ' + (platz.statt ? 'Der ' + platz.statt + '. Grad war leer — ' : '') + 'Platz vom '
                    + platz.grad + '. Grad gestrichen, noch ' + platz.frei + '.'
                  : '◈ Kein Platz vom ' + platz.grad + '. Grad mehr frei — nichts gestrichen.'}
              </div>
            )}
          </div>
        )}

        <div className="schritt-leiste" role="tablist" aria-label="Schritte der Ansage">
          {sichtbar.map((s, idx) => (
            <button type="button" key={s.k} role="tab" data-schritt={s.k} aria-selected={s.n === schritt}
              className={'schritt' + (s.n === schritt ? ' an' : '') + (s.n < schritt ? ' fertig' : '')}
              disabled={s.n > weit} onClick={() => setSchritt(s.n)}>
              <span className="schritt-zahl">{idx + 1}</span>
              <span className="schritt-text"><b>{s.titel}</b>{s.n < schritt && wertVon(s.n) ? <i>{wertVon(s.n)}</i> : null}</span>
            </button>
          ))}
        </div>

        <div className="zug-leib" key={schritt}>
          {/* 1 — was. Oben die Art der Handlung, darunter die Kacheln. */}
          {schritt === 0 && (<>
            {vorratBlock}
            <div className="typ-wahl" role="radiogroup" aria-label="Welche Handlung">
              {ANSAGE_TYPEN.map(x => (
                <button type="button" key={x.k} role="radio" aria-checked={typ === x.k}
                  className={'typ-taste ' + x.k + (typ === x.k ? ' an' : '')} onClick={() => setTyp(x.k)}>
                  <span className={'an-typ ' + x.k}>{x.kurz}</span>{x.l}</button>
              ))}
            </div>
            {zuletzt.length > 0 && (
              <div className="zug-block">
                <div className="zug-label">↻ Noch einmal</div>
                <div className="zuletzt">
                  {zuletzt.map(({e, w}, i) => (
                    <button type="button" key={i} className="zuletzt-taste"
                      onClick={() => { zumZiel(w, e.zielIds); }}>
                      {(ANSAGE_ARTEN.find(x => x.k === e.art) || {}).sym} {e.was}{e.waffe ? ' mit ' + e.waffe : ''}
                      {e.grad ? ' · ' + e.grad + '. Grad' : ''}</button>
                  ))}
                </div>
              </div>
            )}
            <div className="schritt-kacheln">
              {ANSAGE_ARTEN.map(x => (
                <button type="button" key={x.k} disabled={!anzahl[x.k]}
                  className={'schritt-kachel' + (x.k === 'frei' ? ' schmal' : '')}
                  onClick={() => {
                    const w = {art: x.k, i: null, grad: 0, suche: '', dazu: []};
                    if (x.k === 'frei') { setWahl(w); setReihe([]); gehe(2); }
                    else { setWahl(wahl.art === x.k ? {...wahl, suche: ''} : w); gehe(1); }
                  }}>
                  <span className="schritt-sym">{x.sym}</span>
                  <b>{x.l}</b>
                  <i>{anzahl[x.k] ? x.wort(anzahl[x.k])
                      : x.k === 'gegenstand' ? 'nichts für den Kampf markiert' : 'nichts im Bogen'}</i>
                </button>
              ))}
            </div>
          </>)}

          {/* 2 — womit: die Karten wie im Bogen. Ein Tipp, und es geht weiter. */}
          {schritt === 1 && (
            <AktionsWahl held={held} wahl={wahl} setWahl={waehlen} wer="du" setDefs={setDefs} teil="liste" typ={typ} />
          )}

          {/* 3 — auf wen, und der Wurf. */}
          {schritt === 2 && (<>
            {gegenstand && womitBlock()}
            {zielBlock()}
            {mitWurf && wurfBlock()}
            {!mitWurf && gegenstand && p.wert && (
              <div className="zug-block">
                <div className="zug-label">{(p.heilt ? 'Heilung' : 'Schaden') + ' — wenn du schon gewürfelt hast'}</div>
                <SchadenFelder held={held} s={vorab} setS={setVorab} setDefs={setDefs}
                  a={{art: wahl.art, was: gegenstand.name, grad: wahl.grad, waffe: wahl.waffe}} />
              </div>
            )}
            <div className="ansage-mehr">
              <textarea className="zug-frei" value={text} onChange={e=>setText(e.target.value)} rows={wahl.art === 'frei' ? 3 : 1}
                maxLength={500} aria-label="Beschreibung deiner Aktion"
                placeholder={wahl.art === 'frei' ? 'Ich springe hinter den Karren und schneide das Seil durch.' : 'Wie sieht das aus? (freiwillig)'} />
              <label className="an-geheim"><input type="checkbox" checked={geheim} onChange={e=>setGeheim(e.target.checked)} />
                <span>🔒 Nur für die Spielleitung</span></label>
              {p.pruef === 'wurf' && wahl.art !== 'angriff' && !waffe && (
                <label className="an-geheim"><input type="checkbox" checked={ohneWurf} onChange={e=>setOhneWurf(e.target.checked)} />
                  <span>Trifft von selbst, kein Angriffswurf</span></label>
              )}
            </div>
          </>)}

          {schritt === 0 && erledigt.length > 0 && (
            <div className="zug-block erledigt">
              <div className="zug-label">Schon geschehen</div>
              <div className="an-liste">{erledigt.slice(-5).map(a => <AnsageZeile key={a.id} a={a} karte={karte} stand />)}</div>
            </div>
          )}
        </div>
      </div>

      {(schritt > 0 || !eingebettet) && (
        <div className="zug-fuss">
          {schritt > 0 && <button className="btn-icon" onClick={() => setSchritt(schritt === 2 && wahl.art === 'frei' ? 0 : schritt - 1)}>← Zurück</button>}
          <span className="zug-hinweis">{schritt === 1 ? 'Tipp an, was du nimmst.'
            : schritt === 2 ? (fehlt || (mitWurf && reihe.some(r => r.wurf == null) ? 'Ohne Zahl geht es auch — dann sagst du sie am Tisch.' : '')) : ''}</span>
          {onParken && schritt > 0 && (
            <button className="btn-icon an-parken" onClick={parken}
              title="In den Vorrat legen — und abschicken, wenn du dran bist">📥 Für später</button>
          )}
          {eingebettet ? null : <button className="btn-cancel" onClick={onAbbrechen}>{meine.length ? 'Schließen' : 'Abbrechen'}</button>}
          {schritt === 2 && (
            <button className="btn-save" disabled={!!fehlt || laeuft} onClick={senden}>
              {laeuft ? 'Wird gesendet…'
                : mitWurf && reihe.every(r => r.wurf != null) ? '📣 ' + reihe.map(r => r.wurf).join(' und ') + ' — trifft das?'
                : '📣 Ansagen'}</button>
          )}
        </div>
      )}
    </div>
  );
  return eingebettet ? leib : <Fenster onClick={onAbbrechen}>{leib}</Fenster>;
};
