// Heldenbuch — die Ansage: vom Wurf bis zum Eintrag.
//
// Ein Angriff geht am Tisch hin und her: „26 zum Treffen" — „trifft" —
// „elf Schaden, und ich strecke ihn nieder". Genau so geht es hier:
//
//   offen    Der Spieler hat angesagt, mit seinem Wurf. Die Spielleitung
//            sagt Treffer oder daneben; die Ruestungsklasse steht nur bei ihr.
//   schaden  Getroffen. Der Spieler meldet, was er wuerfelt, und legt
//            dazu, was bei einem Treffer dazugehoert.
//   bereit   Alles da — ein Griff, und es steht im Protokoll und in den Boegen.
//   fertig   Eingetragen.
//
// Hier steht, was beide Seiten brauchen: die Rechnung eines Zuges, die
// Zeile, in der eine Ansage dasteht, und die Karte der Spielleitung. Das
// Fenster des Spielers steht in 2g2-ansage.jsx.

// ══ Die Rechnung ═════════════════════════════════════════════════
const zahlRund = (x) => Math.max(0, Math.round(+x || 0));

// Die Waffe zu einem Namen und so weiter: aus einer Ansage (oder einem
// Entwurf) wieder eine Wahl — auf dem Bogen, wie er jetzt ist.
const wahlAus = (held, e) => {
  const q = aktionsQuelle(held, e.art);
  const i = e.was ? q.findIndex(g => (g.name || '') === e.was) : -1;
  return {art: e.art || 'frei', i: i >= 0 ? i : null, grad: +e.grad || 0, suche: '',
          waffe: e.waffe || '', dazu: e.dazu || []};
};

// Zauber-SG und Angriffsbonus der Zauber — null, wer keine wirkt.
const zauberWerte = (held, werte, klassen) => {
  const attr = held ? klassenAttr(held.charClass, klassen) : null;
  if (!werte || !attr) return {sg: null, angriff: null};
  const grund = (+werte.eff.profBonus || 0) + mod(werte.eff[attr]);
  return {sg: applyEffect(werte.effekte || [], 'spellDc', 8 + grund),
          angriff: applyEffect(werte.effekte || [], 'spellAttack', grund)};
};

// Was weiterwirkt, vorbelegt aus der Dauer. Beim Merkmal zaehlt der
// Zauber, den es ausloest — sonst seine eigene Dauer.
const laufVorgabe = (art, gegenstand, verknuepft) => {
  const q = art === 'zauber' ? gegenstand : art === 'merkmal' ? (verknuepft || gegenstand) : null;
  const text = q ? (q.duration || q.dauer || '') : '';
  const r = q ? dauerRunden(text) : 0;
  return {an: !!q && r !== 0, name: q ? (q.name || '') : '',
          runden: r == null || r === 0 ? '' : r, konz: /konzentration/i.test(text)};
};

// Treffer oder daneben gibt es nur, wenn feststeht, womit.
const zugMitSchalter = ({nurWerte, art, gegenstand, richtung, mitRettung}) =>
  !nurWerte && art !== 'frei' && !!gegenstand && richtung === 'schaden' && !mitRettung;

// Hat der Spieler den Platz schon beim Ansagen gestrichen? Hier noch
// einmal abzuhaken hiesse, ihn zweimal zu bezahlen.
const ansageBezahlt = (a, art, gegenstand) => !!(a && +a.bezahlt > 0 && art === 'zauber'
  && gegenstand && (gegenstand.name || '') === (a.was || ''));

// Was entscheidet, ob es wirkt — und ob eine Zahl dazugehoert:
//   pruef  'wurf' (Angriffswurf) · 'rettung' (die Ziele wuerfeln) · ''
//   bonus  was auf den W20 kommt, null wenn der Bogen es nicht weiss
//   wert   ob Schaden oder Heilung gewuerfelt wird
// Ein Zauber braucht einen Angriffswurf, wenn sein Text einen
// Zauberangriff verlangt — oder wenn es keinen Text gibt, der das
// Gegenteil sagt. Magisches Geschoss trifft von selbst.
const ansagePruefung = (stand, art, werte, zw) => {
  const {gegenstand, wirkung, waffe, verknuepft} = stand;
  const leer = {pruef: '', bonus: null, wert: false, heilt: false};
  if (art === 'frei' || !gegenstand) return leer;
  const heilt = !!(wirkung && (wirkung.art === 'heilung' || wirkung.art === 'temp'));
  const wert = !!(wirkung && ['schaden', 'heilung', 'temp'].includes(wirkung.art) && wirkung.wuerfel) || art === 'angriff' || !!waffe;
  const w = art === 'angriff' ? gegenstand : waffe;
  if (w) return {pruef: 'wurf', bonus: werte ? waffeWerte(w, werte).bonus : null, wert: true, heilt: false};
  if (wirkung && wirkung.rettung) return {pruef: 'rettung', bonus: null, wert, heilt};
  const zauber = art === 'zauber' ? gegenstand : verknuepft;
  const text = htmlZuText((zauber || gegenstand).description || '');
  const zielt = /zauberangriff|angriffswurf/i.test(text)
    || (!!zauber && !text.trim() && !!(wirkung && wirkung.art === 'schaden'));
  if (!heilt && zielt) return {pruef: 'wurf', bonus: zauber && zw ? zw.angriff : null, wert, heilt};
  return {pruef: '', bonus: null, wert, heilt};
};

