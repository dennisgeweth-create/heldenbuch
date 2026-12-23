// Heldenbuch — „Das Wachsame Auge", der dritte der drei
// Fuenfwalzenautomaten. Er steht zuletzt, weil er am meisten verlangt
// und am staerksten wirkt: waere er der erste gewesen, saehen die
// anderen beiden danach blass aus.
//
// Ein Waechter in einer Tempelruine. Er liegt nur auf den Walzen 2, 3
// und 4 — nie auf der ersten, nie auf der letzten —, und wo er faellt,
// dehnt er sich ueber die ganze Walze aus. Er ersetzt jedes Zeichen und
// zahlt selbst nichts.
//
// Drei Tore oeffnen zwoelf Freispiele, und darin tut jeder Waechter zwei
// Dinge auf einmal:
//
//   Er veredelt. Das unterste der vier billigen Zeichen verschwindet von
//   den Baendern, und alles, was darauf lag, rueckt eine Stufe hoch —
//   fuer den Rest der Runde. Nach drei Waechtern (Horus) ist das A das
//   Niedrigste, was noch faellt.
//
//   Er verlaengert. Ein Waechter gibt einen Freidreh dazu, zwei geben
//   zwei, drei geben drei.
//
// Beides zusammen ist eine Lawine: mehr Waechter heisst bessere Zeichen
// UND mehr Drehungen, um sie zu treffen. Eine Runde, die gut anfaengt,
// wird von selbst immer besser — und eine, die schlecht anfaengt, ist
// nach zwoelf Drehungen vorbei. Deshalb fuehlt sich dieser Automat ganz
// anders an als die anderen beiden, obwohl darunter dieselbe Maschine
// steht.
//
// Die Lawine braucht zwei Zaeune, und beide sind hier teuer erkauft:
// die Leiter endet bei den billigen Zeichen, und die Runde endet nach
// zwanzig Drehungen. Warum, steht bei den beiden Konstanten.

const AUGE_FREISPIELE = 12;
const AUGE_AUSLOESER  = 3;
// Wie viele Freidrehe ein Dreh nachlegt, nach der Zahl der Waechter.
const AUGE_DAZU = [0, 1, 2, 3];
// Und wie viele es hoechstens werden. Ohne die Grenze frisst sich diese
// Runde selbst auf: jeder Waechter legt Drehungen nach UND hebt die
// Zeichen, und beides zusammen laesst die Quote davonlaufen — der erste
// Versuch mass 2790 %. Eine Runde, die sich unbegrenzt verlaengert,
// waehrend sie zugleich immer besser zahlt, ist kein Bonus mehr,
// sondern ein Leck.
const AUGE_HOECHSTSPIELE = 20;

