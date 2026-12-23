// Heldenbuch — der Kampf, wie ihn die Runde sieht.
//
// Der Kampftracker gehoert der Spielleitung. Was hier steht, ist die
// andere Seite desselben Kampfes: die Reihenfolge, wer dran ist, wie es
// den Figuren geht. Keine Zahlen der Gegner, keine Notizen, kein
// Protokoll — und das nicht, weil diese Ansicht sie weglaesst, sondern
// weil der Server sie gar nicht erst mitschickt (api.php,
// kampfFuerSpieler). Was hier ankommt, darf hier stehen.
//
// Bei den Helden gilt weiter die Regel des Bogens: zeigt das Abenteuer
// die Trefferpunkte offen, stehen die Zahlen da; sonst der Zustand.

// Die Farbe zum Zustand — dieselbe Leiter wie im Bogen, hier ueber den
// Namen gefunden, weil vom Server nur er und ein grober Balken kommen.
const zustandFarbe = (label) =>
  (TP_ZUSTAENDE.find(z => z.label === label) || TP_ZUSTAENDE[TP_ZUSTAENDE.length - 1]).color;

const KampfSichtZeile = ({ t, karte, dran, wartet, helden, setDefs, tpOffen, eigenerHeld, wirkungen,
                           onWahl, gewaehlt }) => {
  const held = t.art === 'held';
  // Der Verbuendete kommt wie ein Gegner an — ohne Zahlen, mit grobem
  // Stand. Dass er auf der Seite der Gruppe steht, sagt der Server dazu.
  const verbuendet = t.lager === 'verbuendet';
  const c    = held ? (helden || []).find(h => h.id === t.charId) : null;
  const w    = c ? charWerte(c, setDefs) : null;

  // Beim Gegner kommt der Zustand fertig vom Server. Beim Helden steht er
  // im Bogen, und ob die Zahl dazu sichtbar ist, entscheidet das
  // Abenteuer — genau wie in der Heldenliste.
  // In einer Gestalt gelten ihre Trefferpunkte (beim Gegner rechnet der
  // Server sie in den groben Stand).
  const g = held && t.gestalt && t.gestalt.hpMax ? t.gestalt : null;
  const zustand = held
    ? (g ? tpZustand(g.hp, g.hpMax) : w ? tpZustand(w.hp, w.maxHp) : null)
    : {label: t.zustand || '—', balken: +t.balken || 0, color: zustandFarbe(t.zustand)};
  const anteil = held
    ? (g ? Math.max(0, Math.min(1, g.hp / Math.max(1, g.hpMax)))
         : w ? Math.max(0, Math.min(1, w.hp / Math.max(1, w.maxHp))) : 0)
    : (+t.balken || 0);
  const farbe = held && tpOffen && w
    ? (anteil > 0.5 ? '#56b183' : anteil > 0.25 ? 'var(--inspiration)' : '#e05a5a')
    : (zustand ? zustand.color : 'var(--text-muted)');

  // Im Vollbild laesst sich ein Held antippen: rechts steht dann sein Bogen.
  const wahl = held && c && onWahl ? {
    role: 'button', tabIndex: 0, 'aria-pressed': !!gewaehlt,
    title: gewaehlt ? 'Sein Bogen steht rechts' : 'Den Bogen von ' + c.name + ' rechts zeigen',
    onClick: () => onWahl(c.id),
    onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWahl(c.id); } },
  } : {};
  return (
    <div className={'ks-zeile' + (dran ? ' dran' : '') + (wartet ? ' wartet' : '')
                    + (held ? ' held' : verbuendet ? ' verbuendet' : ' gegner')
                    + (eigenerHeld ? ' eigen' : '')
                    + (wahl.onClick ? ' waehlbar' : '') + (gewaehlt ? ' gewaehlt' : '')} {...wahl}>
      <div className="ks-ini">{t.ini === null || t.ini === undefined ? '—' : t.ini}</div>
      <div className="ks-name">
        <b>{held ? (c ? c.name : 'Held') : (t.name || 'Gegner')}<NameKuerzel karte={karte} id={t.id} /></b>
        {held && c && <i>{(c.race ? c.race + ' · ' : '') + c.charClass + ' ' + c.level}</i>}
        <div className="ks-marken">
          {dran && <span className="ks-dran">am Zug</span>}
          {eigenerHeld && <span className="ks-eigen">dein Held</span>}
          {verbuendet && <span className="ks-marke gut">🤝 Verbündeter</span>}
          {t.gestalt && t.gestalt.name && <span className="ks-marke gestalt">🐺 {t.gestalt.name}</span>}
          {t.vorteil  && <span className="ks-marke gut">👍 Vorteil</span>}
          {t.nachteil && <span className="ks-marke schlecht">👎 Nachteil</span>}
          {/* Beim Helden aus dem Bogen, beim Gegner aus dem Kampf. */}
          {(() => { const e = held ? (+((c || {}).erschoepfung) || 0) : (+t.erschoepfung || 0);
                    return e > 0 ? <span className="ks-marke ersch">Erschöpfung {e}</span> : null; })()}
          {(t.zustaende || []).map(z => <span className="ks-marke" key={z}>{z}</span>)}
          {/* Was die Helden halten und was auf wem liegt. Wirkungen der
              Gegner kommen gar nicht erst an — das filtert der Server. */}
          {(wirkungen || []).map(w => (
            <span key={w.id + w.rolle} className={'ks-marke wirkung' + (w.konz ? ' konz' : '')}
              title={w.rolle === 'auf' ? 'Von ' + w.von : 'Gewirkt'}>
              {w.rolle === 'von' ? (w.konz ? '◎ ' : '⏳ ') : '◉ '}{w.name}
              {w.rest != null ? ' · ' + wirkungRest(w.rest) : ''}
            </span>
          ))}
        </div>
      </div>
      <div className="ks-tp">
        {held && tpOffen && g ? (
          <span className="ks-zahl" style={{color:farbe}}>{g.hp} <i>/ {g.hpMax}</i></span>
        ) : held && tpOffen && w ? (
          <span className="ks-zahl" style={{color:farbe}}>{w.hp} <i>/ {w.maxHp}</i></span>
        ) : (
          <span className="ks-zustand" style={{color:farbe}}>{zustand ? zustand.label : '—'}</span>
        )}
        <span className="ks-balken">
          <i style={{width:((held && tpOffen ? anteil : (zustand ? zustand.balken : 0)) * 100) + '%',
                     background:farbe}} />
        </span>
      </div>
    </div>
  );
};


