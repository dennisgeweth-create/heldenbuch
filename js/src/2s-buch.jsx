// Heldenbuch — das Buch-Gewand: eine Seite, die blättert, und die Taschen
// für Zauber und Merkmale.
//
// Eine Buchseite rollt nicht. BuchSeite misst ihren Inhalt, bricht ihn mit
// buchSeiten (js/util.js) um und zeigt immer genau eine Seite; geblättert
// wird unten, mit dem Mausrad oder von selbst, wenn ein Feld auf einer
// anderen Seite den Fokus bekommt. Der Inhalt bleibt dabei ein einziges
// Stück — verschoben wird nur der Ausschnitt (scrollTop). Kein transform
// und kein container-type auf den Seiten: beides finge die Dialoge ein,
// die im Bogen aufgehen (position: fixed).

const BUCH_KOEPFE = '.section-title, .section-head, .block-title, .block-head, .spell-level-header, .buch-rubrik, '
  + '.slots-title, .fx-panel-title, h2, h3, h4';
const BUCH_GANZ = 'svg, canvas, img, video, button, input, select, textarea, .tasche';

// Alles, was beim Umbruch zusammenbleiben soll, mit seinen Kanten.
const buchTeile = (satz) => {
  const oben = satz.getBoundingClientRect().top;
  const teile = [];
  const sammeln = (el) => {
    for (const k of el.children) {
      const st = window.getComputedStyle(k);
      if (st.display === 'none' || st.position === 'fixed') continue;
      const r = k.getBoundingClientRect();
      if (r.height > 0) teile.push({o: r.top - oben, u: r.bottom - oben, kopf: k.matches(BUCH_KOEPFE)});
      if (k.matches(BUCH_GANZ)) continue;
      // Was abschneidet (zugeklappte Beschreibung), hat innen keine Kanten.
      if (st.overflowY !== 'visible' && r.height < 400) continue;
      // Ein langer Absatz darf umbrechen, aber nur zwischen zwei Zeilen.
      if (r.height > 60) for (const n of k.childNodes) {
        if (n.nodeType !== 3 || n.textContent.trim().length < 40) continue;
        const b = document.createRange(); b.selectNodeContents(n);
        for (const z of b.getClientRects()) teile.push({o: z.top - oben, u: z.bottom - oben});
      }
      sammeln(k);
    }
  };
  sammeln(satz);
  return teile;
};

