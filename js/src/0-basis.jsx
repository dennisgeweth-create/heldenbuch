// Heldenbuch — gemeinsame Grundlagen für alle folgenden Quelldateien.
//
// build.js setzt js/src/*.jsx in Dateinamen-Reihenfolge zu einem Skript
// zusammen; alle Dateien teilen sich deshalb einen Geltungsbereich. Was hier
// steht, gilt überall.
//
// Vorausgesetzt aus dem <head> von index.html: React, ReactDOM, js/data.js,
// js/util.js und der API-Client aus dem einfachen <script>-Block.

const { useState, useEffect, useRef } = React;
const apiLoad = apiLoadChars;
const apiSave = apiSaveChars;

// ── Ein Zahlenfeld, das man leeren darf ──────────────────────────
// Die Felder im Heldenbuch schrieben ihren Wert bei jedem Tastendruck
// zurueck: Number('') ist 0, und mit Math.max(1, …) wurde daraus eine 1.
// Wer eine 12 eintragen wollte, musste sie ueber die stehengebliebene
// Ziffer schreiben — loeschen ging nicht, das Feld fuellte sich sofort
// wieder. Genau das machte das Eintragen von Mengen umstaendlich.
//
// Hier gilt, solange jemand im Feld steht, was er getippt hat — auch
// nichts. Erst beim Verlassen wird daraus eine Zahl: Enter uebernimmt,
// Escape verwirft, ein leeres Feld faellt auf leerWert zurueck oder,
// wenn es keinen gibt, auf den alten Wert.
//
// Nebenbei spart es Schreibvorgaenge: aus "123" wurden bisher drei
// Speicherlaeufe, jetzt ist es einer.
//
// Mit "sofort" wandert die Zahl schon beim Tippen nach aussen, waehrend
// im Feld weiter der Rohtext steht. Das brauchen Fenster, die noch etwas
// anderes an der Zahl haengen haben — die Schaltflaeche "Anwenden" im
// Schadensfenster war ausgegraut, solange die getippte Zahl nur im Feld
// stand, und eine ausgegraute Schaltflaeche nimmt keinen Klick an: sie
// loeste nicht einmal das Verlassen des Feldes aus. Wer 7 eintippte und
// klickte, sah gar nichts geschehen.
const ZahlFeld = ({ wert, onWert, min, max, leerWert, sofort, onKeyDown, ...rest }) => {
  const [roh, setRoh] = useState(null);          // null = zeig, was von aussen kommt
  const zeigen = roh !== null ? roh
    : (wert === undefined || wert === null || wert === '' ? '' : String(wert));

  // Aus dem, was im Feld steht, eine Zahl machen — oder undefined, wenn
  // daraus (noch) keine wird, etwa bei "-" oder "1e".
  const alsZahl = (t) => {
    t = String(t).trim();
    if (t === '') return (leerWert !== undefined ? leerWert : wert);
    let n = Number(t.replace(',', '.'));
    if (!Number.isFinite(n)) return undefined;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    return n;
  };

  const festhalten = () => {
    if (roh === null) return;
    let n = alsZahl(roh);
    if (n === undefined) n = wert;
    setRoh(null);
    if (n !== wert) onWert(n);
  };

  return (
    <input type="number" {...rest}
      min={min} max={max}
      value={zeigen}
      onChange={e => {
        setRoh(e.target.value);
        if (!sofort) return;
        const n = alsZahl(e.target.value);
        if (n !== undefined && n !== wert) onWert(n);
      }}
      onBlur={festhalten}
      onKeyDown={e => {
        if (e.key === 'Enter')  { festhalten(); }
        if (e.key === 'Escape') { setRoh(null); e.currentTarget.blur(); }
        if (onKeyDown) onKeyDown(e);
      }} />
  );
};