// Der Schaden in Teilen: je Teil eine Art, ein Wert und was das Ziel
// gegen diese Art hat. Die Teile kommen aus der Vorlage; dazu, was von
// Hand angehaengt ist — eine brennende Klinge, geweihtes Öl.
const zugTeile = (vorlage, z, ziel) => {
  const aus = (feld, k) => (z[feld] || {})[k];
  return [
    ...(vorlage || []).map(p => {
      const a = aus('teilArt', p.k) !== undefined ? aus('teilArt', p.k) : p.art;
      return {...p, art: a, wert: aus('teilWert', p.k) || 0,
              mind: aus('teilMind', p.k) !== undefined ? aus('teilMind', p.k) : minderungFuer(ziel, a)};
    }),
    ...(z.eigene || []).map((x, i) => ({k: 'eigen:' + i, i, eigen: true, quelle: '', wurf: '',
      art: x.art || '', wert: x.wert || 0,
      mind: x.mind !== undefined ? x.mind : minderungFuer(ziel, x.art)})),
  ];
};

// Zwei Treffer auf dasselbe Ziel gehen als einer in die Boegen: jeder
// rechnet vom Stand vor dem Zug aus, und der zweite schriebe sonst den
// ersten wieder weg.
const trefferZusammen = (treffer) => {
  const raus = [];
  (treffer || []).forEach(x => {
    const da = raus.find(y => y.id === x.id && y.modus === x.modus);
    if (!da) { raus.push({...x}); return; }
    const alsTeile = (y) => y.teile || [{wert: y.n, art: ''}];
    da.teile = [...alsTeile(da), ...alsTeile(x)];
    da.n += x.n;
  });
  return raus;
};

