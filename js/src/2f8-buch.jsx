// Heldenbuch — „Das Verschollene Kapitel", der erste der drei
// Fuenfwalzenautomaten.
//
// Ein Zauberbuch in einer versunkenen Bibliothek. Drei Buecher oeffnen
// zehn Freispiele; vorher blaettert das Buch und bleibt bei einem Zeichen
// stehen. Faellt dieses Zeichen im Freispiel mindestens dreimal, fuellt
// es die Walzen, auf denen es liegt, und zahlt ueber alle zehn Linien —
// und zwar, ohne nebeneinander liegen zu muessen. Ein Sonderzeichen auf
// Walze 1, 3 und 5 zahlt wie drei nebeneinander. Das ist die ganze Regel,
// und sie traegt den Automaten.
//
// Das Buch ist dabei Wild und Streuzeichen zugleich: es ersetzt jedes
// Zeichen auf einer Linie und zaehlt gleichzeitig verstreut. Wird es
// selbst zum Sonderzeichen gelost, ist das der beste Fall — dann fuellen
// sich Walzen mit einem Zeichen, das alles ersetzt.

const BUCH_FREISPIELE = 10;
const BUCH_AUSLOESER  = 3;     // so viele Buecher oeffnen die Runde
const BUCH_MINDEST    = 3;     // so oft muss das Sonderzeichen liegen

// ── Die Tafel ────────────────────────────────────────────────────
// Die Form ist die des Vorbilds: ein Zeichen, das schon zu zweit zahlt,
// darunter drei hohe, dann fuenf Kartenbuchstaben in zwei Stufen (A und
// K ueber Q, J und 10, wie im Vorbild) — und ein steiler
// Sprung vom Vierer zum Fuenfer, der die Schwankung macht.
//
// Die Zahlen sind Vielfache des LINIENeinsatzes, und der ist ein Zehntel
// dessen, was auf der Leiste steht. Mit ihnen zahlt der Automat 95,2 %
// aus, davon 45 % aus der Freispielrunde; die faellt etwa jede 117.
// Drehung. Gemessen, nicht geschaetzt — die Tafel dazu steht unten.
//
// Wer sie verstellt, verstellt die Quote. Sie steht am Tisch, und zwar
// die erreichte und nicht die gewuenschte.
const BUCH_BILD = 'bilder/buch/';
const BUCH_SYMBOLE = [
  {k:'graeber',  z:'🧭', name:'Der Gräber',        bild:BUCH_BILD + 'graeber.jpg',  zahlt:{2:2, 3:50, 4:500, 5:2500}},
  {k:'krone',    z:'👑', name:'Die Goldmaske',     bild:BUCH_BILD + 'krone.jpg',    zahlt:{3:50, 4:375, 5:1000}},
  {k:'waechter', z:'🗿', name:'Der goldene Wächter', bild:BUCH_BILD + 'waechter.jpg', zahlt:{3:20, 4:200, 5:500}},
  {k:'kaefer',   z:'🪲', name:'Der Skarabäus',     bild:BUCH_BILD + 'kaefer.jpg',   zahlt:{3:20, 4:200, 5:500}},
  {k:'a',        z:'A',  name:'A',  bild:BUCH_BILD + 'a.jpg',    zahlt:{3:2.5, 4:20, 5:65}},
  {k:'k',        z:'K',  name:'K',  bild:BUCH_BILD + 'k.jpg',    zahlt:{3:2.5, 4:20, 5:65}},
  {k:'q',        z:'Q',  name:'Q',  bild:BUCH_BILD + 'q.jpg',    zahlt:{3:2.5, 4:12, 5:40}},
  {k:'j',        z:'J',  name:'J',  bild:BUCH_BILD + 'j.jpg',    zahlt:{3:2.5, 4:12, 5:40}},
  {k:'zehn',     z:'10', name:'10', bild:BUCH_BILD + 'zehn.jpg', zahlt:{3:2.5, 4:12, 5:40}},
  {k:'buch',     z:'📜', name:'Das Buch der Tiefe', bild:BUCH_BILD + 'buch.jpg',
   wild:true, streu:{2:0.5, 3:1, 4:12, 5:120}},
];

