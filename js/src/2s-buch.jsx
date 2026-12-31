// Heldenbuch — das Buch-Gewand: die beiden Seiten und die Taschen für
// Zauber und Merkmale.
//
// Das Buch füllt den Schirm; was auf einer Seite nicht passt, wird darin
// gerollt, und ein weicher Schatten am Rand zeigt, dass es weitergeht.
// Umgeblättert wird nur von Reiter zu Reiter. Kein transform, filter, mask
// und container-type auf den Seiten: das finge die Dialoge ein, die im
// Bogen aufgehen (position: fixed), oder schöbe sie unter das Buch.

// kennung: wechselt sie, beginnt die Seite von vorn. ort: Stelle im Buch,
// entscheidet nur, in welche Richtung das Blatt fällt. davor/danach:
// {wort, tun} — die Reiter links und rechts von diesem.
// Eine Zeile, die immer ganz dasteht: passt sie nicht, wird die Schrift
// kleiner statt der Text kürzer. Erst unter `min` bricht sie um.
const Passend = ({ className, min, children }) => {
  const zeile = React.useRef(null);
  const einpassen = () => {
    const el = zeile.current;
    if (!el) return;
    el.style.fontSize = ''; el.style.whiteSpace = 'nowrap';
    let g = parseFloat(window.getComputedStyle(el).fontSize);
    for (let i = 0; i < 4 && el.scrollWidth > el.clientWidth && g > min; i++) {
      g = Math.max(min, Math.floor(Math.min(g - 0.3, g * el.clientWidth / el.scrollWidth) * 10) / 10);
      el.style.fontSize = g + 'px';
    }
    if (el.scrollWidth > el.clientWidth) el.style.whiteSpace = 'normal';
  };
  React.useLayoutEffect(einpassen);
  React.useEffect(() => {
    const ro = window.ResizeObserver ? new ResizeObserver(einpassen) : null;
    if (ro) ro.observe(zeile.current.parentElement);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(einpassen);
    return () => { if (ro) ro.disconnect(); };
  }, []);
  return <div className={className} ref={zeile}>{children}</div>;
};

const BuchSeite = ({ className, kennung, ort, davor, danach, kopf, auflage, children }) => {
  const fenster = React.useRef(null);
  const satz = React.useRef(null);
  const [rand, setRand] = React.useState('');
  const [wende, setWende] = React.useState(null);

  const messen = () => {
    const f = fenster.current;
    if (!f) return;
    // Links teilen sich achtzehn Zeilen, was unter Name, Trefferpunkten und
    // Ressourcen übrig ist — gemessen, denn das ist bei jedem Helden anders.
    const liste = /buch-links/.test(className || '') && satz.current.querySelector('.buch-fertigkeiten');
    if (liste) {
      const oben = liste.getBoundingClientRect().top - satz.current.getBoundingClientRect().top;
      const z = Math.max(15.5, Math.min(32, Math.floor((f.clientHeight - oben - 3) / 18 * 10) / 10));
      liste.closest('.buch-attr').style.setProperty('--zeile', z + 'px');
    }
    setRand((f.scrollTop > 4 ? ' mehr-oben' : '') + (f.scrollTop + f.clientHeight < f.scrollHeight - 4 ? ' mehr-unten' : ''));
  };
  React.useEffect(() => {
    // Erst im nächsten Bild: messen ändert die Zeilenhöhe und damit die Höhe
    // des Satzes, der hier beobachtet wird. Gleich im Beobachter gemessen,
    // meldet der Browser „ResizeObserver loop“.
    let bild = 0;
    const ro = window.ResizeObserver ? new ResizeObserver(() => {
      cancelAnimationFrame(bild);
      bild = requestAnimationFrame(messen);
    }) : null;
    if (ro) { ro.observe(fenster.current); ro.observe(satz.current); }
    return () => { cancelAnimationFrame(bild); if (ro) ro.disconnect(); };
  }, []);

  React.useLayoutEffect(messen);

  const vorher = React.useRef(null);
  React.useLayoutEffect(() => {
    const alt = vorher.current;
    vorher.current = {kennung, ort};
    fenster.current.scrollTop = 0;
    messen();
    if (alt && ort !== undefined) setWende(w => ({n: ((w || {}).n || 0) + 1, d: (ort || 0) < (alt.ort || 0) ? -1 : 1}));
  }, [kennung]);

  return (
    <div className={'buch-seite ' + (className || '')}>
      {kopf}
      <div className={'buch-platz' + rand}>
        <div className="buch-ausschnitt" ref={fenster} onScroll={messen}>
          <div className="buch-satz" ref={satz}>{children}</div>
        </div>
      </div>
      <div className="buch-fuss">
        {davor ? <button type="button" className="buch-blaettern" onClick={davor.tun}>« {davor.wort}</button> : <span />}
        <span className="buch-seitenzahl">◆</span>
        {danach ? <button type="button" className="buch-blaettern weiter" onClick={danach.tun}>{danach.wort} »</button> : <span />}
      </div>
      {auflage}
      {wende && <div key={wende.n} className={'buch-wende ' + (wende.d < 0 ? 'zurueck' : 'vor')} aria-hidden="true"
        onAnimationEnd={() => setWende(null)} />}
    </div>
  );
};