// Die Rechnung eines Zuges: was ins Protokoll kommt, wen es trifft, was es
// kostet und was danach weiterwirkt. `reihe` sind die Wuerfe, einer je
// Zeile — {id, treffer, krit, bestanden, wurf, wert, teilWert, eigene …};
// dasselbe Ziel darf mehrmals darin stehen.
const zugBauen = ({t, liste, held, art, nurWerte, stand, vorlage, richtung, reihe, zauberSG,
                   flaeche, gemeinsam, gemeinsamZusatz, text, lauf, schonBezahlt}) => {
  const {gegenstand, grundGrad, wirkung, grad, wurf: wurfJetzt, verknuepft, waffe: mitWaffeW,
         dazu: dazuJetzt} = stand;
  const mitRettung = !!(wirkung && wirkung.rettung);
  const mitSchalter = zugMitSchalter({nurWerte, art, gegenstand, richtung, mitRettung});
  const platzRest = (l) => zauberplatzFrei((held || {}).spellSlots, l);
  const imKampf = (reihe || []).filter(z => liste.some(x => x.id === z.id));
  const eintraege = [], treffer = [];
  let verbrauch = null, ressource = null;
  if ((text || '').trim()) eintraege.push({art: 'frei', wer: t.name, text: text.trim()});
  let platz = null;
  // Die Waffe bleibt nach "und weiter" stehen — ohne Ziel und ohne Text
  // waere "Angriff: Langschwert" allein aber eine leere Zeile.
  // Alles andere zaehlt schon durch die Wahl: Zweiter Atem, Tatendrang,
  // Schild oder ein Trank auf sich selbst haben kein Ziel und muessen
  // trotzdem ins Protokoll. Damit das nach "und weiter" nicht doppelt
  // geschieht, laesst uebernehmen() die Wahl dort los.
  const ohneZiel = art === 'merkmal' || art === 'zauber' || art === 'gegenstand';
  if (gegenstand && (reihe.length || (text || '').trim() || ohneZiel)) {
    eintraege.push({art: 'aktion', wer: t.name, was: gegenstand.name, modus: art,
      grad: (art === 'zauber' && grad > grundGrad) ? grad : 0,
      zauber: verknuepft ? verknuepft.name : undefined,
      waffe: mitWaffeW ? (mitWaffeW.name || '') : undefined,
      wurf: wurfJetzt || ''});
    // Was das Merkmal kostet. Reicht es nicht, steht das im Protokoll —
    // am Tisch entscheidet die Spielleitung, ob es trotzdem geht.
    const kostet = held && art === 'merkmal' ? merkmalRessource(held, gegenstand) : null;
    if (kostet) {
      if (kostet.reicht) ressource = {charId: held.id, resId: kostet.r.id, kosten: kostet.kosten};
      eintraege.push({art: 'ressource', wer: t.name, was: kostet.r.name, kosten: kostet.kosten,
        rest: kostet.reicht ? kostet.rest - kostet.kosten : kostet.rest, leer: !kostet.reicht});
    }
    // Der Zauberplatz gehoert zum Wirken und steht deshalb gleich
    // darunter, nicht hinter den Rettungswuerfen.
    if (held && art === 'zauber' && grundGrad > 0 && (schonBezahlt || platzRest(grad) > 0)) {
      if (!schonBezahlt) platz = {charId: held.id, grad};
      eintraege.push({art: 'platz', wer: t.name, grad});
    }
    // Und ebenso der Trank: benutzt ist benutzt, die Zahl im Inventar
    // sinkt um eins — beim Zauberstab die Ladungen. Damit muss niemand
    // daneben mitzaehlen. Was nichts verbraucht, bleibt, wie es ist.
    if (held && art === 'gegenstand' && gegenstandNutzung(gegenstand)
        && gegenstandVorrat(gegenstand) > 0) {
      const ladung = gegenstandNutzung(gegenstand) === 'ladung';
      const rest = gegenstandVorrat(gegenstand) - 1;
      verbrauch = {charId: held.id, itemId: gegenstand.id, name: gegenstand.name, rest};
      eintraege.push({art: 'verbrauch', wer: t.name, was: gegenstand.name, rest,
                      ...(ladung ? {ladung: true} : {})});
    }
  }
  // Was bei Treffer dazukam, zaehlt nur, wenn auch einer traf. Dann geht
  // der Platz oder die Ressource ab — daneben kostet es nichts.
  const plaetze = [], ressourcen = [];
  const getroffen = imKampf.some(z => !mitSchalter || z.treffer);
  if (held && gegenstand && getroffen) {
    const genutzt = {};
    if (platz) genutzt[platz.grad] = 1;
    (dazuJetzt || []).forEach(d => {
      eintraege.push({art: 'dazu', wer: t.name, was: d.was, grad: d.grad, wurf: d.wurf});
      if (d.platz && d.grad > 0 && platzRest(d.grad) - (genutzt[d.grad] || 0) > 0) {
        genutzt[d.grad] = (genutzt[d.grad] || 0) + 1;
        plaetze.push({charId: held.id, grad: d.grad});
        eintraege.push({art: 'platz', wer: t.name, grad: d.grad});
      }
      const kr = merkmalRessource(held, d.f);
      if (kr) {
        if (kr.reicht) ressourcen.push({charId: held.id, resId: kr.r.id, kosten: kr.kosten});
        eintraege.push({art: 'ressource', wer: t.name, was: kr.r.name, kosten: kr.kosten,
          rest: kr.reicht ? kr.rest - kr.kosten : kr.rest, leer: !kr.reicht});
      }
    });
  }
  imKampf.forEach(z => {
    const id = z.id;
    const ziel = liste.find(x => x.id === id);
    // Schaden an einem Ziel: in Teilen, jede Art fuer sich gemindert.
    if (!flaeche && richtung === 'schaden') {
      const tl = zugTeile(vorlage, z, ziel).filter(p => Math.round(+p.wert || 0) > 0);
      let halb = false, nichts = false;
      if (mitRettung) {
        eintraege.push({art: 'rettung', was: gegenstand ? gegenstand.name : '', ziel: ziel.name,
          rw: RETTUNG_KURZ[wirkung.rettung] || '', wurf: z.wurf, sg: zauberSG,
          bestanden: !!z.bestanden});
        if (z.bestanden) { if (wirkung.halb) halb = true; else nichts = true; }
      } else if (mitSchalter) {
        eintraege.push({art: 'wurf', was: gegenstand ? gegenstand.name : '',
          ziel: ziel.name, wurf: z.wurf, ac: ziel.ac, treffer: !!z.treffer,
          ...(z.treffer && z.krit ? {krit: true} : {})});
        if (!z.treffer) nichts = true;
      }
      const r = schadenRechnen(tl, {halb, nichts});
      if (!nichts && tl.length && tl.every(p => p.mind === 'immun')) {
        eintraege.push({art: 'immun', wer: ziel.name,
          was: [...new Set(tl.map(p => (p.art || '').trim()).filter(Boolean))].join(', ')});
      }
      const teile = (tl.length > 1 || tl.some(p => p.mind))
        ? r.teile.map(p => ({wert: p.n, art: (p.art || '').trim(), ...(p.mind ? {mind: p.mind} : {})}))
        : null;
      if (r.summe > 0) treffer.push({id, modus: 'schaden', n: r.summe, ziel, minderung: '', teile});
      return;
    }
    const basis = flaeche ? Math.max(0, Math.round(+gemeinsam || 0))
                          : Math.max(0, Math.round(+z.wert || 0));
    const extra = ((flaeche ? gemeinsamZusatz : (z.zusatz || []))
      .map(x => ({wert: Math.max(0, Math.round(+x.wert || 0)), art: (x.art || '').trim()}))
      .filter(x => x.wert > 0));
    const voll = basis + extra.reduce((sum, x) => sum + x.wert, 0);
    // Die Teile stehen nur dann im Protokoll, wenn es mehr als einen gibt.
    const grundArt = (wirkung && wirkung.schadensart)
      || (gegenstand && gegenstand.damageType) || '';
    const teile = extra.length ? [{wert: basis, art: grundArt}, ...extra] : null;
    let n = voll;
    if (mitRettung) {
      eintraege.push({art: 'rettung', was: gegenstand ? gegenstand.name : '', ziel: ziel.name,
        rw: RETTUNG_KURZ[wirkung.rettung] || '', wurf: z.wurf, sg: zauberSG,
        bestanden: !!z.bestanden});
      if (z.bestanden) n = wirkung.halb ? Math.floor(voll / 2) : 0;
    } else if (mitSchalter) {
      eintraege.push({art: 'wurf', was: gegenstand ? gegenstand.name : '',
        ziel: ziel.name, wurf: z.wurf, ac: ziel.ac, treffer: !!z.treffer,
          ...(z.treffer && z.krit ? {krit: true} : {})});
      if (!z.treffer) n = 0;
    }
    // Und zuletzt, was am Ziel selbst haengt: Resistenz halbiert, was
    // uebrig ist, Immunitaet nimmt alles. Diese Reihenfolge steht so im
    // Regelwerk — erst der Rettungswurf, dann die Minderung.
    const mind = richtung === 'schaden' ? (z.minderung || '') : '';
    if (mind === 'immun') {
      eintraege.push({art: 'immun', wer: ziel.name, was: grundArt});
      n = 0;
    } else if (mind === 'res') {
      n = Math.floor(n / 2);
    } else if (mind === 'verw') {
      n = n * 2;
    }
    // Halbiert der Rettungswurf oder eine Resistenz, stimmen die Teile
    // nicht mehr — dann steht nur die Zahl da statt einer falschen
    // Aufteilung.
    if (n > 0) treffer.push({id, modus: (richtung === 'heilung' && wirkung && wirkung.art === 'temp') ? 'temp' : richtung, n, ziel,
      minderung: mind,
      teile: (n === voll && richtung === 'schaden') ? teile : null});
  });
  // Wer einen Zauber mit Konzentration wirkt, haelt ihn ab jetzt — und
  // laesst den vorigen fallen. Beides steht im Protokoll, damit
  // niemand spaeter zwei gleichzeitig zu halten glaubt.
  let konz = null;
  // Der Zauber, der gehalten wird — gewirkt oder von einem Merkmal
  // ausgeloest. Nur wenn er auch wirklich eingetragen wird.
  const gehalten = art === 'zauber' ? gegenstand : (art === 'merkmal' ? verknuepft : null);
  if (held && gegenstand && gehalten && brauchtKonzentration(gehalten)
      && eintraege.some(e => e.art === 'aktion')) {
    const alt = held.konzentration;
    if (alt && alt.name && alt.name !== gehalten.name)
      eintraege.push({art: 'konzAus', wer: t.name, was: alt.name});
    konz = {charId: held.id, wert: {id: gehalten.id, name: gehalten.name}};
    eintraege.push({art: 'konzAn', wer: t.name, was: gehalten.name});
  }
  // Was weiterwirkt. Nur wenn auch etwas geschieht — ein Haken allein,
  // ohne dass der Zauber eingetragen wird, legt nichts in die Liste.
  let laufend = null;
  const geschieht = eintraege.some(e => e.art === 'aktion') || nurWerte || art === 'frei';
  if (lauf && lauf.an && (lauf.name || '').trim() && geschieht) {
    const runden = (lauf.runden === '' || lauf.runden == null) ? null
      : Math.max(1, Math.round(+lauf.runden || 1));
    // Wer dem Zauber entgangen ist, traegt ihn nicht.
    const zielIds = [...new Set(imKampf.filter(z => mitRettung ? !z.bestanden : !mitSchalter || z.treffer)
      .map(z => z.id))];
    const zielNamen = zielIds.map(id => (liste.find(x => x.id === id) || {}).name || '');
    laufend = {vonId: t.id, von: t.name, seite: t.art === 'held' && t.lager !== 'feind' ? 'held' : 'gegner',
               name: lauf.name.trim(), konz: !!lauf.konz, runden, zielIds, ziele: zielNamen};
    eintraege.push({art: 'wirkungAn', wer: t.name, was: laufend.name, runden, ziele: zielNamen});
  }
  // Was an den Zielen haengen bleibt. Die Zeilen stehen nach dem
  // Schaden — erst trifft der Hieb, dann liegt der Ork am Boden —,
  // deshalb nicht in eintraege, sondern eigens.
  // Zwei Hiebe auf dasselbe Ziel: getroffen ist es, wenn einer sass.
  const jeZiel = {};
  imKampf.forEach(z => {
    const a = jeZiel[z.id];
    jeZiel[z.id] = !a ? z : {...a, treffer: a.treffer || z.treffer, bestanden: a.bestanden && z.bestanden,
      zustand: [...(a.zustand || []), ...(z.zustand || [])], ohne: [...(a.ohne || []), ...(z.ohne || [])]};
  });
  const zustaende = zustandsWechsel(jeZiel, liste,
    (id) => zustaendeVonWirkung(wirkung, jeZiel[id], mitRettung, mitSchalter));
  return {eintraege, treffer: trefferZusammen(treffer), platz, plaetze, verbrauch, konz, zustaende, ressource, ressourcen, laufend};
};