// ── Die Baender ──────────────────────────────────────────────────
// Zwei Buecher auf sechzig Plaetzen heisst: jede Walze zeigt mit
// Wahrscheinlichkeit 1/10 eines. Drei auf fuenf Walzen kommen damit etwa
// jede hundertzwanzigste Drehung — nah an dem, was das Vorbild tut. Ein
// Buch mehr je Band, und die Runde faellt achtmal so oft; eins weniger,
// und niemand bekommt sie je zu sehen.
const BUCH_BANDLAENGE = 60;
const BUCH_ANZAHLEN = {
  graeber: 3, krone: 4, waechter: 6, kaefer: 6,
  a: 7, k: 7, q: 8, j: 8, zehn: 9, buch: 2,
};
const BUCH_BAENDER = wBaenderAus(BUCH_ANZAHLEN, BUCH_BANDLAENGE);

// ── Ein Dreh ─────────────────────────────────────────────────────
// Im Grundspiel ist es der gewoehnliche: Linien, dann die Buecher.
//
// Im Freispiel kommt die eine Regel dazu. Das Sonderzeichen zahlt dann
// NICHT ueber die Linien, sondern ueber seine Ausdehnung — sonst zaehlte
// derselbe Treffer zweimal, einmal als Kette und einmal als gefuellte
// Walze. Deshalb wird ihm fuer die Linienwertung die Auszahlung
// weggenommen; wild und verstreut bleibt es, falls es das Buch ist.
const buchOhne = (symbole, k) => symbole.map(s => s.k === k ? {...s, zahlt: null} : s);

const buchDreh = (feld, symbole, einsatz, sonderK) => {
  const le = wLinieneinsatz(einsatz);
  const streu = [];
  // Zwei Regeln fuer die Buecher, beide erfahren:
  //
  // Sie zaehlen immer auf dem gezogenen Feld, nie auf dem ausgefuellten —
  // sonst zaehlte eine mit Buechern gefuellte Walze neun davon, und
  // dafuer steht in der Tafel nichts.
  //
  // Und vermerkt wird nur, was zahlt oder oeffnet. Ein einzelnes Buch
  // liegt fast jede dritte Drehung irgendwo; es leuchtete dann auf, als
  // haette es etwas eingebracht, und in der Meldung stuende „1 Bücher".
  symbole.filter(s => s.streu).forEach(s => {
    const e = wStreuWerten(feld, s, einsatz);
    if (e.betrag > 0 || e.anzahl >= BUCH_AUSLOESER) streu.push(e);
  });

  const walzen = sonderK ? wWalzenMit(feld, sonderK) : [];
  const dehnt = walzen.length >= BUCH_MINDEST;
  const bild = dehnt ? walzen.reduce((f, w) => wWalzeFuellen(f, w, sonderK), feld) : feld;
  const tafel = dehnt ? buchOhne(symbole, sonderK) : symbole;

  const treffer = [];
  let gewinn = streu.reduce((s, e) => s + e.betrag, 0);
  W_LINIEN.forEach((linie, nr) => {
    const t = wLinieWerten(bild, linie, tafel, le);
    if (!t) return;
    gewinn += t.betrag;
    treffer.push({nr, name: linie.name, ...t});
  });

  let ausdehnung = null;
  if (dehnt) {
    const sonder = wSymbol(sonderK, symbole);
    const betrag = wZahlt(sonder, walzen.length) * le * W_LINIEN.length;
    gewinn += betrag;
    ausdehnung = {sym: sonder, walzen, betrag};
  }
  return {feld: bild, roh: feld, gewinn, treffer, streu, ausdehnung,
          walzen: dehnt ? walzen : []};
};

// Wie viele Buecher liegen — daran haengt das Oeffnen und das Nachladen.
const buchZahl = (feld, symbole) => wStreuZahl(feld, symbole, 'buch');

// ── Die Rechnung ─────────────────────────────────────────────────
// Gemessen wird die Haeufigkeit, nicht die Quote: die ist in den
// Auszahlungen linear und danach ein Skalarprodukt. Die Freispielrunde
// zaehlt mit, und ihre Ausdehnung zaehlt als das, was sie ist — zehn
// Ketten der Laenge n auf einmal.
const buchZaehlenDreh = (z, feld, symbole, sonderK) => {
  wZaehlenStreu(z, feld, symbole);
  const walzen = sonderK ? wWalzenMit(feld, sonderK) : [];
  if (walzen.length >= BUCH_MINDEST) {
    const bild = walzen.reduce((f, w) => wWalzeFuellen(f, w, sonderK), feld);
    wZaehlenLinien(z, bild, buchOhne(symbole, sonderK));
    wZaehlenFrei(z, sonderK, walzen.length, W_LINIEN.length);
  } else {
    wZaehlenLinien(z, feld, symbole);
  }
};