// ── Die Tafel ────────────────────────────────────────────────────
// Acht zahlende Zeichen in einer sauberen Staffel — die braucht dieser
// Automat, denn seine Bonusrunde schiebt die Zeichen darin nach oben.
// Eine Tafel mit zwei gleichwertigen Paaren, wie sie die anderen beiden
// haben, waere hier sinnlos: das Hochruecken brauchte dann zwei Stufen,
// um etwas zu aendern.
// Seit v5.30 gemalt und im Tempel des Horus: Horus ist das Wild, die
// Pyramide oeffnet die Runde. Die Kennungen `waechter` und `tor` sind
// geblieben — an ihnen haengen die Regeln und die Pruefungen. Aus acht
// zahlenden Zeichen wurden zehn: Anch und Lotus stehen zwischen den
// hohen und den vier Buchstaben, ueber die die Leiter laeuft.
const AUGE_BILD = 'bilder/auge/';
const AUGE_SYMBOLE = [
  {k:'auge',       z:'👁️', name:'Das Auge',       bild:AUGE_BILD + 'auge.jpg',       zahlt:{3:90, 4:720, 5:3250}},
  {k:'anubis',     z:'🐺', name:'Anubis',         bild:AUGE_BILD + 'anubis.jpg',     zahlt:{3:65, 4:400, 5:1600}},
  {k:'falke',      z:'🦅', name:'Der Falke',      bild:AUGE_BILD + 'falke.jpg',      zahlt:{3:45, 4:230, 5:830}},
  {k:'skarabaeus', z:'🪲', name:'Der Skarabäus',  bild:AUGE_BILD + 'skarabaeus.jpg', zahlt:{3:45, 4:165, 5:500}},
  {k:'ankh',       z:'☥',  name:'Das Anch',       bild:AUGE_BILD + 'ankh.jpg',       zahlt:{3:22, 4:90, 5:330}},
  {k:'lotus',      z:'🪷', name:'Der Lotus',      bild:AUGE_BILD + 'lotus.jpg',      zahlt:{3:20, 4:75, 5:260}},
  {k:'a',          z:'A',  name:'A',  bild:AUGE_BILD + 'a.jpg', zahlt:{3:14, 4:65, 5:220}},
  {k:'k',          z:'K',  name:'K',  bild:AUGE_BILD + 'k.jpg', zahlt:{3:13, 4:50, 5:175}},
  {k:'q',          z:'Q',  name:'Q',  bild:AUGE_BILD + 'q.jpg', zahlt:{3:11, 4:40, 5:135}},
  {k:'j',          z:'J',  name:'J',  bild:AUGE_BILD + 'j.jpg', zahlt:{3:10, 4:33, 5:110}},
  {k:'waechter',   z:'🦅', name:'Horus',          bild:AUGE_BILD + 'horus.jpg', wild:true},
  {k:'tor',        z:'🔺', name:'Die Pyramide',   bild:AUGE_BILD + 'pyramide.jpg', streu:{3:0}},
];

// ── Die Leiter ───────────────────────────────────────────────────
// Sie haengt an der REIHENFOLGE der Tafel und nicht an ihren Zahlen —
// wer die Auszahlungen je Abenteuer verstellt, verstellt die Leiter
// nicht mit und macht die gemessene Haeufigkeitstafel nicht ungueltig.
// Die Reihenfolge selbst ist deshalb nicht einstellbar.
//
// Sie reicht ueber die vier billigen Zeichen und hoert dort auf. Bis
// hinauf zum Falken zu fuehren war der zweite Fehler des ersten
// Versuchs: am Ende bestuenden die Walzen fast nur aus dem teuersten
// Zeichen, und dann zahlt jede der zehn Linien einen Fuenfer, jede
// Drehung, zwanzig Drehungen lang. Die hohen Zeichen sind teuer, WEIL
// sie selten sind — wer sie haeufig macht, hat keine hohen Zeichen
// mehr, sondern nur noch einen kaputten Automaten.
const AUGE_LEITER = ['j', 'q', 'k', 'a'];
const AUGE_HOECHSTE = AUGE_LEITER.length - 1;

// Auf Stufe n sind die untersten n Sprossen von den Baendern
// verschwunden, und alles, was darauf lag, ist bis zur Sprosse n
// hochgerueckt. Deshalb reicht eine Abbildung: was unterhalb von n lag,
// ist jetzt n.
const augeVeredeln = (feld, stufe) => {
  const n = Math.max(0, Math.min(AUGE_HOECHSTE, stufe || 0));
  if (!n) return feld;
  const ziel = AUGE_LEITER[n];
  return feld.map(k => {
    const i = AUGE_LEITER.indexOf(k);
    return (i >= 0 && i < n) ? ziel : k;
  });
};
// Welches Zeichen gerade das unterste ist — es steht in der Leiste.
const augeUnterstes = (stufe) => AUGE_LEITER[Math.max(0, Math.min(AUGE_HOECHSTE, stufe || 0))];