// Was die Zahlen nahelegen. Eine 20 trifft immer und kritisch, eine 1 nie;
// ohne Zahl gibt es keinen Vorschlag.
const urteilVorschlag = (w, ziel) => {
  if (+w.nat === 20) return 'krit';
  if (+w.nat === 1) return 'daneben';
  if (w.wurf === null || w.wurf === undefined || w.wurf === '' || !ziel || ziel.ac == null) return '';
  return +w.wurf >= +ziel.ac ? 'treffer' : 'daneben';
};
const wuerfeVon = (a) => (a.wuerfe || []).length ? a.wuerfe
  : (a.zielIds || []).map((id, i) => ({id, ziel: (a.ziele || [])[i] || '', wurf: null, nat: 0, u: ''}));
const teileVonWurf = (a, w) => ((w && w.teile) || []).length ? w.teile : (a.teile || []);
const sitzt = (a, w, halb) => w.u === 'treffer' || w.u === 'krit' || w.u === 'misslungen'
  || (w.u === 'bestanden' && !!halb) || !a.pruef;

// Aus der Ansage die Zeilen, mit denen zugBauen rechnet.
const reiheAusAnsage = (a, liste, vorlage, grundArt) => wuerfeVon(a)
  .filter(w => (liste || []).some(x => x.id === w.id)).map(w => {
    const ziel = liste.find(x => x.id === w.id);
    const u = w.u || urteilVorschlag(w, ziel);
    const z = {id: w.id, treffer: u !== 'daneben', krit: u === 'krit', bestanden: u === 'bestanden',
               wurf: w.wurf == null ? '' : w.wurf, wert: 0, teilWert: {}, teilArt: {}, eigene: [],
               minderung: minderungFuer(ziel, grundArt)};
    teileVonWurf(a, w).forEach(p => {
      z.wert += zahlRund(p.wert);
      if ((vorlage || []).some(v => v.k === p.k)) {
        z.teilWert[p.k] = (z.teilWert[p.k] || 0) + zahlRund(p.wert);
        if (p.art) z.teilArt[p.k] = p.art;
      } else z.eigene.push({art: p.art || '', wert: zahlRund(p.wert)});
    });
    return z;
  });