// Die ganze Freispielrunde, still. Nachladen eingeschlossen — sonst
// faehlte der Quote genau der Teil, der sie interessant macht.
const buchFreiLauf = (symbole, baender, zufall) => (feld, z) => {
  const r = zufall || Math.random;
  if (buchZahl(feld, symbole) < BUCH_AUSLOESER) return;
  const sonderK = symbole[Math.floor(r() * symbole.length)].k;
  let uebrig = BUCH_FREISPIELE;
  let schutz = 0;
  while (uebrig > 0 && schutz++ < 500) {
    uebrig--;
    const f = wZiehen(baender, r);
    buchZaehlenDreh(z, f, symbole, sonderK);
    if (buchZahl(f, symbole) >= BUCH_AUSLOESER) uebrig += BUCH_FREISPIELE;
  }
};

const buchMessen = (symbole, baender, drehungen, zufall) =>
  wMessen({symbole, baender, freiLauf: buchFreiLauf(symbole, baender, zufall)},
          drehungen, zufall);

// ── Die gemessene Tafel ──────────────────────────────────────────
// Sie steht hier als Konstante und wird nicht im Browser gemessen.
// Der Versuch, das dort zu tun, ging schief: die Freispielrunde faellt
// jede 117. Drehung und traegt fast die Haelfte der Auszahlung, und die
// grossen Betraege darin kommen einmal in Zehntausenden. Zwanzigtausend
// Drehungen — mehr sind im Browser nicht zumutbar — schwankten damit um
// sechs Prozentpunkte, und der Tisch schrieb jedes Mal eine andere Quote
// hin. Eine Zahl, die bei jedem Oeffnen anders dasteht, ist keine.
//
// Also einmal gemessen, in der Werkbank, mit fuenfzehn Millionen. Der
// Browser rechnet daraus nur noch das Skalarprodukt — sofort, und bei
// jeder Aenderung der Spielleitung neu. Wer die Baender aendert, muss
// neu messen; wer die Auszahlungen aendert, nicht.
//
// Gemessen mit 10.000.000 stillen Drehungen (v5.30, mit fuenf
// Kartenbuchstaben statt vier Elementen); die Zahlen sind Treffer je
// Drehung. Die Runde faellt etwa jede 107. Drehung und traegt gut 40 %
// der Auszahlung. Erreichte Quote mit der Tafel oben: 95,2 %.
const BUCH_HAEUFIGKEIT = {
  drehungen: 1,
  linie: {
    a: {3:0.04727, 4:0.008968, 5:0.001335},
    buch: {3:0.000763, 4:0.00005, 5:0.000002},
    graeber: {2:0.05778, 3:0.00794, 4:0.0006848, 5:0.0000537},
    j: {3:0.06275, 4:0.01427, 5:0.002318},
    k: {3:0.04738, 4:0.009292, 5:0.001316},
    kaefer: {3:0.03449, 4:0.005713, 5:0.0006702},
    krone: {3:0.01396, 4:0.001531, 5:0.0001501},
    q: {3:0.06269, 4:0.01402, 5:0.002335},
    waechter: {3:0.03412, 4:0.005669, 5:0.0006942},
    zehn: {3:0.07987, 4:0.02058, 5:0.003933},
  },
  streu: {
    buch: {1:0.3593, 2:0.07972, 3:0.008849, 4:0.000496, 5:0.0000101},
  },
};

// ── Der Tisch ────────────────────────────────────────────────────
const BUCH_BLAETTER_TAKT = 130;
const BUCH_BLAETTER_ZUEGE = 11;