// ── Eine Liste als Text einfügen ─────────────────────────────────
// Beute und Gegner entstehen am Tisch als Aufzählung: auf einem Zettel,
// in einer Nachricht, in der Antwort einer KI. Sie danach Zeile für
// Zeile in Felder zu übertragen, scheut jeder — und dann steht es
// nirgends.
//
// Der Baustein bringt das Feld mit, die Anweisung zum Kopieren und die
// Rückmeldung. Was der Text bedeutet, weiss nur das Fenster, das ihn
// liest: `onText` bekommt ihn roh und antwortet mit {gut, meldung}.
// Zugeklappt steht hier nur ein Knopf — wer von Hand tippt, soll ihn
// nicht jedes Mal wegschieben.
const ListeEinfuegen = ({ anweisung, platzhalter, aufschrift, onText }) => {
  const [offen, setOffen] = useState(false);
  const [roh, setRoh] = useState('');
  const [meldung, setMeldung] = useState('');
  const [zeigAnweisung, setZeigAnweisung] = useState(false);
  const [kopiert, setKopiert] = useState(false);
  const anweisungFeld = useRef(null);

  const uebernehmen = () => {
    const a = onText(roh) || {};
    setMeldung(a.meldung || '');
    if (a.gut) { setRoh(''); setOffen(false); }
  };

  // Kopieren geht auf zwei Wegen, und einer davon fehlt ohne HTTPS.
  // Deshalb liegt die Anweisung in einem Feld: markiert ist sie in
  // jedem Fall, und wer mag, nimmt sie mit der Tastatur.
  const kopieren = () => {
    const f = anweisungFeld.current;
    if (f) { f.focus(); f.select(); }
    const fertig = () => { setKopiert(true); setTimeout(() => setKopiert(false), 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(anweisung).then(fertig, () => {});
    } else {
      try { if (document.execCommand('copy')) fertig(); } catch (e) {}
    }
  };

  return (
    <div className="liste-einfuegen">
      <button className="bj-taste liste-einfuegen-auf"
        onClick={()=>{ setOffen(o => !o); setMeldung(''); }}>
        📋 {offen ? 'Liste zuklappen' : (aufschrift || 'Liste einfügen')}
      </button>
      {offen && (
        <>
          <textarea className="form-input liste-roh" value={roh} rows={7}
            placeholder={platzhalter}
            onChange={e=>{ setRoh(e.target.value); setMeldung(''); }} />
          <div className="liste-einfuegen-fuss">
            <button className="bj-taste" onClick={()=>setZeigAnweisung(a => !a)}>
              {zeigAnweisung ? 'Anweisung zu' : 'Anweisung für eine KI'}
            </button>
            <button className="btn-save" disabled={!roh.trim()} onClick={uebernehmen}>
              Übernehmen
            </button>
          </div>
          {zeigAnweisung && (
            <div className="liste-anweisung">
              <div className="ass-warum">Diesen Text der KI vorlegen und unten anhängen,
                was gebraucht wird. Was zurückkommt, kommt hier oben hinein.</div>
              <textarea className="form-input liste-roh" readOnly rows={8}
                ref={anweisungFeld} value={anweisung} />
              <button className="bj-taste" onClick={kopieren}>
                {kopiert ? '✓ Kopiert' : 'Anweisung kopieren'}
              </button>
            </div>
          )}
        </>
      )}
      {meldung && <div className="liste-meldung">{meldung}</div>}
    </div>
  );
};

// ── Die Ausgabe ─────────────────────────────────────────────────
// Steht an einer Stelle und wird an zweien gezeigt: im Logo der
// Heldenleiste und in der schmalen Ansicht.
const HB_VERSION = 'v6.25.1';
// Merkt je Tab, dass die Spielleitung ueber ihr Konto im DM-Modus war —
// ein Neuladen bringt sie dorthin zurueck (4-app.jsx).
const DM_MERKER = 'hb_dm_modus';

// Das Bild eines Gegenstands (js/gegenstaende.js): mehrfarbig, wo es groß
// steht. Ohne eigenes Icon — oder mit dem alten Rucksack, der für alles
// stand — rät es nach dem Namen: ein „Kettenhemd" zeigt ein Kettenhemd.
const gegenstandZeichen = (g) => {
  const ic = g && g.icon;
  if (ic && ic !== '🎒') return ic;
  const H = window.HB_IKONEN;
  return (H && H.raten && H.raten(g && g.name)) || ic || '🎒';
};
const GegenstandBild = ({ g, zeichen }) => {
  const z = zeichen || gegenstandZeichen(g);
  const H = window.HB_IKONEN;
  return H && H.bild ? H.bild(z) : z;
};

// ── Ein einklappbarer Abschnitt der Einstellungen ────────────────
// Die Einstellungsfenster sind lang geworden — Trefferpunkte, Automat,
// Spielleitung, Konten, Klassen, und in der Verwaltung noch einmal
// dasselbe. Zugeklappt sieht man auf einen Blick, was es gibt;
// aufgeklappt nur das, was man gerade sucht. Deshalb geht alles
// zugeklappt auf.
//
// "kurz" ist die Zeile, die zugeklappt rechts steht: was gerade gilt,
// ohne dass man aufklappen muss.
const EinstBlock = ({ titel, kurz, offenStart, children }) => {
  const [offen, setOffen] = useState(!!offenStart);
  return (
    <div className={'einst-block' + (offen ? ' offen' : '')}>
      <button type="button" className="einst-kopf" aria-expanded={offen}
        onClick={()=>setOffen(o => !o)}>
        <span className="einst-pfeil">{offen ? '▾' : '▸'}</span>
        <span className="einst-titel">{titel}</span>
        {kurz ? <i className="einst-kurz">{kurz}</i> : null}
      </button>
      {offen && <div className="einst-inhalt">{children}</div>}
    </div>
  );
};

// ── Register in einem Bearbeiten-Fenster ─────────────────────────
// Gegenstand, Zauber, Merkmal und Waffe standen als eine lange Spalte
// da: Name, Menge, Rüstung, Wirkung, Beschreibung, Bild, Effekte — und
// man rollte, um das eine Feld zu finden. Jetzt sitzt die Leiste mit
// den Registern im Kopf des Fensters (der beim Rollen stehen bleibt),
// und darunter steht nur die gewählte Seite.
//
// Die anderen Seiten bleiben im Baum, nur verborgen: ein halb getippter
// Tag, der Stand eines Editors und die Prüfungen in dev/echt.html
// überleben so den Wechsel. `zahl` zeigt, wie viel auf einer Seite
// liegt (Effekte, Anhänge), `punkt`, dass dort etwas eingestellt ist.
const ReiterLeiste = ({ reiter, aktiv, onWahl }) => (
  <div className="reiter-leiste" role="tablist">
    {reiter.filter(r => r && !r.weg).map(r => (
      <button key={r.k} type="button" role="tab" data-reiter={r.k}
        aria-selected={aktiv === r.k} title={r.titel}
        className={'reiter-knopf' + (aktiv === r.k ? ' an' : '')}
        onClick={() => onWahl(r.k)}>
        {r.icon ? <span className="reiter-icon">{r.icon}</span> : null}
        <span className="reiter-wort">{r.titel}</span>
        {r.zahl ? <span className="reiter-zahl">{r.zahl}</span>
          : r.punkt ? <span className="reiter-punkt" aria-label="eingestellt" /> : null}
      </button>
    ))}
  </div>
);
const ReiterSeite = ({ k, aktiv, children }) => (
  <div className="reiter-seite" role="tabpanel" data-seite={k} hidden={k !== aktiv}>
    {children}
  </div>
);

// ── Ein Bearbeiten-Fenster ist ein Fenster ────────────────────
// Bisher war jeder Dialog ein Vorhang: er lag in der Mitte, nahm den
// ganzen Schirm, und wer nachsehen wollte, was dahinter steht — der
// eigene Bogen, die Liste, der Kampf —, musste ihn schliessen und die
// Eingaben aufgeben.
//
// Jetzt hat jeder Dialog eine Titelzeile, an der man ihn beiseite
// schiebt, und einen Knopf, der ihn auf genau diese Zeile zusammen-
// klappt. Zugeklappt faellt der Vorhang weg: das Heldenbuch dahinter
// ist wieder zu bedienen, und der Dialog wartet als schmaler Balken,
// bis man ihn wieder aufklappt. Auf dem Telefon liegt dieser Balken am
// unteren Rand — dort, wo der Dialog ohnehin aufgeht.
//
// Damit dafuer nicht dreissig Dialoge einzeln umgeschrieben werden
// mussten, arbeitet das Fenster am fertigen Baum: es nimmt den Dialog,
// den es umschliesst, markiert dessen erstes Kind als Kopf — die
// Titelzeile, die jeder ohnehin hat — und haengt die beiden Knoepfe
// daneben. Wer <Fenster> statt <div className="form-overlay"> schreibt,
// bekommt alles Weitere geschenkt.
const FENSTER_LUFT = 140;   // so viel bleibt immer greifbar am Rand

// ── Das Schieben, für alle Fenster dasselbe ─────────────────────
// Dialoge, Karte, Kampffenster und Taverne schieben alle hiermit. Solange
// die Hand zieht, wandert nur das Element selbst; erst beim Loslassen
// erfährt es React. Sonst zeichnete jede Mausbewegung das ganze Fenster
// neu — in der Taverne und im Kampf hing es deshalb hinterher.
const fensterLeisteHoehe = () => {
  const l = document.querySelector('.fl-leiste');
  return l ? l.offsetHeight : 0;
};
// Der Kopf bleibt immer zu fassen: nie über den oberen Rand, nie hinter
// die Fensterleiste, und seitlich bleibt ein Stück stehen.
const fensterGrenzen = (p, breite) => ({
  x: Math.round(Math.max(-(breite || 460) + FENSTER_LUFT, Math.min(p.x, (window.innerWidth || 1200) - FENSTER_LUFT))),
  y: Math.round(Math.max(0, Math.min(p.y, (window.innerHeight || 800) - fensterLeisteHoehe() - 60))),
});
// Der Rahmen (im Buch das Leder) ist ebenfalls ein Griff — außer am
// Zipfel unten rechts, dort wird die Größe gezogen.
const fensterZipfel = (e, el) => {
  const r = el.getBoundingClientRect();
  return e.target === el && e.clientX > r.right - 26 && e.clientY > r.bottom - 26;
};
const fensterRahmen = (e, el) => {
  if (e.target !== el || e.pointerType === 'touch' || fensterZipfel(e, el)) return false;
  const r = el.getBoundingClientRect(), rand = el.clientLeft;
  return rand > 3 && (e.clientX < r.left + rand || e.clientX > r.right - rand
                   || e.clientY < r.top + rand || e.clientY > r.bottom - rand);
};
// start(p) kommt beim ersten echten Zug — ein bloßer Klick auf den Kopf
// schiebt nichts —, fertig(p) beim Loslassen.
const fensterZiehen = (e, el, {start, fertig}) => {
  if (!el || e.button > 0) return;
  const r = el.getBoundingClientRect();
  const id = e.pointerId, x0 = e.clientX, y0 = e.clientY;
  let p = null;
  const bewegen = (ev) => {
    if (ev.pointerId !== id) return;
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!p && Math.hypot(dx, dy) < 4) return;
    const neu = !p;
    p = fensterGrenzen({x: r.left + dx, y: r.top + dy}, r.width);
    if (neu) {
      document.body.classList.add('schiebt');
      try { el.setPointerCapture(id); } catch (err) {}
      if (start) start(p, r);
    }
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
  };
  const ende = (ev) => {
    if (ev.pointerId !== id) return;
    window.removeEventListener('pointermove', bewegen);
    window.removeEventListener('pointerup', ende);
    window.removeEventListener('pointercancel', ende);
    document.body.classList.remove('schiebt');
    if (p) fertig(p);
  };
  window.addEventListener('pointermove', bewegen);
  window.addEventListener('pointerup', ende);
  window.addEventListener('pointercancel', ende);
};
const fensterZeiger = (e) => {
  const el = e.currentTarget;
  const c = !e.buttons && fensterRahmen(e, el) ? 'grab' : '';
  if (el.style.cursor !== c) el.style.cursor = c;
};
const FENSTER_RAND = 12;    // so viel Abstand bleibt, wenn es hereingeholt wird
const FENSTER_KNOPF_RAND = 12;   // so nah kommen Minimieren und Schließen dem Rand höchstens

