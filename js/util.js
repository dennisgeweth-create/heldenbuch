// Heldenbuch — reine Hilfsfunktionen ohne React und ohne JSX.
// Modifikatoren, Bildverkleinerung, Vorlagen fuer neue Objekte, unscharfe
// Suche und der Rechenkern des Effektsystems. Setzt js/data.js voraus
// (EFFECT_LABELS).

// Die vier Werte, die sich im Kampf im Sekundentakt aendern. Sie werden
// getrennt behandelt: der Server fuehrt sie in einer eigenen Tabelle, und
// ein Geraet schickt sie nur mit, wenn es sie selbst geaendert hat.
const VITAL_FELDER = ['hp', 'tempHp', 'tempMaxHp', 'deathSaves'];

const newEffect = () => ({id:Date.now().toString()+Math.random().toString(36).slice(2,6), target:"str", mode:"bonus", value:1});

// ── Abenteuer ────────────────────────────────────────────────────
// Ein Held gehoert zu genau einem Abenteuer (c.adventure). Die Liste der
// Abenteuer liegt in der geteilten Datenbank unter _adventures und wird
// damit ueber denselben Weg synchronisiert wie Zauber und Gegenstaende —
// ohne neue Spalte auf dem Server. Die Gegenstandsdatenbank bleibt
// absichtlich abenteueruebergreifend: ein Heiltrank ist in jeder
// Kampagne derselbe.
// Wer den laufenden Kampf zu sehen bekommt. Steht neben der
// Abenteuerliste, weil der Server dieselbe Angabe liest — und dort
// entscheidet, ob er ueberhaupt etwas ausliefert.
const KAMPF_SICHT = [
  {k:'auto',   l:'Von allein',   kurz:'sieht mit',    t:'Sobald ein Kampf läuft, geht er bei den Spielern auf.'},
  {k:'ansage', l:'Auf Ansage',   kurz:'auf Ansage',   t:'Erst wenn du im Tracker auf „zeigen“ drückst.'},
  {k:'aus',    l:'Gar nicht',    kurz:'sieht nichts', t:'Der Kampf bleibt bei der Spielleitung, wie bisher.'},
];

const ADV_ERSTES = 'strahd';
const advListe = (lib) => {
  const l = (lib && lib._adventures) || [];
  return Array.isArray(l) ? l.filter(a => a && a.id) : [];
};
// ── Einstellungen eines Abenteuers ───────────────────────────────
// Sie haengen am Abenteuer selbst, nicht an einer eigenen Ablage: die
// Liste wird ohnehin schon mit allen geteilt, und ein zweiter Ort waere
// ein zweiter Ort, an dem etwas auseinanderlaufen kann.
//
// Eine Klasse ist ein Name, eine Farbe und das Attribut, mit dem sie
// zaubert. Mehr braucht sie nicht: der Trefferwuerfel steht im Bogen des
// Helden, eine Hausklasse soll ohne Regelarbeit eintragbar sein. Das
// Attribut steht hier, weil daran zwei Zahlen im Bogen haengen — der
// Zauber-SG und der Zauberangriff —, die einer Hausklasse sonst fuer
// immer fehlten.
const KLASSEN_STANDARD = Object.keys(CC).map(n =>
  ({name: n, color: CC[n].text, attr: SPELL_ATTR[n] || ''}));
const advKlassen = (adv) =>
  (adv && Array.isArray(adv.klassen) && adv.klassen.length) ? adv.klassen : KLASSEN_STANDARD;
// Womit diese Klasse zaubert. Was in der Liste des Abenteuers steht,
// gilt — auch ein leeres Feld, das heisst dann "zaubert nicht". Eine
// Klasse, die noch aus der Zeit vor dem Feld stammt, faellt auf die
// Tafel des Regelwerks zurueck.
// Die sechs Attribute mit ausgeschriebenem Namen — fuer Auswahlfelder.
const ATTR_WAHL = [
  {k:'str', l:'Stärke'},       {k:'dex', l:'Geschicklichkeit'},
  {k:'con', l:'Konstitution'}, {k:'int', l:'Intelligenz'},
  {k:'wis', l:'Weisheit'},     {k:'cha', l:'Charisma'},
];
const klassenAttr = (name, klassen) => {
  const k = (klassen || []).find(x => x.name === name);
  if (k && k.attr !== undefined) return k.attr || null;
  return SPELL_ATTR[name] || null;
};
// Farben einer Klasse: die zwoelf des Regelwerks behalten ihr eigenes
// Dreigespann, eine Hausklasse leitet ihres aus einer Farbe ab.
const klassenStil = (name, klassen) => {
  if (CC[name]) return CC[name];
  const k = (klassen || []).find(x => x.name === name);
  const c = (k && k.color) || '#8b9198';
  return {bg: c + '22', border: c + '80', text: c};
};
// Verdeckte Trefferpunkte: in manchen Runden kennt nur die Spielleitung
// die Zahl. Der Spieler sieht dann einen Zustand statt einer Ziffer.
// balken ist bewusst grob: ein auf den Punkt genauer Balken verriete die
// Zahl, die der Zustand gerade verbergen soll.
const TP_ZUSTAENDE = [
  {ab: 1.0,  balken: 1.0,  label: 'Unverletzt',       color: '#56b183'},
  {ab: 0.75, balken: 0.85, label: 'Leicht verletzt',  color: '#9cc45a'},
  {ab: 0.5,  balken: 0.62, label: 'Verwundet',        color: '#e8b84b'},
  {ab: 0.25, balken: 0.37, label: 'Schwer verwundet', color: '#e07a3a'},
  {ab: 0.01, balken: 0.12, label: 'Am Ende',          color: '#e05a5a'},
  {ab: 0,    balken: 0,    label: 'Kampfunfähig',     color: '#8b9198'},
];
const tpZustand = (hp, maxHp) => {
  const anteil = maxHp > 0 ? Math.max(0, hp) / maxHp : 0;
  return TP_ZUSTAENDE.find(z => anteil >= z.ab) || TP_ZUSTAENDE[TP_ZUSTAENDE.length - 1];
};
// Wahr, wenn dieser Bogen seine Trefferpunkte gerade als Zahl zeigen darf.
//
// bekannt sagt, ob die Einstellung ueberhaupt schon vorliegt. Ohne sie gilt
// verdeckt, nicht offen: die Bibliothek kommt Sekundenbruchteile nach den
// Charakteren, und in dieser Luecke standen die Zahlen sonst kurz offen da.
// Schlimmer noch, wenn sie fehlt — dann legt die Abenteuer-Umstellung ein
// Abenteuer ohne Einstellung an, und das las sich wie "nichts verdeckt".
// Andersherum ist der Fehler harmlos: eine Zahl, die einen Augenblick
// spaeter erscheint, verraet nichts.
const tpSichtbar = (adv, istDm, bekannt) => istDm || (!!bekannt && !!adv && !adv.hpVerdeckt);

// Sorgt dafuer, dass es mindestens ein Abenteuer gibt und jeder Held
// einem zugeordnet ist. Gibt {lib, chars} zurueck, wenn sich etwas
// geaendert hat, sonst null.
const advMigration = (lib, chars) => {
  const vorhanden = advListe(lib);
  let neueListe = vorhanden;
  if (!vorhanden.length) {
    // Der Bestand ist das, womit die Gruppe angefangen hat.
    neueListe = [{id: ADV_ERSTES, name: 'Strahd'}];
  }
  const ziel = neueListe[0].id;
  const gueltig = new Set(neueListe.map(a => a.id));
  let charsGeaendert = false;
  const neueChars = (chars || []).map(c => {
    // Auch ein Held mit unbekanntem Abenteuer landet wieder im ersten —
    // sonst waere er nirgends sichtbar.
    if (c.adventure && gueltig.has(c.adventure)) return c;
    charsGeaendert = true;
    return {...c, adventure: ziel};
  });
  const libGeaendert = neueListe !== vorhanden;
  if (!libGeaendert && !charsGeaendert) return null;
  return {
    lib: libGeaendert ? {...(lib||{}), _adventures: neueListe} : lib,
    chars: charsGeaendert ? neueChars : chars,
    libGeaendert, charsGeaendert,
  };
};

// ── Getragene Ausruestung ────────────────────────────────────────
// c.gear ordnet jedem Platz hoechstens einen Traeger zu:
//   {ruestung:{k:'i',id:'…'}, haupthand:{k:'w',id:'…'}}
// k unterscheidet Inventargegenstand ('i') von Waffe ('w'). Der Platz ist
// die einzige Wahrheit darueber, was getragen wird; die Puppe schreibt bei
// Waffen zusaetzlich equipped mit, damit die Waffenkarten im Aktionen-Reiter
// dieselbe Aussage treffen.
const gearRef = (c, slotKey) => ((c && c.gear) || {})[slotKey] || null;
const gearAt  = (c, slotKey) => {
  const g = gearRef(c, slotKey);
  if (!g) return null;
  const liste = g.k === 'w' ? (c.weapons || []) : (c.inventory || []);
  // Faellt still weg, wenn der Gegenstand geloescht oder weitergegeben wurde.
  return liste.find(x => x.id === g.id) || null;
};
const isZweihand = (w) => !!w && (w.properties || []).some(p => /zweih/i.test(p));
// Ein Zweihaender in der Haupthand belegt beide Haende.
const nebenhandGesperrt = (c) => isZweihand(gearAt(c, 'haupthand'));
// Alles, was gerade getragen wird — in der Reihenfolge der Plaetze.
const gearWorn = (c) => {
  if (!c) return [];
  const gesperrt = nebenhandGesperrt(c);
  return GEAR_SLOTS.map(s => {
    if (s.key === 'nebenhand' && gesperrt) return null;
    const o = gearAt(c, s.key);
    return o ? {slot: s, obj: o, k: gearRef(c, s.key).k} : null;
  }).filter(Boolean);
};

// ── Sets ─────────────────────────────────────────────────────────
// Ein Gegenstand traegt nur den Setnamen; was ein Set ab wie vielen Teilen
// gibt, steht im Set-Register der geteilten Datenbank. Gezaehlt werden
// getragene Stuecke: zwei Ringe desselben Sets in beiden Ringplaetzen sind
// zwei Teile. Ein Stueck kann nicht doppelt zaehlen, weil derselbe
// Gegenstand nie in zwei Plaetzen liegt.
const gearSets = (c, setDefs) => {
  if (!c) return [];
  const zaehler = {};
  gearWorn(c).forEach(({obj}) => {
    const n = (obj.setName || '').trim();
    if (n) zaehler[n] = (zaehler[n] || 0) + 1;
  });
  return Object.keys(zaehler).map(name => {
    const def = (setDefs || []).find(s => s.name === name) || null;
    const teile = zaehler[name];
    const stufen = (((def && def.stufen) || [])
      .slice()
      .sort((a,b) => (+a.teile||0) - (+b.teile||0))
      .map(st => ({...st, aktiv: teile >= (+st.teile || 0)})));
    return {name, teile, def, stufen, hoechste: stufen.reduce((m,st)=>st.aktiv?Math.max(m,+st.teile||0):m, 0)};
  }).sort((a,b) => a.name.localeCompare(b.name, 'de'));
};

// Sammelt alle Effekte, die gerade wirken, samt Herkunft fuer die Anzeige.
// Jede Quelle zaehlt hoechstens einmal: eine Waffe in der Haupthand traegt
// ihre Effekte ueber den Platz bei und darf nicht zusaetzlich ueber ihr
// equipped-Kennzeichen noch einmal gezaehlt werden.
const collectEffects = (c, setDefs) => {
  if (!c) return [];
  const out = [], gesehen = new Set();
  const add = (schluessel, source, icon, list) => {
    if (gesehen.has(schluessel)) return;
    gesehen.add(schluessel);
    (list||[]).forEach(e => {
      if (e && e.target && EFFECT_LABELS[e.target]) out.push({...e, source, icon});
    });
  };
  gearWorn(c).forEach(({slot, obj, k}) => add(k+':'+obj.id, obj.name||slot.label, slot.icon, obj.effects));
  // Setboni: jede erreichte Stufe steuert ihre Effekte bei. Sie stehen
  // gleichberechtigt neben denen der Stuecke — bei "setzt fest" gewinnt
  // weiterhin der hoechste Wert.
  gearSets(c, setDefs).forEach(s => s.stufen.forEach((st, i) => {
    if (st.aktiv) add('set:'+s.name+':'+i, s.name+' ('+(+st.teile||0)+' Teile)', '✦', st.effects);
  }));
  (c.weapons ||[]).forEach(w => { if (w.equipped) add('w:'+w.id, w.name||"Waffe", "⚔", w.effects); });
  // Merkmale und Talente. Sie sind keine Gegenstaende und haben keinen
  // Platz — ein Kampfstil wirkt, solange er nicht ausgeschaltet ist.
  (c.features||[]).forEach(f => { if (f.effectsActive !== false) add('f:'+f.id, f.name||"Merkmal", "⭐", f.effects); });
  // Die alte Ausruestungsliste zaehlt nur, solange der Held nicht umgestellt
  // ist — danach steckt dasselbe Stueck als Inventargegenstand in einem Platz
  // und wuerde sonst doppelt wirken.
  if (!c.gearMigrated) (c.equipment||[]).forEach(q => { if (q.equipped) add('e:'+q.id, q.name||"Ausrüstung", "🛡", q.effects); });
  (c.inventory||[]).forEach(i => { if (i.effectsActive) add('i:'+i.id, i.name||"Gegenstand", "🎒", i.effects); });
  return out;
};

// ── Kampfwerte eines beliebigen Helden ───────────────────────────
// Bis hierher wurden Ruestungsklasse und Effekte nur fuer den gerade
// geoeffneten Helden gerechnet, mitten in App. Der Kampf braucht sie fuer
// alle auf einmal — und zwar nach denselben Regeln, nicht nach
// nachgebauten. Deshalb steht die Rechnung jetzt hier, und App ruft sie
// ebenso auf wie die Initiativliste.
const charWerte = (c, setDefs) => {
  if (!c) return null;
  const effs = collectEffects(c, setDefs);
  const anw  = (t, basis) => applyEffect(effs, t, basis);

  const eff = {
    ...c,
    str: anw('str', c.str), dex: anw('dex', c.dex), con: anw('con', c.con),
    int: anw('int', c.int), wis: anw('wis', c.wis), cha: anw('cha', c.cha),
    // Temporaere maximale Trefferpunkte kommen obendrauf und gehoeren
    // nicht ins Effektsystem: sie sind eine Zahl fuer diesen Abend, kein
    // Merkmal des Helden. Ein Heldenmahl gibt sie, eine lange Rast nimmt
    // sie wieder.
    maxHp:     anw('maxHp',     c.maxHp) + (+c.tempMaxHp || 0),
    speed:     anw('speed',     c.speed),
    profBonus: anw('profBonus', c.profBonus),
  };

  // ── Ruestungsklasse ──
  // Dieselbe Reihenfolge wie im Bogen: Grundwert aus der Ruestung, Schild
  // dazu, dann magische Boni der getragenen Stuecke, dann Talente, und
  // ganz zuletzt die Effekte ueber fx('ac').
  const dexMod = mod(eff.dex);
  const getragen = gearWorn(c);
  const nhGesperrt = nebenhandGesperrt(c);
  const ruestung = (() => {
    const r = c.gearMigrated ? gearAt(c, 'ruestung') : null;
    return (r && r.armorType && r.armorType !== 'shield' && +r.baseAC > 0) ? r : null;
  })();
  const schild = (() => {
    if (!c.gearMigrated || nhGesperrt) return null;
    const nh = gearAt(c, 'nebenhand');
    return (nh && nh.armorType === 'shield') ? nh : null;
  })();
  // Talent-Boni zaehlen nur, solange sie nicht als Merkmal-Effekt laufen.
  const talentBoni = (c.gearMigrated || 0) >= 3 ? 0
    : (c.acBonuses || []).filter(b => b.active).reduce((s,b) => s + (+b.bonus||0), 0);

  const ac = (() => {
    if (c.gearMigrated) {
      const stueckBoni = getragen.reduce((s,{obj}) => s + (+obj.acBonus||0), 0);
      const schildBonus = schild ? (+schild.baseAC || 2) : 0;
      if (!ruestung) {
        const nichts = schildBonus === 0 && talentBoni === 0 && stueckBoni === 0
          && !effs.some(e => e.target === 'ac');
        if (nichts) return +c.ac || 10;
        return anw('ac', 10 + dexMod + schildBonus + talentBoni + stueckBoni);
      }
      const t = ruestung.armorType, basis = +ruestung.baseAC || 0;
      const roh = t === 'heavy' ? basis : t === 'medium' ? basis + Math.min(2, dexMod) : basis + dexMod;
      return anw('ac', roh + schildBonus + talentBoni + stueckBoni);
    }
    // Vor der Umstellung aus der alten Ausruestungsliste.
    const alt = c.equipment || [];
    const ruest  = alt.filter(e => e.equipped && e.type !== 'shield' && e.type !== 'other');
    const schilde= alt.filter(e => e.equipped && e.type === 'shield');
    const boni   = alt.filter(e => e.equipped && (e.acBonus||0) !== 0).reduce((s,e) => s + (+e.acBonus||0), 0);
    const shB    = schilde.reduce((s,sh) => s + (sh.baseAC||2), 0);
    if (!ruest.length) {
      if (shB === 0 && talentBoni === 0 && boni === 0 && !effs.some(e => e.target === 'ac')) return +c.ac || 10;
      return anw('ac', 10 + dexMod + shB + talentBoni + boni);
    }
    const a = ruest[0];
    const roh = a.type === 'heavy' ? a.baseAC
              : a.type === 'medium' ? a.baseAC + Math.min(2, dexMod)
              : a.baseAC + dexMod;
    return anw('ac', roh + shB + talentBoni + boni);
  })();

  // ── Passive Wahrnehmung ──
  const wahr = SKILLS.find(x => x.key === 'aufmerksamkeit');
  const passive = (() => {
    if (!wahr) return null;
    const isP = (c.skillProfs||[]).includes(wahr.key);
    const isE = (c.expertiseProfs||[]).includes(wahr.key);
    const joat = c.jackOfAllTrades && !isP && !isE;
    const b = isE ? eff.profBonus*2 : isP ? eff.profBonus : joat ? Math.floor(eff.profBonus/2) : 0;
    return anw('passivePerception', 10 + anw('skill_'+wahr.key, anw('skillAll', mod(eff[wahr.attr]) + b)));
  })();

  // ── Rettungswuerfe ──
  const saves = {};
  ['str','dex','con','int','wis','cha'].forEach(a => {
    const isP = (c.savingThrowProfs||[]).includes(a);
    saves[a] = anw('save_'+a, anw('saveAll', mod(eff[a]) + (isP ? eff.profBonus : 0)));
  });

  // ── Die Fertigkeiten, alle achtzehn ───────────────────
  // Bisher wurde nur die passive Wahrnehmung hier gerechnet und der Rest
  // im Bogen noch einmal. Eine Probe auf Ansage braucht sie fuer jeden
  // Helden — und zwar nach denselben Regeln, nicht nach nachgebauten.
  const skills = {};
  for (const sk of SKILLS) {
    const isP = (c.skillProfs||[]).includes(sk.key);
    const isE = (c.expertiseProfs||[]).includes(sk.key);
    const joat = c.jackOfAllTrades && !isP && !isE;
    const b = isE ? eff.profBonus*2 : isP ? eff.profBonus
            : joat ? Math.floor(eff.profBonus/2) : 0;
    skills[sk.key] = anw('skill_'+sk.key, anw('skillAll', mod(eff[sk.attr]) + b));
  }

  return {
    effekte: effs,
    eff,
    skills,
    ac,
    maxHp: eff.maxHp,
    hp: +c.hp || 0,
    tempHp: +c.tempHp || 0,
    dex: eff.dex,
    initiative: anw('initiative', mod(eff.dex) + (+c.initiative || 0)),
    passive,
    saves,
    flags: activeFlags(effs),
  };
};

