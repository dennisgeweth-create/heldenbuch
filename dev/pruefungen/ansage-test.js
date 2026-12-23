// Prueft den Weg einer Ansage: Wurf, Urteil, Schaden, Eintrag.
//
// Beide Seiten rechnen aus demselben Bogen, und dazwischen liegt nur, was
// am Tisch gesagt wird. Deshalb steht hier der ganze Weg: was der Spieler
// hinausschickt, was die Zahlen nahelegen, und was am Ende in die Boegen
// geht — samt dem, was nur ein Treffer kosten darf.
//
// Gelesen wird die gebaute js/app.js (aus js/src/2c-kampf.jsx,
// js/src/2c3-ansage.jsx und js/src/2g2-ansage.jsx) bis vor den Start.
const fs = require('fs');
const stumm = () => stumm;
const React = new Proxy({}, {get: () => stumm});
const speicher = {};
const localStorage = {getItem: k => k in speicher ? speicher[k] : null, setItem: (k, v) => { speicher[k] = String(v); }};
const dom = {addEventListener() {}, documentElement: {classList: stumm, style: {}, dataset: {}}, createElement: () => ({style: {}, getContext: stumm})};
globalThis.window = Object.assign(globalThis.window || {}, dom, {matchMedia: () => ({matches: false, addEventListener() {}}), localStorage});
const app = fs.readFileSync('js/app.js', 'utf8');
const quelle = 'const apiLoadChars = null;\n' + ['js/data.js', 'js/util.js'].map(p => fs.readFileSync(p, 'utf8')).join('\n')
  + '\n' + app.slice(0, app.indexOf("const container = document.getElementById('root')"));
const HOLEN = ['wahlAus', 'aktionsStand', 'schadensVorlage', 'ansagePruefung', 'urteilVorschlag', 'phaseNachUrteil',
  'zugAusAnsage', 'ansageVorgabe', 'wuerfelDoppelt', 'trefferDazu', 'charWerte', 'zauberWerte', 'dazuPlatz', 'brauchtSchaden',
  'ansageBauen', 'entwurfStand', 'entwurfSchritt', 'schadenTeile', 'ansageMerken', 'newChar', 'trefferZusammen'];
const M = new Function('React', 'ReactDOM', 'localStorage', 'document', 'window', 'navigator',
  quelle + ';return {' + HOLEN.join(', ') + '};')(React, {}, localStorage, dom, globalThis.window, {userAgent: ''});

let gut = 0, schlecht = 0;
const ist = (n, a, b) => {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A === B) { gut++; return; }
  schlecht++;
  console.log('  FEHLER ' + n + '\n     ist  ' + A + '\n     soll ' + B);
};

const plaetze = {1: {max: 4, used: 1}, 2: {max: 2, used: 0}};
const held = {...M.newChar(), id: 'h1', name: 'Runa', charClass: 'Paladin', level: 5, spellSlots: plaetze,
  weapons: [{id: 'w1', name: 'Langschwert', damage: '1W8', damageType: 'Hieb', ability: 'str'}],
  features: [{id: 'f1', name: 'Göttliches Niederstrecken', beiTreffer: true, platz: true,
              wirkung: {art: 'schaden', wuerfel: '2W8', schadensart: 'gleißend', proGrad: '1W8'}}],
  spells: [
    {id: 's1', name: 'Feuerball', level: 3, prepared: true, description: 'Jede Kreatur im Kegel.', wirkung: {art: 'schaden', wuerfel: '8W6', schadensart: 'Feuer', rettung: 'dex', halb: true}},
    {id: 's2', name: 'Heiliger Strahl', level: 0, prepared: true, description: 'Mach einen Fernkampf-Zauberangriff.', wirkung: {art: 'schaden', wuerfel: '1W10', schadensart: 'gleißend'}},
    {id: 's3', name: 'Geschosse', level: 1, prepared: true, description: 'Drei Pfeile treffen ihr Ziel.', wirkung: {art: 'schaden', wuerfel: '3W4', schadensart: 'Energie'}},
    {id: 's4', name: 'Wunden heilen', level: 1, prepared: true, description: 'Berührung.', wirkung: {art: 'heilung', wuerfel: '1W8'}},
  ]};