// Nicht jeder Dialog kennt einen Weg hinaus, den wir kennen: manche
// schliessen per Klick auf den Hintergrund, andere nur ueber ihren
// eigenen Abbrechen-Knopf. Das Kreuz nimmt, was da ist.
//
// **Nur was ein Wort dransteht.** Ein blosses ✕ galt frueher auch als
// Ausgang — und in einer Liste ist das erste ✕ der Loeschknopf der
// ersten Zeile. Wer das Fenster zumachen wollte, wurde stattdessen
// gefragt, ob die Adamantruestung aus der Datenbank soll. Gesucht wird
// zuerst im Fuss, denn dort steht der Weg hinaus, wenn es einen gibt.
const FENSTER_AUSGANG = /^(abbrechen|schlie(ss|ß)en|fertig|verstanden)$/i;
const fensterAusgang = (el) => {
  if (!el) return null;
  const passt = (b) => !b.classList.contains('fenster-knopf')
    && FENSTER_AUSGANG.test((b.textContent || '').trim());
  return [...el.querySelectorAll('.form-actions button')].find(passt)
      || [...el.querySelectorAll('button')].find(passt)
      || null;
};

// onZu sagt dem Rahmen, wie dieses Fenster zugeht — für die Fälle, in
// denen Suchen die falsche Antwort gibt: das Datenbankfenster hat im
// Fuss mal "Schließen" und mal "Abbrechen", je nachdem, ob gerade ein
// Eintrag bearbeitet wird, und das Kreuz soll beide Male dasselbe tun.
// onClick bleibt, was es war: der Klick auf den Hintergrund.
// Mit `leiste` ({id, titel, symbol, zaehler}) ist das Fenster kein Vorhang,
// sondern schwebt: das Heldenbuch dahinter bleibt bedienbar, das Fenster
// steht in der Fensterleiste und hat statt des Zuklappens ein Minimieren.
// So sind die Fenster gebaut, die man länger offen hat — Laden, Beute,
// Rast, Post, der Bogen als Text, die Datenbank. Formulare bleiben Vorhang.
const Fenster = ({ leiste, ...props }) => {
  if (!leiste) return <FensterLeib {...props} />;
  return <FensterMitLeiste leiste={leiste} {...props} />;
};
const FensterMitLeiste = ({ leiste, ...props }) => {
  const zu = React.useRef(null);
  return (
    <LeistenFenster id={leiste.id} titel={leiste.titel} symbol={leiste.symbol} zaehler={leiste.zaehler}
      onSchliessen={() => zu.current && zu.current()}>
      <FensterLeib {...props} schwebend schliesserRef={zu} />
    </LeistenFenster>
  );
};
const FensterLeib = ({ onClick, onZu, children, schwebend, schliesserRef, ...rest }) => {
  const [pos, setPos] = useState(null);    // null = mittig, wie bisher
  const [zu, setZu]   = useState(false);
  const [ausgang, setAusgang] = useState(false);
  const haus = useRef(null);
  // Was in der Fensterleiste steht, kommt dort wieder, wo man es hingelegt
  // hat. Dialoge dagegen stehen jedes Mal in der Mitte.
  const fensterId = React.useContext(FensterIdCtx);
  const merkName = schwebend && fensterId ? 'hb_fenster:' + fensterId : null;
  const stelleMerken = (p) => {
    if (!merkName) return;
    try {
      if (p) localStorage.setItem(merkName, JSON.stringify({x: p.x, y: p.y}));
      else localStorage.removeItem(merkName);
    } catch (e) {}
  };
  React.useLayoutEffect(() => {
    if (!merkName || !haus.current || (window.innerWidth || 0) <= 640) return;
    let d = null;
    try { d = JSON.parse(localStorage.getItem(merkName) || 'null'); } catch (e) {}
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return;
    const w = haus.current.getBoundingClientRect().width;
    if (!w) return;
    // Hereingeholt, falls der Schirm inzwischen kleiner ist.
    const x = Math.max(FENSTER_RAND, Math.min(d.x, Math.max(FENSTER_RAND, (window.innerWidth || 1200) - w - FENSTER_RAND)));
    setPos({...fensterGrenzen({x, y: d.y}, w), w, w0: w});
  }, []);
  // Wie weit die Knöpfe oben rechts einrücken müssen. Sie stehen im
  // Inhalt des Fensters — bei einem Formular mit 24 Punkten Innenabstand
  // also weit genug vom Rand. Waffe, Gegenstand und Gegnerblatt legen
  // ihren farbigen Kopf aber bis an die Kante, und dort stand das Kreuz
  // einen Punkt vom Rand. Gemessen wird deshalb, nicht angenommen.
  const [einruecken, setEinruecken] = useState(0);
  React.useLayoutEffect(() => {
    const el = haus.current;
    if (!el) return;
    const pad = parseFloat(window.getComputedStyle(el).paddingRight) || 0;
    const noetig = Math.max(0, FENSTER_KNOPF_RAND - pad);
    if (noetig !== einruecken) setEinruecken(noetig);
  });

  useEffect(() => { setAusgang(!!onZu || !!onClick || !!fensterAusgang(haus.current)); },
            [onClick, onZu]);

  const schliessen = () => {
    if (onZu)    { onZu(); return; }
    if (onClick) { onClick({stopPropagation: () => {}}); return; }
    const k = fensterAusgang(haus.current);
    if (k) k.click();
  };
  if (schliesserRef) schliesserRef.current = schliessen;

  // Geschoben wird am Kopf oder am Rahmen — nicht im Inhalt, damit ein
  // Griff daneben nicht aus Versehen das ganze Fenster mitnimmt. Die
  // Größe bleibt dabei, wie sie ist; bis v6.22 wurde das Fenster kürzer,
  // je tiefer man es zog.
  const zugStart = (e) => {
    const el = haus.current;
    if (!el || !e.target.closest) return;
    if ((window.innerWidth || 0) <= 640) return;   // am Telefon liegt es unten fest
    // w ist die Breite, die gerade gilt; w0 die, die das Fenster haben
    // will. Auf einem schmalen Schirm sind sie verschieden, und wird er
    // wieder breit, soll das Fenster seine alte Breite zurueckbekommen.
    const festhalten = (p, r) => setPos(alt => ({w: r.width, w0: r.width, ...alt, x: p.x, y: p.y}));
    // Ein Fenster in der Mitte wüchse am Zipfel nach beiden Seiten und
    // liefe der Maus davon. Es bleibt deshalb erst stehen, wo es steht.
    if (!pos && !zu && fensterZipfel(e, el)) {
      const r = el.getBoundingClientRect();
      festhalten({x: r.left, y: r.top}, r);
      return;
    }
    if (!fensterRahmen(e, el)) {
      if (!e.target.closest('.fenster-kopf')) return;
      if (e.target.closest('button, a, input, select, textarea, [contenteditable]')) return;
    }
    fensterZiehen(e, el, {start: festhalten,
      fertig: (p) => { setPos(alt => alt && ({...alt, x: p.x, y: p.y})); stelleMerken(p); }});
  };
  // Doppelklick auf den Kopf: zurück in die Mitte.
  const zurMitte = (e) => {
    if (!pos || !e.target.closest('.fenster-kopf') || e.target.closest('button, a, input, select, textarea')) return;
    setPos(null); stelleMerken(null);
  };

  // Ein verschobenes Fenster traegt seine Breite als style-Attribut. Wer
  // es am Zipfel zieht, aendert dieselbe Eigenschaft — und das naechste
  // Neuzeichnen wuerde sie zuruecksetzen. Deshalb wird die gezogene
  // Breite in den Zustand uebernommen, sobald sie sich geaendert hat.
  useEffect(() => {
    const el = haus.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const beo = new ResizeObserver(() => setPos(p => {
      if (!p) return p;                    // mittig: da mischt sich niemand ein
      const w = Math.round(el.getBoundingClientRect().width);
      return (!w || Math.abs(w - p.w) < 2) ? p : {...p, w, w0: w};
    }));
    beo.observe(el);
    return () => beo.disconnect();
  }, [pos !== null]);

  // Ein verschobenes Fenster steht in Bildpunkten vom linken oberen Eck.
  // Wird das Browserfenster kleiner, bliebe es liegen, wo es lag — also
  // draussen, mitsamt seinem Abbrechen-Knopf. Es kommt deshalb mit,
  // sobald sich die Groesse aendert, und wird schmaler, wenn es sonst
  // nicht mehr hineinpasst.
  useEffect(() => {
    const anpassen = () => setPos(p => {
      if (!p) return p;
      const b = window.innerWidth || 1200, h = window.innerHeight || 800;
      const w = Math.max(280, Math.min(p.w0 || p.w, b - 2 * FENSTER_RAND));
      const x = Math.max(FENSTER_RAND, Math.min(p.x, Math.max(FENSTER_RAND, b - w - FENSTER_RAND)));
      const y = Math.max(0, Math.min(p.y, Math.max(0, h - fensterLeisteHoehe() - 60)));
      return (w === p.w && x === p.x && y === p.y) ? p : {...p, w, x, y};
    });
    window.addEventListener('resize', anpassen);
    return () => window.removeEventListener('resize', anpassen);
  }, []);

  const kind = React.Children.toArray(children).find(k => React.isValidElement(k));
  if (!kind) return null;

  const innen = React.Children.toArray(kind.props.children);
  const kopfI = innen.findIndex(k => React.isValidElement(k) && typeof k.type === 'string');
  if (kopfI >= 0) {
    innen[kopfI] = React.cloneElement(innen[kopfI], {
      className: ((innen[kopfI].props.className || '') + ' fenster-kopf').trim(),
    });
    innen.splice(kopfI, 0, (
      <div className="fenster-knoepfe" key="hb-fenster-knoepfe"
        style={einruecken ? {paddingRight: einruecken} : undefined}>
        {schwebend ? <MiniKnopf className="fenster-knopf" /> : (
        <button type="button" className="fenster-knopf" onClick={()=>setZu(z=>!z)}
          aria-expanded={!zu} title={zu ? 'Wieder aufklappen' : 'Zuklappen — an das Heldenbuch dahinter'}
          aria-label={zu ? 'Fenster aufklappen' : 'Fenster zuklappen'}>{zu ? '▴' : '▾'}</button>
        )}
        {ausgang && (
          <button type="button" className="fenster-knopf" onClick={schliessen}
            title="Schließen" aria-label="Fenster schließen">✕</button>
        )}
      </div>
    ));
  }

  const gehaeuse = React.cloneElement(kind, {
    ref: haus,
    className: ((kind.props.className || '') + ' fenster'
                + (zu ? ' zu' : '') + (pos ? ' los' : '')).trim(),
    style: {...(kind.props.style || {}),
            ...(pos ? {position: 'fixed', left: pos.x, top: pos.y, width: pos.w,
                       maxWidth: 'none', margin: 0} : null)},
    onPointerDown: zugStart,
    onPointerMove: fensterZeiger,
    onDoubleClick: zurMitte,
    // Ein Klick im Fenster ist kein Klick auf den Hintergrund. Das
    // stand bisher in jedem Dialog einzeln; wer es vergass, dessen
    // Fenster schloss sich beim ersten Knopfdruck darin. Es gehoert
    // hierher, weil es fuer jedes Fenster gilt.
    onClick: (e) => {
      if (kind.props.onClick) kind.props.onClick(e);
      e.stopPropagation();
    },
    children: innen,
  });

  // Wer ein Fenster beiseite schiebt, will sehen, was daneben steht.
  // Der Vorhang verschwindet deshalb, sobald das Fenster verschoben ist
  // - genau wie beim Zuklappen.
  return (
    <div className={'form-overlay' + (zu ? ' zu' : '') + (pos ? ' los' : '') + (schwebend ? ' schwebend' : '')}
      onClick={schwebend ? undefined : onClick} {...rest}>
      {gehaeuse}
    </div>
  );
};