// Einmalige Umstellung auf Ausruestungsplaetze. Legt die Stuecke aus
// c.equipment als Inventargegenstaende an und setzt die angelegten in ihren
// Platz. c.equipment und c.acBonuses bleiben dabei unberuehrt liegen — der
// Rueckweg bleibt offen, aufgeraeumt wird erst, wenn sich die Umstellung
// bewaehrt hat. Mehrfach ausfuehrbar: bereits uebernommene Stuecke erkennt
// sie an der Kennung wieder.
// 2: Ausruestung wurde zu Inventargegenstaenden in Plaetzen.
// 3: RK-Boni aus Talenten wurden zu Merkmalen mit Effekt.
const GEAR_MIGRATION = 3;
const migrateGear = (c) => {
  if (!c || (c.gearMigrated || 0) >= GEAR_MIGRATION) return null;
  const inv  = [...(c.inventory || [])];
  const gear = {...(c.gear || {})};
  const platzFuer = {light:'ruestung', medium:'ruestung', heavy:'ruestung', shield:'nebenhand', other:'sonstiges'};
  const artFuer   = {light:'ruestung', medium:'ruestung', heavy:'ruestung', shield:'schild',    other:'sonstiges'};
  (c.equipment || []).forEach(e => {
    const id = 'eq_' + e.id;
    if (inv.some(i => i.id === id)) return;
    inv.push({
      id, name: e.name || 'Ausrüstung', qty: 1, weight: '', rarity: 'gewöhnlich',
      description: e.notes || '', tags: [], source: 'Ausrüstung',
      effects: e.effects || [], effectsActive: false,
      gearKind: artFuer[e.type] || 'sonstiges',
      armorType: e.type === 'other' ? '' : (e.type || ''),
      baseAC: +e.baseAC || 0, acBonus: +e.acBonus || 0,
      icon: e.type === 'shield' ? '🛡' : e.type === 'other' ? '🎭' : '🛡️',
    });
    // Mehrere angelegte Ruestungen gab es bisher als Warnung — den Platz
    // bekommt die erste, der Rest liegt danach im Inventar.
    const platz = platzFuer[e.type] || 'sonstiges';
    if (e.equipped && !gear[platz]) gear[platz] = {k:'i', id};
  });
  const angelegt = (c.weapons || []).filter(w => w.equipped);
  if (angelegt.length > 0 && !gear.haupthand) gear.haupthand = {k:'w', id: angelegt[0].id};
  if (angelegt.length > 1 && !gear.nebenhand && !isZweihand(angelegt[0])) gear.nebenhand = {k:'w', id: angelegt[1].id};

  // Schritt 3: RK-Boni aus Talenten werden zu Merkmalen mit Effekt. Sie
  // waren nie Gegenstaende und haben keinen Platz; als Merkmal stehen sie
  // dort, wo der Kampfstil ohnehin steht — und koennen dann mehr als nur
  // die Ruestungsklasse. c.acBonuses bleibt daneben liegen.
  const features = [...(c.features || [])];
  (c.acBonuses || []).forEach(b => {
    const id = 'acb_' + b.id;
    if (features.some(f => f.id === id)) return;
    features.push({
      id, name: b.name || 'RK-Bonus', source: 'Talent', description: '',
      effectsActive: b.active !== false,
      effects: [{id: id+'_fx', target:'ac', mode:'bonus', value: +b.bonus || 0}],
    });
  });
  return {inventory: inv, gear, features, gearMigrated: GEAR_MIGRATION};
};
// Wendet alle Effekte eines Ziels auf einen Ausgangswert an.
const applyEffect = (effs, target, base) => {
  let fixed = null, bonus = 0;
  for (const e of effs) {
    if (e.target !== target) continue;
    const v = +e.value || 0;
    if (e.mode === "set") fixed = fixed === null ? v : Math.max(fixed, v);
    else bonus += v;
  }
  return (fixed === null ? base : fixed) + bonus;
};
const effectsFor = (effs, target) => effs.filter(e => e.target === target);
// Schalter tragen keine Zahl — dort waere ein "+0" nur irrefuehrend.
const effectText = e => isFlagEffect(e.target) ? ""
  : (e.mode === "set" ? "= " : ((+e.value||0) >= 0 ? "+" : "")) + (+e.value || 0);
// Alle gerade geltenden Schalter, je Ziel einmal, mit ihren Quellen.
const activeFlags = (effs) => {
  const nach = {};
  (effs||[]).forEach(e => {
    if (!isFlagEffect(e.target)) return;
    (nach[e.target] = nach[e.target] || []).push(e.source);
  });
  return Object.keys(nach).map(t => ({
    target: t, label: EFFECT_LABELS[t] || t,
    quellen: [...new Set(nach[t])],
  })).sort((a,b) => a.label.localeCompare(b.label,'de'));
};