const t = {id: 't1', art: 'held', charId: 'h1', name: 'Runa'};
const liste = [t, {id: 'o1', art: 'gegner', name: 'Ork', ac: 13, tp: 15, tpMax: 15},
               {id: 'o2', art: 'gegner', name: 'Oger', ac: 11, tp: 59, tpMax: 59}];
const mit = {t, liste, held, setDefs: [], klassen: undefined};
const wahl = (art, was, mehr) => M.wahlAus(held, {art, was, ...mehr});
const pruefung = (art, was) => M.ansagePruefung(M.aktionsStand(held, wahl(art, was)), art, M.charWerte(held, []), {sg: 14, angriff: 6});

// ── Was entscheidet, ob es wirkt ─────────────────────────────────
ist('die Waffe braucht einen Angriffswurf', [pruefung('angriff', 'Langschwert').pruef, pruefung('angriff', 'Langschwert').wert], ['wurf', true]);
ist('  … und der Bogen kennt den Bonus', Number.isFinite(pruefung('angriff', 'Langschwert').bonus), true);
ist('der Feuerball laesst die Ziele wuerfeln', pruefung('zauber', 'Feuerball').pruef, 'rettung');
ist('ein Zauberangriff steht im Text', pruefung('zauber', 'Heiliger Strahl'), {pruef: 'wurf', bonus: 6, wert: true, heilt: false});
ist('was von selbst trifft, fragt nicht', pruefung('zauber', 'Geschosse').pruef, '');
ist('Heilung fragt auch nicht', [pruefung('zauber', 'Wunden heilen').pruef, pruefung('zauber', 'Wunden heilen').heilt], ['', true]);
ist('Beschreiben braucht gar nichts', M.ansagePruefung({}, 'frei').pruef, '');

// ── Was die Zahlen nahelegen ─────────────────────────────────────
ist('gleich der Ruestungsklasse trifft', M.urteilVorschlag({wurf: 13, nat: 8}, liste[1]), 'treffer');
ist('eins darunter nicht', M.urteilVorschlag({wurf: 12, nat: 7}, liste[1]), 'daneben');
ist('eine 20 trifft kritisch, eine 1 nie', [M.urteilVorschlag({wurf: 21, nat: 20}, {ac: 30}), M.urteilVorschlag({wurf: 25, nat: 1}, {ac: 5})], ['krit', 'daneben']);
ist('ohne Zahl kein Vorschlag', M.urteilVorschlag({wurf: null, nat: 0}, liste[1]), '');
ist('ein Krit verdoppelt die Wuerfel, nicht den festen Teil', [M.wuerfelDoppelt('1W8 + 3'), M.wuerfelDoppelt('2W6'), M.wuerfelDoppelt('W4')], ['2W8 + 3', '4W6', '2W4']);

// ── Was hinausgeht ───────────────────────────────────────────────
const a0 = M.ansageBauen(held, {typ: 'aktion', wahl: wahl('angriff', 'Langschwert'),
  reihe: [{id: 'o1', nat: 9, wurf: 16}, {id: 'o1', nat: 2, wurf: 9}, {id: 'weg', nat: 5, wurf: 12}]}, liste, [held]);
ist('je Angriff ein Wurf, wer weg ist, faellt heraus', a0.wuerfe, [{id: 'o1', ziel: 'Ork', wurf: 16, nat: 9}, {id: 'o1', ziel: 'Ork', wurf: 9, nat: 2}]);
ist('  … das Ziel steht trotzdem nur einmal da', [a0.zielIds, a0.pruef, a0.wert], [['o1'], 'wurf', true]);
const f0 = M.ansageBauen(held, {typ: 'aktion', wahl: wahl('zauber', 'Feuerball', {grad: 0}), teile: [{k: 'x', wert: 20, art: 'Feuer'}],
  reihe: [{id: 'o1', nat: 0, wurf: null}, {id: 'o2', nat: 0, wurf: null}]}, liste, [held]);