// ── Was sich geändert hat ───────────────────────────────────────
// Die Ausgabe-Nummer war bisher eine Aufschrift. Sie ist der Ort, an
// dem man nachsieht, was neu ist — also führt sie jetzt dorthin.
//
// Gelesen wird die PATCHNOTES.md selbst, und zwar erst beim Öffnen:
// tausend Zeilen bei jedem Start zu laden, um sie einmal im Monat zu
// zeigen, wäre verkehrt. Eine zweite Fassung der Notizen im Programm
// gäbe es nicht — die wäre nach der ersten Auslieferung veraltet.
const PatchnotesStuecke = ({ text }) => (
  <>{patchnotesInline(text).map((s, i) =>
    s.art === 'fett' ? <b key={i}>{s.text}</b>
    : s.art === 'code' ? <code key={i}>{s.text}</code>
    : <React.Fragment key={i}>{s.text}</React.Fragment>)}</>
);

const PatchnotesBlock = ({ b }) => {
  if (b.art === 'kopf')   return <h4 className="pn-kopf"><PatchnotesStuecke text={b.text} /></h4>;
  if (b.art === 'absatz') return <p className="pn-absatz"><PatchnotesStuecke text={b.text} /></p>;
  if (b.art === 'punkte') return (
    <ul className="pn-punkte">
      {b.zeilen.map((z, i) => <li key={i}><PatchnotesStuecke text={z} /></li>)}
    </ul>
  );
  if (b.art === 'code') return <pre className="pn-code">{b.zeilen.join('\n')}</pre>;
  if (b.art === 'tabelle') return (
    // Eine Tabelle rollt in ihrem eigenen Rahmen zur Seite; das Fenster
    // selbst soll dabei stehen bleiben.
    <div className="pn-tabelle-rahmen">
      <table className="pn-tabelle">
        <thead><tr>{b.kopf.map((z, i) => <th key={i}><PatchnotesStuecke text={z} /></th>)}</tr></thead>
        <tbody>
          {b.reihen.map((r, i) => (
            <tr key={i}>{r.map((z, j) => <td key={j}><PatchnotesStuecke text={z} /></td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return null;
};

const PatchnotesFenster = ({ onSchliessen }) => {
  const [text, setText] = useState(null);        // null = lädt, '' = ging nicht

  useEffect(() => {
    // Mit derselben Ausgabe-Nummer wie die übrigen Dateien: ohne sie käme
    // nach einer Auslieferung der Stand von gestern aus dem Zwischenspeicher.
    const s = document.querySelector('script[src*="app.js"]');
    const v = s ? ((s.getAttribute('src') || '').split('?')[1] || '') : '';
    let weg = false;
    fetch('PATCHNOTES.md' + (v ? '?' + v : ''))
      .then(r => r.ok ? r.text() : Promise.reject(new Error(r.status)))
      .then(t => { if (!weg) setText(t); }, () => { if (!weg) setText(''); });
    return () => { weg = true; };
  }, []);

  const ausgaben = text ? patchnotesAusgaben(text) : [];

  return (
    <Fenster onClick={onSchliessen} leiste={{id: 'patchnotes', titel: 'Was sich geändert hat', symbol: '📜'}}>
      <div className="form-modal pn-fenster">
        <div className="form-title">📜 Was sich geändert hat</div>
        <div className="pn-inhalt">
          {text === null && <div className="probe-leer">Wird geladen…</div>}
          {text === '' && (
            <div className="probe-leer">
              Die Patchnotes konnten nicht geladen werden — liegt die
              PATCHNOTES.md neben der index.html?
            </div>
          )}
          {/* Die neueste Ausgabe geht offen auf, die älteren stehen
              zugeklappt darunter: vierzehn Ausgaben am Stück liest
              niemand, aber nachschlagen will man sie können. */}
          {ausgaben.map((a, i) => (
            <EinstBlock key={a.name} titel={a.name} offenStart={i === 0}
              kurz={i === 0 ? 'diese Ausgabe' : ''}>
              {a.bloecke.map((b, j) => <PatchnotesBlock key={j} b={b} />)}
            </EinstBlock>
          ))}
        </div>
        <div className="form-actions">
          <button className="btn-cancel" onClick={onSchliessen}>Schließen</button>
        </div>
      </div>
    </Fenster>
  );
};

// ── Bilder ablegen ───────────────────────────────────────────────
// Bis v5.1 gab es an sieben Stellen sieben verschiedene Bildfelder, und
// alle konnten dasselbe: klicken, Datei suchen, öffnen. Für eine
// Spielleitung, die mitten im Abend das Bild eines Gegners einsetzen
// will, sind das drei Griffe zu viel.
//
// Hier steht das einmal, und es nimmt drei Wege an:
//
//   * hineinziehen — aus dem Dateiverwalter, aus dem Bildbetrachter
//   * anklicken — der alte Weg, für alle, die ihn gewohnt sind
//   * einfügen — Strg+V, wenn irgendwo ein Bild kopiert wurde
//
// Was NICHT geht: ein Bild aus einer fremden Webseite direkt
// hereinziehen. Dabei kommt keine Datei an, sondern eine Adresse, und
// die dürfte der Browser aus Sicherheitsgründen gar nicht in eine
// Leinwand zeichnen. Kopieren und einfügen geht dafür.
const BILD_ART = /^image\//;

// Wer zuletzt aufgemacht hat, fängt das Eingefügte. Sonst schriebe ein
// Strg+V bei zwei offenen Formularen in beide.
let bildAblageZaehler = 0;

// Am Tablet gibt es weder Ziehen noch Strg+V.
const HB_FINGER = !!(window.matchMedia && window.matchMedia('(hover:none) and (pointer:coarse)').matches);
const BildAblage = ({ bild, maxPx, aufschrift, hinweis, hoehe, rund, onBild, onWeg }) => {
  const [ueber, setUeber] = React.useState(false);
  const [laeuft, setLaeuft] = React.useState(false);
  const eingabe = React.useRef(null);
  const nimmRef = React.useRef(null);
  const meins = React.useRef(0);

  const nimm = (datei) => {
    if (!datei) return;
    if (!BILD_ART.test(datei.type || '')) return;
    setLaeuft(true);
    compressImage(datei, maxPx || 800, (daten) => {
      setLaeuft(false);
      if (daten) onBild(daten);
    });
  };
  nimmRef.current = nimm;

  React.useEffect(() => {
    meins.current = ++bildAblageZaehler;
    const einfuegen = (e) => {
      // Nur die jüngste Ablage hört zu, und nie, während jemand in ein
      // Textfeld schreibt — dort ist Strg+V etwas anderes.
      if (meins.current !== bildAblageZaehler) return;
      const z = e.target;
      if (z && /^(INPUT|TEXTAREA|SELECT)$/.test(z.tagName || '')) return;
      if (z && z.isContentEditable) return;
      const sachen = (e.clipboardData && e.clipboardData.items) || [];
      for (let i = 0; i < sachen.length; i++) {
        if (sachen[i].kind === 'file' && BILD_ART.test(sachen[i].type || '')) {
          const d = sachen[i].getAsFile();
          if (d) { e.preventDefault(); nimmRef.current(d); return; }
        }
      }
    };
    document.addEventListener('paste', einfuegen);
    return () => document.removeEventListener('paste', einfuegen);
  }, []);

  const waehlen = () => { if (eingabe.current) eingabe.current.click(); };

  return (
    <div className={'bild-ablage' + (ueber ? ' ueber' : '') + (bild ? ' voll' : '')
        + (rund ? ' rund' : '')}
      style={hoehe ? {minHeight: hoehe} : undefined}
      role="button" tabIndex={0}
      title={bild ? 'Anderes Bild — ziehen, klicken oder Strg+V'
                  : 'Bild hineinziehen, anklicken oder Strg+V'}
      onClick={waehlen}
      onKeyDown={(e)=>{ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); waehlen(); } }}
      // dragover MUSS abgefangen werden, sonst öffnet der Browser das
      // Bild in einem neuen Tab und das Formular ist weg.
      onDragOver={(e)=>{ e.preventDefault(); if (!ueber) setUeber(true); }}
      onDragEnter={(e)=>{ e.preventDefault(); setUeber(true); }}
      onDragLeave={(e)=>{ if (!e.currentTarget.contains(e.relatedTarget)) setUeber(false); }}
      onDrop={(e)=>{
        e.preventDefault(); setUeber(false);
        const d = e.dataTransfer;
        const datei = d && d.files && d.files[0];
        if (datei) nimm(datei);
      }}>

      {bild && <img className="bild-ablage-bild" src={bild} alt="" />}

      <div className="bild-ablage-text">
        {laeuft ? <b>Wird verkleinert…</b>
          : ueber ? <b>Loslassen</b>
          : <>
              <b>{aufschrift || (bild ? '🖼 Anderes Bild' : '📷 Bild')}</b>
              <i>{hinweis || (HB_FINGER ? 'antippen' : 'ziehen · klicken · Strg+V')}</i>
            </>}
      </div>

      <input ref={eingabe} type="file" accept="image/*" style={{display:'none'}}
        onChange={(e)=>{
          const d = e.target.files && e.target.files[0];
          e.target.value = '';        // damit dieselbe Datei erneut geht
          nimm(d);
        }} />

      {bild && onWeg && (
        <button type="button" className="bild-ablage-weg" title="Bild entfernen"
          aria-label="Bild entfernen"
          onClick={(e)=>{ e.stopPropagation(); onWeg(); }}>✕</button>
      )}
    </div>
  );
};

// ── Ein Fenster, das stehen bleibt, wo man es hinschiebt ─────────
// Der Kampf braucht mehrere davon: die Reihenfolge fuer die Runde, die
// Karte fuer die Spielleitung, die Karte fuer die Runde. Alle drei
// sollen sich schieben lassen und sich merken, wo sie zuletzt standen —
// deshalb steht das Schieben hier und nicht dreimal nebenan.
//
// Gemerkt wird je Fenster unter einem eigenen Schluessel. Beim Laden
// wird die Stelle geklemmt: ein Fenster, das seit dem letzten Mal auf
// einem breiteren Schirm stand, waere sonst nicht mehr zu fassen.
//
// Das Ziehen selbst (fensterZiehen) teilen sich alle Fenster, auch die
// Dialoge oben und die Taverne (2f-automat.jsx).
// Und dasselbe fuer die Groesse. Ein Fenster, das am Schreibtisch auf
// neunhundert Punkte gezogen wurde, darf auf dem iPad nicht neunhundert
// Punkte breit aufgehen — sonst haengt sein Fuss unter dem Schirmrand,
// und dort steht der Knopf, den man drueckt.
const schiebeMasz = (g) => {
  if (!g || !(+g.w > 0)) return null;
  const b = window.innerWidth  || 1200;
  const h = window.innerHeight || 800;
  return {w: Math.max(200, Math.min(+g.w, b - 24)),
          h: Math.max(120, Math.min(+g.h, h - 24))};
};

const useSchiebefenster = (schluessel, standard, breite) => {
  const gemerkt = () => {
    try {
      const d = JSON.parse(localStorage.getItem(schluessel) || 'null');
      if (d && Number.isFinite(+d.x)) return d;
    } catch {}
    return null;
  };
  const [pos, setPos] = React.useState(() => {
    const d = gemerkt();
    return fensterGrenzen(d ? {x: +d.x, y: +d.y} : standard, breite);
  });
  const leib = React.useRef(null);
  const uhr = React.useRef(null);
  // Die Stelle steht auch als Referenz da: der Beobachter der Groesse
  // laeuft ausserhalb des Renderns und saehe sonst die Stelle von
  // damals.
  const posRef = React.useRef(pos);
  posRef.current = pos;
  const merken = (p) => {
    // Was schon dasteht, bleibt stehen: wer schiebt, aendert die Groesse
    // nicht, und wer zieht, aendert die Stelle nicht.
    const alt = gemerkt() || {};
    try { localStorage.setItem(schluessel, JSON.stringify({...alt, ...p})); } catch {}
  };
  React.useEffect(() => () => clearTimeout(uhr.current), []);
  const ziehen = (e) => fensterZiehen(e, leib.current, {fertig: (p) => { setPos(p); merken(p); }});
  return {
    pos,
    // An den Leib des Fensters angebracht. Der Browser aendert die
    // Groesse selbst (CSS `resize`); hier wird nur gemerkt, was dabei
    // herauskam — und beim naechsten Mal wieder eingestellt.
    //
    // Die Mindestgroesse steht im Stylesheet, nicht hier: sie haengt am
    // Inhalt, und der weiss es besser als eine Zahl in einem Haken.
    masz: {
      onPointerDown: (e) => { if (fensterRahmen(e, e.currentTarget)) ziehen(e); },
      onPointerMove: fensterZeiger,
      ref: (el) => {
        if (!el || el === leib.current) return;
        leib.current = el;
        const g = schiebeMasz(gemerkt());
        if (g) { el.style.width = g.w + 'px'; el.style.height = g.h + 'px'; }
        if (typeof ResizeObserver === 'undefined') return;
        // Der Beobachter meldet jeden Zwischenschritt beim Ziehen —
        // geschrieben wird erst, wenn die Hand einen Moment still ist.
        const beo = new ResizeObserver(() => {
          clearTimeout(uhr.current);
          uhr.current = setTimeout(() => {
            const b = Math.round(el.getBoundingClientRect().width);
            const h = Math.round(el.getBoundingClientRect().height);
            if (b > 0 && h > 0) merken({...posRef.current, w: b, h});
          }, 400);
        });
        beo.observe(el);
      },
    },
    // Am Kopf des Fensters angebracht. Der Schliessknopf sitzt dort auch
    // und darf nicht mitschieben.
    griff: {
      onPointerDown: (e) => {
        if (e.target.closest('button, a, input, select')) return;
        ziehen(e);
      },
    },
  };
};

// Ob ein Fenster eingeklappt ist. Steht neben der Stelle, weil es
// dasselbe Wesen hat: eine Kleinigkeit, die das Geraet sich merkt.
// Trifft eine Medienabfrage gerade zu? Rendert neu, wenn sich das ändert —
// etwa beim Drehen des Tablets.
const useMedien = (q) => {
  const mm = typeof window !== 'undefined' && window.matchMedia;
  const [b, setB] = React.useState(() => !!mm && window.matchMedia(q).matches);
  React.useEffect(() => {
    if (!mm) return;
    const m = window.matchMedia(q), f = () => setB(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return b;
};

const useEingeklappt = (schluessel, anfang) => {
  const [zu, setZu] = React.useState(() => {
    try {
      const d = localStorage.getItem(schluessel);
      if (d === '0' || d === '1') return d === '1';
    } catch {}
    return !!anfang;
  });
  return [zu, (wert) => setZu(v => {
    const neu = typeof wert === 'function' ? wert(v) : wert;
    try { localStorage.setItem(schluessel, neu ? '1' : '0'); } catch {}
    return neu;
  })];
};

// ── Die Fensterleiste ───────────────────────────────────────────
// Fenster, die man länger offen hat — Tracker, Kampffenster, Karte,
// Taverne —, lassen sich in eine Leiste am unteren Rand legen und von
// dort zurückholen. Minimiert heißt nur versteckt: das Fenster bleibt
// aufgebaut, mit allem, was darin halb getan ist.
//
// Die App hält die Liste (useFensterLeiste) und reicht sie über den
// Kontext weiter. Ein Fenster meldet sich an, indem es in LeistenFenster
// steht; in seinen Kopf setzt es MiniKnopf. Liegt ein Fenster in einem
// anderen — die Karte im Tracker —, merkt es sich das: wer die Karte
// zurückholt, holt den Tracker mit.
const FensterLeisteCtx = React.createContext(null);
const FensterIdCtx = React.createContext(null);

// Was das Gerät sich merkt: welche Fenster offen waren, welche davon in
// der Leiste lagen und welches vorn stand. Gelesen wird einmal beim
// Start — bevor die Anwendung selbst etwas hineinschreibt.
const FL_SPEICHER = 'hb_fensterleiste';
const flGemerkt = (() => {
  try {
    const d = JSON.parse(localStorage.getItem(FL_SPEICHER) || 'null') || {};
    return {offen: Array.isArray(d.offen) ? d.offen : [],
            versteckt: (d.versteckt && typeof d.versteckt === 'object') ? d.versteckt : {},
            vorne: Array.isArray(d.vorne) ? d.vorne : []};
  } catch (e) { return {offen: [], versteckt: {}, vorne: []}; }
})();

const useFensterLeiste = () => {
  const [fenster, setFenster] = React.useState({});     // id → {titel, symbol, zaehler, eltern, reihe, schliessbar}
  const [versteckt, setVersteckt] = React.useState(() => ({...flGemerkt.versteckt}));
  const [vorne, setVorne] = React.useState(() => [...flGemerkt.vorne]);   // hinten … vorn
  const schliesser = React.useRef({});
  const reihe = React.useRef(0);
  const fensterRef = React.useRef(fenster);
  fensterRef.current = fenster;
  const nachVorn = React.useCallback((id) => setVorne(v =>
    v[v.length - 1] === id ? v : [...v.filter(x => x !== id), id]), []);
  const anmelden = React.useCallback((id, info) => {
    schliesser.current[id] = info.schliessen;
    let neu = false;
    setFenster(f => {
      const alt = f[id];
      const schliessbar = !!info.schliessbar;
      if (alt && alt.titel === info.titel && alt.symbol === info.symbol && alt.zaehler === info.zaehler
          && alt.eltern === info.eltern && alt.schliessbar === schliessbar) return f;
      if (!alt) neu = true;
      return {...f, [id]: {titel: info.titel, symbol: info.symbol, zaehler: info.zaehler,
                           eltern: info.eltern || null, schliessbar,
                           reihe: alt ? alt.reihe : ++reihe.current}};
    });
    // Was neu aufgeht, steht vorn — ausser es war beim letzten Mal schon
    // da, dann behält es seinen Platz.
    if (!flGemerkt.vorne.includes(id)) nachVorn(id);
  }, []);
  const abmelden = React.useCallback((id) => {
    delete schliesser.current[id];
    setFenster(f => { if (!f[id]) return f; const n = {...f}; delete n[id]; return n; });
    setVersteckt(v => { if (!v[id]) return v; const n = {...v}; delete n[id]; return n; });
    setVorne(v => v.includes(id) ? v.filter(x => x !== id) : v);
  }, []);
  const minimieren = React.useCallback((id) => setVersteckt(v => ({...v, [id]: true})), []);
  // Zeigen holt die Eltern mit — sonst stünde die Karte sichtbar in einem
  // versteckten Tracker — und stellt das Fenster nach vorn.
  const zeigen = React.useCallback((id) => {
    setVersteckt(v => {
      const f = fensterRef.current;
      let k = id, schritte = 0, geaendert = false;
      const n = {...v};
      while (k && schritte++ < 5) {
        if (n[k]) { delete n[k]; geaendert = true; }
        k = f[k] && f[k].eltern;
      }
      return geaendert ? n : v;
    });
    nachVorn(id);
  }, []);
  const schliessen = React.useCallback((id) => {
    const s = schliesser.current[id];
    if (s) s();
  }, []);

  // Merken. Was beim Start gemerkt war und noch nicht wieder aufging,
  // bleibt eine Weile stehen — die Anwendung braucht ein paar Sekunden,
  // bis Beute, Rast und Laden vom Server da sind.
  const start = React.useRef(Date.now());
  React.useEffect(() => {
    const frisch = Date.now() - start.current < 20000;
    const offen = Object.keys(fenster);
    const merkOffen = frisch ? [...new Set([...offen, ...flGemerkt.offen])] : offen;
    const merkVersteckt = {};
    Object.keys(versteckt).forEach(id => {
      if (versteckt[id] && (fenster[id] || (frisch && flGemerkt.offen.includes(id)))) merkVersteckt[id] = true;
    });
    try {
      localStorage.setItem(FL_SPEICHER, JSON.stringify({offen: merkOffen, versteckt: merkVersteckt,
        vorne: vorne.filter(id => merkOffen.includes(id))}));
    } catch (e) {}
  }, [fenster, versteckt, vorne]);

  return React.useMemo(() => ({fenster, versteckt, vorne, anmelden, abmelden, minimieren, zeigen,
                               schliessen, nachVorn, gemerkt: flGemerkt}),
                       [fenster, versteckt, vorne]);
};

// Ob ein Fenster gerade zu sehen ist — es selbst und alle, in denen es steht.
const leisteSichtbar = (leiste, id) => {
  let k = id, schritte = 0;
  while (k && schritte++ < 5) {
    if (leiste.versteckt[k]) return false;
    k = (leiste.fenster[k] || {}).eltern;
  }
  return true;
};

const LeistenFenster = ({ id, titel, symbol, zaehler, onSchliessen, children }) => {
  const ctx = React.useContext(FensterLeisteCtx);
  const eltern = React.useContext(FensterIdCtx);
  const zu = React.useRef(onSchliessen);
  zu.current = onSchliessen;
  const anmelden = ctx && ctx.anmelden;
  const abmelden = ctx && ctx.abmelden;
  const schliessbar = !!onSchliessen;
  React.useEffect(() => {
    if (!anmelden) return;
    anmelden(id, {titel, symbol, zaehler: zaehler == null ? '' : String(zaehler), eltern, schliessbar,
                  schliessen: () => zu.current && zu.current()});
  }, [anmelden, id, titel, symbol, zaehler, eltern, schliessbar]);
  React.useEffect(() => () => { if (abmelden) abmelden(id); }, [abmelden, id]);
  const versteckt = !!(ctx && ctx.versteckt[id]);
  // Wer vorn steht, bekommt die höchste Ebene. Die Zahl reicht über eine
  // CSS-Variable an das Fenster darin — die Hülle selbst hat keine Box.
  const rang = ctx ? Math.max(0, ctx.vorne.indexOf(id)) : 0;
  return (
    <FensterIdCtx.Provider value={id}>
      <div className="fl-huelle" hidden={versteckt} style={{'--fl-z': Math.min(rang, 9)}}
        onPointerDownCapture={() => { if (ctx && ctx.vorne[ctx.vorne.length - 1] !== id) ctx.nachVorn(id); }}>
        {children}
      </div>
    </FensterIdCtx.Provider>
  );
};

// Der Knopf „—" im Kopf eines Fensters. Steht das Fenster in keiner
// Leiste, gibt es ihn nicht.
const MiniKnopf = ({ className }) => {
  const ctx = React.useContext(FensterLeisteCtx);
  const id = React.useContext(FensterIdCtx);
  if (!ctx || !id) return null;
  return (
    <button type="button" className={'fl-mini' + (className ? ' ' + className : '')}
      onClick={(e)=>{ e.stopPropagation(); ctx.minimieren(id); }}
      title="In die Fensterleiste" aria-label="Minimieren">—</button>
  );
};

// Die Leiste selbst — eine Taskleiste am unteren Rand, eine Zeile hoch.
// Ein Knopf je Fenster: antippen legt ein offenes Fenster hinein und holt
// ein verstecktes heraus, das Kreuz schließt es. Steht sie da, rückt die
// Anwendung über sie (body.mit-fl setzt --fl-h, styles.css): nichts liegt
// darunter, und die Reiterleiste sitzt obendrauf.
const FensterLeiste = () => {
  const ctx = React.useContext(FensterLeisteCtx);
  const liste = ctx ? Object.keys(ctx.fenster).map(id => ({id, ...ctx.fenster[id]}))
    .sort((a, b) => a.reihe - b.reihe) : [];
  const da = liste.length > 0;
  React.useEffect(() => {
    document.body.classList.toggle('mit-fl', da);
    return () => document.body.classList.remove('mit-fl');
  }, [da]);
  if (!da) return null;
  const vorn = ctx.vorne[ctx.vorne.length - 1];
  return (
    <div className="fl-leiste" role="toolbar" aria-label="Fensterleiste">
      {liste.map(f => {
        const sichtbar = leisteSichtbar(ctx, f.id);
        return (
          <div className={'fl-eintrag' + (sichtbar ? ' offen' : ' zu') + (sichtbar && f.id === vorn ? ' vorn' : '')}
            key={f.id}>
            <button type="button" className="fl-knopf" aria-pressed={sichtbar}
              title={sichtbar ? f.titel + ' — in die Leiste' : f.titel + ' — zurückholen'}
              onClick={()=> sichtbar ? ctx.minimieren(f.id) : ctx.zeigen(f.id)}>
              <span className="fl-symbol">{f.symbol}</span>
              <span className="fl-titel">{f.titel}</span>
              {f.zaehler ? <span className="fl-zaehler">{f.zaehler}</span> : null}
            </button>
            {f.schliessbar && (
              <button type="button" className="fl-x" title={f.titel + ' schließen'}
                aria-label={f.titel + ' schließen'} onClick={()=>ctx.schliessen(f.id)}>✕</button>
            )}
          </div>
        );
      })}
    </div>
  );
};

// Und das Fenster selbst. Kopf zum Schieben, ein Dreieck zum Ein- und
// Ausklappen, ein Kreuz zum Schliessen — beides gemerkt, damit der
// Kampf nicht jedes Mal wieder aufgeraeumt werden muss.
const Schiebefenster = ({ schluessel, standard, breite, titel, kopfExtra,
                          zuAnfang, groessbar, onSchliessen, klasse, children, leiste }) => {
  // Mit `leiste` ({id, titel, symbol, zaehler}) steht das Fenster in der
  // Fensterleiste und hat einen Knopf zum Minimieren.
  if (leiste) {
    return (
      <LeistenFenster id={leiste.id} titel={leiste.titel} symbol={leiste.symbol}
        zaehler={leiste.zaehler} onSchliessen={onSchliessen}>
        <Schiebefenster schluessel={schluessel} standard={standard} breite={breite} titel={titel}
          kopfExtra={kopfExtra} zuAnfang={zuAnfang} groessbar={groessbar}
          onSchliessen={onSchliessen} klasse={klasse}>{children}</Schiebefenster>
      </LeistenFenster>
    );
  }
  return <SchiebefensterLeib schluessel={schluessel} standard={standard} breite={breite} titel={titel}
    kopfExtra={kopfExtra} zuAnfang={zuAnfang} groessbar={groessbar}
    onSchliessen={onSchliessen} klasse={klasse}>{children}</SchiebefensterLeib>;
};
const SchiebefensterLeib = ({ schluessel, standard, breite, titel, kopfExtra,
                              zuAnfang, groessbar, onSchliessen, klasse, children }) => {
  const {pos, griff, masz} = useSchiebefenster(schluessel + '_pos', standard, breite);
  const [zu, setZu] = useEingeklappt(schluessel + '_zu', zuAnfang);
  return (
    <div className={'sf-fenster' + (zu ? ' zu' : '') + (groessbar ? ' weit' : '')
                    + (klasse ? ' ' + klasse : '')}
      style={breite ? {left: pos.x, top: pos.y, width: breite}
                    : {left: pos.x, top: pos.y}}
      {...masz}>
      <div className="sf-kopf" {...griff} title="Zum Verschieben ziehen">
        <button type="button" className="sf-klapp" aria-expanded={!zu}
          title={zu ? 'Ausklappen' : 'Einklappen'}
          onClick={()=>setZu(z => !z)}>{zu ? '▸' : '▾'}</button>
        <span className="sf-titel">{titel}</span>
        {kopfExtra}
        <MiniKnopf className="sf-mini" />
        {onSchliessen && (
          <button type="button" className="sf-x" onClick={onSchliessen}
            title="Schließen" aria-label="Schließen">✕</button>
        )}
      </div>
      {/* Jedes Fenster laesst sich am Zipfel groesser und kleiner
          ziehen. Wie klein, steht im Stylesheet: unter seiner
          Mindestgroesse faengt ein Fenster an, Dinge zu verstecken,
          statt sie nur enger zu setzen. */}
      {!zu && <div className="sf-leib">{children}</div>}
    </div>
  );
};