// Bilder werden vor dem Speichern verkleinert. PNG und WebP koennen
// transparent sein — dort muss PNG erhalten bleiben, sonst fuellt JPEG die
// freien Flaechen schwarz. Fotos ohne Alphakanal gehen als JPEG, das ist
// deutlich kleiner. Ergebnis ist eine data-URL.
const compressImage = (file, maxPx, cb) => {
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const longest = Math.max(img.width, img.height) || 1;
      const scale = longest > maxPx ? maxPx / longest : 1;
      const c = document.createElement('canvas');
      c.width  = Math.max(1, Math.round(img.width  * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let hasAlpha = false;
      try {
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        for (let i = 3; i < d.length; i += 4) { if (d[i] < 250) { hasAlpha = true; break; } }
      } catch (e) {
        hasAlpha = /png|webp|gif/i.test(file.type || '');
      }
      cb(hasAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => cb(null);
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
};

const mod  = v => Math.floor((v-10)/2);
const fmod = v => { const m=mod(v); return (m>=0?"+":"")+m; };
// Formatiert einen bereits fertigen Modifikator (nicht den Attributswert).
const fnum = n => (n>=0?"+":"")+n;

// ── Der Charakterassistent ──────────────────────────────────────
// Aus sechs Entscheidungen einen Bogen. Auch das eine reine Rechnung:
// die Oberfläche sammelt nur den Entwurf ein, und was daraus wird,
// steht hier — prüfbar von aussen und identisch mit dem, was das
// Übernehmen schreibt.

// Die drei Wege zu den Attributen. Der Standardsatz ist der schnellste,
// der Punktekauf der gerechteste, die Würfel der aufregendste.
const STANDARD_SATZ = [15, 14, 13, 12, 10, 8];
const PUNKTE_KOSTEN = {8:0, 9:1, 10:2, 11:3, 12:4, 13:5, 14:7, 15:9};
const PUNKTE_GESAMT = 27;
const punkteKosten = (werte) => ATTR_WAHL
  .reduce((s, a) => s + (PUNKTE_KOSTEN[werte[a.k]] === undefined ? 99 : PUNKTE_KOSTEN[werte[a.k]]), 0);
// Vier Würfel, der schlechteste fällt weg — sechsmal.
const attributeWuerfeln = () => ATTR_WAHL.reduce((raus, a) => {
  const w = [0,0,0,0].map(() => 1 + Math.floor(Math.random() * 6)).sort((x, y) => y - x);
  raus[a.k] = w[0] + w[1] + w[2];
  return raus;
}, {});

const volkFinden  = (name) => VOELKER.find(v => v.name === name) || null;
const unterFinden = (volk, name) => ((volk && volk.unter) || []).find(u => u.name === name) || null;

// Was aus dem Entwurf wird. Dieselbe Form wie beim Aufstieg:
//   neu       die Felder für den Bogen
//   zeilen    was drinsteht, für die Vorschau
//   hinweise  was der Assistent nicht kann
//   fehlt     was noch fehlt, damit „Fertig“ sagen kann, warum nicht
// Welches Abenteurerpaket es wird: das gewaehlte, wenn die Klasse es
// anbietet — sonst das aus ihrem Paket.
const assistentPaket = (klasse, wahl) => {
  const kl = KLASSEN_REGELN[klasse];
  if (!kl) return null;
  const moeglich = PAKET_WAHL[klasse] || (kl.paket || []).filter(n => ABENTEURERPAKETE[n]);
  if (wahl && moeglich.includes(wahl) && ABENTEURERPAKETE[wahl]) return wahl;
  return (kl.paket || []).find(n => ABENTEURERPAKETE[n]) || moeglich[0] || null;
};

const assistentPlan = (e) => {
  const d = e || {};
  const volk  = volkFinden(d.volk);
  const unter = unterFinden(volk, d.untervolk);
  const kl    = KLASSEN_REGELN[d.klasse] || null;
  const hg    = HINTERGRUENDE.find(h => h.name === d.hintergrund) || null;
  const zeilen = [], hinweise = [], fehlt = [];
  const zeile = (was, wert) => zeilen.push({was, neu: wert});

  // ── Die Attribute: Grundwert, Volk, Wahl ──
  const grund = d.attribute || {};
  const boni = {};
  const dazu = (o) => { for (const k of Object.keys(o || {})) boni[k] = (boni[k] || 0) + o[k]; };
  // Nach Volk oder frei verteilt (herkunftBoni).
  dazu(herkunftBoni(d, volk, unter));
  // Ein halbes Talent steigert nebenbei ein Attribut — dasselbe wie beim
  // Aufstieg, nur zwoelf Stufen frueher.
  const tal = d.talentDaten || null;
  if (tal && tal.attr) dazu({[tal.attr]: 1});
  const werte = {};
  for (const a of ATTR_WAHL) werte[a.k] = Math.min(20, (+grund[a.k] || 0) + (boni[a.k] || 0));
  // Steht der Grundwert noch nicht, ist das Attribut unbekannt — und
  // alles, was daraus folgt, auch. Ein Bonus des Volkes allein macht es
  // nicht bekannt: der Waldgnom gibt Geschicklichkeit +1, und daraus
  // wurde bisher eine Geschicklichkeit von 1, ein Modifikator von −5 und
  // damit Initiative −5 und Ruestungsklasse 5. Geprueft werden muss der
  // Grundwert, nicht die Summe.
  const attrDa = (k) => !!(+grund[k]);

  const neu = {};
  if (d.name) neu.name = d.name;
  if (volk)   neu.race = volk.name + (unter ? ' (' + unter.name + ')' : '');
  if (kl)     neu.charClass = d.klasse;
  if (hg)     neu.background = hg.name;
  neu.level = 1;
  neu.profBonus = 2;

  for (const a of ATTR_WAHL) {
    if (!grund[a.k]) continue;
    neu[a.k] = werte[a.k];
    zeile(a.l, werte[a.k] + (boni[a.k] ? '  (' + grund[a.k] + ' + ' + boni[a.k] + ')' : ''));
  }

  // ── Was daraus folgt ──
  if (volk) {
    neu.speed = (unter && unter.tempo) || volk.tempo;
    zeile('Bewegung', neu.speed + ' m');
    neu.languages = [...volk.sprachen];
    zeile('Sprachen', volk.sprachen.join(', '));
  }
  if (kl) {
    // Auf Stufe 1 gibt der Trefferwürfel sein Höchstes — gewürfelt wird
    // erst ab Stufe 2.
    if (attrDa('con')) {
      const tp = Math.max(1, kl.tw + mod(werte.con));
      neu.maxHp = tp; neu.hp = tp;
      zeile('Trefferpunkte', tp + '  (W' + kl.tw + ' + Konstitution)');
    }
    neu.savingThrowProfs = [...kl.rw];
    zeile('Rettungswürfe', kl.rw.map(k => (ATTR_WAHL.find(a => a.k === k) || {}).l).join(', '));
    const plaetze = zauberPlaetze(d.klasse, 1);
    if (plaetze) {
      neu.spellSlots = {};
      for (let g = 1; g <= 9; g++) neu.spellSlots[g] = {max: plaetze[g] || 0, used: 0};
      if (plaetze[1]) zeile('Zauberplätze', plaetze[1] + ' vom 1. Grad');
    }
  }
  if (attrDa('dex')) {
    // Das Feld ist ein Bonus zur Geschicklichkeit, kein fertiger Wert —
    // hier stand bis v5.31 der Modifikator, und er zaehlte doppelt.
    neu.initiative = 0;
    neu.ac = 10 + mod(werte.dex);
    zeile('Initiative', (mod(werte.dex) >= 0 ? '+' : '') + mod(werte.dex));
    zeile('Rüstungsklasse', neu.ac + '  (ohne Rüstung)');
  }

  // ── Fertigkeiten: die des Hintergrunds stehen fest ──
  const ausHg = hg ? [...hg.fert] : [];
  const gewaehlt = (d.fertigkeiten || []).filter(f => !ausHg.includes(f));
  if (ausHg.length || gewaehlt.length) {
    neu.skillProfs = [...new Set([...ausHg, ...gewaehlt])];
    const wort = (k) => (SKILLS.find(x => x.key === k) || {}).label || k;
    zeile('Geübte Fertigkeiten', neu.skillProfs.map(wort).join(', '));
  }

  // ── Merkmale: Namen und Quelle, kein Text ──
  const merkmale = [];
  if (volk) (volk.merkmale || []).forEach(m => merkmale.push({name: m, source: volk.name}));
  if (hg && hg.merkmal) merkmale.push({name: hg.merkmal, source: hg.name});
  // Das Talent des begabten Menschen kommt als Merkmal in den Bogen —
  // samt seiner Effekte, damit es wirkt und nicht nur dasteht. Genau so
  // macht es der Aufstieg auch.
  if (tal && tal.name) {
    merkmale.push({name: tal.name, source: 'Talent · ' + (volk ? volk.name : 'Volk'),
                   description: tal.description || '', effects: tal.effects || []});
    zeile('Talent', tal.name);
  }
  if (merkmale.length) {
    neu.features = merkmale.map((m, i) => ({
      id: 'ass' + Date.now() + i, name: m.name, source: m.source,
      description: m.description || '', effects: m.effects || [], effectsActive: true,
    }));
    zeile('Merkmale', merkmale.map(m => m.name).join(', '));
  }

  // ── Ausrüstung: Paket oder Gold ──
  // Das Abenteurerpaket kommt ausgepackt: Stueck fuer Stueck, mit Anzahl
  // und Gewicht, und jedes Stueck traegt den Namen des Pakets als
  // Schlagwort. Welches, waehlt man unter denen der Klasse (PAKET_WAHL).
  if (d.ausruestung === 'paket' && kl) {
    const stuecke = (kl.paket || []).filter(n => !ABENTEURERPAKETE[n]);
    const paket = assistentPaket(d.klasse, d.abenteuerpaket);
    const inhalt = paket ? ABENTEURERPAKETE[paket].inhalt : [];
    let nr = 0;
    const stamp = Date.now();
    neu.inventory = [
      ...stuecke.map(n => ({...newItem(), id: 'assi' + stamp + (nr++), name: n, qty: 1})),
      ...inhalt.map(([n, anzahl, kg]) => ({...newItem(), id: 'assi' + stamp + (nr++),
        name: n, qty: anzahl, weight: kg === '' ? '' : String(kg), tags: [paket]})),
    ];
    if (stuecke.length) zeile('Ausrüstung', stuecke.join(', '));
    if (paket) zeile(paket, inhalt.map(([n, anzahl]) => (anzahl > 1 ? anzahl + '× ' : '') + n).join(', '));
  } else if (d.ausruestung === 'gold') {
    const g = Math.max(0, Math.round(+d.gold || 0));
    neu.currency = {pp:0, gp:g, ep:0, sp:0, cp:0};
    zeile('Startgold', g + ' Goldmünzen  (' + (kl ? kl.gold : '—') + ')');
  }

  // ── Was noch fehlt ──
  if (!d.name)  fehlt.push('ein Name');
  if (!volk)    fehlt.push('ein Volk');
  if (volk && (volk.unter || []).length && !unter) fehlt.push('eine Untergruppe des Volkes');
  if (d.bonusArt === 'frei') {
    if (!freiBoniGueltig(d.freiBoni)) fehlt.push('die freien Attributsboni (+2 und +1, oder dreimal +1)');
  } else if (volk && volk.wahlBoni && Object.values(d.wahlBoni || {}).reduce((a, b) => a + b, 0) !== volk.wahlBoni)
    fehlt.push(volk.wahlBoni + ' Punkte auf frei gewählte Attribute');
  if (!kl)      fehlt.push('eine Klasse');
  if (!hg)      fehlt.push('ein Hintergrund');
  if (ATTR_WAHL.some(a => !grund[a.k])) fehlt.push('die Attribute');
  if (kl && gewaehlt.length !== kl.fertZahl)
    fehlt.push(kl.fertZahl + ' Fertigkeiten der Klasse (gewählt: ' + gewaehlt.length + ')');
  if (!d.ausruestung) fehlt.push('Ausrüstung oder Startgold');

  // ── Was er nicht kann ──
  if (!kl && d.klasse) hinweise.push('Die Klasse „' + d.klasse + '“ steht nicht in den Tabellen. '
    + 'Trefferpunkte, Rettungswürfe und Zauberplätze musst du selbst eintragen.');
  if (d.ausruestung === 'paket')
    hinweise.push('Das Paket kommt als Liste ins Inventar — Werte wie Schaden oder '
      + 'Rüstungsklasse trägst du an den Stücken selbst nach.');
  if (kl && kl.ruestung) hinweise.push('Geübt: ' + kl.ruestung + ' · ' + kl.waffen
    + '. Das steht auf dem Bogen nicht als Feld, aber es gilt.');
  return {neu, zeilen, hinweise, fehlt};
};

// ── Eine Liste als Text ─────────────────────────────────────────
// Beute entsteht am Tisch als Aufzählung — auf einem Zettel, in einer
// Nachricht, aus einer KI. Sie dann Zeile für Zeile in Felder zu
// tippen, ist die Art Arbeit, die man sich nicht antun sollte.
//
// Gelesen wird deshalb nachsichtig: Aufzählungszeichen dürfen davor
// stehen, die Menge vorn oder hinten, die Notiz hinter einem Strich,
// und Münzen erkennt die Zeile an ihren Wörtern. Was nicht aufgeht,
// wird trotzdem zu einem Stück mit Namen — lieber eine Zeile zu viel
// zum Nachbessern als eine verlorene.

// Wie eine Münze heissen darf. Die kurzen Formen zuerst, damit „GM"
// nicht als „Gold" mit Rest gelesen wird.
const BEUTE_MUENZWORTE = [
  {k: 'pp', w: ['platinmünzen', 'platinmünze', 'platin', 'pm', 'pp']},
  {k: 'gp', w: ['goldmünzen', 'goldmünze', 'gold', 'gm', 'gp']},
  {k: 'ep', w: ['elektrummünzen', 'elektrum', 'em', 'ep']},
  {k: 'sp', w: ['silbermünzen', 'silbermünze', 'silber', 'sm', 'sp']},
  {k: 'cp', w: ['kupfermünzen', 'kupfermünze', 'kupfer', 'km', 'cp']},
];
const beuteMuenzArt = (wort) => {
  const w = String(wort || '').toLowerCase().replace(/[.,;:]+$/, '');
  const t = BEUTE_MUENZWORTE.find(m => m.w.includes(w));
  return t ? t.k : null;
};

// Eine Zeile, die nur aus Münzen besteht: „340 GM, 22 Silber und 15 KM".
// Sie muss ganz aufgehen — sonst waere „12 Goldringe" eine Kasse.
const beuteMuenzZeile = (zeile) => {
  const teile = String(zeile || '')
    .replace(/\bund\b/gi, ' ').split(/[,;·]+|\s+/).filter(Boolean);
  const raus = {pp: 0, gp: 0, ep: 0, sp: 0, cp: 0};
  let treffer = 0;
  for (let i = 0; i < teile.length; i++) {
    // Entweder „340 GM" als zwei Stuecke oder „340GM" als eines.
    let zahl = null, wort = null;
    const zusammen = /^(\d+)\s*([A-Za-zÄÖÜäöüß]+)$/.exec(teile[i]);
    if (zusammen) { zahl = +zusammen[1]; wort = zusammen[2]; }
    else if (/^\d+$/.test(teile[i]) && i + 1 < teile.length) {
      zahl = +teile[i]; wort = teile[i + 1]; i++;
    } else return null;
    const art = beuteMuenzArt(wort);
    if (art === null) return null;
    raus[art] += zahl; treffer++;
  }
  return treffer ? raus : null;
};

// Eine Seltenheit, wie sie in einer Liste steht: „selten", „Sehr selten",
// „legendär". Nur ein ganzes Feld zählt — im Satz ist „selten" ein Wort.
const beuteSeltenheit = (text) => {
  const w = String(text || '').toLowerCase().replace(/[.,;:]+$/, '').replace(/[\s_-]+/g, '')
    .replace('legendaer', 'legendär').replace('gewoehnlich', 'gewöhnlich');
  if (!w) return '';
  const r = (typeof RARITIES !== 'undefined' ? RARITIES : [])
    .find(x => x.key.toLowerCase() === w || x.label.toLowerCase().replace(/\s+/g, '') === w);
  return r ? r.key : '';
};

const beuteAusText = (text) => {
  const muenzen = {pp: 0, gp: 0, ep: 0, sp: 0, cp: 0};
  const stuecke = [];
  let titel = '';

  String(text || '').split(/\r?\n/).forEach(roh => {
    let z = String(roh || '').trim();
    if (!z) return;
    // Aufzaehlungszeichen und Nummerierung fallen weg — eine KI setzt
    // sie gern davor.
    z = z.replace(/^[-–—*•·]\s+/, '').replace(/^\d+[.)]\s+/, '').trim();
    if (!z || z.startsWith('#')) return;

    const t = /^(?:titel|woher|fund)\s*[:：]\s*(.+)$/i.exec(z);
    if (t) { titel = t[1].trim(); return; }

    const geld = beuteMuenzZeile(z);
    if (geld) {
      for (const k of ['pp', 'gp', 'ep', 'sp', 'cp']) muenzen[k] += geld[k];
      return;
    }

    // Die Notiz steht hinter einem senkrechten Strich oder einem
    // Gedankenstrich mit Luft davor. Ein blosser Bindestrich zaehlt
    // nicht: „Zwei-Hand-Axt" ist ein Name.
    let notiz = '';
    const strich = /^(.*?)\s*(?:\||\s[–—]\s|\s--\s)\s*(.+)$/.exec(z);
    if (strich) { z = strich[1].trim(); notiz = strich[2].trim(); }

    // Die Menge darf vorn stehen („3× Fackel", „3 Fackeln") oder hinten
    // („Fackel ×3").
    let anzahl = 1;
    const vorn = /^(\d+)\s*[×xX*]\s*(.+)$/.exec(z) || /^(\d+)\s+(.+)$/.exec(z);
    const hinten = /^(.+?)\s*[×xX*]\s*(\d+)$/.exec(z);
    if (vorn)        { anzahl = +vorn[1];   z = vorn[2].trim(); }
    else if (hinten) { anzahl = +hinten[2]; z = hinten[1].trim(); }

    // Der Wert eines Stuecks: als eigenes Feld hinter einem Strich
    // („Ring | 50 GM"), am Namen („Schmuck 500 GM") oder im Satz der
    // Notiz („im Wert von 500 Gold"). Ein Feld, das nur Preis ist, faellt
    // aus der Notiz heraus; der Satz bleibt stehen.
    let wert = 0, seltenheit = '';
    if (notiz) {
      const felder = notiz.split(/\s*\|\s*/);
      const rest = felder.filter(f => {
        const s = beuteSeltenheit(f);
        if (s && !seltenheit) { seltenheit = s; return false; }
        const p = /[A-Za-zÄÖÜäöüß]/.test(f) ? ladenPreisKupfer(f) : null;
        if (p !== null && !wert) { wert = p; return false; }
        return true;
      });
      notiz = rest.join(' · ');
      const imSatz = /Wert von\s+(\d+(?:[.,]\d+)?\s*(?:Gold|GM|Silber|SM|Kupfer|KM|Platin|PM)\w*)/i.exec(notiz);
      if (!wert && imSatz) wert = ladenPreisKupfer(imSatz[1].replace(/^(\d+(?:[.,]\d+)?)\s*(Gold|Silber|Kupfer|Platin)\w*$/i, '$1 $2')) || 0;
    }
    const amEnde = ladenPreisAmEnde(z);
    if (amEnde) { z = amEnde.name; if (!wert) wert = amEnde.preis; }

    z = z.replace(/[.,;]+$/, '').trim();
    if (!z) return;
    stuecke.push({name: z.slice(0, 80), anzahl: Math.max(1, Math.min(999, anzahl)),
                  notiz: notiz.slice(0, 120), wert, seltenheit});
  });

  return {titel, muenzen, stuecke};
};

// ── Die Auslage eines Ladens lesen ──────────────────────────────
// Dasselbe Versprechen wie bei der Beute, eine Tür weiter: die
// Spielleitung schreibt sich die Waren nicht ab, sondern fügt sie ein.
// Was ein Ort führt, entsteht am Tisch ohnehin als Aufzählung — auf
// einem Zettel, in einer Nachricht, in der Antwort einer KI.
//
// Der Unterschied zur Beute ist der Preis. Er darf stehen, wo er
// natürlich steht: hinter einem senkrechten Strich, oder gleich am
// Namen. Und er darf fehlen — dann steht die Ware ohne Preis da, und
// die Spielleitung trägt ihn ein.

// Ein Preis als Kupfer, oder null, wenn das kein Preis ist.
// Erlaubt: „50 GM", „2,5 GM", „1 GM 5 SM", und die blosse „50" — die
// ist Gold, wie das Feld daneben im Fenster.
const ladenPreisKupfer = (text) => {
  const t = String(text || '').trim().replace(/[.,;]+$/, '');
  if (!t) return null;
  if (/^\d+(?:[.,]\d+)?$/.test(t)) return Math.round(+t.replace(',', '.') * 100);
  // Eine Zahl und ein Münzwort. Der Umweg über beuteMuenzZeile geht
  // hier nicht: die kennt nur ganze Zahlen, und „2,5 GM" ist üblich.
  const eins = /^(\d+(?:[.,]\d+)?)\s*([A-Za-zÄÖÜäöüß]+)$/.exec(t);
  if (eins) {
    const art = beuteMuenzArt(eins[2]);
    return art ? Math.round(+eins[1].replace(',', '.') * MUENZ_WERT[art]) : null;
  }
  // „1 GM 5 SM" — mehrere Münzarten in einer Zeile.
  const viele = beuteMuenzZeile(t);
  return viele ? muenzenSumme(viele) : null;
};

// Ein Preis, der am Ende des Namens klebt: „Trank der Heilung 50 GM".
// Nur mit Münzwort — ohne wäre „Seil, 15 m" eine Ware für fünfzehn
// Gold, und die Länge des Seils wäre weg.
const ladenPreisAmEnde = (text) => {
  const m = /^(.*\S)\s+(\d+(?:[.,]\d+)?\s*[A-Za-zÄÖÜäöüß]+)$/.exec(String(text || '').trim());
  if (!m) return null;
  const preis = ladenPreisKupfer(m[2]);
  return preis === null ? null : {name: m[1].trim(), preis};
};

const ladenAusText = (text) => {
  let name = '';
  let kauf = null;                 // in Prozent, null = nicht genannt
  const waren = [];

  String(text || '').split(/\r?\n/).forEach(roh => {
    let z = String(roh || '').trim();
    if (!z) return;
    z = z.replace(/^[-–—*•·]\s+/, '').replace(/^\d+[.)]\s+/, '').trim();
    if (!z || z.startsWith('#')) return;

    const n = /^(?:laden|ort|gesch(?:ä|ae)ft|h(?:ä|ae)ndler(?:in)?|kr(?:ä|ae)mer)\s*[:：]\s*(.+)$/i
      .exec(z);
    if (n) { name = n[1].trim().slice(0, 60); return; }

    const k = /^(?:kauft(?:\s+(?:zu|an))?|ankauf|r(?:ü|ue)ckkauf)\s*[:：]?\s*(\d{1,3})\s*%?$/i.exec(z);
    if (k) { kauf = Math.max(0, Math.min(100, +k[1])); return; }

    // Eine blosse Überschrift ist keine Ware.
    if (/^(?:waren|auslage|sortiment|im\s+angebot|angebot)\s*[:：]?$/i.test(z)) return;

    // Die Felder stehen hinter senkrechten Strichen — oder hinter einem
    // Gedankenstrich mit Luft davor. Ein blosser Bindestrich zählt
    // nicht: „Zwei-Hand-Axt" ist ein Name.
    const teile = z.includes('|')
      ? z.split('|').map(s => s.trim())
      : z.split(/\s[–—]\s|\s--\s/).map(s => s.trim());

    let wName = teile[0];
    let preis = null;
    const rest = [];
    // Welches Feld der Preis ist, sagt das Feld selbst — dann ist die
    // Reihenfolge egal, und „Fackel | brennt eine Stunde | 1 SM" geht
    // genauso wie andersherum.
    teile.slice(1).forEach(t => {
      const p = preis === null ? ladenPreisKupfer(t) : null;
      if (p !== null) preis = p; else if (t) rest.push(t);
    });

    // Steht kein Preis in einem eigenen Feld, darf er am Namen kleben.
    if (preis === null) {
      const amEnde = ladenPreisAmEnde(wName);
      if (amEnde) { wName = amEnde.name; preis = amEnde.preis; }
    }

    wName = wName.replace(/[.,;]+$/, '').trim();
    if (!wName) return;
    waren.push({name: wName.slice(0, 80), preis: preis === null ? 0 : preis,
                notiz: rest.join(' · ').slice(0, 120)});
  });

  return {name, kauf, waren};
};

// ── Die Patchnotes lesen ────────────────────────────────────────
// Sie stehen als Markdown in der PATCHNOTES.md und werden dort auch
// geschrieben — eine zweite Fassung fürs Programm wäre nach der ersten
// Auslieferung veraltet. Gelesen wird deshalb die Datei selbst, und
// zwar nur so viel Markdown, wie darin wirklich vorkommt:
// Überschriften, Absätze, Aufzählungen, Tabellen, Codeblöcke, fett und
// `Code`. Was nicht erkannt wird, bleibt Text — eine Notiz mit einem
// Sternchen zu viel soll nicht als leere Seite enden.
const patchnotesInline = (text) => String(text === undefined || text === null ? '' : text)
  .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
  .filter(s => s !== '')
  .map(s => (s.length > 4 && s.startsWith('**') && s.endsWith('**'))
              ? {art: 'fett', text: s.slice(2, -2)}
          : (s.length > 2 && s.startsWith('`') && s.endsWith('`'))
              ? {art: 'code', text: s.slice(1, -1)}
          : {art: 'text', text: s});

const patchnotesLesen = (text) => {
  const zeilen = String(text || '').replace(/\r/g, '').split('\n');
  const raus = [];
  let absatz = [];
  const absatzSchliessen = () => {
    if (absatz.length) { raus.push({art: 'absatz', text: absatz.join(' ')}); absatz = []; }
  };

  let i = 0;
  while (i < zeilen.length) {
    const roh = zeilen[i].trim();
    if (!roh) { absatzSchliessen(); i++; continue; }

    if (roh.startsWith('```')) {
      absatzSchliessen();
      const block = [];
      i++;
      while (i < zeilen.length && !zeilen[i].trim().startsWith('```')) { block.push(zeilen[i]); i++; }
      i++;                                          // die schliessende Zeile
      raus.push({art: 'code', zeilen: block});
      continue;
    }

    const h = /^(#{1,3})\s+(.*)$/.exec(roh);
    if (h) {
      absatzSchliessen();
      raus.push({art: h[1].length === 1 ? 'titel' : h[1].length === 2 ? 'version' : 'kopf',
                 text: h[2].trim()});
      i++; continue;
    }

    if (roh.startsWith('|')) {
      absatzSchliessen();
      const reihen = [];
      while (i < zeilen.length && zeilen[i].trim().startsWith('|')) {
        reihen.push(zeilen[i].trim().replace(/^\|/, '').replace(/\|$/, '')
                    .split('|').map(s => s.trim()));
        i++;
      }
      // Die Trennzeile aus Strichen gehoert zur Schreibweise, nicht zum Inhalt.
      const inhalt = reihen.filter(r => !r.every(s => /^:?-{2,}:?$/.test(s)));
      if (inhalt.length) raus.push({art: 'tabelle', kopf: inhalt[0], reihen: inhalt.slice(1)});
      continue;
    }

    if (/^[-*]\s+/.test(roh)) {
      absatzSchliessen();
      const punkte = [];
      while (i < zeilen.length) {
        const t = zeilen[i].trim();
        if (/^[-*]\s+/.test(t)) { punkte.push(t.replace(/^[-*]\s+/, '')); i++; continue; }
        // Eingerueckt und nicht leer: dieselbe Aufzaehlung, naechste Zeile.
        if (t && /^\s\s+/.test(zeilen[i]) && punkte.length) {
          punkte[punkte.length - 1] += ' ' + t; i++; continue;
        }
        break;
      }
      raus.push({art: 'punkte', zeilen: punkte});
      continue;
    }

    absatz.push(roh);
    i++;
  }
  absatzSchliessen();
  return raus;
};

// Nach Ausgaben getrennt: die neueste steht oben und geht offen auf, die
// aelteren stehen zugeklappt darunter. Alles auf einmal waeren tausend
// Zeilen, durch die niemand rollt.
const patchnotesAusgaben = (text) => {
  const raus = [];
  patchnotesLesen(text).forEach(b => {
    if (b.art === 'titel') return;                  // die Ueberschrift der Datei
    if (b.art === 'version') { raus.push({name: b.text, bloecke: []}); return; }
    if (raus.length) raus[raus.length - 1].bloecke.push(b);
  });
  return raus;
};

// ── Gegner als Text ─────────────────────────────────────────────
// Dasselbe für den Kampf. Was hier herauskommt, wandert nicht in die
// Gegnersammlung, sondern geradewegs in die Initiative — der Wächter am
// Tor, die vier Goblins, der Wolf, den sich jemand gerade ausgedacht
// hat. Drei Angaben genügen, und keine davon muss dastehen: ohne
// Trefferpunkte ist es einer, ohne Rüstungsklasse zehn.
//
// Die Trefferpunkte bleiben als Text stehen, auch „2W8+2" — gewürfelt
// wird erst im Kampf, und dann für jeden der vier Goblins einzeln.
const gegnerAusText = (text) => {
  const raus = [];

  String(text || '').split(/\r?\n/).forEach(roh => {
    let z = String(roh || '').trim();
    if (!z) return;
    z = z.replace(/^[-–—*•·]\s+/, '').replace(/^\d+[.)]\s+/, '').trim();
    if (!z || z.startsWith('#')) return;

    const felder = z.split(/\s*[|;,]\s*/).map(f => f.trim()).filter(Boolean);
    if (!felder.length) return;

    let name = felder.shift();
    let anzahl = 1, tp = '', ac = null;

    // Die Anzahl steht am Namen: „4x Goblin" oder „Goblin ×4".
    const vorn = /^(\d+)\s*[×xX*]\s*(.+)$/.exec(name) || /^(\d+)\s+(.+)$/.exec(name);
    const hinten = /^(.+?)\s*[×xX*]\s*(\d+)$/.exec(name);
    if (vorn)        { anzahl = +vorn[1];   name = vorn[2].trim(); }
    else if (hinten) { anzahl = +hinten[2]; name = hinten[1].trim(); }

    // Ganz ohne Trennzeichen: „Wächter am Tor 11 13". Zwei Zahlen am
    // Ende sind Trefferpunkte und Rüstungsklasse — eine einzelne nicht,
    // die gehört zum Namen („Wache 2").
    if (!felder.length) {
      const m = /^(.*[^\d\s])\s+(\d+)\s+(\d+)$/.exec(name);
      if (m) { name = m[1].trim(); felder.push(m[2], m[3]); }
    }

    // Was hinter dem Namen steht, ordnet sich über sein Wort zu. Zahlen
    // ohne Wort füllen der Reihe nach, was noch leer ist.
    const frei = [];
    felder.forEach(f => {
      const t = /\d+\s*[dwDW]\s*\d+(?:\s*\+\s*\d+)?|\d+/.exec(f);
      if (!t) return;
      const zahl = t[0];
      const wort = (f.slice(0, t.index) + ' ' + f.slice(t.index + zahl.length)).toLowerCase();
      if (/r(ü|ue)stung|\brk\b|\bac\b|panzer/.test(wort)) ac = Math.round(+zahl) || ac;
      else if (/treffer|leben|\btp\b|\bhp\b|\blp\b/.test(wort)) tp = zahl;
      // Die Anzahl braucht ihr Zeichen: „4x" ist eine Anzahl, die blosse
      // 4 in „Goblin | 4 | 15" sind Trefferpunkte.
      else if (/anzahl|st(ü|ue)ck/.test(wort) || /^\s*[×x*]\s*$/.test(wort)) anzahl = +zahl || anzahl;
      else frei.push(zahl);
    });
    frei.forEach(zahl => {
      if (!tp) tp = zahl;
      else if (ac === null) ac = Math.round(+zahl) || null;
    });

    name = name.replace(/[.,;:]+$/, '').trim();
    if (!name) return;
    raus.push({name: name.slice(0, 60), tp: String(tp || ''), ac: ac,
               anzahl: Math.max(1, Math.min(40, anzahl))});
  });

  return raus.slice(0, 60);
};

// ── Aus der Datenbank ───────────────────────────────────────────
// Beute und Laden fuellen sich aus der Sammlung der Gruppe. Gesucht
// wird nachsichtig: Grossschreibung und ein Leerzeichen zu viel sollen
// nicht dazu fuehren, dass ein Stueck ohne seine Werte im Bogen landet.
// Wie viele Punkte selbst zu verteilen sind. Der Halbelf traegt es am
// Volk, der begabte Mensch an seiner Untergruppe — gefragt wird deshalb
// beides, und die Untergruppe sticht.
const wahlBoniZahl = (volk, unter) =>
  ((unter && +unter.wahlBoni) || (volk && +volk.wahlBoni) || 0);
// Ob diese Untergruppe ein Talent mitbringt.
const brauchtTalent = (unter) => !!(unter && unter.talent);

// ── Die Herkunft frei verteilen ──────────────────────────────────
// Nach den Erweiterungen darf jedes Volk seine Attributsboni frei legen:
// +2 und +1 auf zwei verschiedene Attribute, oder dreimal +1. Damit wird
// auch ein Zwerg ein brauchbarer Magier. Die festen Boni des Volkes und
// die Wahlpunkte von Mensch und Halbelf gelten dann nicht; alles andere
// am Volk (Merkmale, Tempo, Sprachen, das Talent des begabten Menschen)
// bleibt.
const FREI_BONI_SUMME = 3;
const freiBoniGueltig = (b) => {
  const w = Object.values(b || {}).map(Number).filter(x => x > 0);
  return w.reduce((s, x) => s + x, 0) === FREI_BONI_SUMME
    && w.every(x => x === 1 || x === 2) && w.filter(x => x === 2).length <= 1;
};
// Ein Klick auf ein Attribut: 0 → +1 → +2 → 0. Was nicht mehr ginge
// (mehr als drei Punkte, zweimal +2), faellt zurueck auf 0.
const freiBoniSchritt = (b, k) => {
  const neu = {...(b || {})};
  const jetzt = +neu[k] || 0;
  const probe = jetzt < 2 ? jetzt + 1 : 0;
  if (probe) neu[k] = probe; else delete neu[k];
  const w = Object.values(neu).map(Number);
  if (w.reduce((s, x) => s + x, 0) > FREI_BONI_SUMME || w.filter(x => x === 2).length > 1) delete neu[k];
  return neu;
};
// Die Boni der Herkunft, wie der Entwurf sie meint.
const herkunftBoni = (d, volk, unter) => {
  const boni = {};
  const dazu = (o) => { for (const k of Object.keys(o || {})) boni[k] = (boni[k] || 0) + (+o[k] || 0); };
  if (d && d.bonusArt === 'frei') dazu(d.freiBoni);
  else { dazu(volk && volk.boni); dazu(unter && unter.boni); dazu(d && d.wahlBoni); }
  return boni;
};

const dbSchluessel = (n) => String(n || '').toLowerCase()
  .replace(/[\s,.·–—_-]+/g, ' ').trim();
const dbEintrag = (liste, name) => {
  const k = dbSchluessel(name);
  if (!k) return null;
  return (liste || []).find(x => x && dbSchluessel(x.name) === k) || null;
};
// Dieselbe Suche, unter dem Namen, der am jeweiligen Ort passt: in der
// Beute und im Laden sind es Gegenstaende, im Kampf sind es Gegner.
const dbGegenstand = dbEintrag;
// Aus einem Datenbankeintrag ein Stueck fuers Inventar. Was jemand
// dazugeschrieben hat — „im Wert von 500 Gold" — sticht die
// Beschreibung aus der Datenbank: sie gilt fuer dieses eine Stueck.
// `wert` wie die Notiz: steht an diesem Stueck ein Preis (aus der Beute-
// liste, aus dem Laden), gilt der — sonst der aus der Datenbank.
// `mehr` traegt, was die Spielleitung am Fundstueck selbst eingestellt
// hat: Seltenheit, Gewicht, Tags, eine laengere Beschreibung. Was dort
// steht, sticht die Datenbank; was leer ist, laesst sie gelten.
const beuteHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const beuteTextAlsHtml = (s) => String(s || '').trim().split(/\n\s*\n/)
  .map(a => a.trim()).filter(Boolean)
  .map(a => '<p>' + beuteHtml(a).replace(/\n/g, '<br>') + '</p>').join('');
const dbAlsGegenstand = (eintrag, name, anzahl, notiz, wert, mehr) => {
  const m = mehr || {};
  const kurz = String(notiz || '').trim();
  const lang = String(m.beschreibung || '').trim();
  const gewicht = String(m.gewicht === undefined || m.gewicht === null ? '' : m.gewicht).trim();
  const tags = [...new Set([...((eintrag && eintrag.tags) || []), ...(m.tags || [])])];
  return {
    ...newItem(),
    ...(eintrag || {}),
    id: 'db' + Date.now() + Math.floor(Math.random() * 1000),
    name: (eintrag && eintrag.name) || name,
    qty: Math.max(1, +anzahl || 1),
    description: lang
      ? (kurz ? '<p>' + beuteHtml(kurz) + '</p>' : '') + beuteTextAlsHtml(lang)
      : kurz ? kurz : ((eintrag && eintrag.description) || ''),
    wert: (+wert > 0) ? Math.round(+wert) : (+(eintrag && eintrag.wert) || 0),
    rarity: m.seltenheit || (eintrag && eintrag.rarity) || 'gewöhnlich',
    weight: gewicht ? gewicht.replace(',', '.') : ((eintrag && eintrag.weight) || ''),
    tags,
  };
};
// Der lange Beschreibungstext der Datenbank taugt nicht als Notiz an
// einem Fundstueck: er traegt Auszeichnungen und ist zu lang.
const dbKurz = (eintrag, laenge) => {
  const roh = String((eintrag && eintrag.description) || '')
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const max = laenge || 110;
  return roh.length > max ? roh.slice(0, max - 1).trimEnd() + '…' : roh;
};

// ── Traglast ────────────────────────────────────────────────────
// Die Gewichte stehen seit jeher an den Gegenständen; es fehlte die
// Summe und die Grenze. Beides ist Buchführung, und die meisten Runden
// wollen sie nicht — deshalb steht das hier bereit und wird nur
// gerechnet, wenn ein Abenteuer es einschaltet.
//
// Die Werte sind die Variante aus dem Regelwerk, in Kilo: belastet ab
// Stärke × 2,5, stark belastet ab × 5, und bei × 7,5 ist Schluss.
const TRAGLAST_STUFEN = [
  {ab: 0,   wort: '',               folge: ''},
  {ab: 2.5, wort: 'belastet',       folge: '3 m weniger Bewegung'},
  {ab: 5,   wort: 'stark belastet', folge: '6 m weniger · Nachteil auf Angriffe, Attributsproben und Rettungswürfe'},
  {ab: 7.5, wort: 'überladen',      folge: 'mehr geht nicht'},
];
const traglast = (c, staerke) => {
  const st = Math.max(1, +staerke || +((c || {}).str) || 10);
  const inv = ((c || {}).inventory) || [];
  const getragen = inv.reduce((s, i) => s + (parseFloat(i.weight) || 0) * (+i.qty || 1), 0);
  const grenzen = TRAGLAST_STUFEN.map(x => Math.round(x.ab * st * 10) / 10);
  let stufe = 0;
  for (let i = TRAGLAST_STUFEN.length - 1; i > 0; i--) {
    if (getragen >= grenzen[i]) { stufe = i; break; }
  }
  return {getragen: Math.round(getragen * 100) / 100, grenzen, stufe,
          wort: TRAGLAST_STUFEN[stufe].wort, folge: TRAGLAST_STUFEN[stufe].folge,
          hoechstens: grenzen[3]};
};

// ── Geld ────────────────────────────────────────────────────────
// Der Laden braucht, was am Tisch der Wirt macht: herausgeben. Alles
// in Kupfer gerechnet, gezahlt wird aus dem Kleingeld zuerst — wer mit
// Kupfer zahlen kann, behält sein Gold —, und was zu viel war, kommt
// als Wechselgeld zurück. Elektrum bleibt dabei liegen, wo es liegt:
// es wird angenommen, aber nie herausgegeben, so wie überall.
const MUENZ_WERT = {cp:1, sp:10, ep:50, gp:100, pp:1000};
const muenzenSumme = (w) => Object.keys(MUENZ_WERT)
  .reduce((s, k) => s + (+((w || {})[k]) || 0) * MUENZ_WERT[k], 0);

// Zahlt einen Betrag in Kupfer. Zurück kommt der neue Beutel — oder
// null, wenn es nicht reicht. Der Beutel wird dabei nicht umgerechnet:
// wer hundert Platin hat, hat sie hinterher noch.
const muenzenZahlen = (w, kupfer) => {
  const betrag = Math.max(0, Math.round(kupfer || 0));
  if (muenzenSumme(w) < betrag) return null;
  const neu = {pp:0, gp:0, ep:0, sp:0, cp:0, ...(w || {})};
  let offen = betrag;
  for (const k of ['cp', 'sp', 'ep', 'gp', 'pp']) {
    if (offen <= 0) break;
    const habe = +neu[k] || 0;
    const nehmen = Math.min(habe, Math.ceil(offen / MUENZ_WERT[k]));
    neu[k] = habe - nehmen;
    offen -= nehmen * MUENZ_WERT[k];
  }
  // Was zu viel hingelegt wurde, kommt in möglichst wenigen Münzen zurück.
  let rest = -offen;
  for (const k of ['pp', 'gp', 'sp', 'cp']) {
    const n = Math.floor(rest / MUENZ_WERT[k]);
    if (n > 0) { neu[k] = (+neu[k] || 0) + n; rest -= n * MUENZ_WERT[k]; }
  }
  return neu;
};
// Gutschreiben ist einfacher als zahlen: es kommt in Gold und Silber.
const muenzenDazu = (w, kupfer) => {
  const neu = {pp:0, gp:0, ep:0, sp:0, cp:0, ...(w || {})};
  let rest = Math.max(0, Math.round(kupfer || 0));
  for (const k of ['gp', 'sp', 'cp']) {
    const n = Math.floor(rest / MUENZ_WERT[k]);
    if (n > 0) { neu[k] = (+neu[k] || 0) + n; rest -= n * MUENZ_WERT[k]; }
  }
  return neu;
};
// Ein Preis, wie ihn ein Laden anschreibt: in Gold, mit Silber dahinter.
const preisText = (kupfer) => {
  const n = Math.max(0, Math.round(kupfer || 0));
  const g = Math.floor(n / 100), s = Math.floor((n % 100) / 10), c = n % 10;
  return [g ? g + ' GM' : '', s ? s + ' SM' : '', c ? c + ' KM' : '']
    .filter(Boolean).join(' ') || '0 GM';
};

// ── Konzentration ───────────────────────────────────────────────
// Kein Tisch denkt daran, und niemand gibt es gern zu: ein Zauber mit
// Konzentration endet, wenn man den Rettungswurf nach einem Treffer
// nicht schafft — und wenn man einen zweiten wirkt.
//
// Ob ein Zauber sie verlangt, muss niemand eintragen: es steht in
// seiner Wirkungsdauer. „Konzentration, bis zu 1 Minute“ — die Vorlagen
// der SRD tragen es alle, und wer selbst tippt, tippt es auch.
const brauchtKonzentration = (z) => !!(z && /konzentration/i.test(String(z.duration || '')));

// Der Schwierigkeitsgrad: die Hälfte des Schadens, mindestens 10. So
// steht es im Regelwerk, und es ist die Zahl, die am Tisch am
// häufigsten falsch geraten wird.
const konzentrationSG = (schaden) => Math.max(10, Math.floor((+schaden || 0) / 2));

// ── Der Stufenaufstieg ──────────────────────────────────────────
// Was eine Stufe am Bogen ändert, als Rechnung ohne Oberfläche: so
// lässt sie sich von aussen prüfen, und die Vorschau zeigt später
// genau das, was das Übernehmen schreibt — es ist dasselbe Ergebnis.

// 2 auf Stufe 1 bis 4, dann alle vier Stufen einer mehr.
const uebungsbonus = (stufe) => 2 + Math.floor((Math.max(1, Math.min(20, stufe)) - 1) / 4);

// Die Zauberplätze einer Klasse auf einer Stufe, als {1..9}. Null heisst
// nicht "keine Plätze", sondern "diese Klasse zaubert nicht" — der
// Unterschied entscheidet, ob der Aufstieg die Plätze anfasst.
const zauberPlaetze = (klasse, stufe) => {
  const r = KLASSEN_REGELN[klasse];
  if (!r || !r.zauber) return null;
  const i = Math.max(1, Math.min(20, stufe)) - 1;
  const leer = {1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0,9:0};
  if (r.zauber === 'pakt') {
    const p = PAKT_PLAETZE[i];
    return {...leer, [p.g]: p.n};
  }
  // Der Artifizient folgt der Tabelle der halben Zauberwirker — mit
  // einer Ausnahme: er hat schon auf der 1. Stufe zwei Plaetze, wo ein
  // Paladin noch keinen hat.
  if (r.zauber === 'artifizient') {
    const zeile2 = (i === 0) ? [2] : (ZAUBER_HALB[i] || []);
    const raus2 = {...leer};
    zeile2.forEach((n, g) => { raus2[g + 1] = n; });
    return raus2;
  }
  const zeile = (r.zauber === 'halb' ? ZAUBER_HALB : ZAUBER_VOLL)[i] || [];
  const raus = {...leer};
  zeile.forEach((n, g) => { raus[g + 1] = n; });
  return raus;
};

// ── Mehrere Klassen ─────────────────────────────────────────────
// Hauptklasse und Nebenklassen sind dieselbe Sache, nur an zwei Stellen
// gespeichert. Wer rechnen will, braucht sie als eine Liste.
const charKlassen = (c) => {
  const k = c || {};
  return [
    {charClass: k.charClass || '', level: Math.max(1, Math.min(20, +k.level || 1)), haupt: true},
    ...((k.multiclasses || []).filter(m => m && m.charClass).map(m => ({
      charClass: m.charClass, level: Math.max(1, Math.min(20, +m.level || 1)), haupt: false,
    }))),
  ];
};
const gesamtStufe = (c) => charKlassen(c).reduce((s, k) => s + k.level, 0);

// Die Zauberplätze über mehrere Klassen hinweg. Wer nur eine zaubernde
// Klasse hat, rechnet nach deren eigener Tabelle — so steht es im
// Regelwerk. Erst ab der zweiten wird eine Zaubererstufe gebildet: volle
// Klassen ganz, halbe zur Hälfte und abgerundet. Ein Paladin 1 bringt
// also nichts mit, ein Paladin 2 eine Stufe.
//
// Der Paktmagier zählt dabei nie mit; seine Plätze folgen einer eigenen
// Tabelle und kommen hier oben drauf. Das Heldenbuch führt eine Liste
// und nicht zwei — dass sie schon nach einer kurzen Rast zurückkommen,
// sagt der Aufstieg als Hinweis.
const ZAUBER_ART = (name) => (KLASSEN_REGELN[name] || {}).zauber || null;
// Volle Klassen zaehlen ganz, halbe zur Haelfte abgerundet — und der
// Artifizient zur Haelfte **aufgerundet**, so steht es in seinem Buch.
const zauberStufe = (klassen) => (klassen || []).reduce((s, k) => {
  const art = ZAUBER_ART(k.charClass);
  const st = Math.max(0, +k.level || 0);
  return s + (art === 'voll' ? st
            : art === 'halb' ? Math.floor(st / 2)
            : art === 'artifizient' ? Math.ceil(st / 2) : 0);
}, 0);

const zauberPlaetzeGemischt = (klassen) => {
  const liste = (klassen || []).filter(k => k && k.charClass);
  const zauber = liste.filter(k => ['voll', 'halb', 'artifizient'].includes(ZAUBER_ART(k.charClass)));
  const pakt   = liste.filter(k => ZAUBER_ART(k.charClass) === 'pakt');
  if (!zauber.length && !pakt.length) return null;

  const raus = {1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0, 9:0};
  if (zauber.length === 1) {
    const eigen = zauberPlaetze(zauber[0].charClass, zauber[0].level) || {};
    for (let g = 1; g <= 9; g++) raus[g] = eigen[g] || 0;
  } else if (zauber.length > 1) {
    const stufe = zauberStufe(zauber);
    if (stufe >= 1) {
      (ZAUBER_VOLL[Math.min(20, stufe) - 1] || []).forEach((n, g) => { raus[g + 1] = n; });
    }
  }
  pakt.forEach(k => {
    const p = zauberPlaetze('Hexenmeister', k.level) || {};
    for (let g = 1; g <= 9; g++) raus[g] = (raus[g] || 0) + (p[g] || 0);
  });
  return raus;
};

// Ob die Attribute fürs Mischen reichen. Zurück kommt null, wenn sie es
// tun — sonst der Satz, der fehlt. Geprüft wird nicht verboten: eine
// Runde, die es anders hält, soll nicht am Programm scheitern.
const ATTR_NAME = {str:'Stärke', dex:'Geschicklichkeit', con:'Konstitution',
                   int:'Intelligenz', wis:'Weisheit', cha:'Charisma'};
const mischenGeht = (char, klasse) => {
  const r = KLASSEN_REGELN[klasse];
  if (!r || !r.mc) return null;
  const c = char || {};
  const reicht = (gruppe) => gruppe.every(a => (+c[a] || 0) >= 13);
  if (r.mc.some(reicht)) return null;
  const wege = r.mc.map(g => g.map(a => ATTR_NAME[a] + ' 13').join(' und ')).join(' oder ');
  const habe = [...new Set(r.mc.flat())]
    .map(a => ATTR_NAME[a] + ' ' + (+c[a] || 0)).join(', ');
  return 'Für ' + klasse + ' verlangt das Regelwerk ' + wege + ' — hier steht ' + habe + '.';
};

// Die Klassenmerkmale, die zwischen zwei Stufen dazukommen. Die Daten
// stehen in data-merkmale.json (SRD 5.1) und werden erst geladen, wenn
// der Aufstieg aufgeht — ein Aufstieg im Monat rechtfertigt keine Datei
// bei jedem Start.
//
// Was die Unterklasse gibt, steht als Erinnerung dabei ("unter") und
// wird nicht vorgewaehlt: welches Merkmal es ist, weiss nur der Bogen.
// Und was schon im Bogen steht, kommt nicht ein zweites Mal.
const merkmaleFuer = (daten, klasse, von, bis, schon, unterName, eigene) => {
  const d = daten || {};
  const da = new Set((schon || []).map(f => dbSchluessel(f && f.name)));
  const passt = (m) => m.stufe > von && m.stufe <= bis && !da.has(dbSchluessel(m.name));

  // Die Unterklasse zuerst: wo sie selbst etwas beisteuert, faellt die
  // Erinnerung der Klasse weg — sie stand ja nur da, weil niemand wusste,
  // was dort kommt.
  const u = unterName
    ? ((d.unterklassen || {})[klasse] || [])
        .find(x => dbSchluessel(x.name) === dbSchluessel(unterName))
    : null;
  const ausUnter = (u ? (u.merkmale || []) : []).filter(passt)
    .map(m => ({...m, klasse, quelle: u.name, herkunft: m.herkunft || u.herkunft || 'SRD 5.1'}));

  // Was die Gruppe selbst hinterlegt hat. Ein Eintrag ohne Klasse gilt
  // fuer alle; einer mit Unterklasse nur, wenn genau die im Bogen steht.
  // Auch er kann eine Erinnerung ersetzen — dafuer ist er ja da.
  const ausEigen = (eigene || [])
    .filter(m => m && m.name)
    .filter(m => !m.klasse || dbSchluessel(m.klasse) === dbSchluessel(klasse))
    .filter(m => !m.unterklasse || (unterName
      && dbSchluessel(m.unterklasse) === dbSchluessel(unterName)))
    .map(m => ({
      stufe: Math.max(1, Math.min(20, +m.stufe || 1)),
      name: m.name, text: m.description || '', effects: m.effects || [],
      klasse: m.klasse || klasse, quelle: m.unterklasse || '', herkunft: 'Eigen',
    }))
    .filter(passt);

  const belegt = new Set([...ausUnter, ...ausEigen].map(m => m.stufe));
  const ausKlasse = ((d.merkmale || {})[klasse] || [])
    .filter(passt)
    .filter(m => !(m.unter && belegt.has(m.stufe)))
    .map(m => ({...m, klasse, herkunft: m.herkunft || 'SRD 5.1'}));

  return [...ausKlasse, ...ausUnter, ...ausEigen].sort((a, b) => a.stufe - b.stufe
    || (a.quelle ? 1 : 0) - (b.quelle ? 1 : 0));
};

// Welche Unterklassen fuer eine Klasse hinterlegt sind. Das SRD hat je
// Klasse genau eine — eigene traegt die Gruppe als Namen ein.
const unterklassenFuer = (daten, klasse) =>
  (((daten || {}).unterklassen || {})[klasse] || []);

// Welche Unterklasse dieser Bogen fuer eine Klasse fuehrt.
const unterVon = (c, klasse) => {
  const k = c || {};
  if (!klasse || klasse === k.charClass) return k.subclass || '';
  const m = (k.multiclasses || []).find(x => x && x.charClass === klasse);
  return (m && m.subclass) || '';
};

// Was der Aufstieg vorhat. Er schreibt nichts — er sagt nur, was er
// schreiben würde, und genau das steht dann in der Vorschau.
//
//   char   der Bogen, wie er ist
//   wahl   {ziel, tpPlus, asi:{str:1,...}}
//
// Zurück kommt {neu, zeilen, hinweise}: neu sind die Felder für den
// Bogen, zeilen sind die Vorher/Nachher-Paare fuer die Vorschau, und
// die Hinweise sind das, was der Aufstieg nicht selbst erledigt.
const aufstiegPlan = (char, wahl) => {
  const c = char || {};
  const w = wahl || {};
  const alle = charKlassen(c);

  // Welche Klasse steigt auf? Ohne Angabe die Hauptklasse — so war es,
  // bevor es Nebenklassen gab, und so bleibt es fuer jeden Bogen mit nur
  // einer Klasse.
  const name = w.klasse || c.charClass;
  const dabei = alle.find(k => k.charClass === name) || null;
  const r = KLASSEN_REGELN[name];
  const von = dabei ? dabei.level : 0;
  const ziel = Math.max(1, Math.min(20, +(w.ziel) || von + 1));

  const zeilen = [], hinweise = [];
  const neu = {};
  const zeile = (was, alt2, jetzt) => {
    if (String(alt2) !== String(jetzt)) zeilen.push({was, alt: alt2, neu: jetzt});
  };

  // Die Klassenliste, wie sie nachher aussieht — daraus folgt alles
  // Weitere, und sie ist auch das, was geschrieben wird.
  const nachher = dabei
    ? alle.map(k => k.charClass === name ? {...k, level: ziel} : k)
    : [...alle, {charClass: name, level: ziel}];

  // Die Unterklasse gehoert an dieselbe Stelle wie die Stufe: bei der
  // Hauptklasse in den Bogen, sonst in ihren Eintrag. Sie wird nur
  // geschrieben, wenn dort noch keine steht — eine bestehende
  // umzuwerfen ist keine Sache des Aufstiegs.
  const unterAlt = unterVon(c, name);
  const unterNeu = (!unterAlt && w.unterklasse) ? String(w.unterklasse).trim() : '';

  if (!dabei) {
    neu.multiclasses = [...((c.multiclasses) || []),
      {charClass: name, level: ziel, ...(unterNeu ? {subclass: unterNeu} : {})}];
    zeilen.push({was: 'Neue Klasse', alt: '—', neu: name + ' ' + ziel});
  } else if (dabei.haupt) {
    neu.level = ziel;
    zeile(name, von, ziel);
    if (unterNeu) neu.subclass = unterNeu;
  } else {
    neu.multiclasses = ((c.multiclasses) || []).map(m =>
      (m && m.charClass === name)
        ? {...m, level: ziel, ...(unterNeu ? {subclass: unterNeu} : {})} : m);
    zeile(name, von, ziel);
  }
  if (unterNeu) zeilen.push({was: 'Unterklasse', alt: '—', neu: unterNeu});

  // Die Gesamtstufe traegt den Uebungsbonus — nicht die Stufe einer
  // einzelnen Klasse. Ein Magier 5 / Kleriker 3 ist Stufe 8.
  const gesamtVor  = alle.reduce((s2, k) => s2 + k.level, 0);
  const gesamtNach = nachher.reduce((s2, k) => s2 + k.level, 0);
  if (nachher.length > 1) zeile('Gesamtstufe', gesamtVor, gesamtNach);

  // Trefferpunkte. Die Zahl steht in der Vorschau und ist dort
  // aenderbar — beim Wuerfeln stimmt kein Durchschnitt, und wer eine
  // Stufe zuruecknimmt, weiss selbst am besten, was damals fiel.
  const plus = Math.round(+(w.tpPlus) || 0);
  if (plus) {
    neu.maxHp = Math.max(1, (+c.maxHp || 0) + plus);
    neu.hp    = Math.max(0, (+c.hp || 0) + plus);
    zeile('Trefferpunkte', (+c.maxHp || 0), neu.maxHp);
  }

  const pb = uebungsbonus(gesamtNach);
  if (pb !== (+c.profBonus || 0)) { neu.profBonus = pb; zeile('Übungsbonus', '+' + (+c.profBonus || 0), '+' + pb); }

  // Attributssteigerung, wenn die Stufe eine gibt und eine gewählt wurde.
  const asi = w.asi || null;
  if (asi) {
    for (const k of Object.keys(asi)) {
      const alt2 = +c[k] || 10, jetzt = Math.min(20, alt2 + (+asi[k] || 0));
      const wort = (ATTR_WAHL.find(a => a.k === k) || {}).l || k;
      if (jetzt !== alt2) { neu[k] = jetzt; zeile(wort, alt2, jetzt); }
    }
  }

  // Zauberplätze — jetzt auch über mehrere Klassen. Die Regel dafür
  // steht in zauberPlaetzeGemischt; hier wird nur eingetragen, was sie
  // sagt, und verbrauchte Plätze bleiben verbraucht.
  const plaetze = zauberPlaetzeGemischt(nachher);
  if (plaetze) {
    const altSlots = c.spellSlots || {};
    const raus = {};
    let anders = false;
    for (let g = 1; g <= 9; g++) {
      const a = (altSlots[g] || altSlots[String(g)] || {});
      const max = plaetze[g] || 0;
      raus[g] = {max, used: Math.min(+a.used || 0, max)};
      if (max !== (+a.max || 0)) {
        anders = true;
        zeile((g === 1 ? '1.' : g + '.') + ' Grad', (+a.max || 0), max);
      }
    }
    if (anders) neu.spellSlots = raus;
  }

  // Die Merkmale, die dazukommen sollen. Sie stehen in der Vorschau und
  // werden genau so geschrieben — die Auswahl trifft das Fenster, das
  // Eintragen steht hier, damit beides nicht auseinanderlaufen kann.
  const merkmale = (w.merkmale || []).filter(m => m && m.name);
  if (merkmale.length) {
    const jetzt = Date.now().toString(36);
    neu.features = [...((c.features) || []), ...merkmale.map((m, i) => ({
      id: 'srd' + jetzt + i,
      name: m.name,
      // Woher es kommt, steht im Bogen: die Ausgabe des Regelwerks oder
      // die eigene Datenbank, und dahinter Klasse oder Unterklasse.
      source: (m.herkunft || 'SRD 5.1') + ' · ' + (m.quelle || m.klasse || name) + ' ' + m.stufe,
      description: m.text || '',
      effects: m.effects || [], effectsActive: true,
    }))];
    merkmale.forEach(m => zeilen.push({was: 'Merkmal', alt: '—',
      neu: m.name + ' (Stufe ' + m.stufe + ')'}));
  }

  // Ein Talent statt der Attributssteigerung. Es kommt als Merkmal in
  // den Bogen — samt seiner Effekte, damit es auch wirkt und nicht nur
  // dasteht. Steigert es nebenbei ein Attribut, steht das mit in der
  // Vorschau.
  const talent = w.talent || null;
  if (talent && talent.name) {
    neu.features = [...(neu.features || (c.features) || []), {
      id: 'tal' + Date.now().toString(36),
      name: talent.name,
      source: 'Talent · ' + name + ' ' + ziel,
      description: talent.description || '',
      effects: talent.effects || [], effectsActive: true,
    }];
    zeilen.push({was: 'Talent', alt: '—', neu: talent.name});
    if (talent.attr) {
      const alt2 = +c[talent.attr] || 10, jetzt = Math.min(20, alt2 + 1);
      const wort = (ATTR_WAHL.find(a => a.k === talent.attr) || {}).l || talent.attr;
      if (jetzt !== alt2) { neu[talent.attr] = jetzt; zeile(wort, alt2, jetzt); }
    }
  }

  // Was er nicht kann und was er nicht entscheidet, sagt er.
  if (!r) hinweise.push('Die Klasse „' + (name || '—') + '“ steht nicht in den Tabellen. '
    + 'Trefferwürfel, Zauberplätze und Attributssteigerung musst du selbst eintragen.');

  if (!dabei && r) {
    const fehlt = mischenGeht(c, name);
    if (fehlt) hinweise.push(fehlt);
    const eigen = mischenGeht(c, c.charClass);
    if (eigen) hinweise.push('Und zum Mischen muss auch die bisherige Klasse reichen: ' + eigen);
    hinweise.push('Eine neue Klasse bringt nur die Übung mit, die im Mischen erlaubt ist — '
      + 'nicht die volle Ausbildung. Rüstungen, Waffen und Fertigkeiten also nachsehen.');
  }

  const zauberKlassen = nachher.filter(k => ['voll', 'halb', 'artifizient'].includes(ZAUBER_ART(k.charClass)));
  if (zauberKlassen.length > 1) {
    hinweise.push('Zauberplätze über ' + zauberKlassen.length + ' Klassen: gerechnet mit '
      + 'Zaubererstufe ' + zauberStufe(zauberKlassen) + ' (volle Klassen ganz, halbe zur Hälfte). '
      + 'Welche Zauber du kennst, richtet sich weiter nach jeder Klasse einzeln.');
  }
  if (nachher.some(k => ZAUBER_ART(k.charClass) === 'pakt')
      && (zauberKlassen.length > 0 || nachher.length > 1)) {
    hinweise.push('Die Plätze des Paktmagiers stehen mit in der Liste, kommen aber schon '
      + 'nach einer kurzen Rast zurück.');
  }

  if (r && ziel > von) {
    for (let st = von + 1; st <= ziel; st++) {
      if (r.asi.includes(st) && !asi) hinweise.push(name + ' Stufe ' + st + ' gibt eine '
        + 'Attributssteigerung (+2 auf eines oder +1 auf zwei) — oder ein Talent.');
      if (st === r.unter && !unterAlt && !unterNeu) {
        hinweise.push('Auf ' + name + ' Stufe ' + st + ' wird die Unterklasse gewählt — '
          + 'oben im Fenster.');
      }
    }
  }
  return {neu, zeilen, hinweise};
};

// ── Zauberplätze ───────────────────────────────────────
// Aus welchem Platz wirklich gezaubert wird: dem gewünschten Grad, und
// wenn der leer ist und höher gewirkt werden darf, dem nächsten, der
// noch etwas hat. 0 heißt: keiner mehr frei.
//
// Gebraucht wird das bei der Reaktion. Sie kommt zwischendurch, mit
// einem Griff und ohne Fenster — dort kann niemand einen Grad wählen,
// und ein Schutzschild, der am leeren ersten Grad scheitert, während
// der zweite voll ist, wäre am Tisch nur ärgerlich.
const zauberplatzFrei = (slots, grad) => {
  const p = ((slots || {})[grad]) || ((slots || {})[String(grad)]) || {};
  return Math.max(0, (+p.max || 0) - (+p.used || 0));
};
const zauberplatzWahl = (slots, grad, hoeher) => {
  const g0 = Math.round(+grad || 0);
  if (g0 < 1 || g0 > 9) return 0;
  if (zauberplatzFrei(slots, g0) > 0) return g0;
  if (!hoeher) return 0;
  for (let g = g0 + 1; g <= 9; g++) if (zauberplatzFrei(slots, g) > 0) return g;
  return 0;
};

// ── NSC ────────────────────────────────────────────────
// Ein NSC ist ein Bogen wie jeder andere: dieselben sieben Reiter,
// dieselben Regeln. Drei Dinge unterscheiden ihn — er wird von Hand
// gefuehrt (kein Assistent, kein Aufstieg), er steht nie in der
// Heldenauswahl, und er hat eine Haltung zur Gruppe.
//
// Verborgen bleibt er ueber dasselbe Kennzeichen wie frueher der
// DM-Held: npc setzt immer auch dmOnly, und daran haengt der Server
// (dm_only, dmOnlyIds). Ein NSC ist damit von aussen so unsichtbar wie
// ein DM-Held es war.
const NSC_HALTUNGEN = [
  {k: 'freundlich', wort: 'freundlich', zeichen: '🤝', farbe: '#56b183', imKampf: 'Verbündeter'},
  {k: 'feindlich',  wort: 'feindlich',  zeichen: '☠',     farbe: '#e05a5a', imKampf: 'Gegner'},
];
const istNsc     = (c) => !!(c && c.npc);
const nscHaltung = (c) => (c && c.haltung === 'feindlich') ? 'feindlich' : 'freundlich';
const nscArt     = (c) => NSC_HALTUNGEN.find(h => h.k === nscHaltung(c)) || NSC_HALTUNGEN[0];
// Aus einem Bogen einen NSC machen und zurueck. Beim Zurueck faellt auch
// dmOnly weg: wer wieder Held ist, steht wieder in der Auswahl.
const alsNsc  = (c, haltung) => ({...c, npc: true, dmOnly: true,
  haltung: haltung === 'feindlich' ? 'feindlich' : 'freundlich'});
const alsHeld = (c) => { const {npc, haltung, ...rest} = c; return {...rest, dmOnly: false}; };
// Die alten DM-Helden (🔮) sind NSC, seit es NSC gibt: gleiche Sichtbarkeit,
// nur mit Haltung. Gibt null zurueck, wenn nichts umzustellen ist.
const nscMigration = (liste) => {
  if (!(liste || []).some(c => c.dmOnly && !c.npc)) return null;
  return liste.map(c => (c.dmOnly && !c.npc) ? {...c, npc: true, haltung: c.haltung || 'freundlich'} : c);
};

// ── Die Initiative, einmal geradegezogen ─────────────────────────
// Das Feld `initiative` ist ein Bonus zur Geschicklichkeit (charWerte()).
// Der Charakterassistent schrieb bis v5.31 den fertigen Modifikator
// hinein — der zaehlte im Kampf doppelt, und der Bogen machte aus ihm
// einen Attributswert (aus +3 wurde −4). Einmal je Held: steht dort
// ungefaehr der Geschicklichkeitsmodifikator (±1, denn ein Aufstieg kann
// die Geschicklichkeit seither gehoben haben), wird es null. Ein echter
// Bonus — Aufmerksam gibt +5 — liegt weiter weg und bleibt.
// Gibt null zurueck, wenn nichts umzustellen ist.
const INIT_MIGRATION = 1;
const initiativeMigration = (liste) => {
  const offen = (c) => (c.initMigrated || 0) < INIT_MIGRATION;
  if (!(liste || []).some(offen)) return null;
  return liste.map(c => {
    if (!offen(c)) return c;
    const i = +c.initiative || 0;
    const m = Math.floor(((+c.dex || 10) - 10) / 2);
    const doppelt = i !== 0 && Math.abs(i - m) <= 1;
    return {...c, initiative: doppelt ? 0 : i, initMigrated: INIT_MIGRATION};
  });
};

// ── Laden seit einem Zeitpunkt ───────────────────────────────────
// Der Server schickt nur die geaenderten Boegen und die Kennungen aller,
// die es noch gibt. Daraus wird die ganze Liste: in der Reihenfolge des
// Servers, geaenderte neu, die anderen wie gehabt — und was in der Liste
// der Kennungen fehlt, ist geloescht.
const boegenEinfuegen = (alt, neu, ids) => (ids || []).map(id =>
  (neu || []).find(c => c && c.id === id) || (alt || []).find(c => c && c.id === id)).filter(Boolean);

const newChar   = () => ({
  id:Date.now().toString(), name:"", race:"Mensch", charClass:"Kämpfer", level:1,
  multiclasses:[],
  // initiative ist ein Bonus zur Geschicklichkeit, meist 0.
  hp:10, maxHp:10, tempHp:0, ac:10, speed:30, initiative:0, initMigrated:INIT_MIGRATION, profBonus:2,
  // Regelkonform hat man Inspiration oder nicht; wer am Tisch mehrere
  // zulaesst, erhoeht das Maximum im Bogen.
  inspiration:0, inspirationMax:1,
  str:10, dex:10, con:10, int:10, wis:10, cha:10,
  // Bild des Helden, als data-URL. Liegt im Charakter-Datensatz und wird
  // deshalb vor dem Speichern verkleinert.
  portrait:"",
  background:"", notes:"", notesList:[], features:[], weapons:[], spells:[], skillProfs:[], expertiseProfs:[], jackOfAllTrades:false, languages:[], toolProfs:[], weaponProfs:[],
  savingThrowProfs:[],
  sorceryPoints:{max:0, used:0},
  resources:[],
  wsFavorites:[],
  // Neue Helden starten bereits auf Ausruestungsplaetzen — fuer sie gibt es
  // nichts umzustellen.
  inventory:[], currency:{pp:0,gp:0,ep:0,sp:0,cp:0}, equipment:[], acBonuses:[],
  gear:{}, gearMigrated:GEAR_MIGRATION,
  // Wird beim Anlegen auf das gerade offene Abenteuer gesetzt.
  adventure:"",
  // NSC der Spielleitung: npc true, haltung 'freundlich' oder 'feindlich'.
  npc:false, haltung:"freundlich",
  spellSlots:{1:{max:0,used:0},2:{max:0,used:0},3:{max:0,used:0},4:{max:0,used:0},5:{max:0,used:0},6:{max:0,used:0},7:{max:0,used:0},8:{max:0,used:0},9:{max:0,used:0}},
});
// ── Die Einzelheiten einer Logzeile ────────────────────
// Unter jeder Zeile im Log stand bisher, was der Code sich gemerkt
// hatte: "grad: 3 · schule: Hervorrufung". Das sind Feldnamen, keine
// Woerter — sie waren nie zum Lesen gedacht. Hier bekommen sie welche.
//
// Was nicht in der Liste steht, wird gross geschrieben und
// durchgereicht: eine neue Angabe soll im Log auftauchen, auch wenn
// niemand daran gedacht hat, sie hier einzutragen.
const LOG_WORTE = {
  grad: 'Grad', schule: 'Schule', schaden: 'Schaden', seltenheit: 'Seltenheit',
  menge: 'Menge', quelle: 'Quelle', klasse: 'Klasse', stufe: 'Stufe',
  rasse: 'Volk', hintergrund: 'Hintergrund', kampf: 'Kampf', wirkt: 'Wirkt',
  ziel: 'Ziel', von: 'Von', an: 'An', gesetzt: 'Gesetzt', zurueck: 'Zurück',
  strich: 'Unterm Strich', spiel: 'Tisch', wer: 'Wer', grund: 'Grund',
};
// Ein Pfeil zwischen zwei Staenden bekommt Luft: "3→5" liest sich
// schlechter als "3 → 5", und im Log steht fast nur Vorher/Nachher.
const logWert = (v) => {
  const t = (v === true) ? 'ja' : (v === false) ? 'nein' : String(v);
  return t.includes('→') ? t.split('→').map(x => x.trim()).join(' → ') : t;
};
// Was sich zwischen zwei Staenden geaendert hat, als Einzelheiten fuer
// das Log. "Waffe bearbeitet" allein sagt nichts — die Frage am Tisch
// ist immer, was daran jetzt anders ist.
const logDiff = (alt, neu, felder) => {
  const raus = {};
  for (const [wort, lesen] of felder) {
    const a = lesen(alt || {}), b = lesen(neu || {});
    if (String(a === undefined || a === null ? '' : a)
        !== String(b === undefined || b === null ? '' : b))
      raus[wort] = (a === '' || a === undefined || a === null ? '—' : a)
                 + '→' + (b === '' || b === undefined || b === null ? '—' : b);
  }
  return raus;
};

const logEinzelheiten = (d) => Object.entries(d || {})
  .filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => (LOG_WORTE[k] || (k.charAt(0).toUpperCase() + k.slice(1)))
                   + ': ' + logWert(v));