// Womit das Zugfenster aufgeht, wenn es aus einer Ansage kommt. Dort steht
// jedes Ziel einmal: zwei Hiebe auf denselben Ork werden zusammengezaehlt.
const ansageVorgabe = (a, held, liste, setDefs) => {
  const stand = aktionsStand(held, wahlAus(held, a));
  const vorlage = schadensVorlage(stand, a.art, charWerte(held, setDefs));
  const ziele = {};
  reiheAusAnsage(a, liste, vorlage, (vorlage[0] || {}).art).forEach(({id, ...z}) => {
    const da = ziele[id];
    if (!da) { ziele[id] = z; return; }
    if (!z.treffer) return;
    if (!da.treffer) { ziele[id] = z; return; }
    const teilWert = {...da.teilWert};
    Object.keys(z.teilWert).forEach(k => { teilWert[k] = (teilWert[k] || 0) + z.teilWert[k]; });
    ziele[id] = {...da, krit: da.krit || z.krit, wert: da.wert + z.wert, teilWert,
                 eigene: [...da.eigene, ...z.eigene]};
  });
  const alle = a.teile || [];
  return {ziele, gemeinsam: alle.length ? zahlRund(alle[0].wert) : 0,
          gemeinsamZusatz: alle.slice(1).map(p => ({art: p.art || '', wert: zahlRund(p.wert)}))};
};