// Wie die Taverne: ein Fenster, das ueber der Anwendung liegt, aber
// keine Klicks wegnimmt. Wer waehrend des Kampfes in seinem Bogen
// nachsehen will, tippt einfach dorthin — der Kampf bleibt offen und
// bleibt stehen, wo man ihn hingeschoben hat.
const KS_SPEICHER = 'hb_kampfsicht_fenster';
const KS_BREITE = 460;
// Das Schieben selbst steht in 0-basis.jsx: drei Fenster im Kampf
// wollen dasselbe, und dreimal dasselbe waere dreimal zu pflegen.

// ── Reaktionen ───────────────────────────────────────────────
// Eine Reaktion kommt zwischendurch: der Gegner zaubert, und irgendwer
// wirft einen Gegenzauber dagegen. Bis hierher hiess das: Fenster
// aufmachen, auf „Reaktion" stellen, den Zauber suchen, abschicken —
// vier Griffe fuer etwas, das in einer Sekunde entschieden wird.
//
// Was eine Reaktion ist, steht im Zauber selbst: die Wirkzeit sagt es.
// Damit taucht jeder Gegenzauber und jedes Silberdornen von allein hier
// auf, sobald es im Buch steht, und niemand muss eine Liste pflegen.
const IST_REAKTION = /reaktion/i;
const reaktionsSprueche = (held) => ((held && held.spells) || [])
  .filter(s => IST_REAKTION.test(s.castingTime || '') && s.prepared !== false);