const newWeapon = () => ({id:Date.now().toString(),name:"",attrKey:"str",proficient:true,range:"1,5m",attackBonus:0,damage:"1W6",damageType:"Hieb",description:"",properties:[],equipped:false,imageData:"",effects:[]});
// ── Die Wirkung eines Zaubers ────────────────────────────────────
// Am Zauber steht sonst nur, was er ist — nicht, was er tut. Fuer das
// Zugfenster fehlte damit genau die Zahl, um die es im Kampf geht. Sie
// steht als Feld am Zauber:
//
//   wirkung: {art, wuerfel, attribut, rettung, halb, proGrad, zieleProGrad}
//
// Alles freiwillig. Ohne Wirkung bleibt der Zauber, was er war, und die
// Spielleitung tippt die Zahl wie bisher.
const RETTUNGEN = [
  {k:'str', l:'Stärke'},       {k:'dex', l:'Geschicklichkeit'},
  {k:'con', l:'Konstitution'}, {k:'int', l:'Intelligenz'},
  {k:'wis', l:'Weisheit'},     {k:'cha', l:'Charisma'},
];
// Die Schadensarten, die im Regelwerk vorkommen — fuer Vorschlagslisten.
const SCHADENSARTEN = ['Hieb','Stich','Wucht','Feuer','Kälte','Blitz','Säure','Gift',
                       'Nekrotisch','Gleißend','Psychisch','Energie','Schall'];