// kennung: wechselt sie, beginnt die Seite von vorn. ort: Stelle im Buch,
// entscheidet nur, in welche Richtung das Blatt fällt. davor/danach:
// {wort, tun} — was vor der ersten und hinter der letzten Seite kommt.
const BuchSeite = ({ className, kennung, ort, davor, danach, kopf, auflage, children }) => {
  const platz = React.useRef(null);
  const fenster = React.useRef(null);
  const satz = React.useRef(null);
  const uhr = React.useRef(null);
  const [seiten, setSeiten] = React.useState([{von: 0, bis: 0}]);
  const [blatt, setBlatt] = React.useState(0);
  const [wende, setWende] = React.useState(null);

  const messen = () => {
    uhr.current = null;
    if (!platz.current || !satz.current) return;
    const neu = buchSeiten(buchTeile(satz.current),
      satz.current.getBoundingClientRect().height, platz.current.clientHeight);
    setSeiten(alt => JSON.stringify(alt) === JSON.stringify(neu) ? alt : neu);
  };
  const messenBald = () => { if (!uhr.current) uhr.current = setTimeout(messen, 40); };
  React.useEffect(() => {
    const ro = window.ResizeObserver ? new ResizeObserver(messenBald) : null;
    if (ro) { ro.observe(platz.current); ro.observe(satz.current); }
    return () => { if (ro) ro.disconnect(); clearTimeout(uhr.current); uhr.current = null; };
  }, []);
  React.useEffect(messenBald);

  const vorher = React.useRef(null);
  React.useLayoutEffect(() => {
    const alt = vorher.current;
    vorher.current = {kennung, ort};
    setBlatt(0);
    messen();
    if (alt && ort !== undefined) setWende(w => ({n: ((w || {}).n || 0) + 1, d: (ort || 0) < (alt.ort || 0) ? -1 : 1}));
  }, [kennung]);

  const n = seiten.length;
  const b = Math.min(blatt, n - 1);
  const s = seiten[b];
  React.useLayoutEffect(() => {
    if (fenster.current) { fenster.current.scrollTop = s.von; fenster.current.scrollLeft = 0; }
  }, [b, s.von, s.bis, kennung]);

  const zeigen = (ziel) => {
    if (ziel === b || ziel < 0 || ziel >= n) return;
    setBlatt(ziel);
    setWende(w => ({n: ((w || {}).n || 0) + 1, d: ziel < b ? -1 : 1}));
  };
  // Der Browser rollt ein fokussiertes Feld ins Bild. Hier heisst das: die
  // Seite aufschlagen, auf der es steht.
  const verrutscht = () => {
    const f = fenster.current;
    if (!f || Math.abs(f.scrollTop - s.von) < 2) return;
    const a = document.activeElement;
    const y = a && a !== f && f.contains(a)
      ? a.getBoundingClientRect().top - satz.current.getBoundingClientRect().top : f.scrollTop + 1;
    const ziel = seiten.findIndex(x => y < x.bis);
    f.scrollTop = s.von; f.scrollLeft = 0;
    if (ziel >= 0) zeigen(ziel);
  };
  const radZeit = React.useRef(0);
  const rad = (e) => {
    if (n < 2 || Math.abs(e.deltaY) < 8) return;
    if (e.target.closest && e.target.closest('.form-overlay')) return;
    for (let el = e.target; el && el !== fenster.current; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(window.getComputedStyle(el).overflowY)) return;
    }
    const jetzt = Date.now();
    if (jetzt - radZeit.current < 380) return;
    radZeit.current = jetzt;
    zeigen(b + (e.deltaY > 0 ? 1 : -1));
  };

  const zurueck = b > 0 ? {wort: 'zurück', tun: () => zeigen(b - 1)} : davor;
  const weiter = b < n - 1 ? {wort: 'umblättern', tun: () => zeigen(b + 1)} : danach;
  return (
    <div className={'buch-seite ' + (className || '')}>
      {kopf}
      <div className="buch-platz" ref={platz} onWheel={rad}>
        <div className="buch-ausschnitt" ref={fenster} onScroll={verrutscht}
          style={{height: n > 1 ? s.bis - s.von : '100%'}}>
          <div className="buch-satz" ref={satz}>{children}</div>
        </div>
      </div>
      <div className="buch-fuss">
        {zurueck ? <button type="button" className="buch-blaettern" onClick={zurueck.tun}>« {zurueck.wort}</button> : <span />}
        <span className="buch-seitenzahl">{n > 1 ? '— ' + (b + 1) + ' von ' + n + ' —' : '◆'}</span>
        {weiter ? <button type="button" className="buch-blaettern weiter" onClick={weiter.tun}>{weiter.wort} »</button> : <span />}
      </div>
      {auflage}
      {wende && <div key={wende.n} className={'buch-wende ' + (wende.d < 0 ? 'zurueck' : 'vor')} aria-hidden="true"
        onAnimationEnd={() => setWende(null)} />}
    </div>
  );
};

// ── Karten in Taschen: Zauber und Merkmale ──────────────────────
// Von der Karte schaut nur der Kopf heraus. Ein Klick zieht sie aus der
// Tasche; sie liegt dann gross auf der Seite, bis man sie zurücksteckt.
const Tasche = ({ name, farbe, tief, heraus, ruht, onZiehen, children }) => {
  const karte = React.useRef(null);
  return (
    <button type="button" className={'tasche' + (heraus ? ' leer' : '') + (ruht ? ' ruht' : '')}
      aria-expanded={heraus} title={name + ' aus der Tasche ziehen'}
      style={{'--schule': farbe, '--schule-tief': tief}}
      onClick={() => { const r = karte.current.getBoundingClientRect();
        onZiehen({x: r.left + r.width / 2, y: r.top + r.height / 2, b: r.width}); }}>
      <span className="tasche-karte" ref={karte}><b>{name}</b></span>
      <span className="tasche-vorn">{children}</span>
    </button>
  );
};