const BuchTisch = ({ cfg, marken, zahlen, onLaeuft }) => {
  const symbole = React.useMemo(() => wSymboleAus(BUCH_SYMBOLE, cfg && cfg.buchSymbole), [cfg]);
  const [blaettert, setBlaettert] = React.useState(null);   // {zeigt, sonderK, steht}
  // frei: {uebrig, sonderK, gesamt, neu}
  const t = useWalzenTisch({symbole, walzen: BUCH_BAENDER, haeufigkeit: BUCH_HAEUFIGKEIT,
    cfg, marken, zahlen, onLaeuft,
    belegt: !!blaettert, autoWartet: !!blaettert && !blaettert.steht,
    zuerst: () => {
      if (!blaettert) return null;
      if (!blaettert.steht) return 'warten';
      rundeStarten();
      return 'frei';
    },
    rechne: (gezogen, einsatz, frei) => buchDreh(gezogen, symbole, einsatz, frei ? frei.sonderK : null),
    danach: (e, gewinn, gezogen, imFrei) => {
      const ausgeloest = buchZahl(gezogen, symbole) >= BUCH_AUSLOESER;
      if (imFrei) {
        // Nachladen: drei Buecher im Freispiel legen zehn drauf.
        const dazu = ausgeloest ? BUCH_FREISPIELE : 0;
        t.setFrei(f => f && {...f, uebrig: f.uebrig - 1 + dazu,
                             gesamt: f.gesamt + gewinn, neu: dazu});
      } else if (ausgeloest) {
        blaettern();
      }
    }});
  const {frei, ergebnis, laeuft} = t;

  const runde = (sonderK) => t.setFrei({uebrig: BUCH_FREISPIELE, sonderK, gesamt: 0, neu: 0});
  // Das Blaettern: das Buch laeuft durch die Tafel und bleibt stehen.
  // Gelost wird vorher — was durchlaeuft, ist Anzeige.
  const blaettern = () => {
    const sonderK = symbole[Math.floor(Math.random() * symbole.length)].k;
    if (t.reduziert) { runde(sonderK); return; }
    let i = 0;
    setBlaettert({zeigt: symbole[0].k, sonderK, steht: false});
    const takt = setInterval(() => {
      i++;
      if (i >= BUCH_BLAETTER_ZUEGE) {
        clearInterval(takt);
        setBlaettert({zeigt: sonderK, sonderK, steht: true});
        return;
      }
      setBlaettert({zeigt: symbole[i % symbole.length].k, sonderK, steht: false});
    }, BUCH_BLAETTER_TAKT);
  };
  const rundeStarten = () => { const {sonderK} = blaettert; setBlaettert(null); runde(sonderK); };

  const gefuellt = (!laeuft && ergebnis && ergebnis.walzen) || [];
  const sonder = frei ? wSymbol(frei.sonderK, symbole) : null;

  return (
    <>
      {blaettert && (
        <div className="rad-huelle">
          <div className="rad-fenster">
            <div className="rad-titel">Das Kapitel schlägt sich auf</div>
            <div className="rad-unter">
              Ein Zeichen regiert die nächsten {BUCH_FREISPIELE} Freispiele. Liegt es
              dreimal, füllt es seine Walzen — nebeneinander oder nicht.
            </div>
            <div className={'buch-blatt' + (blaettert.steht ? ' steht' : '')}>
              <span>{wZeichen(wSymbol(blaettert.zeigt, symbole))}</span>
            </div>
            <div className="rad-stand">
              {blaettert.steht
                ? <b className="rad-gut">{wSymbol(blaettert.sonderK, symbole).name}</b>
                : <b className="leise">…</b>}
            </div>
            <div className="rad-tasten">
              <button className="automat-hebel" disabled={!blaettert.steht} onClick={rundeStarten}>
                {blaettert.steht ? BUCH_FREISPIELE + ' Freispiele' : 'Das Buch blättert…'}
              </button>
            </div>
          </div>
        </div>
      )}

      <WalzenTisch t={t} schirm={{gefuellt}} freiZeichen="📜" schluss="Die Runde ist zu Ende."
        kopf={frei && (
          <WalzenFreiLeiste frei={frei} zeichen={sonder} titel={sonder ? sonder.name : ''}
            unter="Sonderzeichen dieser Runde" />
        )}
        gewinnText={ergebnis && ergebnis.ausdehnung
          ? ergebnis.ausdehnung.sym.name + ' auf ' + ergebnis.ausdehnung.walzen.length
            + ' Walzen · alle zehn Linien' : ''}
        dazu={<>
          {ergebnis && ergebnis.streu.length > 0 && (
            <span className="vollbild">
              📜 {ergebnis.streu[0].anzahl === 2 ? 'Zwei Bücher'
                  : ergebnis.streu[0].anzahl + ' Bücher!'}
            </span>
          )}
          {frei && frei.neu > 0 && <span className="freidreh">+{frei.neu} nachgelegt</span>}
        </>}
        kinder={
          <p className="automat-fussnote">
            <b>Das Kapitel</b> — {BUCH_AUSLOESER} Bücher irgendwo auf dem Feld öffnen
            {' '}{BUCH_FREISPIELE} Freispiele. Vorher blättert das Buch und bleibt bei
            einem Zeichen stehen. Liegt dieses Zeichen im Freispiel auf {BUCH_MINDEST}
            {' '}Walzen oder mehr, füllt es sie ganz aus und zahlt über alle zehn
            Linien — auch dann, wenn die Walzen nicht nebeneinander liegen. Drei
            Bücher im Freispiel legen {BUCH_FREISPIELE} nach.
          </p>
        } />
    </>
  );
};