const RETTUNG_KURZ = {str:'STR', dex:'GES', con:'KON', int:'INT', wis:'WEI', cha:'CHA'};

// Der Wurf auf einem hoeheren Grad. Stimmen die Wuerfelseiten ueberein —
// 8W6 und "je Grad 1W6" —, wird zusammengezaehlt; sonst bleibt beides
// nebeneinander stehen, statt eine falsche Zahl zu erfinden.
const wuerfelAufGrad = (wirkung, grundGrad, grad) => {
  const w = wirkung || {};
  if (!w.wuerfel) return '';
  const drueber = Math.max(0, (+grad || +grundGrad || 0) - (+grundGrad || 0));
  if (!drueber || !w.proGrad) return w.wuerfel;
  const m = /^\s*(\d+)\s*[wWdD]\s*(\d+)\s*(.*)$/.exec(w.wuerfel);
  const p = /^\s*\+?\s*(\d+)\s*[wWdD]\s*(\d+)\s*$/.exec(w.proGrad);
  if (!m || !p || +p[2] !== +m[2]) {
    return w.wuerfel + ' + ' + drueber + '×' + w.proGrad;
  }
  return (+m[1] + (+p[1]) * drueber) + 'W' + m[2] + (m[3] ? ' ' + m[3].trim() : '');
};