const ZauberTasche = ({ s, heraus, onZiehen }) => {
  const schule = SC[s.school] || SC.Hervorrufung;
  return (
    <Tasche name={s.name} farbe={schule.border} tief={schule.bg} heraus={heraus} ruht={s.prepared === false} onZiehen={onZiehen}>
      <span>{s.castingTime || '—'}</span>
      {/konzentration/i.test(s.duration || '') && <em title="Konzentration">Konz.</em>}
    </Tasche>
  );
};

// Jede Herkunft hat ihre Farbe, wie jede Zauberschule.
const MERKMAL_FARBEN = {
  klasse: ['#94291f', '#3d100b'], volk: ['#2f6b4a', '#12301f'], hintergrund: ['#87631c', '#38260a'],
  talent: ['#6c3a73', '#2c1430'], chronik: ['#34558a', '#14233d'], sonst: ['#6b4a2c', '#2b1a0d'],
};
const MerkmalTasche = ({ held, m, art, heraus, onZiehen }) => {
  const f = m.merkmal, zeit = aktionsZeit(f, 'merkmal'), mr = merkmalRessource(held, f);
  const [farbe, tief] = MERKMAL_FARBEN[art] || MERKMAL_FARBEN.sonst;
  const max = mr ? Math.max(0, +mr.r.max || 0) : 0;
  const stufe = m.stufe ? 'Stufe ' + m.stufe : '';
  const wort = (zeit || mr ? stufe : [m.name, stufe].filter(Boolean).join(' · '))
    || (zeit || mr ? '' : {volk: 'Volk', hintergrund: 'Hintergrund', talent: 'Talent', chronik: 'Chronik'}[art] || 'Merkmal');
  return (
    <Tasche name={f.name || 'Ohne Namen'} farbe={farbe} tief={tief} heraus={heraus} onZiehen={onZiehen}
      ruht={(f.effects || []).length > 0 && f.effectsActive === false}>
      {wort && <span>{wort}</span>}
      {ZEIT_WORT[zeit] && <em>{ZEIT_WORT[zeit]}</em>}
      {mr && <strong title={mr.r.name + ': ' + mr.rest + ' von ' + max + ' übrig'}>
        {max <= 4 ? '●'.repeat(mr.rest) + '○'.repeat(Math.max(0, max - mr.rest)) : mr.rest + '/' + max}</strong>}
    </Tasche>
  );
};

const KarteHeraus = ({ von, onZu, children }) => {
  const karte = React.useRef(null);
  const weg = React.useRef(false);
  const fliegen = (heraus) => {
    const el = karte.current;
    if (!el || !el.animate || !von || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return false;
    const r = el.getBoundingClientRect();
    if (!r.width) return false;
    const dx = von.x - (r.left + r.width / 2), dy = von.y - (r.top + r.height / 2), k = von.b / r.width;
    const tasche = 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')';
    const drueber = 'translate(' + dx + 'px,' + (dy - 70) + 'px) scale(' + k + ')';
    const weglauf = [{transform: tasche, opacity: 0.2}, {transform: drueber, opacity: 1, offset: 0.4}, {transform: 'none', opacity: 1}];
    el.animate(heraus ? weglauf : [{transform: 'none', opacity: 1}, {transform: tasche, opacity: 0.1}],
      {duration: heraus ? 480 : 220, easing: 'cubic-bezier(0.25,0.8,0.3,1)', fill: heraus ? 'none' : 'forwards'});
    return true;
  };
  React.useLayoutEffect(() => { fliegen(true); }, []);
  const zurueck = () => {
    if (weg.current) return;
    weg.current = true;
    if (fliegen(false)) setTimeout(onZu, 200); else onZu();
  };
  React.useEffect(() => {
    const taste = (e) => { if (e.key === 'Escape' && !document.querySelector('.form-overlay:not(.zu)')) zurueck(); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  });
  return (
    <div className="zauber-heraus" onClick={zurueck}>
      <div className="zauber-heraus-karte" ref={karte} onClick={e => e.stopPropagation()}>
        {children}
        <button type="button" className="zauber-zurueck" onClick={zurueck}>↩ Zurück in die Tasche</button>
      </div>
    </div>
  );
};