ist('beim Feuerball je Ziel eine Zeile ohne Wurf, der Schaden fuer alle', [f0.pruef, f0.wuerfe.map(w => w.wurf), f0.teile.length], ['rettung', [null, null], 1]);
const g0 = M.ansageBauen(held, {typ: 'aktion', wahl: wahl('zauber', 'Geschosse'), reihe: [{id: 'o1'}]}, liste, [held]);
ist('der Platz ist beim Ansagen bezahlt', [g0.pruef, g0.wuerfe, g0.stufe, g0.bezahlt], ['', [], 1, 1]);
ist('nichts davon verraet die Ruestungsklasse', /ac|"13"|:13/.test(JSON.stringify(a0)), false);

// ── Wie es weitergeht ────────────────────────────────────────────
const mitU = (a, ...us) => ({...a, wuerfe: a.wuerfe.map((w, i) => ({...w, u: us[i]}))});
ist('daneben ist gleich fertig zum Eintragen', M.phaseNachUrteil(mitU(a0, 'daneben', 'daneben'), false), 'bereit');
ist('ein Treffer will seinen Schaden', M.phaseNachUrteil(mitU(a0, 'treffer', 'daneben'), false), 'schaden');
ist('hat der Feuerball schon gewuerfelt, geht es gleich hinein', M.phaseNachUrteil(mitU(f0, 'misslungen', 'bestanden'), true), 'bereit');
ist('alle bestanden, und nichts halbiert: nichts mehr zu wuerfeln', M.phaseNachUrteil(mitU({...f0, teile: []}, 'bestanden', 'bestanden'), false), 'bereit');
ist('  … halbiert er aber, fehlt die Zahl', M.phaseNachUrteil(mitU({...f0, teile: []}, 'bestanden', 'bestanden'), true), 'schaden');
ist('gefragt wird nach dem Treffer — und beim Feuerball sofort',
  [M.brauchtSchaden({phase: 'offen', pruef: 'wurf', wert: true}), M.brauchtSchaden({phase: 'schaden'}),
   M.brauchtSchaden({phase: 'offen', pruef: 'rettung', wert: true, teile: []}), M.brauchtSchaden({phase: 'bereit'})], [false, true, true, false]);

// ── Der Eintrag ──────────────────────────────────────────────────
const waffenTeil = M.schadensVorlage(M.aktionsStand(held, wahl('angriff', 'Langschwert')), 'angriff', M.charWerte(held, []))[0].k;
const treffer = (g) => g.treffer.map(x => [x.id, x.modus, x.n]);
const einTreffer = {...mitU(a0, 'treffer', 'daneben')};
einTreffer.wuerfe[0].teile = [{k: waffenTeil, quelle: 'Langschwert', art: 'Hieb', wert: 9}];
ist('nur der Treffer macht Schaden', treffer(M.zugAusAnsage(einTreffer, mit).gebaut), [['o1', 'schaden', 9]]);
ist('  … beide Wuerfe stehen im Protokoll', M.zugAusAnsage(einTreffer, mit).gebaut.eintraege.filter(e => e.art === 'wurf').map(e => [e.wurf, e.treffer]), [[16, true], [9, false]]);
const zwei = mitU(a0, 'treffer', 'krit');
zwei.wuerfe[0].teile = [{k: waffenTeil, art: 'Hieb', wert: 9}];
zwei.wuerfe[1].teile = [{k: waffenTeil, art: 'Hieb', wert: 14}];
ist('zwei Treffer auf denselben Ork gehen als eine Summe in den Bogen', treffer(M.zugAusAnsage(zwei, mit).gebaut), [['o1', 'schaden', 23]]);

// Das Niederstrecken kommt nach dem Treffer dazu, und kostet erst dann.
ist('das Niederstrecken ist zu haben', M.trefferDazu(held).map(d => d.was), ['Göttliches Niederstrecken']);
const smite = {...einTreffer, dazu: [{was: 'Göttliches Niederstrecken', grad: 2}]};
const smiteK = M.dazuPlatz([{was: 'Göttliches Niederstrecken', grad: 2}], 0);
smite.wuerfe = [{...einTreffer.wuerfe[0], teile: [...einTreffer.wuerfe[0].teile, {k: smiteK, art: 'gleißend', wert: 13}]}, einTreffer.wuerfe[1]];
const gs = M.zugAusAnsage(smite, mit).gebaut;
ist('mit Niederstrecken zaehlt beides', treffer(gs), [['o1', 'schaden', 22]]);
ist('  … und der Platz zweiten Grades geht ab', gs.plaetze, [{charId: 'h1', grad: 2}]);
ist('daneben kostet es nichts', M.zugAusAnsage(mitU({...a0, dazu: smite.dazu}, 'daneben', 'daneben'), mit).gebaut.plaetze, []);