// ── Die Baender ──────────────────────────────────────────────────
// Zwei Sorten. Der Waechter liegt nur auf den Walzen 2, 3 und 4 — das
// steht im Band und nirgends sonst, denn anders als bei den Hoernern der
// Arena gibt es hier keine Zaehlregel, die es wiederholen muesste.
//
// Die Tore sind knapp gesaet: zwei auf den aeusseren Baendern, eines auf
// den inneren. Drei davon kommen damit etwa jede 200. Drehung — die
// Runde ist die staerkste im Haus und darf deshalb die seltenste sein.
const AUGE_BANDLAENGE = 60;
const AUGE_RAND = {
  auge: 3, anubis: 4, falke: 5, skarabaeus: 5, ankh: 6, lotus: 6,
  a: 7, k: 7, q: 7, j: 8, tor: 2,
};
const AUGE_MITTE = {
  waechter: 2, auge: 3, anubis: 4, falke: 4, skarabaeus: 5, ankh: 5, lotus: 6,
  a: 7, k: 7, q: 7, j: 9, tor: 1,
};
const AUGE_BAENDER = [0, 1, 2, 3, 4].map(w => wBandAusAnzahlen(
  (w === 0 || w === 4) ? AUGE_RAND : AUGE_MITTE, AUGE_BANDLAENGE, w * 0.2 + 0.05));

// ── Ein Dreh ─────────────────────────────────────────────────────
// Erst die Leiter auf das gezogene Feld, dann die Ausdehnung, dann die
// Wertung. Der Waechter zahlt selbst nichts; eine gefuellte Walze ist
// eine Walze aus Jokern, und was sie einbringt, entscheidet das, was
// daneben liegt.
const augeDreh = (feld, symbole, einsatz, stufe) => {
  const grund = augeVeredeln(feld, stufe);
  const walzen = wWalzenMit(grund, 'waechter');
  const bild = walzen.reduce((f, w) => wWalzeFuellen(f, w, 'waechter'), grund);

  const le = wLinieneinsatz(einsatz);
  const treffer = [];
  let gewinn = 0;
  W_LINIEN.forEach((linie, nr) => {
    const t = wLinieWerten(bild, linie, symbole, le);
    if (!t) return;
    gewinn += t.betrag;
    treffer.push({nr, name: linie.name, ...t});
  });
  // Die Tore zaehlen auf dem gezogenen Feld: eine mit Waechtern
  // gefuellte Walze haette sonst welche verschluckt.
  const streu = [];
  symbole.filter(s => s.streu).forEach(s => {
    const e = wStreuWerten(grund, s, einsatz);
    if (e.betrag > 0 || e.anzahl >= AUGE_AUSLOESER) streu.push(e);
  });
  return {feld: bild, roh: grund, gewinn, treffer, streu,
          walzen, wilds: walzen.length};
};

const augeZahl = (feld, symbole) => wStreuZahl(feld, symbole, 'tor');
const augeDazu = (wilds) => AUGE_DAZU[Math.min(wilds, AUGE_DAZU.length - 1)] || 0;

// ── Die Rechnung ─────────────────────────────────────────────────
// Die Runde muss ganz durchgerechnet werden, samt Lawine: die Stufe
// steigt mit jedem Waechter, und die Zahl der Drehungen auch. Eine
// Messung, die nur zwoelf Drehungen ansetzt, unterschaetzt diesen
// Automaten erheblich.
const augeFreiLauf = (symbole, baender, zufall) => (feld, z) => {
  const r = zufall || Math.random;
  if (augeZahl(feld, symbole) < AUGE_AUSLOESER) return;
  let uebrig = AUGE_FREISPIELE, stufe = 0, gespielt = 0;
  while (uebrig > 0 && gespielt < AUGE_HOECHSTSPIELE) {
    uebrig--; gespielt++;
    const grund = augeVeredeln(wZiehen(baender, r), stufe);
    const walzen = wWalzenMit(grund, 'waechter');
    const bild = walzen.reduce((f, w) => wWalzeFuellen(f, w, 'waechter'), grund);
    wZaehlenLinien(z, bild, symbole);
    uebrig += augeDazu(walzen.length);
    stufe = Math.min(AUGE_HOECHSTE, stufe + walzen.length);
  }
};