// Aus der Beschreibung lesen, was im Text ohnehin steht. Die Vorlagen der
// SRD sind darin erstaunlich regelmaessig: "erleidet 8W6 Feuerschaden",
// "muss einen Geschicklichkeitsrettungswurf ausfuehren", "anderenfalls die
// Haelfte", "steigt der Schaden fuer jeden Grad darueber um 1W6". Was
// hier herauskommt, ist ein Vorschlag — korrigieren kostet einen Klick,
// alles von Hand einzutragen kostet einen Abend.
// Welche Zustaende der Text dem Ziel anhaengt. Gelesen wird nur in Saetzen,
// die nicht von Immunitaet oder Vorteil sprechen — „Kreaturen, die nicht
// bezaubert werden koennen, sind nicht betroffen" soll keinen Zustand
// ergeben. Ein Vorschlag wie alles hier.
// Umlaute zaehlen fuer \b nicht als Buchstaben — „taub" fande sonst auch
// „Staub", und „gelähmt" am Satzende gar nichts. Also eine eigene Grenze,
// und die gebeugten Formen („gelähmte", „bezauberten") gleich mit.
const zustandWort = (w) => new RegExp('(^|[^a-zäöüß])(' + w + ')(e[nrsm]?)?(?![a-zäöüß])', 'i');
const ZUSTAND_WORTE = [
  ['Geblendet', zustandWort('geblendet')], ['Betäubt', zustandWort('betäubt')],
  ['Bezaubert', zustandWort('bezaubert')], ['Verängstigt', zustandWort('verängstigt')],
  ['Gepackt', zustandWort('gepackt')], ['Handlungsunfähig', zustandWort('handlungsunfähig')],
  ['Gelähmt', zustandWort('gelähmt')], ['Versteinert', zustandWort('versteinert')],
  ['Vergiftet', zustandWort('vergiftet')],
  ['Liegend', zustandWort('liegend|umgestoßen|umgestossen|zu Boden geworfen')],
  ['Festgesetzt', zustandWort('festgesetzt')], ['Bewusstlos', zustandWort('bewusstlos')],
  ['Taub', zustandWort('taub')],
];
const zustaendeAusText = (text) => {
  const saetze = String(text || '').split(/(?<=[.!?])\s+/)
    .filter(s => !/immun|nicht betroffen|Vorteil auf|kann nicht .{0,30}werden/i.test(s));
  const t = saetze.join(' ');
  return ZUSTAND_WORTE.filter(([, re]) => re.test(t)).map(([name]) => name);
};