// Der Feuerball: einer faellt durch, einer besteht und nimmt die Haelfte.
ist('bestanden halbiert, misslungen nicht', treffer(M.zugAusAnsage(mitU({...f0, bezahlt: 3}, 'misslungen', 'bestanden'), mit).gebaut),
  [['o1', 'schaden', 20], ['o2', 'schaden', 10]]);
ist('ein bezahlter Platz geht nicht zweimal ab', M.zugAusAnsage({...g0, teile: [{k: 'x', wert: 8, art: 'Energie'}]}, mit).gebaut.platz, null);
const h0 = M.ansageBauen(held, {wahl: wahl('zauber', 'Wunden heilen'), reihe: [{id: 't1'}], teile: [{k: 'x', wert: 7}]}, liste, [held]);
ist('Heilung geht als Heilung hinein', treffer(M.zugAusAnsage(h0, mit).gebaut), [['t1', 'heilung', 7]]);
const resistent = {...mit, liste: [t, {...liste[1], resistenzen: 'Hieb', res: 'Hieb'}, liste[2]]};
ist('was der Gegner aushaelt, rechnet nur die Spielleitung', treffer(M.zugAusAnsage(einTreffer, resistent).gebaut)[0][2] <= 9, true);
ist('ein fremder Name im Bogen faellt auf', M.zugAusAnsage({...a0, was: 'Streitaxt'}, mit).hinweise.length, 1);

// Das Zugfenster geht mit allem auf, was feststeht.
const v = M.ansageVorgabe(zwei, held, liste, []);
ist('das Zugfenster zaehlt zwei Hiebe auf einen Ork zusammen', [Object.keys(v.ziele), v.ziele.o1.treffer, v.ziele.o1.teilWert[waffenTeil]], [['o1'], true, 23]);

// ── Der Vorrat ───────────────────────────────────────────────────
ist('alte Entwuerfe zaehlten fuenf Schritte', [0, 1, 2, 3, 4].map(n => M.entwurfSchritt({}, n)), [0, 0, 1, 2, 2]);
ist('  … neue drei', [0, 1, 2, 7].map(n => M.entwurfSchritt({v: 2}, n)), [0, 1, 2, 2]);
const e0 = {v: 2, art: 'angriff', was: 'Langschwert', reihe: [{id: 'o1'}, {id: 'weg'}], zielIds: ['o1', 'weg'], weit: 2};
ist('ein vorbereiteter Angriff will erst gewuerfelt sein', (x => [x.fertig, x.wuerfeln, x.weg])(M.entwurfStand(held, e0, liste)), [true, true, 1]);
ist('ein vorbereiteter Feuerball kann gleich hinaus', M.entwurfStand(held, {...e0, art: 'zauber', was: 'Feuerball'}, liste).wuerfeln, false);
ist('ein alter Entwurf ohne Reihe geht auch', M.entwurfStand(held, {art: 'angriff', was: 'Langschwert', zielIds: ['o2'], weit: 4}, liste).reihe, [{id: 'o2', nat: 0, wurf: null}]);
ist('fehlt die Waffe im Bogen, sagt er es', M.entwurfStand(held, {...e0, was: 'Streitaxt'}, liste).fertig, false);
M.ansageMerken('h1', a0); M.ansageMerken('h1', f0); M.ansageMerken('h1', a0);
ist('„Noch einmal“ merkt jedes nur einmal, das letzte vorn', JSON.parse(speicher.hb_ansage_zuletzt).h1.map(x => x.was), ['Langschwert', 'Feuerball']);

console.log('\n' + gut + ' Pruefungen gut, ' + schlecht + ' schlecht.');
process.exit(schlecht ? 1 : 0);