// Ob der Schirm breiter ist als px — und es bleibt, wenn man das Fenster
// zieht oder das Telefon dreht.
const useBreiterAls = (px) => {
  const q = '(min-width: ' + (px + 1) + 'px)';
  const mm = typeof window !== 'undefined' && window.matchMedia;
  const [b, setB] = React.useState(() => !mm || window.matchMedia(q).matches);
  React.useEffect(() => {
    if (!mm) return;
    const m = window.matchMedia(q);
    const f = () => setB(m.matches);
    f();
    if (m.addEventListener) { m.addEventListener('change', f); return () => m.removeEventListener('change', f); }
    m.addListener(f); return () => m.removeListener(f);
  }, [q]);
  return b;
};

// ── Der Bogen im Vollbild ────────────────────────────────────────
// Rechts neben der Reihe: Attribute, Aktionen, Zauber, Merkmale — der
// echte Bogen, nur dieser eine Reiter (Sheet mit `reiter`). Er zeigt den
// gewaehlten Helden, wenn der im Kampf steht (angetippt in der Reihe);
// sonst den eigenen, und ist der nicht offen, einen Knopf dazu.
const KampfBogen = ({ held, reiter, imKampf }) => {
  const ctx = React.useContext(SheetCtx);
  if (!ctx) return null;
  const offenHeld = (ctx.chars || []).find(c => c.id === ctx.sel);
  if (offenHeld && (imKampf || []).includes(offenHeld.id)) {
    return (
      <div className="ks-bogen">
        <div className="ks-bogen-name">📜 {offenHeld.name}
          {held && held.id === offenHeld.id ? <i> · dein Held</i> : null}</div>
        <Sheet reiter={reiter} />
      </div>
    );
  }
  if (!held) return <div className="ks-leer">Tippe links einen Helden an, um seinen Bogen zu sehen.</div>;
  if (ctx.sel !== held.id) {
    const offen = (ctx.chars || []).find(c => c.id === ctx.sel);
    return (
      <div className="ks-bogen-wechsel">
        <span>Im Bogen ist gerade {offen ? <b>{offen.name}</b> : 'kein Held'} offen.</span>
        <button className="btn-save" onClick={()=>ctx.selectChar(held.id)}>Zu {held.name} wechseln</button>
      </div>
    );
  }
  return <div className="ks-bogen"><Sheet reiter={reiter} /></div>;
};
const KS_BOGEN_REITER = ['stats', 'aktionen', 'zauber', 'merkmale'];

const KS_REITER = [
  {k: 'reihe',    l: '⚔ Reihe',      nurSchmal: true},
  {k: 'ansage',   l: '📣 Ansage'},
  // Rettungswuerfe, Fertigkeiten, Attribute — im Kampf oft gefragt.
  {k: 'stats',    l: '🎯 Attribute'},
  {k: 'aktionen', l: '⚔️ Aktionen'},
  {k: 'zauber',   l: '✨ Zauber'},
  {k: 'merkmale', l: '⭐ Merkmale'},
];