const wirkungAusText = (text, damageTags) => {
  const roh = String(text || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ');
  const stelle = roh.search(/Auf h(ö|oe)heren Graden/i);
  const haupt   = stelle < 0 ? roh : roh.slice(0, stelle);
  const schwanz = stelle < 0 ? ''  : roh.slice(stelle);

  const w = {art:'', wuerfel:'', attribut:false, rettung:'', halb:false,
             proGrad:'', zieleProGrad:0, schadensart:'', flaeche:false};

  const wuerfel = /(\d+)\s*[wW]\s*(\d+)\s*(\+\s*(\d+))?/.exec(haupt);
  if (wuerfel) w.wuerfel = wuerfel[1] + 'W' + wuerfel[2] + (wuerfel[4] ? '+' + wuerfel[4] : '');

  const heilt = /(Trefferpunkte[^.]{0,80}zur(ü|ue)ck|gewinnt Trefferpunkte|wird geheilt)/i.test(haupt);
  const temp  = /tempor(ä|ae)re Trefferpunkte/i.test(haupt);
  w.art = temp ? 'temp' : heilt ? 'heilung' : (w.wuerfel ? 'schaden' : '');

  w.attribut = /Attributsmodifikator|Zauberwirken-Attribut/i.test(haupt);

  const rett = /(St(ä|ae)rke|Geschicklichkeit|Konstitution|Intelligenz|Weisheit|Charisma)s?rettungswurf/i.exec(haupt);
  if (rett) {
    const name = rett[1].toLowerCase().replace('ae','ä');
    w.rettung = {'stärke':'str','geschicklichkeit':'dex','konstitution':'con',
                 'intelligenz':'int','weisheit':'wis','charisma':'cha'}[name] || '';
  }
  w.halb = /anderenfalls die H(ä|ae)lfte|die H(ä|ae)lfte dieses Schadens|halben Schaden/i.test(haupt);

  // Flaeche: ein Wurf fuer alle. "Jede Kreatur in einer Sphaere ..." ist
  // die uebliche Formulierung; wo ein Rettungswurf und eine Form
  // zusammenkommen, ist es fast immer eine.
  const form = /(Radius|Kegel|Sph(ä|ae)re|Zylinder|W(ü|ue)rfel|Linie)/i.test(haupt);
  w.flaeche = /[Jj]ede Kreatur/.test(haupt) || (!!w.rettung && form);

  const steig = /um (\d+)\s*[wW]\s*(\d+)/.exec(schwanz);
  if (steig) w.proGrad = steig[1] + 'W' + steig[2];
  if (/ein weiterer? \w+|ein weiteres \w+|eine weitere \w+/i.test(schwanz)) w.zieleProGrad = 1;

  if (Array.isArray(damageTags) && damageTags.length) w.schadensart = damageTags[0];
  w.zustaende = zustaendeAusText(haupt);
  return w;
};

// Hat der Zauber ueberhaupt etwas eingetragen?
const hatWirkung = (w) => !!(w && (w.wuerfel || w.art || w.rettung || (w.zustaende || []).length));

const newSpell  = () => ({id:Date.now().toString(),name:"",level:1,school:"Hervorrufung",castingTime:"1 Aktion",range:"9 m",duration:"Sofort",components:"V, S",description:"",prepared:true});
// gearKind: in welchen Ausruestungsplatz das Stueck passt (leer = keiner).
// armorType/baseAC/acBonus nur bei Ruestungen und Schilden gefuellt.
// wert: was ein Stueck wert ist, in Kupfer — wie die Preise im Laden.
const newItem   = () => ({id:Date.now().toString(),name:"",qty:1,weight:"",wert:0,rarity:"gewöhnlich",description:"",tags:[],source:"",effects:[],effectsActive:false,kampf:false,gearKind:"",armorType:"",baseAC:0,acBonus:0});

// Lightweight fuzzy search: returns score > 0 if all query chars appear in order in str
const fuzzyMatch = (str, query) => {
  if (!query) return 1;
  str = str.toLowerCase(); query = query.toLowerCase();
  let si = 0, qi = 0, score = 0, consecutive = 0;
  while (si < str.length && qi < query.length) {
    if (str[si] === query[qi]) {
      consecutive++;
      score += consecutive * 2 + (si === qi ? 1 : 0);
      qi++;
    } else { consecutive = 0; }
    si++;
  }
  return qi === query.length ? score : 0;
};
const fuzzyFilter = (items, query, getStr) => {
  if (!query) return items;
  return items
    .map(item => ({ item, score: Math.max(...[].concat(getStr(item)).map(s => fuzzyMatch(s, query))) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(x => x.item);
};

// HTML zu lesbarem Text, mit Absaetzen. htmlText darueber macht eine
// einzige Zeile daraus — gut zum Suchen, schlecht zum Lesen. Das hier ist
// fuer alles, was kein Browser anzeigt: den Bogen als Text, die
// Zwischenablage, eine Datei.
const htmlZuText = (html) => String(html == null ? '' : html)
  .replace(/<\s*br\s*\/?>/gi, '\n')
  .replace(/<\s*li[^>]*>/gi, '\u2022 ')
  // Ein Absatz trennt mit einer Leerzeile, ein Zeilenende nur mit einem
  // Umbruch — sonst laesst sich aus dem Text die Auszeichnung nicht
  // wiedergewinnen (textZuHtml).
  .replace(/<\/\s*(p|blockquote|ul|ol)\s*>/gi, '\n\n')
  .replace(/<\/\s*(div|li|h[1-6]|tr)\s*>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// Und zurueck: eingetippter Text wird Auszeichnung. Beschreibungen
// werden als HTML angezeigt — ein Zeilenumbruch aus einer Textdatei
// waere darin sonst keiner.
const textZuHtml = (text) => String(text == null ? '' : text)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .split(/\n{2,}/).map(a => a.replace(/\n/g, '<br>')).filter(a => a !== '')
  .map(a => '<p>' + a + '</p>').join('');

// ── Suche ueber alle Angaben eines Gegenstands ───────────────────
// Text aus einer Beschreibung ziehen, ohne die Auszeichnung mitzusuchen —
// sonst faende "div" jeden formatierten Eintrag.
const htmlText = (html) => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
};
// Umlaute fallen weg ("Übermantel" → "ubermantel"), damit die Suche auch
// ohne Umlauttaste trifft. Die zweite Fassung schreibt sie aus, sodass
// ebenso "uebermantel" gefunden wird.
const normSearch = (s) => String(s == null ? '' : s).toLowerCase()
  .replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const expandUmlauts = (s) => String(s == null ? '' : s).toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const containsFold = (hay, q) =>
  normSearch(hay).includes(normSearch(q)) || expandUmlauts(hay).includes(expandUmlauts(q));

// Rangfolge der Treffer; 0 heisst "passt nicht".
// Unscharf gesucht wird nur im Namen. Eine Teilfolgensuche ueber eine lange
// Beschreibung traefe fast jede Eingabe — die Buchstaben von "der" stehen in
// dieser Reihenfolge in nahezu jedem deutschen Satz. Die uebrigen Felder
// werden deshalb als zusammenhaengende Zeichenkette geprueft.
const itemSearchScore = (item, query, rarityLabel) => {
  const q = String(query == null ? '' : query).trim();
  if (!q) return 1;
  const name = item.name || '';
  let score = 0;
  if (normSearch(name).startsWith(normSearch(q)) || expandUmlauts(name).startsWith(expandUmlauts(q))) score = 1000;
  else if (containsFold(name, q)) score = 800;
  else {
    const f = fuzzyMatch(normSearch(name), normSearch(q));
    if (f > 0) score = 400 + Math.min(f, 200);
  }
  const felder = [
    [(item.tags || []).join(' '), 350],
    [item.setName || '', 340],
    [item.source || '', 300],
    [rarityLabel || item.rarity || '', 250],
    [(item.effects || []).map(e => (EFFECT_LABELS[e.target] || e.target || '') + ' ' + effectText(e)).join(' '), 220],
    [htmlText(item.description), 200],
  ];
  felder.forEach(([text, wert]) => { if (text && containsFold(text, q)) score = Math.max(score, wert); });
  return score;
};

// ── HTML aus Beschreibungen entschaerfen ─────────────────────────
// Beschreibungen liegen in der gemeinsamen Gruppendatenbank: was eine Person
// eintraegt, setzt der Browser der anderen ein. Der Rich-Text-Editor braucht
// echtes HTML, Escapen scheidet also aus — stattdessen eine Positivliste.
// Erlaubte Formatierungen bleiben, alles andere verliert sein Tag und behaelt
// nur seinen Text; ausfuehrbare oder einbettende Elemente fliegen ganz raus.
// Angewendet wird beim Anzeigen, nicht beim Speichern: so sind auch
// Eintraege abgedeckt, die schon in der Datenbank stehen.
const HTML_KEEP = new Set(['B','STRONG','I','EM','U','S','STRIKE','UL','OL','LI','BR','P','DIV','SPAN']);
const HTML_DROP = new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','LINK','META','FORM','INPUT','BUTTON','SVG','MATH']);
const sanitizeHtml = (html) => {
  if (!html) return '';
  let root;
  try {
    root = new DOMParser().parseFromString('<div id="r">' + html + '</div>', 'text/html').getElementById('r');
  } catch (e) {
    return String(html).replace(/</g, '&lt;');   // im Zweifel als Text zeigen
  }
  if (!root) return '';
  const clean = (node) => {
    Array.prototype.slice.call(node.childNodes).forEach(child => {
      if (child.nodeType === 3) return;                        // Text bleibt
      if (child.nodeType !== 1) { child.remove(); return; }    // Kommentare raus
      // tagName kommt bei HTML gross, bei Fremdinhalt (SVG, MathML) in
      // Originalschreibung — ohne Normalisierung greift die Sperrliste
      // dort nicht und der Text eines <script> im <svg> bliebe stehen.
      const tag = String(child.tagName || '').toUpperCase();
      if (HTML_DROP.has(tag)) { child.remove(); return; }
      clean(child);                                            // erst innen aufraeumen
      if (!HTML_KEEP.has(tag)) { child.replaceWith.apply(child, child.childNodes); return; }
      Array.prototype.slice.call(child.attributes).forEach(a => child.removeAttribute(a.name));
    });
  };
  clean(root);
  return root.innerHTML;
};

// ── Anklickbare Nicht-Buttons bedienbar machen ───────────────────
// Reiter, Karten und Punkte sind <div> mit onClick: per Maus bedienbar, per
// Tastatur unerreichbar, und Screenreader kuendigen sie nicht als Schaltflaeche
// an. Echte <button> waeren sauberer, wuerden hier aber das Layout umwerfen —
// deshalb Rolle, Fokus und Enter/Leertaste nachruesten.
// Verwendung:  <div className="tab" {...clickable(() => setTab(k), 'Attribute')}>
const clickable = (onClick, label) => ({
  role: 'button',
  tabIndex: 0,
  'aria-label': label,
  onClick,
  onKeyDown: e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      onClick(e);
    }
  },
});

// ── Benutzen: was ein Zauber, ein Gegenstand, ein Merkmal verbraucht ──
// Am Bogen wurde bisher von Hand abgestrichen: den Zauberplatz antippen,
// die Menge des Tranks herunterzählen, den Punkt der Ressource löschen —
// und ins Log kam davon nichts. Jetzt gibt es einen Knopf, der das in
// einem Zug tut. Die Rechnung steht hier, ohne React; die Knöpfe stehen
// im Bogen, und eingetragen wird in der App (4-app.jsx, `benutzt`).
//
// Jede der Rechnungen gibt {patch, text, details} zurück — was am Bogen
// zu ändern ist und was ins Log kommt — oder {fehler}.

// Was „Benutzen" an einem Gegenstand abzieht: '' nichts, 'stueck' ein
// Stück von der Menge, 'ladung' eine Ladung. Gegenstände von vor dieser
// Wahl, die den Kampf-Haken tragen, galten schon immer als Verbrauchsgut.
const gegenstandNutzung = (g) => {
  if (!g) return '';
  if (g.nutzung === '' || g.nutzung === 'stueck' || g.nutzung === 'ladung') return g.nutzung;
  return g.kampf ? 'stueck' : '';
};
const ladungenStand = (g) => {
  const l = (g && g.ladungen) || {};
  const max = Math.max(0, Math.round(+l.max || 0));
  const used = Math.max(0, Math.min(max, Math.round(+l.used || 0)));
  return {max, used, frei: max - used, auffuellen: l.auffuellen || '', wurf: l.wurf || ''};
};
// Wie oft es sich noch benutzen lässt. Was nichts verbraucht, geht immer.
const gegenstandVorrat = (g) => {
  const n = gegenstandNutzung(g);
  return n === 'stueck' ? Math.max(0, +g.qty || 0)
       : n === 'ladung' ? ladungenStand(g).frei : Infinity;
};
// Der Gegenstand nach einem Gebrauch. Bei null bleibt er im Inventar —
// leer, aber auffindbar, so wie im Kampftracker.
const gegenstandVerbraucht = (g) => {
  const n = gegenstandNutzung(g);
  if (n === 'stueck') return {...g, qty: Math.max(0, (+g.qty || 0) - 1)};
  if (n === 'ladung') {
    const l = ladungenStand(g);
    return {...g, ladungen: {...(g.ladungen || {}), used: Math.min(l.max, l.used + 1)}};
  }
  return g;
};
const gegenstandRestText = (g) => gegenstandNutzung(g) === 'ladung'
  ? ladungenStand(g).frei + '/' + ladungenStand(g).max + ' Ladungen'
  : (+g.qty || 0) + ' übrig';

// "1W6+1" würfeln. Eine blosse Zahl gilt, wie sie dasteht; was sich
// nicht lesen lässt, ergibt null.
const formelWerfen = (text, zufall = Math.random) => {
  const t = String(text == null ? '' : text).trim();
  const m = /^(\d*)\s*[wWdD]\s*(\d+)\s*([+-]\s*\d+)?$/.exec(t);
  if (!m) { const z = /^[+-]?\d+$/.test(t) ? parseInt(t, 10) : NaN; return isNaN(z) ? null : z; }
  const anzahl = Math.min(100, +m[1] || 1), seiten = Math.max(1, +m[2]);
  let s = m[3] ? parseInt(m[3].replace(/\s/g, ''), 10) : 0;
  for (let i = 0; i < anzahl; i++) s += Math.floor(zufall() * seiten) + 1;
  return s;
};

// Ein Zufall, der bei derselben Saat dieselben Zahlen gibt (mulberry32).
// Die Rast zeigt vorher, was herauskommt, und rechnet beim Übernehmen
// noch einmal — beide Male muss der Zauberstab dieselben Ladungen
// zurückbekommen.
const saatZufall = (saat) => {
  let a = (+saat || 0) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Die Rast lädt Zauberstäbe wieder auf: 'kurz' nach jeder Rast, 'lang'
// nach der langen (das Morgengrauen der Beschreibungen). Mit Würfel
// kommen so viele Ladungen zurück, wie er zeigt, sonst alle.
const ladungenAuffuellen = (inventar, art, zufall = Math.random) => {
  const saetze = [];
  let geaendert = false;
  const neu = (inventar || []).map(g => {
    if (gegenstandNutzung(g) !== 'ladung') return g;
    const l = ladungenStand(g);
    if (!l.used || !l.auffuellen) return g;
    if (l.auffuellen !== 'kurz' && art !== 'lang') return g;
    const wurf = l.wurf ? formelWerfen(l.wurf, zufall) : null;
    const zurueck = wurf == null ? l.used : Math.max(0, Math.min(l.used, wurf));
    if (!zurueck) return g;
    geaendert = true;
    saetze.push((g.name || 'Gegenstand') + ' +' + zurueck + ' Ladung' + (zurueck === 1 ? '' : 'en'));
    return {...g, ladungen: {...(g.ladungen || {}), used: l.used - zurueck}};
  });
  return {inventar: geaendert ? neu : inventar, saetze};
};

const gegenstandBenutzen = (held, itemId) => {
  const inv = (held && held.inventory) || [];
  const g = inv.find(i => i.id === itemId);
  if (!g) return {fehler: 'Der Gegenstand ist nicht mehr im Inventar.'};
  const n = gegenstandNutzung(g);
  if (!n) return {fehler: (g.name || 'Der Gegenstand') + ' verbraucht beim Benutzen nichts.'};
  if (gegenstandVorrat(g) <= 0) return {fehler: n === 'stueck'
    ? 'Von ' + (g.name || 'dem Gegenstand') + ' ist nichts mehr da.'
    : (g.name || 'Der Gegenstand') + ' hat keine Ladung mehr.'};
  const neu = gegenstandVerbraucht(g);
  return {
    patch: {inventory: inv.map(i => i.id === itemId ? neu : i)},
    text: 'Benutzt: ' + (g.name || 'Gegenstand') + ' — ' + gegenstandRestText(neu),
    details: n === 'stueck' ? {verbraucht: '1 Stück', uebrig: +neu.qty || 0}
                            : {verbraucht: '1 Ladung', uebrig: ladungenStand(neu).frei},
  };
};

// ── Zauber wirken ──
const zauberIstRitual = (z) => !!(z && (z.ritual || /ritual/i.test(String(z.castingTime || ''))));
// Die Grade, auf denen sich ein Zauber wirken lässt — ab seinem eigenen,
// soweit es dort überhaupt Plätze gibt.
const zauberGradWahl = (held, zauber) => {
  const grund = Math.max(0, +(zauber && zauber.level) || 0);
  if (!grund) return [];
  const s = (held && held.spellSlots) || {};
  const raus = [];
  for (let g = grund; g <= 9; g++) {
    const x = s[g] || {};
    const max = Math.max(0, +x.max || 0);
    if (max > 0) raus.push({grad: g, max, frei: Math.max(0, max - (+x.used || 0))});
  }
  return raus;
};
// Der kleinste Grad mit freiem Platz — der, den man meistens meint.
const zauberGradVorschlag = (held, zauber) => {
  const frei = zauberGradWahl(held, zauber).find(x => x.frei > 0);
  return frei ? frei.grad : null;
};
// wie: {grad} streicht einen Platz dieses Grades, {ritual: true} keinen,
// {frei: true} auch keinen — für das, was ein Volk oder ein Talent einmal
// am Tag umsonst wirken lässt. Ein Zaubertrick kostet nie etwas. Verlangt der Zauber Konzentration,
// hält der Held ihn ab jetzt — und lässt den vorigen fallen, wie im
// Kampftracker.
const zauberWirken = (held, zauber, wie = {}) => {
  if (!held || !zauber) return {fehler: 'Kein Zauber gewählt.'};
  const grund = Math.max(0, +zauber.level || 0);
  const patch = {}, details = {};
  let art;
  if (!grund) {
    art = 'Zaubertrick';
  } else if (wie.ritual) {
    if (!zauberIstRitual(zauber)) return {fehler: (zauber.name || 'Der Zauber') + ' ist kein Ritual.'};
    art = 'als Ritual, ohne Zauberplatz';
    details.ritual = true;
  } else if (wie.frei) {
    art = 'ohne Zauberplatz';
    details.ohnePlatz = true;
  } else {
    const g = Math.round(+wie.grad || grund);
    if (g < grund || g > 9) return {fehler: 'Auf Grad ' + g + ' lässt sich ' + (zauber.name || 'der Zauber') + ' nicht wirken.'};
    const s = (held.spellSlots || {})[g] || {};
    const max = +s.max || 0, frei = max - (+s.used || 0);
    if (frei <= 0) return {fehler: 'Kein Zauberplatz des ' + g + '. Grades mehr frei.'};
    patch.spellSlots = {...(held.spellSlots || {}), [g]: {...s, max, used: (+s.used || 0) + 1}};
    art = 'Grad ' + g + ', noch ' + (frei - 1) + '/' + max + ' Plätze';
    details.grad = g;
    details.platzUebrig = frei - 1;
  }
  let text = 'Gewirkt: ' + (zauber.name || 'Zauber') + ' (' + art + ')';
  if (brauchtKonzentration(zauber)) {
    const alt = held.konzentration;
    patch.konzentration = {id: zauber.id, name: zauber.name};
    text += alt && alt.name && alt.name !== zauber.name
      ? ' · Konzentration, ' + alt.name + ' endet' : ' · Konzentration';
    details.konzentration = zauber.name;
  }
  return {patch, text, details};
};

// ── Merkmale und Ressourcen ──
// Die Ressource, die ein Merkmal verbraucht, und was davon uebrig ist.
// Auch der Kampftracker fragt hier nach.
const merkmalRessource = (held, merkmal) => {
  if (!merkmal || !merkmal.ressource) return null;
  const r = ((held && held.resources) || []).find(x => x.id === merkmal.ressource);
  if (!r) return null;
  const kosten = Math.max(1, +merkmal.ressourceKosten || 1);
  const rest = Math.max(0, (+r.max || 0) - (+r.used || 0));
  return {r, kosten, rest, reicht: rest >= kosten};
};
const ressourceAbziehen = (held, resId, kosten) => ((held && held.resources) || []).map(r =>
  r.id === resId ? {...r, used: Math.min(+r.max || 0, (+r.used || 0) + kosten)} : r);

const merkmalEinsetzen = (held, featId) => {
  const f = ((held && held.features) || []).find(x => x.id === featId);
  if (!f) return {fehler: 'Das Merkmal steht nicht mehr im Bogen.'};
  const mr = merkmalRessource(held, f);
  if (!mr) return {fehler: (f.name || 'Das Merkmal') + ' ist mit keiner Ressource verknüpft.'};
  if (!mr.reicht) return {fehler: 'Von ' + (mr.r.name || 'der Ressource') + ' ist nicht genug übrig ('
    + mr.rest + ', gebraucht ' + mr.kosten + ').'};
  const rest = mr.rest - mr.kosten;
  return {
    patch: {resources: ressourceAbziehen(held, mr.r.id, mr.kosten)},
    text: 'Eingesetzt: ' + (f.name || 'Merkmal') + ' — ' + (mr.r.name || 'Ressource') + ' −' + mr.kosten
      + ', noch ' + rest + '/' + (+mr.r.max || 0) + (f.zauber ? ' · wirkt ' + f.zauber : ''),
    details: {ressource: mr.r.name, verbraucht: mr.kosten, uebrig: rest},
  };
};
// Eine Ressource unmittelbar — Aktionsschub, Kanalisieren, Kampfrausch.
const ressourceEinsetzen = (held, resId, n = 1) => {
  const r = ((held && held.resources) || []).find(x => x.id === resId);
  if (!r) return {fehler: 'Die Ressource steht nicht mehr im Bogen.'};
  const kosten = Math.max(1, Math.round(+n || 1));
  const rest = Math.max(0, (+r.max || 0) - (+r.used || 0));
  if (rest < kosten) return {fehler: 'Von ' + (r.name || 'der Ressource') + ' ist nichts mehr übrig.'};
  return {
    patch: {resources: ressourceAbziehen(held, resId, kosten)},
    text: 'Eingesetzt: ' + (r.name || 'Ressource') + ' — noch ' + (rest - kosten) + '/' + (+r.max || 0),
    details: {verbraucht: kosten, uebrig: rest - kosten},
  };
};

// ── Was die Karten im Zugfenster brauchen ────────────────────────
// Angriff und Schaden einer Waffe — dieselbe Rechnung wie im Reiter
// Aktionen (weaponStats in 4-app.jsx), aber aus charWerte, damit auch
// das Zugfenster und die Ansage sie zeigen koennen.
const waffeWerte = (w, werte) => {
  const eff = (werte && werte.eff) || {};
  const effs = (werte && werte.effekte) || [];
  const aKey = w.attrKey === 'fin'
    ? (mod(eff.str || 10) >= mod(eff.dex || 10) ? 'str' : 'dex')
    : (w.attrKey || 'str');
  const attrMod  = mod(eff[aKey] || 10);
  const bonus    = applyEffect(effs, 'attack', (w.proficient ? (+eff.profBonus || 0) : 0) + attrMod + (+w.attackBonus || 0));
  const dmgBonus = applyEffect(effs, 'damage', attrMod + (+w.attackBonus || 0));
  const dmgStr   = (w.damage || '') + (dmgBonus !== 0 ? (dmgBonus > 0 ? ' + ' + dmgBonus : ' - ' + Math.abs(dmgBonus)) : '');
  return {aKey, attrMod, bonus, dmgBonus, dmgStr};
};

// Ist die Waffe angelegt — von Hand markiert oder in einem Platz der
// Ausrüstungspuppe (Haupthand, Nebenhand, Fernkampf).
const waffeAngelegt = (held, w) => !!(w && (w.equipped
  || Object.values((held && held.gear) || {}).some(s => s && s.k === 'w' && s.id === w.id)));

// Die ersten Worte einer Beschreibung, ohne Auszeichnung — für eine Karte,
// die nicht aufgeklappt werden muss, um zu sagen, was sie kann.
const textAuszug = (html, n = 140) => {
  const t = htmlZuText(html).replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const schnitt = t.slice(0, n);
  const wort = schnitt.lastIndexOf(' ');
  return (wort > n * 0.6 ? schnitt.slice(0, wort) : schnitt).replace(/[,;:.\s]+$/, '') + ' …';
};

// Wann etwas im Zug drankommt: Aktion, Bonusaktion, Reaktion — oder
// 'lang' (ein Ritual von zehn Minuten). Beim Zauber steht es in der
// Wirkzeit, beim Merkmal in der Beschreibung („als Bonusaktion“). Was
// nichts sagt, gibt ''. Bei Waffen und Gegenständen wird nicht geraten:
// die Zweitwaffe ist eine Bonusaktion, und den Trank handhabt jeder Tisch
// anders.
const aktionsZeit = (g, art) => {
  if (!g) return '';
  if (art === 'angriff' || art === 'gegenstand') return '';
  if (art === 'zauber') {
    const t = String(g.castingTime || '').toLowerCase();
    if (/reaktion/.test(t)) return 'reaktion';
    if (/bonus/.test(t)) return 'bonus';
    if (/aktion/.test(t)) return 'aktion';
    return t.trim() ? 'lang' : '';
  }
  const t = htmlZuText(g.description).toLowerCase();
  if (/bonusaktion/.test(t)) return 'bonus';
  if (/(als|eine|deine|seine|ihre) reaktion/.test(t)) return 'reaktion';
  if (/(als|eine|deine|seine|ihre) aktion\b/.test(t)) return 'aktion';
  return '';
};

// Ein Merkmal, das man im Zug einsetzt — es verbraucht etwas, löst
// einen Zauber aus, trägt eine Wirkung oder sagt es im Text („einmal je
// Rast“, „eine zusätzliche Aktion“). Die übrigen (Kampfstil, Dunkelsicht)
// wirken einfach und stehen in der Auswahl eingeklappt dahinter.
const MERKMAL_EINSATZ = /einmal (je|pro)|(je|pro) (kurzer |langer )?rast|bis (du|er|sie) eine (kurze|lange) rast|zusätzliche aktion|anzahl gleich|verbrauch/;
const merkmalEinsetzbar = (f) => !!(f && (f.ressource || f.zauber || f.dauer
  || hatWirkung(f.wirkung) || aktionsZeit(f, 'merkmal')
  || MERKMAL_EINSATZ.test(htmlZuText(f.description).toLowerCase())));

// ── Bei Treffer dazu ──────────────────────────────────────────────
// Göttliches Niederstrecken, Hinterhältiger Angriff, ein Manöver: ein
// Merkmal, das nicht für sich steht, sondern an einen Angriff gehängt
// wird und erst bei einem Treffer zählt. Ob es das tut, steht am Merkmal
// (beiTreffer). Verbraucht es einen Zauberplatz (platz), wählt man den
// Grad; der Würfel steht für den 1. Grad da und steigt um proGrad je Grad
// darüber, höchstens bis hoechstens — „2W8, +1W8, höchstens 5W8“.
const merkmalBeiTreffer = (f) => !!(f && f.beiTreffer);
const merkmalWurf = (f, grad) => {
  const w = (f && f.wirkung) || {};
  if (!w.wuerfel) return '';
  if (!f.platz) return w.wuerfel;
  const r = wuerfelAufGrad(w, 1, Math.max(1, Math.round(+grad || 1)));
  const max = /^\s*(\d+)\s*[wWdD]\s*(\d+)/.exec(w.hoechstens || '');
  const m = /^\s*(\d+)\s*W\s*(\d+)(.*)$/.exec(r);
  if (max && m && +m[2] === +max[2] && +m[1] > +max[1]) return max[1] + 'W' + m[2] + m[3];
  return r;
};

// ── Schaden in Teilen ─────────────────────────────────────────────
// Ein Hieb mit Dröhnender Klinge und Niederstrecken trifft dreifach:
// Wucht von der Waffe, Schall vom Zauber, gleißend vom Merkmal. Jede Art
// für sich, weil Resistenz, Immunität und Verwundbarkeit an der Art
// hängen und nicht an der Summe. Erst halbiert der Rettungswurf, dann
// wirkt, was das Ziel gegen diese Art hat.
const MINDERUNGEN = [
  {k: '',      l: 'voll'},
  {k: 'res',   l: '½ Resistenz'},
  {k: 'verw',  l: '×2 verwundbar'},
  {k: 'immun', l: 'immun'},
];
const schadenRechnen = (teile, wie) => {
  const {halb = false, nichts = false} = wie || {};
  const raus = (teile || []).map(t => {
    let n = Math.max(0, Math.round(+t.wert || 0));
    if (nichts) n = 0;
    else if (halb) n = Math.floor(n / 2);
    if (t.mind === 'immun') n = 0;
    else if (t.mind === 'res') n = Math.floor(n / 2);
    else if (t.mind === 'verw') n = n * 2;
    return {...t, n};
  });
  return {teile: raus, summe: raus.reduce((s, t) => s + t.n, 0),
          roh: (teile || []).reduce((s, t) => s + Math.max(0, Math.round(+t.wert || 0)), 0)};
};
// Was das Ziel selbst gegen eine Art mitbringt — aus seinen Merkzeilen
// („Resistenz: Feuer“). Ein Vorschlag; die Spielleitung stellt um.
const minderungFuer = (ziel, art) => {
  const a = String(art || '').trim().toLowerCase();
  if (!a || !ziel) return '';
  const f = (ziel.flags || []).map(x => String(x || '').trim().toLowerCase());
  if (f.includes('immunität: ' + a)) return 'immun';
  if (f.includes('resistenz: ' + a)) return 'res';
  if (f.includes('verwundbar: ' + a) || f.includes('verwundbarkeit: ' + a)) return 'verw';
  return '';
};

// ── Die Bibliothek als Patch ──────────────────────────────────────
// Was sich zwischen zwei Staenden der Bibliothek geaendert hat — fuer
// save_library. Der Server mischt es in seinen Stand (api.php,
// bibliothekMischen), statt die ganze Bibliothek zu ersetzen: so
// ueberschreibt die Spielleitung des einen Abenteuers nicht, was die des
// anderen eben eingestellt hat, und es reisen Kilobyte statt Megabyte.
// Verglichen wird nach Verweis — die Bibliothek wird nie an Ort und Stelle
// geaendert, ein neuer Inhalt ist immer ein neues Objekt.
//   setzen: ganze Schluessel (spell, item …)
//   teil:   Objekte je Abenteuer (_laeden): nur die geaenderten Faecher
//   liste:  Listen mit Kennung (_adventures): nur die geaenderten Eintraege
//   weg:    Schluessel, die es nicht mehr gibt
const libPatch = (alt, neu) => {
  const a = alt || {}, n = neu || {};
  const objekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const mitIds = (x) => Array.isArray(x) && x.every(e => objekt(e) && typeof e.id === 'string' && e.id);
  const p = {setzen: {}, teil: {}, liste: {}, weg: []};
  Object.keys(n).forEach(k => {
    if (a[k] === n[k]) return;
    const av = a[k], nv = n[k];
    if (k.charAt(0) === '_' && objekt(av) && objekt(nv)) {
      const t = {setzen: {}, weg: []};
      Object.keys(nv).forEach(s => { if (av[s] !== nv[s]) t.setzen[s] = nv[s]; });
      Object.keys(av).forEach(s => { if (!(s in nv)) t.weg.push(s); });
      p.teil[k] = t;
    } else if (k.charAt(0) === '_' && mitIds(av) && mitIds(nv)) {
      const vorher = new Map(av.map(e => [e.id, e]));
      const jetzt = new Set(nv.map(e => e.id));
      p.liste[k] = {setzen: nv.filter(e => vorher.get(e.id) !== e),
                    weg: av.filter(e => !jetzt.has(e.id)).map(e => e.id),
                    reihe: nv.map(e => e.id)};
    } else {
      p.setzen[k] = nv;
    }
  });
  Object.keys(a).forEach(k => { if (!(k in n)) p.weg.push(k); });
  return p;
};
const libPatchLeer = (p) => !p || (!Object.keys(p.setzen || {}).length && !Object.keys(p.teil || {}).length
  && !Object.keys(p.liste || {}).length && !(p.weg || []).length);

// ── Bilder als Dateien ────────────────────────────────────────────
// Der Server legt ein eingebettetes Bild beim Speichern als Datei ab und
// sagt, wo er was ersetzt hat: [{pfad, url, laenge, ende}] (api.php,
// bilderAuslagern). Hier wird dasselbe im eigenen Stand getan — aber nur,
// wo noch genau dieses Bild steht (gleiche Laenge, gleiches Ende). Wer es
// inzwischen gegen ein anderes getauscht hat, behaelt seins; das geht mit
// dem naechsten Speichern hinaus und wird dann ausgelagert.
// Unveraenderte Teile bleiben dieselben Objekte.
const bilderEinsetzen = (obj, liste) => {
  let raus = obj;
  (liste || []).forEach(b => {
    const pfad = (b && b.pfad) || [];
    if (!pfad.length || typeof b.url !== 'string') return;
    const setzen = (o, i) => {
      if (o === null || typeof o !== 'object') return o;
      const k = pfad[i];
      if (!(k in o)) return o;
      const neu = i === pfad.length - 1
        ? ((typeof o[k] === 'string' && o[k].indexOf('data:image/') === 0
            && o[k].length === b.laenge && o[k].slice(-32) === b.ende) ? b.url : o[k])
        : setzen(o[k], i + 1);
      if (neu === o[k]) return o;
      return Array.isArray(o) ? o.map((x, j) => (j === +k ? neu : x)) : {...o, [k]: neu};
    };
    raus = setzen(raus, 0);
  });
  return raus;
};

// ── Die Bibliothek in Teilen ──────────────────────────────────────
// Seit v6.11 liegt die Bibliothek auf dem Server zeilenweise, und ein
// Laden mit seit bringt nur die Teile, die sich bewegt haben: je
// Schluessel (spell, item, _adventures …) der neue Wert, oder null, wenn
// es ihn nicht mehr gibt. Was nicht genannt ist, bleibt, wie es ist.
const bibTeileAnwenden = (lib, teile) => {
  const namen = Object.keys(teile || {});
  if (!namen.length) return lib;
  const neu = {...(lib || {})};
  namen.forEach(k => { if (teile[k] === null) delete neu[k]; else neu[k] = teile[k]; });
  return neu;
};

// ── Den Kampf vom Server uebernehmen ──────────────────────────────
// Der Kampf der Spielleitung liegt im Geraet; der Server hat nur den
// Spiegel davon (4-app.jsx). Fehlt er im Geraet — ein anderes Geraet,
// ein geleerter Speicher —, ist der Spiegel das Beste, was es gibt. Was
// der Spiegel weglaesst, kommt so gut es geht zurueck: das Bild des
// Gegners aus der Sammlung, die Kennung des NSC ueber seinen Namen.
// Die Karte bleibt, wie die Spieler sie sehen (Verborgenes ist fort).
const kampfVomServer = (k, advId, enemies, nsc) => {
  if (!k || typeof k !== 'object') return null;
  const {ansagen, ...rest} = k;
  const teilnehmer = (k.teilnehmer || []).map(t => {
    if (!t || typeof t !== 'object') return t;
    if (t.vorlageId && !t.bild) {
      const v = (enemies || []).find(e => e && e.id === t.vorlageId);
      if (v && v.image) return {...t, bild: v.image};
    }
    if (t.art === 'held' && !t.charId && t.lager) {
      const n = (nsc || []).find(c => c && c.name === t.name);
      if (n) return {...t, charId: n.id};
    }
    return t;
  });
  return {...rest, teilnehmer, aktiv: true, phase: k.phase || 'kampf', zwischen: k.zwischen || null,
          advId: advId || ''};
};
// Eine Vorbereitung, in der noch nichts getan ist: nur die Helden, keine
// Initiative. Die legt der Tracker von selbst an, wenn er leer aufgeht —
// sie zu ersetzen kostet nichts.
const leereVorbereitung = (k) => !!k && k.phase === 'vorbereitung'
  && !(k.teilnehmer || []).some(t => t && (t.art !== 'held' || (t.ini !== null && t.ini !== undefined)));

// ── Das Kuerzel von der Karte am Namen ────────────────────────────
// Am Tisch sagt man „der Zombie links", auf der Karte steht z1. Damit
// beides zusammenfindet, steht das Kuerzel hinter dem Namen: „Zombie
// (z1)". Nur wer auf der Karte steht, hat eines — und beim Spieler nur,
// wen die Spielleitung zeigt (der Server laesst Verborgene weg).
const kartenKuerzelVon = (karte, id) => {
  const f = karte && karte.figuren && id !== undefined && id !== null ? karte.figuren[id] : null;
  return f && f.k && f.k !== '??' ? String(f.k) : '';
};
const nameMitKuerzel = (name, karte, id) => {
  const k = kartenKuerzelVon(karte, id);
  return k ? (name || '') + ' (' + k + ')' : (name || '');
};

// ── Woher ein Merkmal kommt ─────────────────────────────────────
// Die Quelle ist freier Text: „Kämpfer 3", „SRD 5.1 · Champion 3",
// „Bergzwergin", „Talent · Mensch 4". Fuer die Taschen im Buch wird daraus
// eine Gruppe — die Unterklasse steckt bei ihrer Klasse — und die Stufe.
const MERKMAL_GRUPPEN = ['klasse', 'volk', 'hintergrund', 'talent', 'chronik', 'sonst'];
const merkmalHerkunft = (held, merkmal) => {
  const c = held || {}, roh = String((merkmal && merkmal.source) || '').trim();
  const teile = roh.split(/\s+·\s+/).filter(Boolean);
  const m = /^(.*?)[\s,]*(?:Stufe\s*)?(\d+)$/i.exec(teile[teile.length - 1] || '');
  const name = m && m[1].trim() ? m[1].trim() : (teile[teile.length - 1] || '');
  const stufe = m ? +m[2] : 0;
  if (typeof istChronikMerkmal === 'function' && istChronikMerkmal(merkmal)) return {art: 'chronik', gruppe: 'Aus der Chronik', name: '', stufe: 0};
  if (/^talent/i.test(roh)) return {art: 'talent', gruppe: 'Talente', name: /^talent/i.test(name) ? '' : name, stufe};
  const gleich = (a) => !!a && !!name && String(a).toLowerCase() === name.toLowerCase();
  for (const k of [{charClass: c.charClass, subclass: c.subclass}, ...(c.multiclasses || [])]) {
    if (gleich(k.charClass)) return {art: 'klasse', gruppe: k.charClass, name: '', stufe};
    if (gleich(k.subclass)) return {art: 'klasse', gruppe: k.charClass, name, stufe};
  }
  // „Halbling" gehoert zum Volk „Halbling (Leichtfuß)".
  if (gleich(c.race) || (name.length > 3 && String(c.race || '').toLowerCase().startsWith(name.toLowerCase())))
    return {art: 'volk', gruppe: c.race, name: '', stufe};
  if (gleich(c.background)) return {art: 'hintergrund', gruppe: c.background, name: '', stufe};
  return {art: 'sonst', gruppe: name || 'Sonstiges', name: '', stufe};
};
// Das gemalte Bild auf der Karte (bilder/gewand/motiv-*.svg, gezeichnet von
// dev/gewand-motive.py): bei Zaubern die Schule, bei Merkmalen das, worum
// es dem Namen nach geht — sonst seine Herkunft.
const zauberMotiv = (schule) => ({'Beschwörung': 'beschwoerung', 'Verwandlung': 'verwandlung', 'Illusion': 'illusion',
  'Hervorrufung': 'hervorrufung', 'Nekromantie': 'nekromantie', 'Bann': 'bann', 'Bannzauber': 'bann',
  'Erkenntnis': 'erkenntnis', 'Verzauberung': 'verzauberung'})[schule] || 'hervorrufung';
const MERKMAL_MOTIVE = [
  ['stiefel', /beweg|schritt|flink|sprint|schnell|wander|landstreicher|kletter|hinterhältige flucht|raffinierte aktion/i],
  ['erkenntnis', /sicht|sinne|wahrnehm|gespür|aufmerksam|wachsam|beobacht/i],
  ['verzauberung', /heil|zweiter wind|handauflegen|lebenskraft|inspiration/i],
  ['bann', /verteidigung|rüstung|schutz|schild|abwehr|widerstand|zäh|resistenz|ausweichen|unverwüst|entrinnen/i],
  ['nekromantie', /untot|tod\b|todes|vertreiben/i],
  ['verwandlung', /gestalt|tiergestalt|verwandl/i],
  ['beschwoerung', /zauber|magie|arkan|zirkel/i],
];
const merkmalMotiv = (held, merkmal) => {
  const treffer = MERKMAL_MOTIVE.find(([, muster]) => muster.test(String((merkmal && merkmal.name) || '')));
  return treffer ? treffer[0] : merkmalHerkunft(held, merkmal).art;
};
// Farben aus Daten — Zustand, Seltenheit, Münze — sind Pastell fuer dunklen
// Grund. Im Buch steht dieselbe Farbe als Tinte da: so weit abgedunkelt,
// bis sie auf Pergament 5,2:1 erreicht. Feste Farben im CSS: --f-….
const tinteDunkel = (hex) => {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return hex;
  let f = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
  const hell = (v) => v.map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))
    .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  const papier = hell([224, 205, 162]) + 0.05;
  while (papier / (hell(f) + 0.05) < 5.2) f = f.map(x => x * 0.97);
  return '#' + f.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
};
const tinte = (hex) => typeof window !== 'undefined' && window.HB_BUCH ? tinteDunkel(hex) : hex;
const merkmalGruppen = (held) => {
  const gruppen = [];
  ((held && held.features) || []).forEach(f => {
    const h = merkmalHerkunft(held, f);
    let g = gruppen.find(x => x.gruppe === h.gruppe);
    if (!g) { g = {gruppe: h.gruppe, art: h.art, liste: []}; gruppen.push(g); }
    g.liste.push({merkmal: f, name: h.name, stufe: h.stufe});
  });
  gruppen.forEach(g => g.liste.sort((a, b) => a.stufe - b.stufe
    || String(a.merkmal.name || '').localeCompare(String(b.merkmal.name || ''), 'de')));
  return gruppen.sort((a, b) => MERKMAL_GRUPPEN.indexOf(a.art) - MERKMAL_GRUPPEN.indexOf(b.art)
    || a.gruppe.localeCompare(b.gruppe, 'de'));
};