// ── Karten in Taschen: Zauber und Merkmale ──────────────────────
// Jede Tasche ist ein kleines Heldenbuch: Leder mit Naht und Bronze-Ecken,
// darin klemmt ein Zettel mit dem Namen. Das Bändchen trägt die Farbe der
// Schule oder Herkunft. Ein Klick zieht den Zettel heraus; sie liegt dann gross auf der Seite, bis man sie zurücksteckt.
const Tasche = ({ name, farbe, heraus, ruht, onZiehen, children }) => {
  const karte = React.useRef(null);
  return (
    <button type="button" className={'tasche' + (heraus ? ' leer' : '') + (ruht ? ' ruht' : '')}
      aria-expanded={heraus} title={name + ' aus der Tasche ziehen'}
      style={{'--schule': farbe}}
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
    <Tasche name={s.name} farbe={schule.border} heraus={heraus} ruht={s.prepared === false} onZiehen={onZiehen}>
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
  const [farbe] = MERKMAL_FARBEN[art] || MERKMAL_FARBEN.sonst;
  const max = mr ? Math.max(0, +mr.r.max || 0) : 0;
  const stufe = m.stufe ? 'Stufe ' + m.stufe : '';
  const wort = (zeit || mr ? stufe : [m.name, stufe].filter(Boolean).join(' · '))
    || (zeit || mr ? '' : {volk: 'Volk', hintergrund: 'Hintergrund', talent: 'Talent', chronik: 'Chronik'}[art] || 'Merkmal');
  return (
    <Tasche name={f.name || 'Ohne Namen'} farbe={farbe} heraus={heraus} onZiehen={onZiehen}
      ruht={(f.effects || []).length > 0 && f.effectsActive === false}>
      {wort && <span>{wort}</span>}
      {ZEIT_WORT[zeit] && <em>{ZEIT_WORT[zeit]}</em>}
      {mr && <strong title={mr.r.name + ': ' + mr.rest + ' von ' + max + ' übrig'}>
        {max <= 4 ? '●'.repeat(mr.rest) + '○'.repeat(Math.max(0, max - mr.rest)) : mr.rest + '/' + max}</strong>}
    </Tasche>
  );
};

const KarteHeraus = ({ von, farbe, onZu, children }) => {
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
        <div className="karten-buch" style={{'--schule': farbe}}>{children}</div>
        <button type="button" className="zauber-zurueck" onClick={zurueck}>↩ Zurück in die Tasche</button>
      </div>
    </div>
  );
};