const KampfSicht = ({ kampf, helden, eigeneIds, setDefs, tpOffen, onAnsage,
                      eigenerHeld, onReaktion, onSchliessen,
                      vorrat, onVorratSenden, onVorratWeiter, onVorratWeg,
                      onFolge, onZurueck,
                      voll, onVoll, ansageInhalt }) => {
  const {pos, griff, masz} = useSchiebefenster(KS_SPEICHER,
    {x: Math.max(16, (window.innerWidth || 1200) - KS_BREITE - 32), y: 76}, KS_BREITE);
  // Im Vollbild: links die Reihe in der Breite des kleinen Fensters,
  // rechts, was man selbst tut — die Ansage oder ein Reiter des Bogens.
  // Am schmalen Schirm ist die Reihe selbst ein Reiter.
  const breit = useBreiterAls(800);
  const [rechts, setRechtsRoh] = React.useState(() => {
    try { return localStorage.getItem('hb_kampfsicht_rechts') || 'ansage'; } catch { return 'ansage'; }
  });
  const setRechts = (k) => { setRechtsRoh(k); try { localStorage.setItem('hb_kampfsicht_rechts', k); } catch {} };
  // Rechts wechselt nur, wer es selbst antippt — auch am eigenen Zug
  // springt nichts um. Welcher Reiter des Bogens zuletzt stand, merkt
  // sich das Fenster: ein Held aus der Reihe kommt in ihm.
  const letzterBogen = React.useRef(KS_BOGEN_REITER.includes(rechts) ? rechts : 'stats');
  if (KS_BOGEN_REITER.includes(rechts)) letzterBogen.current = rechts;
  const ctx = React.useContext(SheetCtx);
  // Die Karte steht in einem eigenen Fenster daneben. Sie ist beim
  // Ansagen die erste Frage, aber nicht immer — und ein Raster, das die
  // Reihe aus dem Fenster schiebt, hilft niemandem.
  const [karteAuf, setKarteAuf] = useEingeklappt('hb_kampfsicht_karte_auf', false);

  if (!kampf) return null;
  const liste = kampf.teilnehmer || [];
  // Solange nur aufgestellt wird, ist niemand am Zug — und wer dazwischen
  // handelt, steht hier genauso wie am Tisch: er ist der, der gerade
  // handelt, und der unterbrochene wartet.
  const vorb = kampf.phase === 'vorbereitung';
  const dranIdx = vorb ? -1 : Math.max(0, Math.min(liste.length - 1, +kampf.zug || 0));
  const zwIdx = (!vorb && kampf.zwischen)
    ? liste.findIndex(t => t.id === kampf.zwischen) : -1;
  const aktivIdx = zwIdx >= 0 ? zwIdx : dranIdx;
  const namensZug = (t) => !t ? ''
    : (t.art === 'held'
        ? ((helden || []).find(h => h.id === t.charId) || {}).name || 'Held'
        : (t.name || 'Gegner'));
  const dranName = namensZug(liste[dranIdx]);
  // Ein Held aus der Reihe: sein Bogen kommt rechts, im zuletzt
  // gewaehlten Reiter. Sonst geschieht nichts — keine Ansage, kein Ziel.
  const imKampf = liste.filter(t => t.art === 'held' && t.charId).map(t => t.charId);
  const bogenWaehlen = voll && ctx && ctx.selectChar ? (id) => {
    ctx.selectChar(id);
    if (!KS_BOGEN_REITER.includes(rechts)) setRechts(letzterBogen.current);
  } : null;
  const zwName = zwIdx >= 0 ? namensZug(liste[zwIdx]) : '';

  // Reihe, Reaktionen und Ansagen — im kleinen Fenster wie links im
  // Vollbild dieselben. Der Fuss (Vorrat und Knopf zum Ansagen) steht im
  // kleinen Fenster unten, im Vollbild rechts unter „Ansage".
  const mitte = (
        <div className="ks-mitte">
        <div className="ks-liste">
          {liste.length === 0
            ? <div className="ks-leer">Noch steht niemand in der Reihe.</div>
            : liste.map((t, i) => (
                <KampfSichtZeile key={t.id || i} t={t} karte={kampf.karte} dran={i === aktivIdx}
                  wartet={zwIdx >= 0 && i === dranIdx}
                  helden={helden} setDefs={setDefs} tpOffen={tpOffen}
                  eigenerHeld={t.art === 'held' && (eigeneIds || []).includes(t.charId)}
                  onWahl={bogenWaehlen}
                  gewaehlt={!!bogenWaehlen && t.art === 'held' && ctx.sel === t.charId
                    && KS_BOGEN_REITER.includes(rechts)}
                  wirkungen={laufendAn(kampf.laufend, t.id, kampf.runde)} />
              ))}
        </div>

        {/* Der schnelle Weg dazwischen. Steht immer da, nicht nur wenn
            man am Zug ist — genau das ist der Sinn einer Reaktion. */}
        {onReaktion && reaktionsSprueche(eigenerHeld).length > 0 && (
          <div className="ks-reaktion">
            <div className="ks-reaktion-titel">⚡ Reaktion</div>
            <div className="ks-reaktion-tasten">
              {reaktionsSprueche(eigenerHeld).map(s => (
                <button className="ks-reaktion-knopf" key={s.id}
                  title={s.name + (s.level ? ' · ' + s.level + '. Grad' : ' · Zaubertrick')}
                  onClick={()=>onReaktion(s)}>
                  {s.name}
                  {s.level ? <i>{s.level}</i> : null}
                </button>
              ))}
            </div>
          </div>
        )}

        {(kampf.ansagen || []).length > 0 && (
          <div className="ks-ansagen">
            <div className="ks-ansagen-titel">📣 Angesagt</div>
            <div className="an-liste">
              {(kampf.ansagen || []).slice(-8).map(a => (
                <AnsageZeile key={a.id} a={a} karte={kampf.karte} stand
                  wer={((helden || []).find(h => h.id === a.charId) || {}).name || 'Jemand'} />
              ))}
            </div>
          </div>
        )}

          {/* Der Satz steht im rollenden Teil und nicht im Fuss: er wird
              einmal gelesen und danach nie wieder, und in einem schmalen
              Fenster bricht er auf vier Zeilen um — die haetten der Reihe
              den Platz genommen. */}
          <div className="ks-erklaerung">
            Was die Spielleitung notiert, steht hier nicht — und die Trefferpunkte der
            Gegner bleiben ihre Sache. Was du hier siehst, siehst du auch am Tisch.
          </div>
        </div>
  );
  // Was gerade auf eine Zahl wartet: getroffen, jetzt der Schaden.
  const wartend = (kampf.ansagen || []).filter(a => (eigeneIds || []).includes(a.charId) && brauchtSchaden(a));
  const fuss = onAnsage ? (
          <div className="ks-fuss">
            {!voll && wartend.length > 0 && (
              <div className="laeufe">
                {wartend.map(a => (
                  <AnsageLauf key={a.id + ':' + (a.wuerfe || []).map(w => w.u).join()} a={a} setDefs={setDefs}
                    karte={kampf.karte} held={(helden || []).find(h => h.id === a.charId)} onFolge={onFolge} />
                ))}
              </div>
            )}
            {/* Der Vorrat steht im Fuss, nicht im rollenden Teil: wer dran
                ist, soll nicht erst suchen muessen, was er vorbereitet hat. */}
            {(vorrat || []).length > 0 && (() => {
              const a = liste[aktivIdx];
              const duDran = !!(a && a.art === 'held' && eigenerHeld && a.charId === eigenerHeld.id);
              return (
                <div className={'ks-vorrat' + (duDran ? ' dran' : '')}>
                  <div className="ks-ansagen-titel">📥 Vorbereitet{duDran ? ' — du bist dran' : ''}</div>
                  <AnsageVorrat held={eigenerHeld} vorrat={vorrat} liste={liste}
                    onSenden={onVorratSenden} onWeiter={onVorratWeiter} onWeg={onVorratWeg} />
                </div>
              );
            })()}
            <button className="ks-ansage-knopf" onClick={onAnsage}>
              {(vorrat || []).length ? '✍ Neue Ansage' : '✍ Ansagen, was du tust'}</button>
          </div>
        ) : null;
  const mitRechts = !!(onAnsage || eigenerHeld || imKampf.length);
  const zeige = (breit && rechts === 'reihe') ? 'ansage' : rechts;

  return (
   <>
    {/* Die Breite steht nicht mehr fest: der Leib laesst sich ziehen,
        und das Fenster folgt ihm. */}
    <div className={'ks-fenster' + (voll ? ' ks-voll zeigt-' + zeige + (mitRechts ? '' : ' ohne-rechts') : '')}
      style={voll ? undefined : {left: pos.x, top: pos.y}} {...(voll ? {} : masz)}>
        <div className="ks-kopf" {...(voll ? {} : griff)} title={voll ? undefined : 'Zum Verschieben ziehen'}>
          <span className="ks-titel">⚔ {kampf.name || 'Kampf'}</span>
          <span className="ks-runde"><span>Runde</span><b>{kampf.runde || 1}</b></span>
          <span className="ks-dran-kopf">
            {zwName ? <>⚡ Dazwischen: <b>{zwName}</b></>
              : dranName ? <>Am Zug: <b>{dranName}</b></> : 'Niemand am Zug'}
          </span>
          {kampf.karte && (
            <button className={'ks-kartenknopf' + (karteAuf ? ' an' : '')}
              onClick={()=>setKarteAuf(a => !a)}
              title={karteAuf ? 'Die Karte zuklappen'
                              : 'Wer wo steht — in einem eigenen Fenster'}>
              🗺 Karte
            </button>
          )}
          {onVoll && (
            <button className={'ks-kartenknopf ks-vollknopf' + (voll ? ' an' : '')} onClick={onVoll}
              title={voll ? 'Wieder das kleine, schiebbare Fenster' : 'Über den ganzen Schirm — rechts Ansage und Bogen'}>
              {voll ? 'Klein' : 'Vollbild'}
            </button>
          )}
          <MiniKnopf className="kampf-kopf-mini" />
          <button className="kampf-kopf-x" onClick={onSchliessen}
            title="Schließen — der Kampf läuft weiter" aria-label="Schließen">✕</button>
        </div>

        {/* Reihe, Reaktionen und Ansagen rollen zusammen. Kopf und Fuss
            bleiben stehen: am Kopf wird geschoben, und im Fuss steht der
            Knopf zum Ansagen. Wer das Fenster klein zieht, soll rollen
            muessen — nicht raten, ob unten noch etwas steht. */}

        {voll ? (
          <div className="ks-voll-leib">
            {mitte}
            {mitRechts && (
              <div className="ks-rechts">
                <div className="ks-reiter" role="tablist" aria-label="Was du tust">
                  {KS_REITER.filter(r => !r.nurSchmal || !breit).map(r => (
                    <button type="button" key={r.k} role="tab" aria-selected={zeige === r.k}
                      className={'ks-reiter-knopf' + (zeige === r.k ? ' an' : '')}
                      onClick={()=>setRechts(r.k)}>{r.l}
                      {r.k === 'ansage' && wartend.length > 0 && <span className="ks-reiter-ruf" title="Schaden fehlt noch">{wartend.length}</span>}</button>
                  ))}
                </div>
                <div className="ks-rechts-inhalt">
                  {zeige === 'ansage' && (ansageInhalt || (
                    <div className="ks-ansage-ruhe">
                      {fuss}
                      <p className="ks-erklaerung">
                        Ansagen kann, wer in diesem Kampf einen Helden führt.
                      </p>
                    </div>
                  ))}
                  {(zeige === 'stats' || zeige === 'aktionen' || zeige === 'zauber' || zeige === 'merkmale') && (
                    <KampfBogen held={eigenerHeld} reiter={zeige} imKampf={imKampf} />
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (<>
          {mitte}
          {fuss}
        </>)}

    </div>

    {/* Die Karte in einem eigenen Fenster: schiebbar, einklappbar, und
        mit einer Ansicht, die sich groesser stellen laesst. Am Tisch
        schaut man abwechselnd auf die Reihe und auf das Feld — beides
        soll nebeneinander stehen koennen. Sie steht neben dem Fenster
        der Reihe und nicht darin: das schneidet ab, was ueber seinen
        Rand hinausragt. */}
    {karteAuf && kampf.karte && (
      <Schiebefenster schluessel="hb_kampfsicht_karte"
        standard={{x: 24, y: 120}}
        titel="🗺 Die Karte"
        onSchliessen={()=>setKarteAuf(false)}>
        <KarteSchau karte={kampf.karte} wer={Object.fromEntries(liste.map(t =>
          [t.id, {name: namensZug(t), art: t.art}]))} />
      </Schiebefenster>
    )}
   </>
  );
};