// Der ganze Zug aus einer Ansage — ohne Fenster dazwischen. Zurueck kommt,
// was zugAnwenden braucht, und was dabei auffaellt.
const zugAusAnsage = (a, {t, liste, held, setDefs, klassen}) => {
  const stand = aktionsStand(held, wahlAus(held, a));
  const werte = held ? charWerte(held, setDefs) : null;
  const {gegenstand, wirkung, verknuepft, grad, grundGrad} = stand;
  const richtung = wirkung && (wirkung.art === 'heilung' || wirkung.art === 'temp') ? 'heilung' : 'schaden';
  const vorlage = schadensVorlage(stand, a.art, werte);
  const reihe = reiheAusAnsage(a, liste, vorlage, (vorlage[0] || {}).art);
  const mitRettung = !!(wirkung && wirkung.rettung);
  const mitSchalter = zugMitSchalter({art: a.art, gegenstand, richtung, mitRettung});
  const lauf = laufVorgabe(a.art, gegenstand, verknuepft);
  // Ging alles daneben, wirkt auch nichts weiter.
  const wirkt = !reihe.length || reihe.some(z => mitRettung ? !z.bestanden : !mitSchalter || z.treffer);
  const schonBezahlt = ansageBezahlt(a, a.art, gegenstand);
  const gebaut = zugBauen({t, liste, held, art: a.art, nurWerte: false, stand, vorlage, richtung, reihe,
    zauberSG: zauberWerte(held, werte, klassen).sg, flaeche: false, gemeinsam: 0, gemeinsamZusatz: [],
    text: a.text || '', lauf: {...lauf, an: lauf.an && wirkt}, schonBezahlt});
  const hinweise = [];
  if (a.was && !gegenstand) hinweise.push('„' + a.was + '“ steht nicht mehr im Bogen.');
  if (a.art === 'zauber' && gegenstand && grundGrad > 0 && !schonBezahlt
      && !(zauberplatzFrei((held || {}).spellSlots, grad) > 0))
    hinweise.push('Kein Zauberplatz vom ' + grad + '. Grad mehr frei.');
  const kostet = a.art === 'merkmal' && gegenstand ? merkmalRessource(held, gegenstand) : null;
  if (kostet && !kostet.reicht) hinweise.push('„' + kostet.r.name + '“ ist aufgebraucht.');
  const alt = held && held.konzentration && held.konzentration.name;
  if (gebaut.konz && alt && alt !== gebaut.konz.wert.name) hinweise.push('„' + alt + '“ wird dafür fallen gelassen.');
  return {gebaut, hinweise, stand, halb: !!(wirkung && wirkung.halb)};
};

// Wie es nach dem Urteil weitergeht: fehlt noch der Schaden, oder kann
// eingetragen werden?
const phaseNachUrteil = (a, halb) => {
  const w = wuerfeVon(a);
  const trifft = w.filter(x => sitzt(a, x, halb));
  if (!trifft.length || !a.wert) return 'bereit';
  return trifft.every(x => teileVonWurf(a, x).length) ? 'bereit' : 'schaden';
};
// ══ Ende der Rechnung ════════════════════════════════════════════

// ── Die Zeile einer Ansage ───────────────────────────────────────
// Überall dieselbe: beim Spieler, bei den Mitspielern, bei der
// Spielleitung. `wer` nennt den Helden, `stand` sagt, wo sie steht.
const URTEIL_WORT = {treffer: 'Treffer', krit: 'Krit!', daneben: 'daneben',
                     misslungen: 'misslungen', bestanden: 'bestanden'};
const URTEIL_GUT = {treffer: true, krit: true, misslungen: true};
const teileSumme = (teile) => (teile || []).reduce((s, p) => s + zahlRund(p.wert), 0);

// Was insgesamt gewürfelt wurde: für alle gemeinsam und je Hieb.
const ansageSumme = (a) => teileSumme(a.teile) + (a.wuerfe || []).reduce((s, w) => s + teileSumme(w.teile), 0);

// Will diese Ansage noch eine Zahl vom Spieler? Nach dem Treffer — und
// beim Feuerball sofort: der Schaden hängt nicht am Rettungswurf.
const brauchtSchaden = (a) => a.phase === 'schaden'
  || (a.phase === 'offen' && a.pruef === 'rettung' && !!a.wert && !(a.teile || []).length);

const ansageStandWort = (a) => {
  if (a.phase === 'fertig') return '✓ eingetragen';
  if (a.phase === 'schaden') return a.pruef ? 'Schaden fehlt noch' : 'Wurf fehlt noch';
  if (a.phase === 'offen') return 'wartet auf die Spielleitung';
  return 'wird eingetragen';
};