const augeMessen = (symbole, baender, drehungen, zufall) =>
  wMessen({symbole, baender, freiLauf: augeFreiLauf(symbole, baender, zufall)},
          drehungen, zufall);

// ── Die gemessene Tafel ──────────────────────────────────────────
// Einmal in der Werkbank gemessen, hier als Konstante; der Browser
// rechnet daraus nur noch das Skalarprodukt.
//
// Eine Zahl darin verdient einen zweiten Blick: der Fuenfer des A faellt
// ein Viertel so oft wie sein Dreier, bei den hohen Zeichen ist es ein
// Hundertstel. Das ist kein Fehler, sondern die Runde — wenn die Leiter
// oben ist, liegen auf den Walzen viele A, und dann treffen Linien
// Fuenfer. (Bis v5.29, mit acht Zeichen, fiel der Fuenfer der obersten
// Sprosse sogar oefter als ihr Dreier.)
//
// Gemessen mit 10.000.000 stillen Drehungen (v5.30, zehn zahlende
// Zeichen statt acht); die Zahlen sind Treffer je Drehung. Die Runde
// faellt etwa jede 350. Drehung. Quote 95,3 %.
//
// Zehn Zeichen statt acht verduennen jeden Treffer: dieselbe Tafel zahlte
// damit nur noch 44 %. Deshalb stehen die Zahlen gut doppelt so hoch wie
// bis v5.29 — die Form der Tafel ist dieselbe geblieben.
const AUGE_HAEUFIGKEIT = {
  drehungen: 1,
  linie: {
    a: {3:0.03803, 4:0.01298, 5:0.009143},
    ankh: {3:0.0133, 4:0.001677, 5:0.0001926},
    anubis: {3:0.006732, 4:0.0007658, 5:0.0000567},
    auge: {3:0.003628, 4:0.0003457, 5:0.0000197},
    falke: {3:0.008422, 4:0.0008972, 5:0.0000793},
    j: {3:0.03722, 4:0.007306, 5:0.001127},
    k: {3:0.02608, 4:0.00516, 5:0.001386},
    lotus: {3:0.01699, 4:0.002483, 5:0.0002803},
    q: {3:0.02436, 4:0.004198, 5:0.0006722},
    skarabaeus: {3:0.01112, 4:0.001447, 5:0.0001331},
  },
  streu: {
    tor: {1:0.2637, 2:0.03858, 3:0.00277, 4:0.0000906, 5:0.0000017},
  },
};