const AnsageZeile = ({ a, wer, stand, karte }) => {
  const wuerfe = (a.wuerfe || []).filter(w => w.wurf != null || w.u);
  const summe = ansageSumme(a);
  return (
    <div className={'an-zeile phase-' + (a.phase || 'bereit')}>
      <span className={'an-typ ' + (a.typ || 'aktion')} title={ansageTyp(a).l}>{ansageTyp(a).kurz}</span>
      <span className="an-was">
        {a.geheim ? <span title="Nur für die Spielleitung">🔒 </span> : null}
        {wer ? <b className="an-wer">{wer}</b> : null}
        {a.was ? <span className="an-tat">{a.was}{a.waffe ? ' mit ' + a.waffe : ''}
          {a.grad ? ' · ' + a.grad + '. Grad' : ''}</span> : null}
        {ansageDazuText(a) ? <span className="an-dazu"> {ansageDazuText(a)}</span> : null}
        {wuerfe.length ? wuerfe.map((w, i) => (
          <span key={i} className={'an-wurf ' + (w.u || 'offen')}>
            {w.ziel ? nameMitKuerzel(w.ziel, karte, w.id) : 'Ziel'}
            {w.wurf != null ? <b>{w.wurf}</b> : null}
            {w.u ? <em>{URTEIL_WORT[w.u]}</em> : null}
          </span>
        )) : (a.ziele || []).length ? <span className="an-ziele"> → {a.ziele.join(', ')}</span> : null}
        {summe ? <span className="an-summe">{summe} gewürfelt</span> : null}
        {a.text ? <i>„{a.text}“</i> : null}
        {stand ? <em className="an-stand">{ansageStandWort(a)}</em> : null}
      </span>
    </div>
  );
};

// ── Die Karte der Spielleitung ───────────────────────────────────
// Ein Griff je Ansage, wo immer es geht. Der Wurf steht neben der
// Rüstungsklasse, und was er nahelegt, leuchtet; ein Tipp ist das Urteil.
// Trifft nichts oder ist der Schaden schon da, wird im selben Griff
// eingetragen. Was sich so nicht sagen lässt, macht der Stift: er öffnet
// das Zugfenster, vorausgefüllt mit allem, was feststeht.
const AnsageKarte = ({ a, held, t, liste, karte, setDefs, klassen, onUrteil, onEintragen, onOeffnen, onWeg }) => {
  const wuerfe = wuerfeVon(a);
  const ziel = (w) => liste.find(x => x.id === w.id);
  const [wahl, setWahl] = React.useState({});
  const rettung = a.pruef === 'rettung';
  const da = wuerfe.filter(ziel);
  const uVon = (w, i) => wahl[i] || w.u || (rettung ? '' : urteilVorschlag(w, ziel(w)));
  const zug = React.useMemo(() => (held && t) ? zugAusAnsage(a, {t, liste, held, setDefs, klassen}) : null,
    [a, held, t, liste, setDefs, klassen]);
  if (!held || !t || !zug) {
    return (
      <div className="ansage-karte">
        <div className="ak-kopf"><AnsageZeile a={a} wer={held ? held.name : 'Jemand'} karte={karte} />
          <button type="button" className="fx-del" title="Weg damit" onClick={() => onWeg(a)}>✕</button></div>
      </div>
    );
  }
  const mitUrteil = (us) => ({...a, wuerfe: wuerfe.map((w, i) => ({...w, u: us[i] || w.u || ''}))});
  const eintragen = (b, us) => onEintragen(b, zugAusAnsage(b, {t, liste, held, setDefs, klassen}).gebaut, us);
  const urteilen = (us) => {
    const b = mitUrteil(us);
    if (phaseNachUrteil(b, zug.halb) === 'bereit') eintragen(b, us);
    else onUrteil(a, {urteile: us, phase: 'schaden'});
  };
  const taste = (w, i, u, wort, art) => (
    <button type="button" key={u} className={'ak-taste ' + art + (uVon(w, i) === u ? ' rat' : '')}
      aria-pressed={wuerfe.length > 1 ? uVon(w, i) === u : undefined}
      onClick={() => da.length > 1 ? setWahl(x => ({...x, [i]: u})) : urteilen({[i]: u})}>{wort}</button>
  );
  const rk = rettung && zug.stand.wirkung ? RETTUNG_KURZ[zug.stand.wirkung.rettung] || '' : '';
  const sg = zauberWerte(held, charWerte(held, setDefs), klassen).sg;
  const urteile = {};
  wuerfe.forEach((w, i) => { if (ziel(w)) urteile[i] = uVon(w, i); });
  const alleDa = Object.values(urteile).every(Boolean);
  const gutZahl = Object.values(urteile).filter(u => URTEIL_GUT[u]).length;
  const offen = a.phase === 'offen';
  const schonSchaden = teileSumme(a.teile);

  return (
    <div className={'ansage-karte phase-' + (a.phase || 'bereit')}>
      <div className="ak-kopf">
        <AnsageZeile a={offen ? {...a, wuerfe: [], ziele: da.length ? [] : a.ziele} : a} wer={held.name} karte={karte} />
        <button type="button" className="btn-icon ak-stift" onClick={() => onOeffnen(a)}
          title="Im Zugfenster öffnen — vorausgefüllt, alles änderbar">✎</button>
        <button type="button" className="fx-del" title="Verwerfen, ohne einzutragen" onClick={() => onWeg(a)}>✕</button>
      </div>

      {offen && da.length === 0 && (
        <div className="ak-fuss"><span className="ak-hinweis">Kein Ziel genannt.</span>
          <button type="button" className="ak-taste ja rat" onClick={() => onOeffnen(a)}>✎ Ziel wählen</button></div>
      )}
      {offen && da.length > 0 && (
        <div className="ak-wuerfe">
          {rettung && <div className="ak-hinweis">Rettungswurf {rk}{sg != null ? ' gegen SG ' + sg : ''}
            {zug.halb ? ' · bestanden halbiert' : ''}</div>}
          {wuerfe.map((w, i) => {
            const z = ziel(w);
            if (!z) return null;
            return (
              <div className="ak-wurf" key={i}>
                <span className="ak-ziel">{z.name}<NameKuerzel karte={karte} id={z.id} /></span>
                {!rettung && (
                  <span className="ak-gegen">
                    {w.wurf != null
                      ? <b className={+w.nat === 20 ? 'zwanzig' : +w.nat === 1 ? 'eins' : ''}>{w.wurf}</b> : <b>?</b>}
                    <i>gegen RK {z.ac}</i>
                    {+w.nat === 20 ? <em>natürliche 20</em> : +w.nat === 1 ? <em>natürliche 1</em> : null}
                  </span>
                )}
                <span className="ak-tasten">
                  {rettung ? [taste(w, i, 'misslungen', 'Misslungen', 'ja'), taste(w, i, 'bestanden', 'Bestanden', 'nein')]
                    : [taste(w, i, 'treffer', 'Treffer', 'ja'), taste(w, i, 'daneben', 'Daneben', 'nein'),
                       (!+w.nat || +w.nat >= 18) ? taste(w, i, 'krit', 'Krit', 'krit') : null]}
                </span>
              </div>
            );
          })}
          {da.length > 1 && (
            <div className="ak-fuss">
              <button type="button" className="ak-taste ja gross" disabled={!alleDa} onClick={() => urteilen(urteile)}>
                {!alleDa ? (rettung ? 'Wer hat bestanden?' : 'Trifft was?')
                  : rettung ? '✓ ' + gutZahl + ' misslungen, ' + (da.length - gutZahl) + ' bestanden'
                            : '✓ ' + gutZahl + ' Treffer, ' + (da.length - gutZahl) + ' daneben'}
              </button>
            </div>
          )}
          {schonSchaden > 0 && <div className="ak-hinweis">{schonSchaden} Schaden sind schon gewürfelt — das Urteil trägt gleich ein.</div>}
        </div>
      )}

      {a.phase === 'schaden' && (
        <div className="ak-fuss"><span className="ak-hinweis warten">{held.name} würfelt …</span></div>
      )}

      {a.phase !== 'offen' && a.phase !== 'schaden' && (
        <div className="ak-fuss">
          <span className="ak-folgen">
            {zug.gebaut.treffer.map(x => (
              <span className={'ak-folge ' + x.modus} key={x.id + x.modus}>
                {x.ziel.name} <b>{(x.modus === 'schaden' ? '−' : '+') + x.n}</b>
                {x.teile && (x.teile.length > 1 || x.teile.some(p => p.mind)) ? <i>{x.teile.map(p => p.wert + (p.art ? ' ' + p.art : '')
                  + (p.mind === 'res' ? ' ½' : p.mind === 'verw' ? ' ×2' : p.mind === 'immun' ? ' immun' : '')).join(' + ')}</i> : null}
              </span>
            ))}
            {!zug.gebaut.treffer.length && <span className="ak-hinweis">Geht nur ins Protokoll.</span>}
          </span>
          <button type="button" className="ak-taste ja rat" onClick={() => eintragen(a, null)}>✓ Eintragen</button>
        </div>
      )}
      {zug.hinweise.map((h, i) => <div className="ak-hinweis warnt" key={i}>⚠ {h}</div>)}
    </div>
  );
};