// ── Der Tisch ────────────────────────────────────────────────────
const AugeTisch = ({ cfg, marken, zahlen, onLaeuft }) => {
  const symbole = React.useMemo(() => wSymboleAus(AUGE_SYMBOLE, cfg && cfg.augeSymbole), [cfg]);
  // frei: {uebrig, gespielt, gesamt, stufe, neu, gerueckt}
  const t = useWalzenTisch({symbole, walzen: AUGE_BAENDER, haeufigkeit: AUGE_HAEUFIGKEIT,
    cfg, marken, zahlen, onLaeuft,
    rechne: (gezogen, einsatz, frei) => augeDreh(gezogen, symbole, einsatz, frei ? frei.stufe : 0),
    danach: (e, gewinn, gezogen, imFrei) => {
      if (imFrei) {
        const dazu = augeDazu(e.wilds);
        t.setFrei(f => {
          if (!f) return f;
          // Die Obergrenze gilt hier genauso wie in der Messung. Sonst
          // liefe am Tisch eine laengere Runde als die, mit der die
          // Quote gemessen wurde — und die Zahl an der Tafel waere
          // schlicht falsch.
          const gespielt = f.gespielt + 1;
          const uebrig = Math.max(0, Math.min(f.uebrig - 1 + dazu,
                                              AUGE_HOECHSTSPIELE - gespielt));
          return {...f, gespielt, uebrig,
            gesamt: f.gesamt + gewinn,
            stufe: Math.min(AUGE_HOECHSTE, f.stufe + e.wilds),
            neu: dazu, gerueckt: e.wilds};
        });
      } else if (augeZahl(e.roh, symbole) >= AUGE_AUSLOESER) {
        t.setFrei({uebrig: AUGE_FREISPIELE, gespielt: 0, gesamt: 0,
                   stufe: 0, neu: 0, gerueckt: 0});
      }
    }});
  const {frei, ergebnis, laeuft} = t;
  const gefuellt = (!laeuft && ergebnis && ergebnis.walzen) || [];
  const unten = frei ? wSymbol(augeUnterstes(frei.stufe), symbole) : null;

  return (
    <WalzenTisch t={t} schirm={{gefuellt}} freiZeichen="🔺"
      schluss={'Horus schließt die Augen' + (frei && frei.gespielt >= AUGE_HOECHSTSPIELE
        ? ' nach ' + AUGE_HOECHSTSPIELE + ' Drehungen' : '') + '.'}
      kopf={frei && (
        <>
          <WalzenFreiLeiste frei={frei} zeichen={wSymbol('waechter', symbole)}
            titel={frei.stufe === 0 ? 'Noch nichts veredelt'
              : (frei.stufe >= AUGE_HOECHSTE ? 'Die Leiter ist oben: ' : 'Unterstes Zeichen: ')
                + (unten ? unten.name : '')}
            unter="jeder Horus nimmt die unterste Sprosse" />
          {/* Die Leiter zum Ansehen: was weg ist, steht durchgestrichen
              da. Ohne sie muesste man die Tafel im Kopf mitfuehren. */}
          <div className="auge-leiter" aria-label="Die Leiter">
            {AUGE_LEITER.map((k, i) => {
              const s = wSymbol(k, symbole);
              return (
                <span key={k} className={'auge-sprosse'
                    + (i < frei.stufe ? ' weg' : '')
                    + (i === frei.stufe ? ' unten' : '')}>
                  {s ? wZeichen(s) : ''}
                </span>
              );
            })}
          </div>
        </>
      )}
      dazu={<>
        {ergebnis && ergebnis.streu.length > 0 && <span className="vollbild">🔺 Die Pyramiden!</span>}
        {ergebnis && !frei && ergebnis.wilds > 0 && (
          <span className="freidreh">{ergebnis.wilds === 1 ? 'Horus' : ergebnis.wilds + '× Horus'}</span>
        )}
        {frei && frei.neu > 0 && (
          <span className="freidreh">
            +{frei.neu} Freidreh{frei.neu > 1 ? 'e' : ''}
            {frei.gerueckt > 0 && ' · ' + frei.gerueckt + ' Stufe'
              + (frei.gerueckt > 1 ? 'n' : '') + ' hoch'}
          </span>
        )}
      </>}
      kinder={
          <p className="automat-fussnote">
            <b>Horus</b> — er liegt nur auf Walze 2, 3 und 4 und füllt die ganze
            Walze, auf der er fällt. Er zahlt selbst nichts, ersetzt aber jedes
            Zeichen außer der Pyramide. {AUGE_AUSLOESER} Pyramiden öffnen
            {' '}{AUGE_FREISPIELE} Freispiele, und darin nimmt jeder Horus den untersten
            Buchstaben von den Walzen — J, dann Q, dann K —, und alles rückt eine Stufe
            hoch, für den Rest der Runde. Dazu ein Freidreh je Horus, zwei bei zweien,
            drei bei dreien, höchstens {AUGE_HOECHSTSPIELE} Drehungen.
          </p>
      } />
  );
};
