// Heldenbuch — der Kampf.
//
// Die Initiativliste aus Gegnern einer Begegnung und den Helden des
// offenen Abenteuers. Anders als im alten Kampftracker uebersteht sie ein
// Neuladen: der Stand liegt im Geraet, nicht nur im Arbeitsspeicher.
//
// Aufbau und Bedienung folgen dem alten Tracker, weil er sich am Tisch
// bewaehrt hat: Helden und Gegnersammlung links, Initiativkarten rechts,
// je Karte ein Notizfeld und ein Tastenblock mit den kleinen Schritten
// direkt und den grossen im Fenster.
//
// Der wichtige Unterschied zum alten: die Trefferpunkte der Helden liegen
// nicht im Kampf, sondern im Bogen. Was hier eingetragen wird, steht dort
// sofort — es gibt kein Uebertragen am Ende und damit auch keinen Kampf,
// der mit einem Klick daneben verlorengeht.

const w20 = () => Math.floor(Math.random()*20) + 1;

// "11d8+33" auswuerfeln. Ohne brauchbare Angabe bleibt es beim Mittelwert
// aus der Vorlage — besser eine Zahl als keine.
const wuerfelTP = (vorlage) => {
  const m = String(vorlage.hpDice||'').match(/(\d+)\s*[dw]\s*(\d+)\s*(?:\+\s*(\d+))?/i);
  if (!m) return +vorlage.hpMax || 1;
  const [, anzahl, seiten, bonus] = m.map(Number);
  let summe = bonus || 0;
  for (let i = 0; i < anzahl; i++) summe += Math.floor(Math.random()*seiten) + 1;
  return Math.max(1, summe);
};

// Ein Gegner aus seiner Vorlage. Steht hier einzeln, weil ihn auch die
// Gegnerliste in der Seitenspalte braucht — dort kommt einer nach dem
// anderen dazu, mitten im laufenden Kampf.
const gegnerAusVorlage = (vorlage, name) => {
  const tp = wuerfelTP(vorlage);
  return {
    id: vorlage.id + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,6),
    art: 'gegner', vorlageId: vorlage.id,
    name: name || vorlage.name,
    ac: +vorlage.ac || 10, hpMax: tp, hp: tp, tempHp: 0,
    ini: w20() + mod(+vorlage.dex || 10), dex: +vorlage.dex || 10,
    zustaende: [], erschoepfung: 0, notiz: '', bild: vorlage.image || null,
  };
};

// Ein NSC in den Kampf. Er ist ein Bogen wie ein Held — deshalb art
// 'held': Trefferpunkte stehen im Bogen, Todesrettungswuerfe gelten, und
// was hier eingetragen wird, steht dort. Das Lager sagt nur, auf welcher
// Seite er steht: der Begleiter kaempft mit, der Widersacher dagegen.
const nscImKampf = (c) => ({
  id: 'held-' + c.id, art: 'held', charId: c.id,
  lager: nscHaltung(c) === 'feindlich' ? 'feind' : 'verbuendet',
  ini: null, zustaende: [], erschoepfung: 0, notiz: '', vorteil: false, nachteil: false,
});

// Ein Nothelfer: der Waechter, der im Abenteuerbuch mit einem Satz
// abgehandelt ist, oder der Wolf, den sich jemand gerade ausgedacht hat.
// Drei Angaben genuegen — alles Weitere steht im Kopf der Spielleitung
// und braucht keinen Eintrag in der Sammlung.
const nothelferAnlegen = (name, tp, ac) => {
  const hp = Math.max(1, Math.round(+tp || 1));
  return {
    id: 'not-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,6),
    art: 'gegner', vorlageId: null, nothelfer: true,
    name: (name || '').trim() || 'Gegner',
    ac: Math.max(1, Math.round(+ac || 10)),
    hpMax: hp, hp, tempHp: 0,
    ini: w20(), dex: 10,
    zustaende: [], erschoepfung: 0, notiz: '', bild: null,
  };
};

// Die Gegner einer Begegnung, ausgewuerfelt und durchnummeriert. Steht
// einzeln, weil eine Begegnung auch in einen schon laufenden Kampf
// nachgeladen werden kann.
const gegnerAusBegegnung = (begegnung, enemies) => {
  const teilnehmer = [];
  ((begegnung && begegnung.enemies) || []).forEach(({enemyId, count, name}) => {
    const vorlage = enemies.find(e => e.id === enemyId);
    if (!vorlage) return;                       // geloescht — still ueberspringen
    const anzahl = Math.max(1, +count || 1);
    for (let i = 0; i < anzahl; i++) {
      teilnehmer.push(gegnerAusVorlage(vorlage,
        anzahl > 1 ? (name || vorlage.name) + ' ' + (i+1) : (name || vorlage.name)));
    }
  });
  return teilnehmer;
};

// ── Kampf aufstellen ─────────────────────────────────────────────
// Aufgestellt wird zuerst nur: die Helden stehen da, Gegner kommen dazu,
// Initiativen werden angesagt. Das ist die Vorbereitung — die Runde
// laeuft noch nicht, und das Protokoll bleibt leer, bis jemand "Kampf
// starten" drueckt. Vorher ist noch nichts geschehen, was der Rede wert
// waere, und ein Kampf, der schon in Runde 1 steht, waehrend die Gruppe
// noch ueberlegt, macht die Runden falsch.
const kampfAufstellen = (begegnung, enemies, helden, setDefs) => {
  const teilnehmer = gegnerAusBegegnung(begegnung, enemies);

  // Vom Helden bleibt im Kampf nur, was zum Kampf gehoert: Initiative,
  // Zustaende, Erschoepfung. Trefferpunkte und Notiz stehen ausserhalb —
  // die einen im Bogen, die andere in der DM-Bibliothek.
  helden.forEach(h => {
    teilnehmer.push({
      id: 'held-' + h.id, art: 'held', charId: h.id,
      // Die Initiative der Helden wuerfeln die Spieler selbst — hier bleibt
      // das Feld leer, bis jemand die Zahl ansagt.
      ini: null, zustaende: [], erschoepfung: 0,
      vorteil: false, nachteil: false,
    });
  });

  return {
    aktiv: true, phase: 'vorbereitung',
    name: begegnung.name || 'Kampf', runde: 1, zug: 0, zwischen: null,
    teilnehmer: sortiereNachIni(teilnehmer),
    log: [],
  };
};

// Ein Kampf aus einer aelteren Fassung kennt keine Phase. Der lief, als
// er gespeichert wurde, und wird nicht nachtraeglich in die Vorbereitung
// zurueckgeschoben — mitten im Kampf neu zu laden ist genau der Fall,
// fuer den der Stand ueberhaupt im Geraet liegt.
const inVorbereitung = (k) => !!k && k.phase === 'vorbereitung';

// Ohne Initiative ganz nach unten: solange die Spieler ihre Zahl nicht
// angesagt haben, steht die Reihenfolge noch nicht fest.
const sortiereNachIni = (liste) => [...liste].sort((a,b) => {
  const av = a.ini === null ? -999 : a.ini, bv = b.ini === null ? -999 : b.ini;
  return bv - av || mod(b.dex||10) - mod(a.dex||10) || (a.name||'').localeCompare(b.name||'','de');
});

// ── Das Protokoll ────────────────────────────────────────────────
// Es liegt im Kampf selbst und endet mit ihm — wie die Initiative. Kein
// Server, keine Tabelle: was hier steht, ist die Mitschrift dieses einen
// Abends und gehoert niemand anderem.
//
// Gespeichert wird, was passiert ist, nicht der fertige Satz. Erst beim
// Anzeigen wird daraus Text — und nur so laesst sich derselbe Verlauf
// einmal mit und einmal ohne Trefferpunktstaende ausgeben.
//
// Was die Anwendung nicht weiss, steht auch nicht drin: wer den Schaden
// ausgeteilt hat. Sie kennt nur, wer ihn bekommt und wer gerade am Zug
// ist. Die Verbindung stellt der Leser her, so wie am Tisch auch.
// Aktion, Bonusaktion, Reaktion. Ein Zug ist selten eine Sache — und
// wer drei Ansagen bekommt, muss sehen koennen, was wovon ist.
const ANSAGE_TYPEN = [
  {k: 'aktion',   l: 'Aktion',      kurz: 'A'},
  {k: 'bonus',    l: 'Bonusaktion', kurz: 'B'},
  {k: 'reaktion', l: 'Reaktion',    kurz: 'R'},
];
const ansageTyp = (a) => ANSAGE_TYPEN.find(x => x.k === ((a || {}).typ || 'aktion'))
                         || ANSAGE_TYPEN[0];

const AKTION_WORT = {zauber: 'Zauber', angriff: 'Angriff',
                     gegenstand: 'Gegenstand', merkmal: 'Merkmal'};
// „+ Göttliches Niederstrecken (4. Grad) bei Treffer“ — fuer jede Liste,
// in der eine Ansage steht.
const ansageDazuText = (a) => ((a && a.dazu) || []).length
  ? '+ ' + a.dazu.map(d => d.was + (d.grad ? ' (' + d.grad + '. Grad)' : '')).join(', ') + ' bei Treffer'
  : '';

const protokollZeile = (e, mitZahlen) => {
  const stand = (mitZahlen && e.von !== undefined && e.auf !== undefined)
    ? ' · ' + e.von + ' → ' + e.auf : '';
  switch (e.art) {
    case 'start':    return '⚔ ' + e.wer + ' beginnt';
    case 'runde':    return '';                       // wird als Ueberschrift gesetzt
    case 'zug':      return '▸ ' + e.wer + ' ist am Zug';
    case 'zwischen': return '   ⚡ ' + e.wer + ' kommt dazwischen';
    case 'karte':    return '';                       // ein Block, keine Zeile
    // Steigen und Sinken. Eine Bewegung wie jede andere — nur eben die,
    // die das Raster nicht zeigen kann.
    case 'hoehe':    return '   ' + e.wer + (e.steigt ? ' steigt auf ' : ' sinkt auf ')
                            + e.auf + (e.wo ? ' über ' + e.wo : '')
                            + ' (von ' + e.von + ')';
    // Wohin jemand gezogen ist. Ohne diese Zeile stuende im Protokoll
    // nur, wer angegriffen hat, und nie, wie er dorthin kam.
    // Die Meter stehen nur dort, wo sie mitgeschrieben wurden — aeltere
    // Verlaeufe aus dem Archiv kennen sie nicht.
    case 'bewegung': return '   ' + e.wer + ' zieht ' + e.von + ' → ' + e.auf
                            + ' · ' + e.felder + (e.felder === 1 ? ' Feld' : ' Felder')
                            + (e.meter ? ' (' + e.meter + ')' : '');
    // Die drei aus dem Zugfenster. Sie stehen zwischen dem Zug und seinen
    // Folgen: erst was jemand tut, dann was daraus wird.
    case 'frei':     return '   „' + e.text + '“';
    case 'aktion':   return '   ' + (AKTION_WORT[e.modus] || 'Angriff') + ': ' + e.was
                            + (e.waffe ? ' mit ' + e.waffe : '')
                            + (e.zauber ? ' → ' + e.zauber : '')
                            + (e.grad ? ' · ' + e.grad + '. Grad' : '')
                            + (e.wurf ? ' (' + e.wurf + ')' : '');
    case 'rettung':  return '   ' + (e.was ? e.was + ' → ' : '') + e.ziel + ': Rettungswurf '
                            + (e.rw ? e.rw + ' ' : '') + (e.bestanden ? 'bestanden' : 'misslungen')
                            + (e.wurf !== '' && e.wurf != null && e.sg
                               ? ' (' + e.wurf + ' gegen SG ' + e.sg + ')' : '');
    case 'platz':    return '   Zauberplatz ' + e.grad + '. Grad abgehakt';
    // Was bei einem Treffer dazukam — Niederstrecken, Hinterhältiger Angriff.
    case 'dazu':     return '   + ' + e.was + (e.grad ? ' · ' + e.grad + '. Grad' : '')
                            + (e.wurf ? ' (' + e.wurf + ')' : '') + ' — bei Treffer';
    // Was ein Merkmal kostet: Kanalisieren, Ki, Kampfrausch.
    case 'ressource': return '   ' + e.was + (e.leer ? ': nichts mehr übrig'
                            : ' −' + (e.kosten || 1) + ' · noch ' + e.rest);
    // Die Erinnerung, die am Tisch am haeufigsten fehlt. Sie sagt nicht,
    // wie es ausging — gewuerfelt wird mit der Hand.
    case 'konz':     return '   ⚡ ' + e.wer + ' hält „' + e.was + '“ — '
                            + 'Konstitutions-Rettungswurf gegen SG ' + e.sg;
    case 'konzAus':  return '   ⚡ ' + e.wer + ': „' + e.was + '“ endet';
    // Tiergestalt, Verwandlung: wer zu was wird, und wann es endet.
    case 'gestalt':  return '   🐺 ' + e.wer + ' verwandelt sich: ' + e.was
                            + (mitZahlen ? ' (TP ' + e.tp + ', RK ' + e.rk + ')' : '');
    case 'gestaltEnde': return '   🐺 ' + e.wer + ': ' + e.was + ' endet — wieder in eigener Gestalt'
                            + (e.ueber ? (mitZahlen ? ', ' + e.ueber + ' Schaden gehen weiter' : '') : '');
    case 'konzAn':   return '   ⚡ ' + e.wer + ' hält jetzt „' + e.was + '“';
    // Ein Trank ist nach dem Zug leer. Was noch da ist, steht dabei —
    // sonst muesste man dafuer in den Bogen schauen.
    case 'verbrauch': return '   ' + e.was + (e.ladung ? ': eine Ladung verbraucht' : ' verbraucht')
                            + (e.rest === undefined || e.rest === null ? '' : ' · noch ' + e.rest);
    case 'wurf':     return '   ' + (e.was ? e.was + ' → ' : '') + e.ziel + ': '
                            + (e.treffer ? 'Treffer' : 'daneben')
                            + (e.wurf !== '' && e.wurf != null ? ' (' + e.wurf + ' gegen RK ' + e.ac + ')' : '');
    // Die Teile stehen da, sobald es mehr als einen gibt oder einer
    // gemindert ist: „31 Schaden (7 Wucht + 2 Schall ½ + 22 Gleißend)“.
    case 'schaden':  return '   ' + e.wer + ' nimmt ' + e.wert + ' Schaden'
                            + (e.teile && (e.teile.length > 1 || e.teile.some(x => x.mind))
                               ? ' (' + e.teile.map(x => x.wert + (x.art ? ' ' + x.art : '')
                                   + (x.mind === 'res' ? ' ½' : x.mind === 'verw' ? ' ×2'
                                      : x.mind === 'immun' ? ' immun' : '')).join(' + ') + ')'
                               : '') + stand
                            + (e.minderung === 'res' ? ' — Resistenz' : '');
    case 'immun':    return '   ' + e.wer + ' ist immun' + (e.was ? ' gegen ' + e.was : '');
    case 'heilung':  return '   ' + e.wer + ' wird um ' + e.wert + ' geheilt' + stand;
    case 'temp':     return '   ' + e.wer + ': ' + (e.wert >= 0 ? '+' : '') + e.wert + ' temporäre Trefferpunkte';
    case 'maxtemp':  return '   ' + e.wer + ': ' + (e.wert >= 0 ? '+' : '') + e.wert + ' temporäres Maximum';
    case 'maxhp':    return '   ' + e.wer + ': Maximum ' + (e.wert >= 0 ? '+' : '') + e.wert;
    case 'nieder':   return '   ' + e.wer + ' ist kampfunfähig';
    case 'auf':      return '   ' + e.wer + ' ist wieder auf den Beinen' + (mitZahlen ? ' · ' + e.auf : '');
    case 'zustand':  return '   ' + e.wer + (e.an ? ' ist ' : ' ist nicht mehr ') + e.was;
    case 'marke':    return '   ' + e.wer + (e.an ? ' hat ' + e.was
                                                    : ' hat keinen ' + e.was + ' mehr');
    case 'ersch':    return '   ' + e.wer + ': Erschöpfung ' + e.wert;
    case 'todes':    return '   ' + e.wer + ': Todesrettungswürfe ' + e.erfolge + '✓ ' + e.fehler + '✗'
                            + (e.lage === 'stabil' ? ' — stabilisiert' : e.lage === 'tot' ? ' — tot' : '');
    case 'dazu':     return '   + ' + e.wer + (mitZahlen && e.hp !== undefined ? ' (' + e.hp + ' TP, RK ' + e.ac + ')' : '');
    case 'weg':      return '   − ' + e.wer + ' verlässt den Kampf';
    case 'rueck':    return '   ↶ Zurückgenommen: ' + e.was;
    case 'wirkungAn':  return '   ⏳ ' + e.was + ' wirkt'
                            + (e.runden ? ' · ' + e.runden + (e.runden === 1 ? ' Runde' : ' Runden') : '')
                            + ((e.ziele || []).length ? ' auf ' + e.ziele.join(', ') : '');
    case 'wirkungAus': return '   ⏳ ' + e.was + ' endet' + (e.wer ? ' (' + e.wer + ')' : '');
    default:         return '   ' + (e.wer || '');
  }
};

// Haengt eine Kartenaufnahme an den Verlauf. Nur wenn es eine Karte
// gibt, und nur wenn sich seit der letzten etwas geruehrt hat.
const logMitAufnahme = (log, auf, runde) => {
  if (!auf) return log || [];
  const alt = [...(log || [])].reverse().find(e => e.art === 'karte');
  if (alt && karteAufnahmeGleich(alt, auf)) return log || [];
  return [...(log || []), {art: 'karte', r: runde, ...auf}];
};

// Der ganze Verlauf als Text, wie er in die Zwischenablage geht.
//
// Die Karte kommt als Block dazwischen, nicht als Zeile: am Ende jeder
// Runde steht, wie das Feld danach aussah. Wer den Verlauf einer KI
// hinlegt, gibt ihr damit auch die Stellung — und ohne die ist „zieht
// nach E4" nur eine Vokabel.
const protokollText = (kampf, mitZahlen, zeit, mitKarte, jetzt) => {
  const zeilen = [];
  zeilen.push('⚔ ' + (kampf.name || 'Kampf'));
  zeilen.push(new Date(zeit || Date.now()).toLocaleString('de-DE'));
  zeilen.push('');
  let runde = null;
  (kampf.log || []).forEach(e => {
    if (e.art === 'karte') {
      if (mitKarte && e.karte) zeilen.push('',
        '── Ende der Runde ' + e.r + ' ───────────────',
        '', karteText(e.karte, e.liste || [], {mitZahlen}));
      return;
    }
    if (e.r !== runde) {
      runde = e.r;
      if (zeilen.length > 3) zeilen.push('');
      zeilen.push('── Runde ' + runde + ' ──────────────────────');
    }
    const z = protokollZeile(e, mitZahlen);
    if (z) zeilen.push(z);
  });
  if ((kampf.log || []).length === 0) zeilen.push('(noch nichts geschehen)');
  // Der laufende Kampf steht mitten in einer Runde — die letzte Aufnahme
  // ist von deren Anfang. Wie es jetzt aussieht, steht deshalb zum
  // Schluss noch einmal da. Es sei denn, es steht schon da: hat sich
  // seit der letzten Aufnahme nichts geruehrt, waere es dieselbe Karte
  // zweimal untereinander.
  const letzte = [...(kampf.log || [])].reverse().find(e => e.art === 'karte');
  if (mitKarte && jetzt && !(letzte && karteAufnahmeGleich(letzte, jetzt)))
    zeilen.push('', '── Jetzt ─────────────────────────────',
      '', karteText(jetzt.karte, jetzt.liste, {mitZahlen}));
  return zeilen.join('\n');
};

// Derselbe Verlauf auf dem Schirm. Steht einzeln, weil ihn zwei
// Stellen zeichnen: der laufende Kampf und jeder alte aus dem Archiv.
const ProtokollZeilen = ({ log, mitZahlen, mitKarte }) => {
  const zeilen = [];
  let runde = null;
  (log || []).forEach((e, i) => {
    // Auf dem Schirm steht das Raster, in der Kopie der ganze Block mit
    // Figurentafel und Entfernungen. Sechs Runden mal vier Absaetze
    // waeren hier nicht mehr zu ueberblicken; im Text stoert es nicht.
    if (e.art === 'karte') {
      if (mitKarte && e.karte) zeilen.push(
        <div className="pr-karte" key={'k'+i}>
          <div className="pr-karte-kopf">🗺 Ende der Runde {e.r}</div>
          <pre>{karteZeilen(e.karte, null).join('\n')}</pre>
        </div>);
      return;
    }
    if (e.r !== runde) {
      runde = e.r;
      zeilen.push(<div className="pr-runde" key={'r'+i}>── Runde {runde} ──</div>);
    }
    const z = protokollZeile(e, mitZahlen);
    if (z) zeilen.push(
      <div className={'pr-zeile' + (e.art === 'zug' ? ' zug' : '')
                      + (e.art === 'nieder' || (e.art === 'todes' && e.lage === 'tot') ? ' schwer' : '')}
        key={i}>{z}</div>);
  });
  return zeilen;
};

// In die Zwischenablage.
//
// Hier stand bis v5.3 ein Fehler, der nicht auffiel, weil er sich als
// Erfolg ausgab: der alte Weg — `document.execCommand('copy')` — gibt
// zurueck, ob er etwas ausgerichtet hat, und genau das wurde nicht
// angesehen. Die Funktion meldete „ja, kopiert", auch wenn nichts in der
// Zwischenablage lag. Wer dann einfuegte, bekam, was vorher darin stand.
//
// Der neue Weg scheitert oefter, als man denkt: ohne HTTPS gibt es ihn
// gar nicht, und sobald das Fenster den Fokus verloren hat — ein Klick
// daneben, ein zweites Fenster —, weist ihn der Browser ab.
//
// Steht der Text ohnehin sichtbar in einem Feld, wird dieses uebergeben.
// Aus einem unsichtbaren Feld zu kopieren mag nicht jeder Browser, und
// scheitert auch der zweite Weg, bleibt der Text wenigstens markiert
// stehen: dann tut es die Tastatur.
const inZwischenablage = async (text, feld) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {}
  try {
    const eigen = !feld;
    const f = feld || document.createElement('textarea');
    if (eigen) {
      f.value = text;
      f.style.position = 'fixed'; f.style.top = '0'; f.style.left = '0';
      f.style.width = '2px'; f.style.height = '2px';
      f.style.padding = '0'; f.style.border = 'none'; f.style.opacity = '0';
      document.body.appendChild(f);
    }
    f.focus();
    f.select();
    if (f.setSelectionRange) f.setSelectionRange(0, (f.value || '').length);
    const gut = document.execCommand('copy');
    if (eigen) document.body.removeChild(f);
    return !!gut;
  } catch (e) { return false; }
};

// ── Das Gesamtprotokoll ──────────────────────────────────────────
// Jeder beendete Kampf wandert hierher: Name, Zeit, Verlauf. Es liegt
// wie der laufende Kampf im Geraet der Spielleitung — es ist ihre
// Mitschrift, nicht Teil der Boegen, und hat auf dem Server nichts
// verloren. Der aelteste faellt heraus, wenn es zu viele werden; sechzig
// Kaempfe sind ein gutes halbes Jahr Spielabende.
const ARCHIV_SCHLUESSEL = 'hb_kampf_archiv';
const ARCHIV_MAX = 60;

const archivLesen = () => {
  try {
    const a = JSON.parse(localStorage.getItem(ARCHIV_SCHLUESSEL) || '[]');
    // Der juengste zuerst — auch wenn zwischendurch die Uhr des Geraets
    // verstellt wurde und die Reihenfolge im Speicher nicht mehr stimmt.
    return Array.isArray(a) ? [...a].sort((x, y) => (y.zeit || 0) - (x.zeit || 0)) : [];
  } catch { return []; }
};
const archivLegen = (eintrag) => {
  const liste = [eintrag, ...archivLesen()].slice(0, ARCHIV_MAX);
  try { localStorage.setItem(ARCHIV_SCHLUESSEL, JSON.stringify(liste)); } catch {}
  return liste;
};

// Der Tag als Schluessel, in der Zeit des Geraets: ein Kampf um halb eins
// nachts gehoert zu dem Abend, an dem er stattfand, nicht zum Datum in
// London.
const tagVon = (zeit) => {
  const d = new Date(zeit);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0')
                         + '-' + String(d.getDate()).padStart(2,'0');
};
const tagName = (tag) => {
  if (tag === tagVon(Date.now()))                 return 'Heute';
  if (tag === tagVon(Date.now() - 86400000))      return 'Gestern';
  const [j, m, t] = tag.split('-').map(Number);
  return new Date(j, m-1, t).toLocaleDateString('de-DE',
    {weekday: 'short', day: '2-digit', month: '2-digit'});
};
const uhrzeitVon = (zeit) => new Date(zeit)
  .toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'});

const KampfArchiv = ({ mitZahlen, mitKarte }) => {
  const [liste] = React.useState(archivLesen);
  const tage = [...new Set(liste.map(e => tagVon(e.zeit)))];
  const [tag, setTag] = React.useState(tage[0] || '');
  const [offen, setOffen] = React.useState(liste.length ? liste[0].id : null);
  const [kopiert, setKopiert] = React.useState(null);

  if (!liste.length) return (
    <div className="kampf-protokoll-text">
      <i>Noch kein beendeter Kampf. Was du beendest, findest du hier wieder.</i>
    </div>
  );

  const desTages = liste.filter(e => tagVon(e.zeit) === tag);
  // Auch das Scheitern wird gemeldet. Vorher stand hier ein stilles
  // „return" — und wer nichts sieht, drueckt noch einmal.
  const kopieren = async (e) => {
    const gut = await inZwischenablage(protokollText(e, mitZahlen, e.zeit, mitKarte));
    setKopiert({id: e.id, gut});
    setTimeout(() => setKopiert(null), 4000);
  };

  return (
    <div className="kampf-archiv">
      <div className="kampf-archiv-tage">
        {tage.map(t => (
          <button key={t} type="button"
            className={'kampf-archiv-tag' + (t === tag ? ' an' : '')}
            onClick={()=>{ setTag(t); setOffen(null); }}>
            {tagName(t)}<i>{liste.filter(e => tagVon(e.zeit) === t).length}</i>
          </button>
        ))}
      </div>
      <div className="kampf-archiv-liste">
        {desTages.map(e => (
          <div className="kampf-archiv-kampf" key={e.id}>
            <button type="button" className="kampf-archiv-kopf"
              onClick={()=>setOffen(o => o === e.id ? null : e.id)}>
              <span className="ka-pfeil">{offen === e.id ? '▾' : '▸'}</span>
              <span className="ka-zeit">{uhrzeitVon(e.zeit)}</span>
              <b className="ka-name">{e.name}</b>
              <i className="ka-info">
                {e.runden} {e.runden === 1 ? 'Runde' : 'Runden'} · {(e.log || []).length} Einträge
                {e.abenteuer ? ' · ' + e.abenteuer : ''}
              </i>
            </button>
            {offen === e.id && (
              <>
                <div className="kampf-protokoll-text">
                  <ProtokollZeilen log={e.log} mitZahlen={mitZahlen} mitKarte={mitKarte} />
                </div>
                <div className="kampf-archiv-fuss">
                  <button className="btn-icon" onClick={()=>kopieren(e)}>
                    {!kopiert || kopiert.id !== e.id ? '📋 Kopieren'
                      : kopiert.gut ? '✓ Kopiert' : '✕ Ging nicht'}
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Todesrettungswuerfe ──────────────────────────────────────────
// Bei 0 Trefferpunkten wird gewuerfelt: drei Erfolge stabilisieren, drei
// Fehlschlaege toeten. Die Punkte stehen im Bogen, nicht im Kampf — wer
// draussen vor der Tuer verblutet, tut das auch nach einem Neuladen.
const TODES_LEER = {erfolge: 0, fehler: 0};
const todesStand = (d) => {
  const s = d || TODES_LEER;
  if ((s.erfolge||0) >= 3) return 'stabil';
  if ((s.fehler||0)  >= 3) return 'tot';
  return 'offen';
};

const TodesWuerfe = ({ stand, onSetzen }) => {
  const s = stand || TODES_LEER;
  const lage = todesStand(s);
  const Reihe = ({ feld, wert, label, klasse }) => (
    <div className="td-reihe">
      <span className="td-label">{label}</span>
      {[1,2,3].map(i => (
        <button key={i} type="button"
          className={'td-pip ' + klasse + (wert >= i ? ' an' : '')}
          aria-label={label + ' ' + i} aria-pressed={wert >= i}
          onClick={()=>onSetzen({...s, [feld]: wert === i ? i-1 : i})}>
          {wert >= i ? (klasse === 'gut' ? '✓' : '✕') : '○'}
        </button>
      ))}
    </div>
  );
  return (
    <div className={'kampf-todes' + (lage !== 'offen' ? ' ' + lage : '')}>
      <div className="td-titel">
        {lage === 'stabil' ? '☘ Stabilisiert' : lage === 'tot' ? '☠ Tot' : '☠ Todesrettungswürfe'}
      </div>
      <Reihe feld="erfolge" wert={s.erfolge||0} label="Erfolg"  klasse="gut" />
      <Reihe feld="fehler"  wert={s.fehler ||0} label="Fehler"  klasse="schlecht" />
      <button type="button" className="td-reset" onClick={()=>onSetzen({erfolge:0, fehler:0})}>↺ Zurücksetzen</button>
    </div>
  );
};

// ── Zahlenfenster ────────────────────────────────────────────────
// Die kleinen Schritte liegen auf der Karte, alles Groessere hier: sechs
// Sprungtasten in beide Richtungen und ein Feld fuer die krumme Zahl.
// Zwei Richtungen auch beim Schaden — man vertippt sich, und dann will man
// zurueck, ohne den Kopf zu verdrehen.
const WERT_MODI = {
  schaden:  {titel: 'Schaden',  vorzeichen: -1, farbe: 'dmg',  beides: true},
  heilung:  {titel: 'Heilung',  vorzeichen: +1, farbe: 'heal', beides: true},
  temp:     {titel: 'Temp HP',  vorzeichen: +1, farbe: 'temp', beides: false},
  maxtemp:  {titel: 'Temp. max. TP', vorzeichen: +1, farbe: 'max', beides: false},
  maxhp:    {titel: 'Max. TP',  vorzeichen: +1, farbe: 'max', beides: false},
};
const SPRUENGE = [1, 2, 5, 10, 20, 50];

const WertDialog = ({ modus, name, start, onAnwenden, onAbbrechen }) => {
  const cfg = WERT_MODI[modus] || WERT_MODI.schaden;
  const [wert, setWert] = React.useState(+start || 0);
  const stufe = (n) => setWert(w => w + n);

  return (
    <Fenster onClick={onAbbrechen}>
      <div className={'wert-fenster ' + cfg.farbe} onClick={e=>e.stopPropagation()}>
        <div className="wert-titel">{cfg.titel} — {name}</div>
        <div className="wert-strich" />

        <div className="wert-label">{cfg.titel} {cfg.vorzeichen < 0 ? '−' : '+'}</div>
        <div className="wert-reihe">
          {SPRUENGE.map(n => (
            <button key={n} type="button"
              className={'wert-sprung ' + (cfg.vorzeichen < 0 ? 'minus' : 'plus')}
              onClick={()=>stufe(n)}>{(cfg.vorzeichen < 0 ? '−' : '+') + n}</button>
          ))}
        </div>

        {cfg.beides && (
          <>
            <div className="wert-label mitte">{cfg.vorzeichen < 0 ? '+' : '−'}</div>
            <div className="wert-reihe">
              {SPRUENGE.map(n => (
                <button key={n} type="button"
                  className={'wert-sprung ' + (cfg.vorzeichen < 0 ? 'plus' : 'minus')}
                  onClick={()=>stufe(-n)}>{(cfg.vorzeichen < 0 ? '+' : '−') + n}</button>
              ))}
            </div>
          </>
        )}

        <div className="wert-stepper">
          <button type="button" onClick={()=>stufe(-1)} aria-label="Eins weniger">−</button>
          {/* "sofort", weil an der Zahl mehr haengt als das Feld: die
              Schaltflaeche "Anwenden" ist ausgegraut, solange nichts
              dasteht — und eine ausgegraute Schaltflaeche nimmt keinen
              Klick an. Ohne das blieb sie grau, obwohl die 7 im Feld stand.
              Die leere 0 wird ausserdem gar nicht erst angezeigt: man
              tippt in ein leeres Feld, statt eine Null zu ueberschreiben.
              Enter liest die Zahl trotzdem aus dem Feld — der Zustand
              hinkt beim allerersten Tastendruck noch ein Bild hinterher. */}
          <ZahlFeld wert={wert || ''} sofort aria-label={cfg.titel} leerWert={0} onWert={setWert}
            onKeyDown={e=>{
              if (e.key !== 'Enter') return;
              const n = Number(e.currentTarget.value);
              if (n) onAnwenden(Math.abs(n) * (n < 0 ? -1 : 1));
            }} />
          <button type="button" onClick={()=>stufe(1)} aria-label="Eins mehr">+</button>
          <button type="button" className="wert-reset" onClick={()=>setWert(0)} aria-label="Zurücksetzen">↺</button>
        </div>

        <div className="wert-aktionen">
          <button className="wert-ok" disabled={!wert} onClick={()=>onAnwenden(wert)}>Anwenden</button>
          <button className="wert-ab" onClick={onAbbrechen}>Abbrechen</button>
        </div>
      </div>
    </Fenster>
  );
};

// ── Was jemand tut und womit ─────────────────────────────────────
// Dieselbe Auswahl brauchen zwei Fenster: das der Spielleitung, die
// gleich die Wirkung eintraegt, und das des Spielers, der nur ansagt.
// Sie steht deshalb einmal hier und nicht zweimal.
//
// Sie liest ausschliesslich aus dem Bogen dessen, der handelt — seine
// Waffen, seine Zauber, seine Zauberplaetze. Da gibt es nichts zu
// verbergen: das ist sein Zeug. Ueber Wirkung entscheidet sie nichts.
const sortierteSprueche = (held) => [...((held && held.spells) || [])]
  .sort((a, b) => (a.level||0) - (b.level||0) || (a.name||'').localeCompare(b.name||'', 'de'));

// Was im Inventar als „im Kampf zu verwenden“ gekennzeichnet ist und
// wovon noch etwas da ist — Traenke, Schriftrollen, Öle. Ein Gegenstand
// bei null steht nicht mehr zur Wahl; er bleibt aber im Bogen, denn
// nachgefuellt wird ausserhalb des Kampfes.
const kampfGegenstaende = (held) => ((held && held.inventory) || [])
  .filter(i => i && i.kampf && gegenstandVorrat(i) > 0)
  .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));

// Die Waffen wie im Reiter Aktionen: was angelegt ist, vorn.
const kampfWaffen = (held) => [...((held && held.weapons) || [])]
  .sort((a, b) => (waffeAngelegt(held, b) - waffeAngelegt(held, a))
                  || (a.name || '').localeCompare(b.name || '', 'de'));

// Merkmale werden nicht gekennzeichnet: welches im Kampf taugt, weiss der
// Spieler besser als der Bogen. Sortiert wie im Charakterbogen, und ab
// sechs Eintraegen steht ohnehin ein Suchfeld darueber.
const kampfMerkmale = (held) => [...((held && held.features) || [])]
  .sort((a, b) => (a.source || '').localeCompare(b.source || '', 'de')
                  || (a.name || '').localeCompare(b.name || '', 'de'));

// Der Zauber, den ein Merkmal ausloest — aus dem Zauberbuch des Helden,
// ueber den Namen. Heisst der Zauber inzwischen anders, loest es eben
// keinen mehr aus; das Merkmal bleibt trotzdem waehlbar.
const merkmalZauber = (held, merkmal) => (merkmal && merkmal.zauber)
  ? (((held && held.spells) || []).find(z => z.name === merkmal.zauber) || null) : null;
// Die Ressource, die ein Merkmal verbraucht: merkmalRessource in js/util.js.

const aktionsQuelle = (held, art) => art === 'zauber' ? sortierteSprueche(held)
  : art === 'angriff'    ? kampfWaffen(held)
  : art === 'gegenstand' ? kampfGegenstaende(held)
  : art === 'merkmal'    ? kampfMerkmale(held) : [];

// Was jede Art in der Auswahl von sich zeigt. Steht beisammen, damit die
// Liste nicht aus vier verschachtelten Fragezeichen besteht.
const ART_ANSICHT = {
  angriff: {sym: '⚔', label: 'Womit — aus dem Bogen', suche: 'Waffe suchen',
            leer: 'Keine Waffen im Bogen.'},
  zauber:  {sym: '✨', label: 'Welcher Zauber — aus dem Zauberbuch',
            suche: 'Zauber suchen', leer: 'Keine Zauber im Bogen.'},
  gegenstand: {sym: '🧪', label: 'Was — aus dem Inventar',
               suche: 'Gegenstand suchen',
               leer: 'Nichts im Inventar ist für den Kampf gekennzeichnet.'},
  merkmal: {sym: '⭐', label: 'Welches Merkmal', suche: 'Merkmal suchen',
            leer: 'Keine Merkmale im Bogen.'},
};

// Aus der Wahl {art, i, grad} alles ableiten, was beide Fenster
// brauchen. Steht hier, damit die Ableitung nicht in jedem Fenster
// wieder anders aussieht.
const aktionsStand = (held, wahl) => {
  const quelle = aktionsQuelle(held, wahl.art);
  const gegenstand = (wahl.i === null || wahl.i === undefined) ? null : (quelle[wahl.i] || null);
  const grundGrad = gegenstand ? (+gegenstand.level || 0) : 0;
  // Nicht nur der Zauber trägt eine Wirkung. Ein Heiltrank wirft 2W4+2,
  // Alchemistenfeuer 1W4 Feuer und will einen Rettungswurf — dieselben
  // Felder, dieselbe Rechnung. Der Gradwähler bleibt beim Zauber: ein
  // Trank hat keinen Grad, und wuerfelAufGrad gibt bei Grad 0 den Würfel
  // unverändert zurück.
  // Ein Merkmal wirkt wie der Zauber, den es ausloest, oder mit eigenen
  // Feldern — ohne Grad, der Wurf bleibt, wie er dasteht.
  const mitWirkung = wahl.art === 'zauber' || wahl.art === 'gegenstand' || wahl.art === 'merkmal';
  const verknuepft = wahl.art === 'merkmal' ? merkmalZauber(held, gegenstand) : null;
  const quelleWirkung = verknuepft ? verknuepft.wirkung : (gegenstand && gegenstand.wirkung);
  const wirkung = (mitWirkung && gegenstand && hatWirkung(quelleWirkung))
    ? quelleWirkung : null;
  const grad = wahl.grad || grundGrad;
  const ohneGrad = wahl.art === 'merkmal';
  // Ein Zauber, der mit einem Waffenangriff gewirkt wird — Dröhnende
  // Klinge, Grünflammenklinge. Ob er das tut, steht im Zauber
  // (waffenangriff) und wird nicht aus dem Text geraten; welche Waffe,
  // steht in der Wahl, ueber den Namen wie das Gewaehlte selbst.
  const mitWaffe = wahl.art === 'zauber' && !!(gegenstand && gegenstand.waffenangriff);
  const waffe = mitWaffe
    ? (kampfWaffen(held).find(w => (w.name || '') === (wahl.waffe || '')) || null) : null;
  // Was bei einem Treffer dazukommt — nur an einem Angriff mit der Waffe,
  // auch dem, der zu einem Zauber gehoert. Gefunden ueber den Namen, wie
  // alles in der Wahl.
  const mitTreffer = (wahl.art === 'angriff' && !!gegenstand) || (mitWaffe && !!waffe);
  const dazu = !mitTreffer ? [] : (wahl.dazu || []).map(d => {
    const f = ((held && held.features) || []).find(x => (x.name || '') === (d && d.was) && merkmalBeiTreffer(x));
    if (!f) return null;
    const g = f.platz ? Math.max(1, Math.min(9, Math.round(+d.grad || 1))) : 0;
    return {f, was: f.name, grad: g, wurf: merkmalWurf(f, g), art: (f.wirkung || {}).schadensart || ''};
  }).filter(Boolean);
  return {quelle, gegenstand, grundGrad: ohneGrad ? 0 : grundGrad, wirkung,
          grad: ohneGrad ? 0 : grad, verknuepft, mitWaffe, waffe, mitTreffer, dazu,
          wurf: !wirkung ? '' : ohneGrad ? (wirkung.wuerfel || '')
                                         : wuerfelAufGrad(wirkung, grundGrad, grad)};
};

// Die Teile, aus denen der Schaden besteht — vorgefuellt aus dem, was
// gewaehlt ist: die Waffe, der Wurf des Zaubers oder Merkmals, und was bei
// Treffer dazukommt. Die Art steht schon da, den Wert traegt die
// Spielleitung ein. Ohne alles bleibt ein Teil ohne Namen.
const schadensVorlage = (stand, art, werte) => {
  const {gegenstand, wirkung, wurf, waffe, mitWaffe, dazu, verknuepft} = stand || {};
  const teile = [];
  const w = art === 'angriff' ? gegenstand : (mitWaffe ? waffe : null);
  if (w) teile.push({k: 'waffe', quelle: w.name || 'Waffe', art: w.damageType || '',
    wurf: (werte ? waffeWerte(w, werte).dmgStr : '') || w.damage || ''});
  if (art !== 'angriff' && wirkung && wirkung.wuerfel && wirkung.art !== 'heilung' && wirkung.art !== 'temp') {
    teile.push({k: 'wirkung', quelle: (verknuepft || gegenstand || {}).name || '',
      art: wirkung.schadensart || '', wurf: wurf || wirkung.wuerfel});
  }
  (dazu || []).forEach(d => teile.push({k: 'dazu:' + d.was,
    quelle: d.was + (d.grad ? ' · ' + d.grad + '. Grad' : ''), art: d.art, wurf: d.wurf}));
  if (!teile.length) teile.push({k: 'grund', quelle: gegenstand ? (gegenstand.name || '') : '',
    art: (wirkung && wirkung.schadensart) || (gegenstand && gegenstand.damageType) || '', wurf: wurf || ''});
  return teile;
};

// Im Zugfenster steht je Ziel nicht der Zustand danach, sondern was
// umgeschaltet wird — `ziele[id].zustand` ist die Liste der angetippten
// Chips. Daraus die Zeilen fuers Protokoll und die Handgriffe fuer den
// Kampf: an, wenn das Ziel ihn noch nicht hat, sonst aus. Wer denselben
// Chip zweimal antippt, hat nichts geaendert; das erledigt das Fenster.
//
// Dazu kommt, was die Wirkung selbst mitbringt (`auto(id)`): Person
// festhalten laehmt, wer den Rettungswurf nicht schafft. Diese Zustaende
// gehen nur an, nie aus, und wer einen davon abwaehlt, steht in `ohne`.
const zustandsWechsel = (ziele, liste, auto) => {
  const raus = [];
  Object.keys(ziele || {}).forEach(id => {
    const ziel = (liste || []).find(x => x.id === id);
    if (!ziel) return;
    const z = ziele[id] || {};
    const hat = ziel.zustaende || [];
    const vonSelbst = (auto ? auto(id) : []) || [];
    vonSelbst.filter(n => !hat.includes(n) && !(z.ohne || []).includes(n)).forEach(n =>
      raus.push({id, art: 'zustand', wer: ziel.name, was: n, an: true}));
    [...new Set(z.zustand || [])].filter(n => !vonSelbst.includes(n)).forEach(n =>
      raus.push({id, art: 'zustand', wer: ziel.name, was: n, an: !hat.includes(n)}));
  });
  return raus;
};

// Welche Zustaende die Wirkung an einem Ziel ausloest: mit Rettungswurf
// nur, wenn er misslingt; mit Angriffswurf nur bei Treffer; sonst immer.
const zustaendeVonWirkung = (wirkung, z, mitRettung, mitSchalter) => {
  const ws = (wirkung && wirkung.zustaende) || [];
  if (!ws.length || !z) return [];
  if (mitRettung) return z.bestanden ? [] : ws;
  if (mitSchalter) return z.treffer ? ws : [];
  return ws;
};

// ── Rückgängig ───────────────────────────────────────────────────
// Vor jedem Handgriff im Tracker legt er einen Schritt ab: den Kampf,
// wie er davor war, und von jedem Helden die Felder, die der Handgriff
// in den Bogen schreibt — alt und neu. Zurueckgenommen wird der letzte.
//
// Die Helden werden nicht blind zurueckgesetzt. Steht im Bogen inzwischen
// etwas anderes als das, was der Tracker hineingeschrieben hat, war das
// jemand anders — meist der Spieler selbst —, und dann wird gefragt.
const RUECK_MAX = 20;
const RUECK_FELD = {hp: 'Trefferpunkte', tempHp: 'temporäre TP', tempMaxHp: 'temporäres Maximum',
  deathSaves: 'Todesrettungswürfe', spellSlots: 'Zauberplätze', inventory: 'Inventar',
  konzentration: 'Konzentration', features: 'Merkmale', resources: 'Ressourcen',
  erschoepfung: 'Erschöpfung'};
// Was ein Handgriff an einer Kampfzeile aendert. Die Initiative gehoert
// nicht dazu: sie wird getippt, und das soll ein Rueckgaengig nicht
// nebenbei wieder wegnehmen.
const RUECK_KAMPF_FELDER = ['hp', 'hpMax', 'tempHp', 'tempMaxHp', 'zustaende', 'erschoepfung',
  'vorteil', 'nachteil', 'deathSaves', 'laufend'];

// Vergleicht ohne auf die Reihenfolge der Schluessel zu achten — was vom
// Server zurueckkommt, ist dasselbe Objekt, aber nicht zwingend gleich
// geschrieben.
const festText = (v) => JSON.stringify(v === undefined ? null : v, (k, x) =>
  (x && typeof x === 'object' && !Array.isArray(x))
    ? Object.keys(x).sort().reduce((o, kk) => { o[kk] = x[kk]; return o; }, {}) : x);

// Traegt in einen Schritt ein, was an einen Helden geht. Der alte Wert
// zaehlt nur beim ersten Mal — schreibt ein Handgriff dasselbe Feld
// zweimal, war davor trotzdem der Stand vor dem ersten.
const rueckHeldMerken = (schritt, held, patch) => {
  if (!schritt || !held) return;
  const rec = schritt.helden[held.id] || (schritt.helden[held.id] = {name: held.name || '', alt: {}, neu: {}});
  Object.keys(patch || {}).forEach(key => {
    if (!(key in rec.alt)) rec.alt[key] = held[key] === undefined ? null : held[key];
    rec.neu[key] = patch[key];
  });
};

// Welche Felder seitdem jemand anders angefasst hat.
const rueckKonflikte = (schritt, helden) => {
  const raus = [];
  Object.keys((schritt && schritt.helden) || {}).forEach(id => {
    const rec = schritt.helden[id];
    const h = (helden || []).find(x => x.id === id);
    if (!h) return;
    Object.keys(rec.neu).forEach(key => {
      if (festText(h[key]) !== festText(rec.neu[key]))
        raus.push(rec.name + ' · ' + (RUECK_FELD[key] || key));
    });
  });
  return raus;
};

// Der Kampf nach dem Zuruecknehmen. Was seitdem auf der Karte gezogen
// wurde, bleibt — das war nicht der Handgriff. Alles andere, was seitdem
// ins Protokoll kam, faellt heraus und steht als eine Zeile da, damit
// man sieht, dass etwas zurueckgenommen wurde und was.
const rueckKampf = (jetzt, schritt) => {
  const vor = schritt.kampf;
  const vorLog = vor.log || [];
  const nachher = (jetzt.log || []).slice(vorLog.length);
  const bleibt = nachher.filter(e => e.art === 'bewegung' || e.art === 'hoehe');
  const weg = nachher.filter(e => e.art !== 'bewegung' && e.art !== 'hoehe'
                                  && e.art !== 'karte' && e.art !== 'zug')
    .map(e => protokollZeile(e, false).trim()).filter(Boolean);
  let teilnehmer;
  if (schritt.ganz) {
    // Wer dazukam oder ging, kommt oder geht zurueck — mit der Reihe.
    teilnehmer = vor.teilnehmer;
  } else {
    const alt = new Map((vor.teilnehmer || []).map(t => [t.id, t]));
    teilnehmer = (jetzt.teilnehmer || []).map(t => {
      const a = alt.get(t.id);
      if (!a) return t;
      const n = {...t};
      RUECK_KAMPF_FELDER.forEach(f => { if (f in a) n[f] = a[f]; else delete n[f]; });
      return n;
    });
  }
  const dranId = ((vor.teilnehmer || [])[vor.zug] || {}).id;
  const zug = Math.max(0, teilnehmer.findIndex(t => t.id === dranId));
  const was = weg.length ? weg.join(' · ') : (schritt.was || 'letzter Handgriff');
  return {...jetzt, teilnehmer, runde: vor.runde, zug, zwischen: vor.zwischen,
    laufend: vor.laufend,
    log: inVorbereitung(vor) ? vorLog
      : [...vorLog, ...bleibt, {art: 'rueck', r: vor.runde, was}]};
};

// ── Was gerade läuft ─────────────────────────────────────────────
// Segen haelt eine Minute, Heiligtum der Daemmerung auch, ein Netz eine
// Stunde. Am Tisch vergisst man das nach der dritten Runde. Der Kampf
// fuehrt deshalb eine Liste:
//
//   kampf.laufend = [{id, vonId, von, seite, name, konz, bisRunde, zielIds, ziele}]
//
// Eine Wirkung endet zu Beginn des Zuges dessen, der sie gewirkt hat, in
// der Runde `bisRunde` — so, wie „1 Minute" im Regelwerk gemeint ist:
// zehn eigene Zuege. Ohne Zahl (`bisRunde: null`) laeuft sie, bis jemand
// sie beendet oder die Konzentration reisst.

// Die Dauer aus dem Text des Zaubers. 0 heisst: nichts, das weiterlaeuft.
// null heisst: laeuft, aber ohne Zahl — „bis sie gebannt wird".
const dauerRunden = (text) => {
  const t = String(text || '').toLowerCase().trim();
  if (!t || /sofort|unmittelbar|augenblick/.test(t)) return 0;
  const m = /(\d+)\s*(runde|minute|stunde|tag)/.exec(t);
  if (m) return +m[1] * ({runde: 1, minute: 10, stunde: 600, tag: 14400}[m[2]]);
  // „1 Aktion" steht bei manchen Vorlagen versehentlich als Dauer.
  if (/aktion|reaktion/.test(t)) return 0;
  return null;
};

// Was bei jemandem zu sehen ist: was er gewirkt hat und was auf ihm liegt.
const laufendAn = (laufend, tId, runde) => (laufend || [])
  .filter(w => w.vonId === tId || (w.zielIds || []).includes(tId))
  .map(w => ({...w, rolle: w.vonId === tId ? 'von' : 'auf',
              rest: w.bisRunde == null ? null : Math.max(0, w.bisRunde - (+runde || 0))}));

// Was noch bleibt, lesbar: zehn Runden sind zehn, aber sechshundert
// Runden sind eine Stunde, und so sagt man es auch.
const wirkungRest = (rest) => rest == null ? ''
  : rest >= 600 ? '~' + Math.round(rest / 600) + ' Std.'
  : rest >= 100 ? '~' + Math.round(rest / 10) + ' Min.'
  : String(rest);

// Zu Beginn eines Zuges: was dessen Wirkender jetzt nicht mehr haelt.
const laufendAmZugbeginn = (laufend, runde, dranId) => {
  const endet = (laufend || []).filter(w => w.vonId === dranId && w.bisRunde != null
                                            && (+runde || 0) >= w.bisRunde);
  return {endet, bleibt: (laufend || []).filter(w => !endet.includes(w))};
};

// Zeilen anhaengen, ohne auf die Phase zu schauen — der Aufrufer weiss es.
const mitLogRoh = (k, eintraege) => ({...k, log: [...(k.log || []), ...eintraege]});

// Welcher Teilnehmer einen Zug haette, wenn jetzt weitergeklickt wird —
// dieselbe Rechnung wie „Naechster" im Tracker.
const naechsterStand = (k) => {
  const n = (k.teilnehmer || []).length;
  if (!n) return {zug: 0, runde: k.runde};
  return (k.zug + 1 < n) ? {zug: k.zug + 1, runde: k.runde} : {zug: 0, runde: k.runde + 1};
};

// ── Die Karten der Auswahl ──────────────────────────────────────
// Bisher stand jede Art als dieselbe schmale Zeile da: Name, eine graue
// Unterzeile, rechts ein Würfel. Jetzt sieht eine Waffe aus wie im
// Reiter Aktionen (Bild, Angriff, Schaden), ein Zauber wie im Reiter
// Zauber (Band in der Farbe seiner Schule, Wirkzeit, Reichweite, Dauer),
// ein Gegenstand wie im Inventar (Bild, Rahmen in der Farbe der
// Seltenheit) und ein Merkmal wie im Reiter Merkmale — mit dem, was man
// dort aufklappen müsste: was es kostet und was es tut.
const ZEIT_WORT = {aktion: 'Aktion', bonus: 'Bonus', reaktion: 'Reaktion'};

// Die Punkte einer Ressource, wie im Reiter Aktionen. Ab zehn wird es
// eine Zahl — Ki auf Stufe 18 waeren sonst achtzehn Punkte.
const RessourcePunkte = ({ r, kosten }) => {
  const max = Math.max(0, +r.max || 0), frei = Math.max(0, max - (+r.used || 0));
  const farbe = r.color || 'var(--gold)';
  return (
    <span className="rp" style={{'--rp-farbe': farbe}}
      title={(r.name || 'Ressource') + ': ' + frei + ' von ' + max + ' übrig' + (kosten > 1 ? ', kostet ' + kosten : '')}>
      <span className="rp-name">{r.name || 'Ressource'}</span>
      {max <= 10
        ? <span className="rp-punkte" aria-hidden="true">
            {Array.from({length: max}).map((_, i) => <i key={i} className={i < frei ? 'voll' : ''} />)}
          </span>
        : null}
      <span className="rp-zahl">{frei}/{max}{kosten > 1 ? ' · −' + kosten : ''}</span>
    </span>
  );
};

const ZeitMarke = ({ zeit }) => ZEIT_WORT[zeit]
  ? <span className={'zk-zeit ' + zeit}>{ZEIT_WORT[zeit]}</span> : null;

const ZugKarte = ({ art, g, held, werte, an, abseits, onWaehlen }) => {
  const cls = 'zk zk-' + art + (an ? ' an' : '') + (abseits ? ' abseits' : '');
  const zeit = aktionsZeit(g, art);
  const name = g.name || 'Ohne Namen';
  if (art === 'angriff') {
    const {bonus, dmgStr} = waffeWerte(g, werte);
    return (
      <button type="button" className={cls} onClick={onWaehlen} aria-pressed={an}>
        <span className="zk-bild">{g.imageData ? <img src={g.imageData} alt="" /> : <span className="zk-glyphe">⚔</span>}</span>
        <span className="zk-leib">
          <span className="zk-name">{name}</span>
          <span className="zk-meta">{[g.range, g.damageType].filter(Boolean).join(' · ') || '—'}</span>
          <span className="zk-werte">
            <span><i>Angriff</i><b className="atk">{bonus >= 0 ? '+' + bonus : bonus}</b></span>
            <span><i>Schaden</i><b>{dmgStr || '—'}</b></span>
          </span>
        </span>
        {waffeAngelegt(held, g) ? <span className="zk-marke">angelegt</span> : null}
      </button>
    );
  }
  if (art === 'zauber') {
    const sc = SC[g.school] || SC['Hervorrufung'];
    const w = hatWirkung(g.wirkung) ? g.wirkung : null;
    return (
      <button type="button" className={cls + (g.prepared === false ? ' ruht' : '')} onClick={onWaehlen} aria-pressed={an}
        style={{'--zk-farbe': sc.border, '--zk-tief': sc.bg, '--zk-text': tinte(sc.text)}}>
        <span className="zk-band">
          <span className="zk-name">{name}</span>
          <span className="zk-grad">{(+g.level || 0) === 0 ? 'Zaubertrick' : g.level + '. Grad'}{g.school ? ' · ' + g.school : ''}</span>
        </span>
        <span className="zk-zeilen">
          <span><i>Wirkzeit</i>{g.castingTime || '—'}</span>
          <span><i>Reichweite</i>{g.range || '—'}</span>
          <span><i>Dauer</i>{g.duration || '—'}</span>
        </span>
        <span className="zk-fuss">
          <ZeitMarke zeit={zeit} />
          {brauchtKonzentration(g) ? <em title="Konzentration">K</em> : null}
          {zauberIstRitual(g) ? <em title="Ritual">R</em> : null}
          {w && w.rettung ? <em title="Rettungswurf">{RETTUNG_KURZ[w.rettung]}</em> : null}
          {g.prepared === false ? <em>nicht vorbereitet</em> : null}
          {w && w.wuerfel ? <b>{w.wuerfel}</b> : null}
        </span>
      </button>
    );
  }
  if (art === 'gegenstand') {
    const r = RARITIES.find(x => x.key === g.rarity) || RARITIES[0];
    const n = gegenstandNutzung(g);
    const w = hatWirkung(g.wirkung) ? g.wirkung : null;
    return (
      <button type="button" className={cls} onClick={onWaehlen} aria-pressed={an} style={{'--zk-farbe': r.color}}>
        <span className="zk-ikon"><GegenstandBild g={g} /></span>
        <span className="zk-leib">
          <span className="zk-name">{name}</span>
          <span className="zk-meta">{r.label}{w && w.wuerfel ? ' · ' : ''}{w && w.wuerfel ? <b>{w.wuerfel}</b> : null}</span>
        </span>
        <span className="zk-zahl">
          {n === 'ladung' ? ladungenStand(g).frei + '/' + ladungenStand(g).max
            : n === 'stueck' ? '×' + (+g.qty || 0) : ''}
          {n === 'ladung' ? <i>Ladungen</i> : null}
        </span>
      </button>
    );
  }
  // Merkmal
  const mr = merkmalRessource(held, g);
  const z = merkmalZauber(held, g);
  const w = (z && hatWirkung(z.wirkung)) ? z.wirkung : (hatWirkung(g.wirkung) ? g.wirkung : null);
  const auszug = textAuszug(g.description, 110);
  return (
    <button type="button" className={cls + (mr && !mr.reicht ? ' leer' : '')} onClick={onWaehlen} aria-pressed={an}>
      <span className="zk-band">
        <span className="zk-stern">⭐</span>
        <span className="zk-name">{name}</span>
        <ZeitMarke zeit={zeit} />
      </span>
      {g.source ? <span className="zk-quelle">{g.source}</span> : null}
      {auszug ? <span className="zk-auszug">{auszug}</span> : null}
      {(mr || z || w || g.dauer) ? (
        <span className="zk-fuss">
          {mr ? <RessourcePunkte r={mr.r} kosten={mr.kosten} /> : null}
          {z ? <em className="arkan">→ {z.name}</em> : null}
          {g.dauer && !z ? <em>{g.dauer}</em> : null}
          {w && w.wuerfel ? <b>{w.wuerfel}</b> : null}
        </span>
      ) : null}
    </button>
  );
};

// teil: 'alles' — Art, Auswahl, Grad (das Zugfenster der Spielleitung);
// 'liste' — nur Auswahl und Grad (der dritte Schritt der Ansage).
// Die Spielleitung behaelt die schlichte Liste von vor v6.5 — eine Zeile
// je Eintrag, Wurf rechts. Sie traegt ein, was angesagt wurde, und
// braucht keinen Bogen in Kartenform dafuer; die Karten hat der Spieler.
// typ: Aktion, Bonusaktion oder Reaktion — was dazu passt, steht vorn,
// was ausdrücklich etwas anderes ist, steht blasser dahinter.
const AktionsWahl = ({ held, wahl, setWahl, wer, setDefs, teil = 'alles', typ }) => {
  const waffen   = (held && held.weapons) || [];
  const sprueche = sortierteSprueche(held);
  const sachen   = kampfGegenstaende(held);
  const merkmale = kampfMerkmale(held);
  const ansicht  = ART_ANSICHT[wahl.art] || ART_ANSICHT.angriff;
  const {quelle, gegenstand, grundGrad, wirkung, grad, wurf, mitWaffe, waffe, mitTreffer} = aktionsStand(held, wahl);
  const werte = React.useMemo(() => held ? charWerte(held, setDefs) : null, [held, setDefs]);
  const [passivAuf, setPassivAuf] = useState(false);

  // Ein Magier auf Stufe 9 hat drei Dutzend Zauber. Gesucht wird ueber
  // Namen, Schule, Schadensart und Grad; die Auswahl haengt am Eintrag
  // und bleibt beim Filtern stehen.
  const suchWort = (wahl.suche || '').trim().toLowerCase();
  const gefunden = !suchWort ? quelle : quelle.filter(g =>
    (g.name || '').toLowerCase().includes(suchWort)
    || (g.school || '').toLowerCase().includes(suchWort)
    || (g.damageType || '').toLowerCase().includes(suchWort)
    || (g.source || '').toLowerCase().includes(suchWort)
    || (g.tags || []).some(t => (t || '').toLowerCase().includes(suchWort))
    || (wahl.art === 'zauber'
        && String(g.level === 0 ? 'zaubertrick' : g.level + '. grad').includes(suchWort)));
  // Was nicht zur gewählten Aktionsart passt, rückt nach hinten. Nur die
  // Reihenfolge der Anzeige — gewählt wird weiter über die Quelle.
  const abseits = (g) => !!typ && ['aktion', 'bonus', 'reaktion'].includes(aktionsZeit(g, wahl.art))
    && aktionsZeit(g, wahl.art) !== typ;
  const gezeigt = typ ? [...gefunden.filter(g => !abseits(g)), ...gefunden.filter(abseits)] : gefunden;
  // Merkmale: die einsetzbaren vorn, die einfach nur wirken eingeklappt.
  const passiv = wahl.art === 'merkmal' ? gezeigt.filter(g => !merkmalEinsetzbar(g)) : [];
  const aktivListe = wahl.art === 'merkmal' ? gezeigt.filter(g => merkmalEinsetzbar(g)) : gezeigt;
  const passivZeigen = passivAuf || !!suchWort || !aktivListe.length
    || (gegenstand && passiv.includes(gegenstand));
  const schlicht = teil === 'alles';

  // Die zweite Zeile eines Eintrags und das, was rechts steht — je Art
  // etwas anderes, aber immer dieselben zwei Plaetze (die Liste der
  // Spielleitung).
  const unterZeile = (g) => wahl.art === 'zauber'
    ? ((g.level === 0 ? 'Zaubertrick' : (g.level || 1) + '. Grad')
       + (g.school ? ' · ' + g.school : '') + (g.range ? ' · ' + g.range : ''))
    : wahl.art === 'angriff'
      ? ((g.damageType ? g.damageType + ' · ' : '') + (g.range || ''))
      : wahl.art === 'gegenstand'
        ? (((RARITIES.find(r => r.key === g.rarity) || {}).label || '')
           + ((g.tags || []).length ? ' · ' + (g.tags || []).join(', ') : ''))
        : [g.source || '',
           g.zauber ? '→ ' + g.zauber : '',
           (() => { const m = merkmalRessource(held, g);
                    return m ? m.r.name + ' ' + m.rest + '/' + (+m.r.max || 0) : ''; })()]
          .filter(Boolean).join(' · ');
  const rechts = (g) => wahl.art === 'zauber'
    ? (hatWirkung(g.wirkung) ? (g.wirkung.wuerfel || '') : '')
    : wahl.art === 'angriff'    ? (g.damage || '')
    : wahl.art === 'gegenstand'
      ? ((hatWirkung(g.wirkung) && g.wirkung.wuerfel ? g.wirkung.wuerfel + ' · ' : '')
         + (gegenstandNutzung(g) === 'ladung' ? ladungenStand(g).frei + ' Ldg.'
            : gegenstandNutzung(g) === 'stueck' ? (+g.qty || 0) + '×' : ''))
      : (((merkmalZauber(held, g) || {}).wirkung || g.wirkung || {}).wuerfel || '');
  const zeile = (g) => {
    const i = quelle.indexOf(g);
    return (
      <button type="button" key={g.id || i}
        className={'zug-zeile' + (i === wahl.i ? ' an' : '')
                   + (wahl.art === 'zauber' || wahl.art === 'merkmal' ? ' arkan' : '')}
        onClick={()=>waehlen(i)}>
        <span className="zug-sym">{ansicht.sym}</span>
        <span className="zug-text">
          <b>{g.name || 'Ohne Namen'}</b>
          <i>{unterZeile(g)}</i>
        </span>
        <span className="zug-wirkt">{rechts(g)}</span>
      </button>
    );
  };

  // Die Plaetze des Helden: nur Grade, fuer die er welche hat — und der
  // eigene Grad des Zaubers, damit immer etwas dasteht.
  const plaetze = (held && held.spellSlots) || {};
  const grade = [];
  for (let l = Math.max(1, grundGrad); l <= 9; l++) {
    const p = plaetze[l] || plaetze[String(l)];
    if (l === grundGrad || (p && (+p.max || 0) > 0)) grade.push(l);
  }
  const platzRest = (l) => {
    const p = plaetze[l] || plaetze[String(l)];
    return p ? Math.max(0, (+p.max || 0) - (+p.used || 0)) : 0;
  };
  // Bei Treffer dazu: die Merkmale, die das koennen, und der Grad, wenn
  // sie einen Zauberplatz nehmen — vorgewaehlt der kleinste mit Platz.
  const trefferMerkmale = ((held && held.features) || []).filter(merkmalBeiTreffer);
  const platzGrade = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(l => {
    const p = plaetze[l] || plaetze[String(l)];
    return p && (+p.max || 0) > 0;
  });
  const dazuUm = (f) => {
    const hat = (wahl.dazu || []).some(d => d.was === f.name);
    setWahl({...wahl, dazu: hat ? (wahl.dazu || []).filter(d => d.was !== f.name)
      : [...(wahl.dazu || []), {was: f.name,
          grad: f.platz ? (platzGrade.find(l => platzRest(l) > 0) || platzGrade[0] || 1) : 0}]});
  };
  const dazuGrad = (f, l) => setWahl({...wahl,
    dazu: (wahl.dazu || []).map(d => d.was === f.name ? {...d, grad: l} : d)});

  const waehlen = (i) => {
    const neu = i === wahl.i ? null : i;
    const g = neu === null ? null : quelle[neu];
    // Haengt am Zauber ein Waffenangriff, steht die angelegte Waffe schon
    // da — oder die, die vorher gewaehlt war.
    const wl = kampfWaffen(held);
    const waffeVor = (g && wahl.art === 'zauber' && g.waffenangriff)
      ? ((wl.find(w => (w.name || '') === (wahl.waffe || '')) || wl[0] || {}).name || '') : '';
    setWahl({...wahl, i: neu, grad: (g && wahl.art === 'zauber') ? (+g.level || 0) : 0, waffe: waffeVor});
  };
  const ArtTaste = ({k, kind, aus}) => (
    <button type="button" className={'zug-taste' + (wahl.art === k ? ' an' : '')} disabled={aus}
      onClick={()=>setWahl({...wahl, art: k, i: null, grad: 0, suche: ''})}>{kind}</button>
  );
  const karte = (g) => {
    const i = quelle.indexOf(g);
    return (
      <ZugKarte key={g.id || i} art={wahl.art} g={g} held={held} werte={werte}
        an={i === wahl.i} abseits={abseits(g)} onWaehlen={() => waehlen(i)} />
    );
  };

  return (
    <>
      {teil === 'alles' && (
        <div className="zug-block">
          <div className="zug-label">Was tut {wer}</div>
          <div className="zug-reihe">
            <ArtTaste k="angriff"    kind="⚔ Angriff" aus={!waffen.length} />
            <ArtTaste k="zauber"     kind="✨ Zauber" aus={!sprueche.length} />
            <ArtTaste k="gegenstand" kind="🧪 Gegenstand" aus={!sachen.length} />
            <ArtTaste k="merkmal"    kind="⭐ Merkmal" aus={!merkmale.length} />
            <ArtTaste k="frei"       kind="✍ Nur beschreiben" />
          </div>
        </div>
      )}

      {wahl.art !== 'frei' && (
        <div className="zug-block">
          <div className="zug-label">{ansicht.label}</div>
          {quelle.length > 5 && (
            <input className="zug-suche" value={wahl.suche || ''} placeholder="🔍 Suchen…"
              aria-label={ansicht.suche}
              onChange={e=>setWahl({...wahl, suche: e.target.value})} />
          )}
          {quelle.length === 0 ? (
            <div className="zug-leer">{ansicht.leer}</div>
          ) : gezeigt.length === 0 ? (
            <div className="zug-leer">Nichts gefunden zu „{(wahl.suche || '').trim()}“.</div>
          ) : schlicht ? (
            <div className="zug-liste">{gezeigt.map(zeile)}</div>
          ) : (
            <div className={'zug-karten' + (teil === 'liste' ? ' frei' : '')}>
              {aktivListe.map(karte)}
              {passiv.length > 0 && (
                <button type="button" className="zk-passiv-kopf" aria-expanded={passivZeigen}
                  onClick={() => setPassivAuf(a => !a)}>
                  {passivZeigen ? '▾' : '▸'} {passiv.length} {passiv.length === 1 ? 'Merkmal wirkt' : 'Merkmale wirken'} einfach — Kampfstil, Sinne, Widerstände
                </button>
              )}
              {passivZeigen && passiv.map(karte)}
            </div>
          )}
          {/* Was das Gewaehlte eigentlich kann. Am Tisch schlug man dafuer
              den Bogen auf — bei einem Merkmal oft das Einzige, was es gibt,
              denn Wuerfel oder Wirkung traegt es selten. */}
          {gegenstand && gegenstand.description && (
            <details className="zug-beschreibung">
              <summary>Beschreibung — {gegenstand.name || 'Ohne Namen'}</summary>
              <div className="zug-beschreibung-text"
                dangerouslySetInnerHTML={{__html: sanitizeHtml(gegenstand.description)}} />
            </details>
          )}
        </div>
      )}

      {/* Der Zauber mit Waffenangriff: dazu die Waffe, als Karte wie im
          Reiter Aktionen — Angriff und Schaden der Waffe, der Wurf des
          Zaubers kommt obendrauf. */}
      {mitWaffe && (
        <div className="zug-block zug-mitwaffe">
          <div className="zug-label">⚔ Mit welcher Waffe — {gegenstand.name} gehört zu einem Waffenangriff</div>
          {kampfWaffen(held).length === 0 ? (
            <div className="zug-leer">Keine Waffen im Bogen.</div>
          ) : schlicht ? (
            <div className="zug-liste">
              {kampfWaffen(held).map((w, i) => {
                const ww = waffeWerte(w, werte);
                return (
                  <button type="button" key={w.id || i}
                    className={'zug-zeile' + (w === waffe ? ' an' : '')}
                    onClick={() => setWahl({...wahl, waffe: w === waffe ? '' : (w.name || '')})}>
                    <span className="zug-sym">⚔</span>
                    <span className="zug-text">
                      <b>{w.name || 'Ohne Namen'}</b>
                      <i>{(w.damageType ? w.damageType + ' · ' : '') + (w.range || '')}</i>
                    </span>
                    <span className="zug-wirkt">{(ww.bonus >= 0 ? '+' + ww.bonus : ww.bonus) + ' · ' + (ww.dmgStr || '—')}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className={'zug-karten' + (teil === 'liste' ? ' frei' : '')}>
              {kampfWaffen(held).map((w, i) => (
                <ZugKarte key={w.id || i} art="angriff" g={w} held={held} werte={werte}
                  an={w === waffe}
                  onWaehlen={() => setWahl({...wahl, waffe: w === waffe ? '' : (w.name || '')})} />
              ))}
            </div>
          )}
          {waffe && wurf && (
            <div className="zug-mitwaffe-summe">
              Bei Treffer: <b>{waffeWerte(waffe, werte).dmgStr || '—'}</b> von der Waffe
              und <b>{wurf}</b> vom Zauber
            </div>
          )}
        </div>
      )}

      {/* Bei Treffer dazu: Niederstrecken, Hinterhältiger Angriff. Angesagt
          wird es mit dem Angriff; zaehlen und kosten tut es erst, wenn die
          Spielleitung einen Treffer eintraegt. */}
      {mitTreffer && trefferMerkmale.length > 0 && (
        <div className="zug-block zug-dazu">
          <div className="zug-label">💥 Bei Treffer dazu</div>
          {trefferMerkmale.map(f => {
            const d = (wahl.dazu || []).find(x => x.was === f.name);
            const mr = merkmalRessource(held, f);
            return (
              <div className={'dazu-zeile' + (d ? ' an' : '')} key={f.id || f.name}>
                <button type="button" className="zug-zeile arkan dazu-knopf" aria-pressed={!!d}
                  onClick={() => dazuUm(f)}>
                  <span className="zug-sym">{d ? '✓' : '＋'}</span>
                  <span className="zug-text">
                    <b>{f.name}</b>
                    <i>{[(f.wirkung || {}).schadensart, f.platz ? 'nimmt einen Zauberplatz' : '',
                         mr ? mr.r.name + ' ' + mr.rest + '/' + (+mr.r.max || 0) : ''].filter(Boolean).join(' · ')
                        || 'bei einem Treffer'}</i>
                  </span>
                  <span className="zug-wirkt">{merkmalWurf(f, d ? d.grad : 1)}</span>
                </button>
                {d && f.platz && (
                  <span className="zug-reihe dazu-grade">
                    <span className="zug-grad-label">Platz</span>
                    {(platzGrade.length ? platzGrade : [1]).map(l => (
                      <button type="button" key={l}
                        className={'zug-grad-taste' + (l === d.grad ? ' an' : '')}
                        title={platzRest(l) + ' frei — ' + merkmalWurf(f, l)}
                        onClick={() => dazuGrad(f, l)}>
                        {l}<i>{platzRest(l)}</i>
                      </button>
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Der Gradwaehler: er rechnet den Wurf hoch und sagt, welcher Platz
          abgehakt wird. Nur bei Zaubern, die ueberhaupt einen kosten. */}
      {wahl.art === 'zauber' && gegenstand && grundGrad > 0 && (
        <div className="zug-grad">
          <span className="zug-grad-label">Zauberplatz</span>
          <span className="zug-reihe">
            {grade.map(l => (
              <button type="button" key={l}
                className={'zug-grad-taste' + (l === grad ? ' an' : '')}
                title={platzRest(l) + ' von ' + ((plaetze[l]||plaetze[String(l)]||{}).max || 0) + ' frei'}
                onClick={()=>setWahl({...wahl, grad: l})}>
                {l}<i>{platzRest(l)}</i>
              </button>
            ))}
          </span>
          <span className="zug-grad-erg">
            {wurf ? <b>{wurf}</b> : <i>kein Würfel am Zauber</i>}
            {grad > grundGrad && <span> · {grad - grundGrad} Grad höher</span>}
            {platzRest(grad) > 0
              ? <span> · Platz {grad}. Grad wird abgehakt</span>
              : <span> · kein Platz mehr frei</span>}
          </span>
        </div>
      )}
    </>
  );
};

// ── Plausibilitaet ═══════════════════════════════════════════════
// Was am Zug noch fehlt, bevor er in die Boegen geht. Der Tracker
// schreibt sofort und ohne Rueckfrage — ein Angriff ohne Schaden, ein
// Zauber ohne Ziel oder ein leerer Zauberplatz faellt erst auf, wenn er
// im Protokoll steht und die Trefferpunkte schon abgezogen sind.
//
// Gemeldet wird nur, was sich am Bogen ablesen laesst, und nur, was
// wirklich fehlt. Der Wurf gehoert nicht dazu: gewuerfelt wird am Tisch,
// und dass die Zahl danebensteht, ist erlaubt (siehe unten, das
// Zugfenster). Ebenso wenig die Wahl: blosser Schaden ohne Waffe ist am
// Tisch der schnellste Weg und kein Versehen.
//
// Das Ergebnis ist eine Liste von Saetzen. Ist sie leer, geht der Zug
// ohne Rueckfrage durch; sonst steht sie im Fenster, und daneben steht
// „Trotzdem eintragen". Die Spielleitung hat immer recht — sie soll es
// nur wissen.
const zugMaengel = (z) => {
  const raus = [];
  const liste = z.liste || [];
  const ziele = z.ziele || {};
  const ids = Object.keys(ziele).filter(id => liste.some(x => x.id === id));
  const name = (id) => (liste.find(x => x.id === id) || {}).name || 'Ziel';
  const zahl = (x) => Math.max(0, Math.round(+x || 0));
  const heilt = z.richtung === 'heilung';
  const wortWert = heilt ? 'keine Heilung' : 'kein Schaden';

  // Ein Ziel wird nur dort erwartet, wo etwas hingeht. Zweiter Atem,
  // Tatendrang oder ein Schild haben keines und stehen trotzdem im
  // Protokoll — dafuer ist das Fenster gebaut.
  if (z.gegenstand && z.erwartetWert && !ids.length) {
    raus.push('Kein Ziel angekreuzt.');
  }
  // Ein Wert wird nur dort erwartet, wo ueberhaupt einer hingehoert: ein
  // Zauber, der nur einen Zustand anhaengt, braucht keinen.
  if (z.erwartetWert) {
    if (z.flaeche) {
      const gemeinsam = zahl(z.gemeinsam) + (z.gemeinsamZusatz || []).reduce((s, x) => s + zahl(x.wert), 0);
      if (ids.length && !gemeinsam) raus.push('Für alle zusammen steht ' + wortWert + ' da.');
    } else {
      ids.forEach(id => {
        const e = ziele[id] || {};
        // Wer danebengeschlagen oder den Rettungswurf bestanden hat,
        // braucht keine Zahl — dann steht ja gerade nichts an.
        const trifft = z.mitSchalter ? e.treffer !== false : true;
        const zaehlt = z.mitRettung ? !e.bestanden : trifft;
        const wert = zahl(e.wert) + (e.zusatz || []).reduce((s, x) => s + zahl(x.wert), 0);
        if (zaehlt && !wert) raus.push('Bei ' + name(id) + ' steht ' + wortWert + '.');
      });
    }
  }
  // Ein Zusatzschaden ohne Art steht im Protokoll als blosse Zahl.
  const zusatzOhneArt = (x) => zahl(x.wert) > 0 && !String(x.art || '').trim();
  if ((z.flaeche ? (z.gemeinsamZusatz || []) : ids.flatMap(id => (ziele[id] || {}).zusatz || []))
      .some(zusatzOhneArt)) {
    raus.push('Ein Zusatzschaden hat keine Schadensart.');
  }
  // Angekreuzt, aber es geschieht nichts: kein Wert, kein Zustand, kein
  // Fehlschlag. Dann steht das Ziel im Protokoll, ohne dass etwas passiert.
  // Wer eine Wirkung anhaengt, an dem geschieht sehr wohl etwas.
  if (!z.erwartetWert && !z.mitSchalter && !z.mitRettung && !z.laufend) {
    ids.forEach(id => {
      const e = ziele[id] || {};
      const wert = zahl(e.wert) + (e.zusatz || []).reduce((s, x) => s + zahl(x.wert), 0);
      const zust = ((e.zustand || []).length) || ((z.autoZustaende ? z.autoZustaende(id) : []).length);
      if (!wert && !zust) raus.push('Bei ' + name(id) + ' geschieht nichts.');
    });
  }
  if (z.art === 'zauber' && z.grundGrad > 0 && !(z.platzFrei > 0)) {
    raus.push('Kein Zauberplatz vom ' + z.grad + '. Grad mehr frei.');
  }
  if (z.ressourceLeer) {
    raus.push('„' + z.ressourceName + '" ist aufgebraucht.');
  }
  if (z.konzGehalten && z.konzNeu && z.konzGehalten !== z.konzNeu) {
    raus.push('„' + z.konzGehalten + '" wird dafür fallen gelassen.');
  }
  return raus;
};
// ══ Ende der Plausibilitaet ══════════════════════════════════════

// ── Das Zugfenster ───────────────────────────────────────────────
// Bis hierher trug die Spielleitung den Schaden ein und schrieb daneben
// auf, was eigentlich geschehen ist. Das Fenster dreht die Reihenfolge um:
// sie sagt, WAS geschieht — Waffe oder Zauber, auf wen, wie viel —, und die
// Trefferpunkte fallen als Nebenprodukt ab. Derselbe Schaden wird nicht
// mehr zweimal getippt.
//
// Drei Entscheidungen stecken darin:
//   Es geht nur auf Knopfdruck auf. Ein Tracker, der bei jedem Zugwechsel
//   eine Eingabe verlangt, wird nach drei Runden abgeschaltet.
//   Es wuerfelt nicht. Gewuerfelt wird am Tisch; getroffen oder daneben ist
//   ein Schalter, und der Wurf darf danebenstehen, muss aber nicht.
//   Beim Gegner gibt es keine Auswahl. Er hat im Heldenbuch keine
//   Waffenliste, nur seinen Bogen aus der Sammlung — also nur Ziele, Werte
//   und die Beschreibung.
// Das Kuerzel von der Karte, klein hinter dem Namen: „Zombie (z1)".
const NameKuerzel = ({ karte, id }) => {
  const k = kartenKuerzelVon(karte, id);
  return k ? <span className="name-kuerzel"> ({k})</span> : null;
};

const ZugFenster = ({ t, liste, helden, setDefs, klassen, runde, bisher, ansage, karte,
                      schlangeRest, onSchlange,
                      ansagen, onAnsageWeg, onAbbrechen, onAnwenden }) => {
  const held   = t.art === 'held' ? (helden || []).find(h => h.id === t.charId) : null;
  const waffen = (held && held.weapons) || [];
  const sprueche = sortierteSprueche(held);

  // Der Zauber-SG steht im Bogen — daran haengt, ob ein Rettungswurf
  // gelingt. Er wird hier nur gezeigt; entschieden wird am Tisch.
  const werte = held ? charWerte(held, setDefs) : null;
  const zAttr = held ? klassenAttr(held.charClass, klassen) : null;
  const zauberSG = (werte && zAttr)
    ? 8 + (+werte.eff.profBonus || 0) + mod(werte.eff[zAttr]) : null;

  // Die Auswahl teilt sich dieses Fenster mit dem des Spielers. Kommt es
  // aus einer Ansage, steht schon drin, was der Spieler gesagt hat — die
  // Spielleitung ergaenzt nur noch die Zahlen.
  const [wahl, setWahl] = React.useState(() => {
    if (ansage && held) {
      const q = aktionsQuelle(held, ansage.art);
      const i = q.findIndex(g => (g.name || '') === (ansage.was || ''));
      return {art: ansage.art || 'frei', i: i >= 0 ? i : null,
              grad: +ansage.grad || 0, suche: '', waffe: ansage.waffe || '', dazu: ansage.dazu || []};
    }
    return {art: waffen.length ? 'angriff' : (sprueche.length ? 'zauber' : 'frei'),
            i: null, grad: 0, suche: ''};
  });
  const [richtung, setRichtung] = React.useState('schaden');
  // Was nach dem Zug weiterwirkt. Vorbelegt aus der Dauer des Gewaehlten,
  // aenderbar — und beim Gegner von Hand, der hat keine Zauberliste.
  const [lauf, setLauf] = React.useState({an: false, name: '', runden: '', konz: false});
  // Kommt das Fenster aus einer Ansage, sind die Ziele des Spielers
  // schon angekreuzt — was inzwischen aus dem Kampf ist, faellt weg.
  const [ziele, setZiele]       = React.useState(() => {
    const z = {};
    ((ansage && ansage.zielIds) || []).forEach(id => {
      if ((liste || []).some(x => x.id === id)) z[id] = {treffer: true, bestanden: false, wurf: '', wert: 0};
    });
    return z;
  });
  const [text, setText]         = React.useState(ansage ? (ansage.text || '') : '');
  // Welche Ansage gerade in den Feldern steht — sie ist erledigt, sobald
  // uebernommen wird.
  const [genommen, setGenommen]  = React.useState(ansage ? ansage.id : null);

  // Eine Ansage in die Felder holen. Dasselbe, was beim Aufmachen ueber
  // "Eintragen" passiert — nur ohne das Fenster zu schliessen.
  // Mehrere auswählen und nacheinander abarbeiten. Die Reihe selbst
  // führt der Tracker: dieses Fenster wird für jede Ansage neu
  // aufgebaut — daran hängt das Vorausfüllen —, und was hier steht,
  // wäre danach weg.
  const [gewaehlt, setGewaehlt] = React.useState([]);
  const waehlenUm = (id) => setGewaehlt(g =>
    g.includes(id) ? g.filter(x => x !== id) : [...g, id]);

  const ansageNehmen = (a) => {
    const q = aktionsQuelle(held, a.art);
    const i = q.findIndex(g => (g.name || '') === (a.was || ''));
    setWahl({art: a.art || 'frei', i: i >= 0 ? i : null, grad: +a.grad || 0, suche: '',
             waffe: a.waffe || '', dazu: a.dazu || []});
    const z = {};
    ((a.zielIds) || []).forEach(id => {
      if ((liste || []).some(x => x.id === id)) z[id] = {treffer: true, bestanden: false, wurf: '', wert: 0};
    });
    setZiele(z);
    setText(a.text || '');
    setGenommen(a.id);
  };
  const meineAnsagen  = (ansagen || []).filter(a => held && a.charId === held.id);
  const andereAnsagen = (ansagen || []).filter(a => !held || a.charId !== held.id);

  // Beim Gegner gibt es nichts zu waehlen — nur wem wie viel.
  const nurWerte = t.art !== 'held';
  const art = nurWerte ? 'frei' : wahl.art;
  const stand = nurWerte
    ? {gegenstand:null, grundGrad:0, wirkung:null, grad:0, wurf:'', verknuepft:null, waffe:null, dazu:[]}
    : aktionsStand(held, wahl);
  const {gegenstand, grundGrad, wirkung, grad, wurf: wurfJetzt, verknuepft, waffe: mitWaffeW,
         dazu: dazuJetzt} = stand;
  // Die Teile des Schadens, wie sie das Gewaehlte vorgibt (siehe
  // schadensVorlage). Je Ziel stehen darin nur die Werte, eine geaenderte
  // Art und die Minderung — wechselt die Waffe, wandern die Teile mit.
  const vorlage = schadensVorlage(stand, nurWerte ? 'frei' : wahl.art, werte);
  const mitRettung = !!(wirkung && wirkung.rettung);
  // Ein Heiltrank heilt. Wer ihn wählt, soll den Schalter nicht erst
  // umlegen müssen — umlegen darf er ihn trotzdem, deshalb hängt das
  // hier an der Wahl und nicht an jedem Bild.
  React.useEffect(() => {
    const a = wirkung && wirkung.art;
    if (a === 'heilung' || a === 'temp') setRichtung('heilung');
    else if (a === 'schaden') setRichtung('schaden');
  }, [wahl.art, wahl.i]);
  React.useEffect(() => {
    if (nurWerte) return;
    // Beim Merkmal zaehlt der Zauber, den es ausloest — sonst seine
    // eigene Dauer.
    const q = art === 'zauber' ? gegenstand
      : art === 'merkmal' ? (verknuepft || gegenstand) : null;
    const text = q ? (q.duration || q.dauer || '') : '';
    const r = q ? dauerRunden(text) : 0;
    setLauf({an: !!q && r !== 0, name: q ? (q.name || '') : '',
             runden: r == null || r === 0 ? '' : r, konz: /konzentration/i.test(text)});
  }, [wahl.art, wahl.i]);
  // Flaechenzauber: ein Wurf fuer alle. Der Schaden steht dann einmal
  // oben, und bei jedem Ziel nur noch, ob der Rettungswurf gelang.
  const flaeche = !!(wirkung && wirkung.flaeche);
  const [gemeinsam, setGemeinsam] = React.useState(0);
  const [gemeinsamZusatz, setGemeinsamZusatz] = React.useState([]);
  // Treffer oder daneben gibt es nur, wenn womit feststeht. Ein Ziel allein
  // — etwa weil ihm nur ein Zustand angehaengt wird — ist kein Angriff und
  // soll im Protokoll auch nicht „Goblin: Treffer" heissen.
  const mitSchalter = !nurWerte && art !== 'frei' && !!gegenstand
                      && richtung === 'schaden' && !mitRettung;
  const platzRest = (l) => {
    const p = ((held && held.spellSlots) || {})[l] || ((held && held.spellSlots) || {})[String(l)];
    return p ? Math.max(0, (+p.max || 0) - (+p.used || 0)) : 0;
  };

  // Was der Bogen schon weiss: eine Resistenz gegen genau diese
  // Schadensart steht als Merkmal am Helden. Sie ist damit vorgewaehlt —
  // aendern kann die Spielleitung sie trotzdem, denn eine Resistenz
  // haengt oft am Umstand und nicht nur am Bogen.
  const schadensArt = () => ((wirkung && wirkung.schadensart)
    || (gegenstand && gegenstand.damageType) || '');
  const vorgemindert = (ziel) => {
    const a = schadensArt();
    if (!a || !ziel) return '';
    return (ziel.flags || []).some(f => f === 'Resistenz: ' + a) ? 'res' : '';
  };

  const zielSetzen = (id, p) => setZiele(z => ({...z, [id]: {...z[id], ...p}}));
  const autoZustaende = (id) => zustaendeVonWirkung(wirkung, ziele[id], mitRettung, mitSchalter);
  // Der Schaden in Teilen: je Teil eine Art, ein Wert und was das Ziel
  // gegen diese Art hat. Die Teile kommen aus der Vorlage; dazu, was die
  // Spielleitung von Hand anhaengt — eine brennende Klinge, geweihtes Öl.
  // Im Protokoll steht dann „31 Schaden (7 Wucht + 2 Schall ½ + 22 Gleißend)“.
  const teileVon = (id) => {
    const z = ziele[id] || {};
    const ziel = liste.find(x => x.id === id);
    const aus = (feld, k) => (z[feld] || {})[k];
    return [
      ...vorlage.map(p => {
        const a = aus('teilArt', p.k) !== undefined ? aus('teilArt', p.k) : p.art;
        return {...p, art: a, wert: aus('teilWert', p.k) || 0,
                mind: aus('teilMind', p.k) !== undefined ? aus('teilMind', p.k) : minderungFuer(ziel, a)};
      }),
      ...(z.eigene || []).map((x, i) => ({k: 'eigen:' + i, i, eigen: true, quelle: '', wurf: '',
        art: x.art || '', wert: x.wert || 0,
        mind: x.mind !== undefined ? x.mind : minderungFuer(ziel, x.art)})),
    ];
  };
  const teilSetzen = (id, p, feld, wert) => setZiele(zs => {
    const z = zs[id] || {};
    if (p.eigen) return {...zs, [id]: {...z, eigene: (z.eigene || []).map((x, j) =>
      j === p.i ? {...x, [feld]: wert} : x)}};
    const f = feld === 'wert' ? 'teilWert' : feld === 'art' ? 'teilArt' : 'teilMind';
    return {...zs, [id]: {...z, [f]: {...(z[f] || {}), [p.k]: wert}}};
  });
  const eigenesDazu = (id) => setZiele(z => ({...z,
    [id]: {...z[id], eigene: [...((z[id] || {}).eigene || []), {art: '', wert: 0}]}}));
  const eigenesWeg = (id, i) => setZiele(z => ({...z,
    [id]: {...z[id], eigene: ((z[id] || {}).eigene || []).filter((_, j) => j !== i)}}));
  // Was die Ansage schon bezahlt hat: der Spieler streicht den Platz beim
  // Ansagen. Hier noch einmal abzuhaken hiesse, ihn zweimal zu bezahlen.
  const genommenA = [ansage, ...(ansagen || [])].find(a => a && a.id === genommen) || null;
  const schonBezahlt = !!(genommenA && +genommenA.bezahlt > 0 && art === 'zauber'
    && gegenstand && (gegenstand.name || '') === (genommenA.was || ''));

  const zielUm = (id) => setZiele(z => {
    if (z[id]) { const k = {...z}; delete k[id]; return k; }
    const t2 = (liste || []).find(x => x.id === id);
    return {...z, [id]: {treffer: true, bestanden: false, wurf: '', wert: 0,
                         minderung: vorgemindert(t2)}};
  });
  // Einmal gebaut, zweimal genutzt: als Vorschau und als das, was beim
  // Uebernehmen wirklich geschrieben wird. So kann die Vorschau nicht von
  // dem abweichen, was danach im Protokoll steht.
  const bauen = () => {
    const eintraege = [], treffer = [];
    let verbrauch = null, ressource = null;
    if (text.trim()) eintraege.push({art: 'frei', wer: t.name, text: text.trim()});
    let platz = null;
    // Die Waffe bleibt nach "und weiter" stehen — ohne Ziel und ohne Text
    // waere "Angriff: Langschwert" allein aber eine leere Zeile.
    // Alles andere zaehlt schon durch die Wahl: Zweiter Atem, Tatendrang,
    // Schild oder ein Trank auf sich selbst haben kein Ziel und muessen
    // trotzdem ins Protokoll. Damit das nach "und weiter" nicht doppelt
    // geschieht, laesst uebernehmen() die Wahl dort los.
    const ohneZiel = art === 'merkmal' || art === 'zauber' || art === 'gegenstand';
    if (gegenstand && (Object.keys(ziele).length || text.trim() || ohneZiel)) {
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
    const getroffen = Object.keys(ziele).some(id => liste.some(x => x.id === id)
      && (!mitSchalter || (ziele[id] || {}).treffer));
    if (held && gegenstand && getroffen) {
      const genutzt = {};
      if (platz) genutzt[platz.grad] = 1;
      (dazuJetzt || []).forEach(d => {
        eintraege.push({art: 'dazu', wer: t.name, was: d.was, grad: d.grad, wurf: d.wurf});
        if (d.f.platz && d.grad > 0 && platzRest(d.grad) - (genutzt[d.grad] || 0) > 0) {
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
    Object.keys(ziele).forEach(id => {
      const ziel = liste.find(x => x.id === id);
      if (!ziel) return;
      const z = ziele[id];
      // Schaden an einem Ziel: in Teilen, jede Art fuer sich gemindert.
      if (!flaeche && richtung === 'schaden') {
        const tl = teileVon(id).filter(p => Math.round(+p.wert || 0) > 0);
        let halb = false, nichts = false;
        if (mitRettung) {
          eintraege.push({art: 'rettung', was: gegenstand ? gegenstand.name : '', ziel: ziel.name,
            rw: RETTUNG_KURZ[wirkung.rettung] || '', wurf: z.wurf, sg: zauberSG,
            bestanden: !!z.bestanden});
          if (z.bestanden) { if (wirkung.halb) halb = true; else nichts = true; }
        } else if (mitSchalter) {
          eintraege.push({art: 'wurf', was: gegenstand ? gegenstand.name : '',
            ziel: ziel.name, wurf: z.wurf, ac: ziel.ac, treffer: !!z.treffer});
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
          ziel: ziel.name, wurf: z.wurf, ac: ziel.ac, treffer: !!z.treffer});
        if (!z.treffer) n = 0;
      }
      // Und zuletzt, was am Ziel selbst haengt: Resistenz halbiert, was
      // uebrig ist, Immunitaet nimmt alles. Diese Reihenfolge steht so im
      // Regelwerk — erst der Rettungswurf, dann die Minderung.
      const mind = richtung === 'schaden' ? (z.minderung || '') : '';
      if (mind === 'immun') {
        eintraege.push({art: 'immun', wer: ziel.name, was: schadensArt()});
        n = 0;
      } else if (mind === 'res') {
        n = Math.floor(n / 2);
      }
      // Halbiert der Rettungswurf oder eine Resistenz, stimmen die Teile
      // nicht mehr — dann steht nur die Zahl da statt einer falschen
      // Aufteilung.
      if (n > 0) treffer.push({id, modus: richtung, n, ziel,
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
    if (lauf.an && (lauf.name || '').trim() && geschieht) {
      const runden = (lauf.runden === '' || lauf.runden == null) ? null
        : Math.max(1, Math.round(+lauf.runden || 1));
      const zielIds = Object.keys(ziele).filter(id => liste.some(x => x.id === id));
      const zielNamen = zielIds.map(id => (liste.find(x => x.id === id) || {}).name || '');
      laufend = {vonId: t.id, von: t.name, seite: t.art === 'held' && t.lager !== 'feind' ? 'held' : 'gegner',
                 name: lauf.name.trim(), konz: !!lauf.konz, runden, zielIds, ziele: zielNamen};
      eintraege.push({art: 'wirkungAn', wer: t.name, was: laufend.name, runden, ziele: zielNamen});
    }
    // Was an den Zielen haengen bleibt. Die Zeilen stehen nach dem
    // Schaden — erst trifft der Hieb, dann liegt der Ork am Boden —,
    // deshalb nicht in eintraege, sondern eigens.
    const zustaende = zustandsWechsel(ziele, liste, autoZustaende);
    return {eintraege, treffer, platz, plaetze, verbrauch, konz, zustaende, ressource, ressourcen, laufend};
  };

  const {eintraege, treffer, zustaende} = bauen();
  const summe = treffer.reduce((s, x) => s + x.n, 0);
  const [zustOffen, setZustOffen] = React.useState(null);
  // Was die Wirkung mitbringt, wird abgewaehlt statt umgelegt — sonst
  // hiesse ein Tippen auf „Gelähmt" beim Festhalten: doch nicht gelähmt,
  // und ein zweites: jetzt aber aus. Alles andere wird umgelegt.
  const zustandUm = (id, z) => setZiele(zs => {
    const feld = autoZustaende(id).includes(z) ? 'ohne' : 'zustand';
    const liste2 = (zs[id] || {})[feld] || [];
    return {...zs, [id]: {...zs[id], [feld]: liste2.includes(z)
      ? liste2.filter(x => x !== z) : [...liste2, z]}};
  });

  // Ein Zug ist selten eine Sache: Angriff und Bonusaktion, zwei Hiebe
  // des Kaempfers, Zauber und Trank. "Und weiter" traegt ein und raeumt
  // das Fenster fuer die naechste Aktion ab — die Waffe bleibt stehen,
  // weil der zweite Hieb meistens derselbe ist.
  // Ein Wert gehoert nur dorthin, wo einer hingehoert: ein Zauber, der
  // bloss festhaelt, braucht keinen.
  const erwartetWert = !!(wirkung && ['schaden', 'heilung', 'temp'].includes(wirkung.art))
    || !!(gegenstand && gegenstand.damage);
  const kostet = held && art === 'merkmal' && gegenstand ? merkmalRessource(held, gegenstand) : null;
  const gehaltenJetzt = art === 'zauber' ? gegenstand : (art === 'merkmal' ? verknuepft : null);
  // Die Pruefung kennt Wert und Zusatz; die Teile werden ihr so gereicht.
  const zielePruef = Object.fromEntries(Object.keys(ziele).map(id => {
    if (flaeche || richtung !== 'schaden') return [id, ziele[id]];
    const tl = teileVon(id);
    return [id, {...ziele[id],
      wert: tl.filter(p => !p.eigen).reduce((s, p) => s + Math.max(0, Math.round(+p.wert || 0)), 0),
      zusatz: tl.filter(p => p.eigen)}];
  }));
  const maengel = zugMaengel({
    art, nurWerte, gegenstand, liste, ziele: zielePruef, richtung, mitSchalter, mitRettung,
    flaeche, gemeinsam, gemeinsamZusatz, erwartetWert, autoZustaende,
    grad, grundGrad, platzFrei: schonBezahlt ? 1 : platzRest(grad),
    ressourceLeer: !!(kostet && !kostet.reicht), ressourceName: kostet ? kostet.r.name : '',
    laufend: !!(lauf.an && String(lauf.name || '').trim()),
    konzGehalten: (held && held.konzentration && held.konzentration.name) || '',
    konzNeu: gehaltenJetzt && brauchtKonzentration(gehaltenJetzt) ? gehaltenJetzt.name : '',
  });
  // Erst gefragt, dann geschrieben. Die Antwort ist immer „trotzdem" —
  // die Frage steht nur, damit sie einmal gestellt wurde.
  const [pruefung, setPruefung] = React.useState(null);

  const uebernehmen = (weiter, trotzdem) => {
    if (!trotzdem && maengel.length) { setPruefung({weiter, maengel}); return; }
    setPruefung(null);
    const gebaut = bauen();
    onAnwenden(gebaut, weiter, genommen);
    if (weiter) { setZiele({}); setText(''); setGenommen(null); setZustOffen(null);
                  setGemeinsam(0); setGemeinsamZusatz([]);
                  // Alles ausser der Waffe zaehlt schon durch die Wahl (siehe
                  // bauen) — bliebe sie stehen, stuende derselbe Zauber gleich
                  // noch einmal im Protokoll und kostete einen zweiten Platz.
                  // Nach dem Trank ordnet sich die Liste ohnehin neu.
                  if (art !== 'angriff' || gebaut.verbrauch) setWahl(w => ({...w, i: null})); }
  };

  // Die Vorschau zeigt dieselben Zeilen, die gleich im Protokoll stehen —
  // samt der Trefferpunkte davor und danach. Was in diesem Zug schon
  // eingetragen wurde, steht mit darueber: so sieht man den ganzen Zug.
  const vorschau = [{art: 'zug', r: runde, wer: t.name},
                    ...(bisher || []),
                    ...eintraege.map(e => ({...e, r: runde}))];
  treffer.forEach(({modus, n, ziel, teile, minderung}) => {
    const von = ziel.hp || 0;
    const auf = modus === 'heilung' ? Math.min(ziel.hpMax, von + n) : Math.max(0, von - n);
    vorschau.push({art: modus, r: runde, wer: ziel.name, wert: n, von, auf, teile, minderung});
    if (von > 0 && auf <= 0) vorschau.push({art: 'nieder', r: runde, wer: ziel.name});
  });
  zustaende.forEach(({id, ...e}) => vorschau.push({...e, r: runde}));
  const leer = !eintraege.length && !treffer.length && !zustaende.length;

  const knopf = summe
    ? (richtung === 'heilung' ? '✓ Übernehmen — heilt ' + summe + ' TP'
                              : '✓ Übernehmen — trägt ' + summe + ' TP ab')
    : '✓ Übernehmen';

  return (
    <Fenster onClick={onAbbrechen}>
      <div className="zug-fenster" onClick={e=>e.stopPropagation()}>

        <div className="zug-kopf">
          <span className="zug-titel">✍ {t.name}<NameKuerzel karte={karte} id={t.id} /></span>
          <span className="zug-wer">Runde {runde}{t.unterzeile ? ' · ' + t.unterzeile : ''}</span>
          <span className="zug-tp"><b>{t.hp}</b> / {t.hpMax} TP</span>
        </div>

        <div className="zug-leib">
          {(meineAnsagen.length > 0 || andereAnsagen.length > 0) && (
            <div className="zug-block">
              <div className="zug-label">📣 Angesagt</div>
              {meineAnsagen.map(a => (
                <div className={'zug-ansage' + (genommen === a.id ? ' an' : '')
                                + (gewaehlt.includes(a.id) ? ' gewaehlt' : '')
                                + ((schlangeRest || []).includes(a.id) ? ' wartet' : '')} key={a.id}>
                  {/* Antippen wählt aus — mehrere gehen, und dann werden
                      sie nacheinander abgearbeitet. */}
                  <button type="button" className={'an-typ ' + ((a.typ) || 'aktion')}
                    title={ansageTyp(a).l + ' — auswählen'}
                    onClick={()=>waehlenUm(a.id)}>{ansageTyp(a).kurz}</button>
                  <span className="za-was" onClick={()=>waehlenUm(a.id)}>
                    {a.geheim ? <span title="Nur für die Spielleitung">🔒 </span> : null}
                    {a.was ? <b>{(AKTION_WORT[a.art] || 'Angriff') + ': '}{a.was}
                      {a.waffe ? ' mit ' + a.waffe : ''}
                      {a.grad ? ' · ' + a.grad + '. Grad' : ''}</b> : null}
                    {ansageDazuText(a) ? <span className="za-dazu"> {ansageDazuText(a)}</span> : null}
                    {(a.ziele || []).length ? <span> → {(a.ziele || []).join(', ')}</span> : null}
                    {a.text ? <i>„{a.text}“</i> : null}
                  </span>
                  <button type="button" className="btn-icon" onClick={()=>ansageNehmen(a)}
                    title="In die Felder übernehmen">↧ übernehmen</button>
                  <button type="button" className="fx-del" title="Erledigt"
                    onClick={()=>onAnsageWeg && onAnsageWeg(a.id)}>✕</button>
                </div>
              ))}
              {(gewaehlt.length > 1 || (schlangeRest || []).length > 0) && (
                <div className="an-schlange">
                  {(schlangeRest || []).length > 0 ? (
                    <span>Noch <b>{schlangeRest.length}</b> in der Reihe — nach dem
                      Eintragen kommt die nächste von selbst.</span>
                  ) : (
                    <>
                      <span><b>{gewaehlt.length}</b> ausgewählt</span>
                      <button type="button" className="btn-icon"
                        onClick={()=>{ onSchlange(gewaehlt); setGewaehlt([]); }}>
                        ↧ nacheinander abarbeiten</button>
                      <button type="button" className="fx-del" title="Auswahl aufheben"
                        onClick={()=>setGewaehlt([])}>✕</button>
                    </>
                  )}
                </div>
              )}
              {andereAnsagen.map(a => {
                const wer = (helden || []).find(h => h.id === a.charId);
                return (
                  <div className="zug-ansage fremd" key={a.id}>
                    <span className={'an-typ ' + ((a.typ) || 'aktion')}>{ansageTyp(a).kurz}</span>
                    <span className="za-was">
                      <b>{wer ? wer.name : 'Jemand'}</b>
                      {a.was ? <span> · {a.was}{a.waffe ? ' mit ' + a.waffe : ''}{a.grad ? ' · ' + a.grad + '. Grad' : ''}</span> : null}
                      {(a.ziele || []).length ? <span> → {(a.ziele || []).join(', ')}</span> : null}
                      {a.text ? <i>„{a.text}“</i> : null}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {!nurWerte && (
            <AktionsWahl held={held} wahl={wahl} setWahl={setWahl} wer={t.name} setDefs={setDefs} />
          )}

          <div className="zug-block">
            <div className="zug-label">Auf wen</div>
            <div className="zug-ziele">
              {liste.map(z => {
                const anteil = Math.max(0, Math.min(1, (z.hp||0) / Math.max(1, z.hpMax||1)));
                const farbe = anteil > 0.5 ? '#56b183' : anteil > 0.25 ? 'var(--inspiration)' : '#e05a5a';
                return (
                  <button type="button" key={z.id}
                    className={'zug-ziel' + (ziele[z.id] ? ' an' : '') + (z.art === 'held' && z.lager !== 'feind' ? ' held' : '')}
                    onClick={()=>zielUm(z.id)}>
                    <span className="zug-ziel-kopf"><b>{z.name}<NameKuerzel karte={karte} id={z.id} /></b><i>RK {z.ac}</i></span>
                    <span className="zug-balken"><i style={{width:(anteil*100)+'%', background:farbe}} /></span>
                    <span className="zug-ziel-tp">{z.hp} / {z.hpMax} TP</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="zug-block">
            <div className="zug-label">
              Was ankommt
              {mitRettung && zauberSG != null && (
                <span className="zug-sg">Rettungswurf {RETTUNG_KURZ[wirkung.rettung]} gegen SG {zauberSG}</span>
              )}
              <span className="zug-richtung">
                <button type="button" className={richtung === 'schaden' ? 'an dmg' : ''}
                  onClick={()=>setRichtung('schaden')}>− Schaden</button>
                <button type="button" className={richtung === 'heilung' ? 'an heal' : ''}
                  onClick={()=>setRichtung('heilung')}>+ Heilung</button>
              </span>
            </div>
            {flaeche && Object.keys(ziele).length > 0 && (
              <div className="zug-flaeche">
                <span className="zug-flaeche-label">Für alle</span>
                <span className="zug-feld">
                  <span>{richtung === 'heilung' ? 'Heilt' : 'Schaden'}</span>
                  <ZahlFeld className="zug-zahl" sofort min={0} wert={gemeinsam} leerWert={0}
                    aria-label="Schaden für alle Ziele" onWert={v=>setGemeinsam(v)} />
                </span>
                {richtung === 'schaden' && gemeinsamZusatz.map((x, i) => (
                  <span className="zug-zusatz" key={i} style={{width:'auto', paddingLeft:8}}>
                    <input className="zug-art" list="hb-schadensarten" value={x.art || ''}
                      placeholder="Feuer" aria-label={'Schadensart ' + (i+1) + ' für alle'}
                      onChange={e=>setGemeinsamZusatz(l => l.map((y,j) => j===i ? {...y, art:e.target.value} : y))} />
                    <ZahlFeld className="zug-zahl" sofort min={0} wert={x.wert} leerWert={0}
                      aria-label={'Zusatzschaden ' + (i+1) + ' für alle'}
                      onWert={v=>setGemeinsamZusatz(l => l.map((y,j) => j===i ? {...y, wert:v} : y))} />
                    <button type="button" className="fx-del" title="Weg"
                      onClick={()=>setGemeinsamZusatz(l => l.filter((_,j) => j!==i))}>✕</button>
                  </span>
                ))}
                {richtung === 'schaden' && (
                  <button type="button" className="zug-plus" title="Zusätzlicher Schaden anderer Art"
                    onClick={()=>setGemeinsamZusatz(l => [...l, {art:'', wert:0}])}>＋ Art</button>
                )}
                <span className="zug-flaeche-hinweis">
                  {Object.keys(ziele).length} {Object.keys(ziele).length === 1 ? 'Ziel' : 'Ziele'}
                  {mitRettung ? (wirkung.halb ? ' · wer besteht, nimmt die Hälfte'
                                              : ' · wer besteht, nimmt nichts') : ''}
                </span>
              </div>
            )}
            {Object.keys(ziele).length === 0 ? (
              <div className="zug-leer">Noch kein Ziel gewählt.</div>
            ) : (
              <div className="zug-wirkung">
                {Object.keys(ziele).map(id => {
                  const z = ziele[id];
                  const ziel = liste.find(x => x.id === id);
                  if (!ziel) return null;
                  const gesamt = flaeche
                    ? Math.max(0, Math.round(+gemeinsam || 0))
                      + gemeinsamZusatz.reduce((sum, x) => sum + Math.max(0, Math.round(+x.wert || 0)), 0)
                    : Math.max(0, Math.round(+z.wert || 0))
                      + ((z.zusatz || []).reduce((sum, x) => sum + Math.max(0, Math.round(+x.wert || 0)), 0));
                  const halbiert = mitRettung && z.bestanden && wirkung.halb;
                  return (
                    <div className="zug-w-zeile" key={id}>
                      <span className="zug-w-name">{ziel.name}<NameKuerzel karte={karte} id={id} /></span>
                      {mitRettung && (
                        <span className="zug-schalter">
                          <button type="button" className={'nein' + (z.bestanden ? '' : ' an')}
                            onClick={()=>zielSetzen(id, {bestanden:false})}>misslungen</button>
                          <button type="button" className={'ja' + (z.bestanden ? ' an' : '')}
                            onClick={()=>zielSetzen(id, {bestanden:true})}>bestanden</button>
                        </span>
                      )}
                      {mitSchalter && (
                        <span className="zug-schalter">
                          <button type="button" className={'ja' + (z.treffer ? ' an' : '')}
                            onClick={()=>zielSetzen(id, {treffer:true})}>Treffer</button>
                          <button type="button" className={'nein' + (z.treffer ? '' : ' an')}
                            onClick={()=>zielSetzen(id, {treffer:false})}>daneben</button>
                        </span>
                      )}
                      {(mitSchalter || mitRettung) && (
                        <span className="zug-feld">
                          <span>Wurf</span>
                          <ZahlFeld className="zug-zahl" sofort wert={z.wurf} leerWert=""
                            placeholder="—" aria-label={'Gewürfelt für ' + ziel.name}
                            onWert={v=>zielSetzen(id, {wurf: v})} />
                        </span>
                      )}
                      {flaeche ? (
                        <span className="zug-feld">
                          <span>{richtung === 'heilung' ? 'Heilt' : 'Schaden'}</span>
                          <b className="zug-ergebnis">{(() => {
                            let n = (mitRettung && z.bestanden)
                              ? (wirkung.halb ? Math.floor(gesamt / 2) : 0) : gesamt;
                            if (z.minderung === 'immun') n = 0;
                            else if (z.minderung === 'res') n = Math.floor(n / 2);
                            return n;
                          })()}</b>
                        </span>
                      ) : (
                        <>
                          {richtung === 'heilung' && (
                            <span className="zug-feld">
                              <span>Heilt</span>
                              <ZahlFeld className="zug-zahl" sofort min={0} wert={z.wert} leerWert={0}
                                aria-label={'Heilung an ' + ziel.name}
                                onWert={v=>zielSetzen(id, {wert: v})} />
                            </span>
                          )}
                          {richtung === 'schaden' && (mitRettung || !mitSchalter || z.treffer) && (() => {
                            const r = schadenRechnen(teileVon(id), {
                              halb: mitRettung && z.bestanden && wirkung.halb,
                              nichts: mitRettung && z.bestanden && !wirkung.halb});
                            return (
                              <span className="zug-feld zug-teil-summe" title="Was ankommt — nach Rettungswurf und Minderung">
                                <span>Schaden</span><b className="zug-ergebnis">{r.summe}</b>
                                {r.summe !== r.roh && <i className="zug-halb">von {r.roh}</i>}
                              </span>
                            );
                          })()}
                        </>
                      )}
                      {richtung === 'schaden' && flaeche && (
                        <span className="zug-mind" title="Resistenz halbiert, Immunität nimmt alles">
                          <button type="button" className={(z.minderung ? '' : 'an')}
                            onClick={()=>zielSetzen(id, {minderung: ''})}>voll</button>
                          <button type="button" className={(z.minderung === 'res' ? 'an res' : '')}
                            onClick={()=>zielSetzen(id, {minderung: 'res'})}>½ Res.</button>
                          <button type="button" className={(z.minderung === 'immun' ? 'an immun' : '')}
                            onClick={()=>zielSetzen(id, {minderung: 'immun'})}>immun</button>
                        </span>
                      )}
                      <span className="zug-w-notiz">RK {ziel.ac} · {ziel.hp}/{ziel.hpMax}</span>
                      {/* Liegend nach dem Stoss, vergiftet nach dem Biss —
                          gleich hier, statt nach dem Fenster noch einmal
                          an die Kampfzeile zu muessen. */}
                      <button type="button"
                        className={'zug-plus zug-zust-knopf' + (zustaende.some(x => x.id === id) ? ' an' : '')}
                        aria-expanded={zustOffen === id}
                        onClick={()=>setZustOffen(zustOffen === id ? null : id)}>
                        {(() => {
                          const wechsel = zustaende.filter(x => x.id === id);
                          return !wechsel.length ? '＋ Zustand'
                            : wechsel.length <= 2
                              ? wechsel.map(x => (x.an ? '→ ' : '✕ ') + x.was).join(' · ')
                              : 'Zustände · ' + wechsel.length + ' geändert';
                        })()}</button>
                      {zustOffen === id && (
                        <span className="zug-zustaende">
                          {CONDITIONS.map(c => {
                            const hat = (ziel.zustaende || []).includes(c);
                            const vonSelbst = autoZustaende(id).includes(c) && !(z.ohne || []).includes(c);
                            const umgelegt = autoZustaende(id).includes(c)
                              ? (vonSelbst && !hat) : (z.zustand || []).includes(c);
                            const an = autoZustaende(id).includes(c) ? (hat || vonSelbst) : hat !== umgelegt;
                            return (
                              <button type="button" key={c}
                                className={'zust-chip' + (an ? ' an' : '') + (umgelegt ? ' neu' : '')}
                                aria-pressed={an}
                                onClick={()=>zustandUm(id, c)}>{c}</button>
                            );
                          })}
                        </span>
                      )}

                      {/* Die Teile des Schadens: woher, welche Art, wie viel,
                          und was das Ziel gegen diese Art hat. */}
                      {!flaeche && richtung === 'schaden' && (mitRettung || !mitSchalter || z.treffer) && (
                        <div className="zug-teile">
                          {teileVon(id).map(p => (
                            <div className={'zug-teil' + (p.mind ? ' mind-' + p.mind : '')} key={p.k}>
                              <span className="zug-teil-quelle">
                                <b>{p.quelle || (p.eigen ? 'Zusätzlich' : 'Schaden')}</b>
                                {p.wurf ? <i>{p.wurf}</i> : null}
                              </span>
                              <input className="zug-art" list="hb-schadensarten" value={p.art || ''}
                                placeholder="Art" aria-label={'Schadensart ' + (p.quelle || 'zusätzlich') + ' an ' + ziel.name}
                                onChange={e=>teilSetzen(id, p, 'art', e.target.value)} />
                              <ZahlFeld className="zug-zahl" sofort min={0} wert={p.wert} leerWert={0}
                                aria-label={'Schaden ' + (p.quelle || 'zusätzlich') + ' an ' + ziel.name}
                                onWert={v=>teilSetzen(id, p, 'wert', v)} />
                              <select className="zug-teil-mind" value={p.mind || ''}
                                aria-label={'Minderung ' + (p.quelle || 'zusätzlich') + ' an ' + ziel.name}
                                title="Resistenz halbiert, Verwundbarkeit verdoppelt, Immunität nimmt alles — je Schadensart"
                                onChange={e=>teilSetzen(id, p, 'mind', e.target.value)}>
                                {MINDERUNGEN.map(m => <option key={m.k} value={m.k}>{m.l}</option>)}
                              </select>
                              {p.eigen ? (
                                <button type="button" className="fx-del" title="Weg"
                                  onClick={()=>eigenesWeg(id, p.i)}>✕</button>
                              ) : <span className="zug-teil-platz" />}
                            </div>
                          ))}
                          <button type="button" className="zug-plus zug-teil-dazu"
                            title="Noch ein Teil — eine brennende Klinge, geweihtes Öl"
                            onClick={()=>eigenesDazu(id)}>＋ Teil</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Was nach diesem Zug weiterwirkt — mit Runden, damit der
              Tracker es zur rechten Zeit enden laesst. */}
          <div className="zug-block">
            <div className="zug-lauf">
              <label className="zug-lauf-an">
                <input type="checkbox" checked={lauf.an}
                  onChange={e=>setLauf(l => ({...l, an: e.target.checked}))} />
                <span>⏳ Wirkt weiter</span>
              </label>
              {lauf.an && (
                <>
                  <input className="zug-art zug-lauf-name" value={lauf.name} placeholder="Segen"
                    aria-label="Was weiterwirkt"
                    onChange={e=>setLauf(l => ({...l, name: e.target.value}))} />
                  <span className="zug-feld">
                    <span>Runden</span>
                    <ZahlFeld className="zug-zahl" sofort min={1} wert={lauf.runden} leerWert=""
                      placeholder="∞" aria-label="Wie viele Runden"
                      onWert={v=>setLauf(l => ({...l, runden: v}))} />
                  </span>
                  <label className="zug-lauf-an">
                    <input type="checkbox" checked={lauf.konz}
                      onChange={e=>setLauf(l => ({...l, konz: e.target.checked}))} />
                    <span>Konzentration</span>
                  </label>
                  <span className="zug-flaeche-hinweis">
                    {lauf.runden ? 'endet zu Beginn von ' + t.name + 's Zug in Runde ' + (runde + (+lauf.runden || 0))
                                 : 'läuft, bis es jemand beendet'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="zug-block">
            <div className="zug-label">Beschreibung — freiwillig</div>
            <textarea className="zug-frei" value={text} onChange={e=>setText(e.target.value)}
              placeholder="Was geschieht in diesem Zug?" aria-label="Beschreibung des Zuges" />
          </div>

          <div className="zug-block">
            <div className="zug-label">Kommt so ins Protokoll</div>
            <div className="zug-vorschau">
              <ProtokollZeilen log={vorschau} mitZahlen={true} />
            </div>
          </div>
        </div>

        <datalist id="hb-schadensarten">
          {SCHADENSARTEN.map(a2 => <option key={a2} value={a2} />)}
        </datalist>

        {pruefung && (
          <div className="zug-pruefung" role="alertdialog" aria-label="Da fehlt noch etwas">
            <div className="zug-pruefung-kopf">⚠ Da fehlt noch etwas</div>
            <ul>{pruefung.maengel.map((m, i) => <li key={i}>{m}</li>)}</ul>
            <div className="zug-pruefung-knoepfe">
              <button className="btn-cancel" onClick={()=>setPruefung(null)}>Zurück, ich ergänze es</button>
              <button className="btn-icon" onClick={()=>uebernehmen(pruefung.weiter, true)}>
                Trotzdem eintragen
              </button>
            </div>
          </div>
        )}

        <div className="zug-fuss">
          <span className="zug-hinweis">
            {maengel.length
              ? (maengel.length === 1 ? 'Eine Stelle sieht unfertig aus.' : maengel.length + ' Stellen sehen unfertig aus.')
              : 'Was hier steht, geht sofort in die Bögen.'}
          </span>
          <button className="btn-cancel" onClick={onAbbrechen}>Schließen</button>
          <button className={'btn-icon' + (maengel.length ? ' pruefen' : '')} onClick={()=>uebernehmen(true)}
            title="Eintragen und das Fenster für die nächste Aktion dieses Zuges offen lassen"
            disabled={leer}>+ und weiter</button>
          <button className={'btn-save' + (maengel.length ? ' pruefen' : '')} onClick={()=>uebernehmen(false)}
            disabled={leer}>{maengel.length ? '⚠ ' + knopf.replace('✓ ', '') : knopf}</button>
        </div>
      </div>
    </Fenster>
  );
};

// ── Zustandsfenster ──────────────────────────────────────────────
const ZustandWahl = ({ t, onZustand, onErschoepfung, onMarke, onSchliessen }) => (
  <div className="kampf-zust-panel" onClick={e=>e.stopPropagation()}>
    <div className="kampf-zust-titel">Zustände — {t.name}</div>
    <div className="kampf-zust-marken">
      <button type="button" className={'zust-marke gut' + (t.vorteil ? ' an' : '')}
        onClick={()=>onMarke('vorteil')}>👍 Vorteil</button>
      <button type="button" className={'zust-marke schlecht' + (t.nachteil ? ' an' : '')}
        onClick={()=>onMarke('nachteil')}>👎 Nachteil</button>
    </div>
    <div className="kampf-zust-chips">
      {CONDITIONS.map(z => (
        <button key={z} type="button"
          className={'zust-chip' + ((t.zustaende||[]).includes(z) ? ' an' : '')}
          onClick={()=>onZustand(z)}>{z}</button>
      ))}
    </div>
    <div className="kampf-zust-ersch">
      <div className="kampf-zust-untertitel">Erschöpfung (Stufe {t.erschoepfung||0}/6)</div>
      <div className="kampf-ersch-pips">
        {[1,2,3,4,5,6].map(i => (
          <button key={i} type="button"
            className={'ersch-pip' + ((t.erschoepfung||0) >= i ? ' an' : '')}
            aria-label={'Erschöpfung ' + i} aria-pressed={(t.erschoepfung||0) >= i}
            onClick={()=>onErschoepfung((t.erschoepfung||0) === i ? i-1 : i)}>{i}</button>
        ))}
      </div>
    </div>
    <button type="button" className="kampf-zust-zu" onClick={onSchliessen}>Schließen ✕</button>
  </div>
);

// ── Eine Karte ───────────────────────────────────────────────────
// ── Verwandeln ───────────────────────────────────────────────────
// Tiergestalt, Verwandlung, Gestaltwandel: die Figur bekommt eigene
// Trefferpunkte und eine eigene Rüstungsklasse. Schaden trifft zuerst
// die Gestalt; fällt sie auf 0, endet sie, und was übrig ist, geht auf
// die eigene Form (so steht es im Regelwerk). Die eigenen Trefferpunkte
// im Bogen bleiben derweil, wie sie sind.
//
// Aus einer Vorlage — den Tieren (SRD und eigene) oder der Gegnersammlung
// — oder von Hand.
const tpDurchschnitt = (vorlage) => {
  const m = String(vorlage.hpDice || '').match(/(\d+)\s*[dw]\s*(\d+)\s*(?:\+\s*(\d+))?/i);
  if (!m) return Math.max(1, +vorlage.hpMax || +vorlage.hp || 1);
  const [, anzahl, seiten, bonus] = m.map(Number);
  return Math.max(1, Math.floor(anzahl * (seiten + 1) / 2) + (bonus || 0));
};
const GestaltDialog = ({ t, tiere, enemies, onLaden, onVerwandeln, onAbbrechen }) => {
  const [art, setArt] = React.useState('vorlage');
  const [suche, setSuche] = React.useState('');
  const [name, setName] = React.useState('');
  const [tp, setTp] = React.useState(10);
  const [rk, setRk] = React.useState(12);
  React.useEffect(() => { if (onLaden) onLaden(); }, []);
  const q = suche.trim();
  const vorlagen = [
    ...(tiere || []).map(w => ({key: 't:' + w.name, name: w.name, hp: Math.max(1, +w.hp || 1), ac: +w.ac || 10,
      unter: ['Tier', w.cr != null && w.cr !== '' ? 'HG ' + w.cr : '', w.size].filter(Boolean).join(' · ')})),
    ...(enemies || []).map(e => ({key: 'g:' + e.id, name: e.name || 'Gegner', hp: tpDurchschnitt(e), ac: +e.ac || 10,
      unter: ['Gegner', e.type, e.cr != null && e.cr !== '' ? 'HG ' + e.cr : ''].filter(Boolean).join(' · ')})),
  ].filter(x => !q || containsFold(x.name, q) || containsFold(x.unter, q))
   .sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, 120);
  const handGeht = name.trim() && (+tp || 0) > 0 && (+rk || 0) > 0;
  return (
    <Fenster onClick={onAbbrechen}>
      <div className="form-modal gestalt-fenster" onClick={e=>e.stopPropagation()}>
        <div className="form-title">🐺 Verwandeln — {t.name}</div>
        <div className="einst-wahl">
          <button type="button" className={'einst-option' + (art === 'vorlage' ? ' aktiv' : '')} onClick={()=>setArt('vorlage')}>
            <b>Aus Vorlage</b><i>Tiere und Gegnersammlung</i></button>
          <button type="button" className={'einst-option' + (art === 'hand' ? ' aktiv' : '')} onClick={()=>setArt('hand')}>
            <b>Von Hand</b><i>Name, TP und RK eintragen</i></button>
        </div>
        {art === 'vorlage' ? (
          <>
            <input className="form-input" style={{marginTop:10}} value={suche} placeholder="Suchen — Wolf, Bär, Adler …"
              onChange={e=>setSuche(e.target.value)} autoFocus />
            <div className="gestalt-liste">
              {vorlagen.length === 0 && <div className="probe-leer">Nichts gefunden — oder die Tiere laden noch.</div>}
              {vorlagen.map(v => (
                <button type="button" key={v.key} className="gestalt-eintrag"
                  onClick={()=>onVerwandeln({name: v.name, hp: v.hp, hpMax: v.hp, ac: v.ac})}>
                  <b>{v.name}</b><i>{v.unter}</i><span>TP {v.hp} · RK {v.ac}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="gestalt-hand">
            <label className="form-group"><span className="form-label">Gestalt</span>
              <input className="form-input" value={name} placeholder="z. B. Brauner Bär" onChange={e=>setName(e.target.value)} autoFocus /></label>
            <label className="form-group"><span className="form-label">Trefferpunkte</span>
              <input className="form-input" type="number" min={1} value={tp} onChange={e=>setTp(e.target.value)} /></label>
            <label className="form-group"><span className="form-label">Rüstungsklasse</span>
              <input className="form-input" type="number" min={1} value={rk} onChange={e=>setRk(e.target.value)} /></label>
          </div>
        )}
        <div className="form-actions" style={{marginTop:12}}>
          <button className="btn-cancel" onClick={onAbbrechen}>Abbrechen</button>
          {art === 'hand' && (
            <button className="btn-save" disabled={!handGeht}
              onClick={()=>onVerwandeln({name: name.trim(), hp: +tp, hpMax: +tp, ac: +rk})}>🐺 Verwandeln</button>
          )}
        </div>
      </div>
    </Fenster>
  );
};

const KampfZeile = ({ t, karte, dran, wartet, onWert, onFenster, onZug, onDazwischen, onIni, onNotiz,
                      onNotizFertig, onZustand, onMarke,
                      onErschoepfung, onEntfernen, onBlatt, onTodes, auf, onAufklappen,
                      zustandOffen, setZustandOffen, detailOffen, setDetailOffen,
                      wirkungen, onWirkungEnde, onGestalt, onGestaltEnde }) => {
  // Wer dran ist, rueckt ins Bild. Auf dem Telefon steht sonst nach
  // "Naechster Zug" jemand anderes auf dem Schirm als der, der handelt.
  const eigen = React.useRef(null);
  React.useEffect(() => {
    if (dran && eigen.current) eigen.current.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }, [dran]);

  // In einer Gestalt zeigt die Zeile deren Werte; die eigenen stehen klein darunter.
  const g = t.gestalt || null;
  const zeigHp = g ? g.hp : (t.hp || 0), zeigMax = g ? g.hpMax : t.hpMax;
  const gesamtMax = Math.max(1, zeigMax || 1);
  const anteil = Math.max(0, Math.min(1, zeigHp / gesamtMax));
  const tot = !g && (t.hp || 0) <= 0;
  const farbe = anteil > 0.5 ? '#56b183' : anteil > 0.25 ? 'var(--inspiration)' : '#e05a5a';
  const lage = t.art === 'held' ? todesStand(t.deathSaves) : 'offen';

  return (
    <div ref={eigen} className={'kampf-zeile' + (dran ? ' dran' : '') + (wartet ? ' wartet' : '')
                    + (tot ? ' tot' : '')
                    + (t.art === 'held' && t.lager !== 'feind' ? ' held' : ' gegner')
                    + (t.lager ? ' nsc ' + t.lager : '')
                    + (auf ? ' auf' : ' zu')}>

      <div className="kampf-ini-feld">
        <input className="kampf-ini" type="number" value={t.ini === null ? '' : t.ini}
          placeholder="—" aria-label={'Initiative ' + t.name} title="Initiative eintragen"
          onChange={e=>onIni(e.target.value)} />
        <span className="kampf-ini-label">init.</span>
      </div>

      <div className="kampf-figur">
        {t.bild ? <img src={t.bild} alt="" />
          : <span>{t.lager === 'feind' ? '☠' : t.lager ? '🤝' : t.art === 'held' ? '🛡' : '💀'}</span>}
      </div>

      <div className="kampf-namensblock">
        {t.art === 'gegner' && t.vorlageId ? (
          <button className="kampf-name kampf-name-knopf" onClick={()=>onBlatt(t.vorlageId)}
            title="Werte nachschlagen">{t.name}<NameKuerzel karte={karte} id={t.id} /></button>
        ) : t.art === 'held' ? (
          <button className="kampf-name kampf-name-knopf"
            onClick={()=>setDetailOffen(detailOffen === t.id ? null : t.id)}
            title="Werte aus dem Bogen" aria-expanded={detailOffen === t.id}>{t.name}<NameKuerzel karte={karte} id={t.id} /></button>
        ) : (
          <span className="kampf-name">{t.name}<NameKuerzel karte={karte} id={t.id} /></span>
        )}
        {t.unterzeile && <div className="kampf-unter">{t.unterzeile}</div>}
        <div className="kampf-marken">
          {t.ini === null && <span className="kampf-warte">Initiative fehlt</span>}
          {t.fehlt && <span className="kampf-warte">nicht mehr im Abenteuer</span>}
          {t.passive != null && <span className="kampf-passiv" title="Passive Wahrnehmung">👁 {t.passive}</span>}
          {t.vorteil  && <span className="kampf-marke gut">👍 Vorteil</span>}
          {t.nachteil && <span className="kampf-marke schlecht">👎 Nachteil</span>}
          {g && <span className="kampf-marke gestalt" title="Verwandelt">🐺 {g.name}</span>}
          {(t.erschoepfung||0) > 0 && <span className="kampf-marke ersch">Erschöpfung {t.erschoepfung}</span>}
          {(t.zustaende||[]).map(z => (
            <button key={z} className="kampf-zustand" onClick={()=>onZustand(z)} title="Entfernen">{z} ✕</button>
          ))}
          {/* Was er haelt und was auf ihm liegt. Antippen beendet es. */}
          {(wirkungen || []).map(w => (
            <button key={w.id + w.rolle} type="button"
              className={'kampf-wirkung' + (w.rolle === 'auf' ? ' auf' : '') + (w.konz ? ' konz' : '')}
              onClick={()=>onWirkungEnde && onWirkungEnde(w.id)}
              title={(w.rolle === 'von' ? 'Hält ' : 'Von ' + w.von + ': ') + w.name
                     + (w.konz ? ' (Konzentration)' : '') + ' — antippen beendet es'}>
              {w.rolle === 'von' ? (w.konz ? '◎ ' : '⏳ ') : '◉ '}{w.name}
              {w.rolle === 'auf' && w.von ? <i> · {w.von}</i> : null}
              {w.rest != null ? <b> · {wirkungRest(w.rest)}</b> : null} ✕
            </button>
          ))}
          {(t.flags||[]).map(f => <span key={f} className="kampf-flag">{f}</span>)}
        </div>
        {/* Nur bei dem, der dran ist, und nur auf Knopfdruck: ein Fenster,
            das bei jedem Zugwechsel von allein aufginge, waere nach drei
            Runden abgeschaltet. */}
        {dran && onZug && (
          <button className="kampf-zug-knopf" onClick={onZug}
            title="Angriff, Zauber oder Beschreibung eintragen — die Trefferpunkte rechnet es mit">
            ✍ Zug eintragen
          </button>
        )}
        {/* Wer nicht an der Reihe ist, kann trotzdem handeln: eine
            legendäre Aktion, eine bereitgehaltene, ein Schauplatz. Der
            Knopf steht an derselben Stelle wie „Zug eintragen" — die
            beiden schliessen einander aus. Am Telefon nimmt ihn das
            Zuklappen mit, wie alles andere unter dem Namen auch. */}
        {!dran && onDazwischen && (
          <button className="kampf-zwischen-knopf" onClick={onDazwischen}
            title="Dazwischen handeln — der unterbrochene Zug geht danach weiter">
            ⚡ Dazwischen
          </button>
        )}
      </div>

      {/* Die Notiz der Spielleitung, nicht die des Spielers zu seinem Helden.
          Bei einem Helden bleibt sie ueber den Kampf hinaus stehen (sie liegt
          in der DM-Bibliothek); bei einem Gegner endet sie mit ihm — eine
          Notiz an Goblin 3 hat nach dem Kampf niemanden mehr, zu dem sie
          gehoert. Gesichert wird kurz nach dem Tippen und beim Verlassen des
          Feldes. */}
      <textarea className="kampf-notiz" value={t.notiz || ''} placeholder="Notiz…"
        aria-label={'Notiz zu ' + t.name} onChange={e=>onNotiz(e.target.value)}
        onBlur={()=>onNotizFertig && onNotizFertig()} />

      <button className="kampf-auf" onClick={onAufklappen} aria-expanded={!!auf}
        title={auf ? 'Zuklappen' : 'Notiz und Tasten zeigen'}
        aria-label={(auf ? 'Zuklappen: ' : 'Aufklappen: ') + t.name}>{auf ? '▾' : '▸'}</button>

      <div className="kampf-ac">AC {g ? g.ac : t.ac}</div>

      <div className="kampf-hp">
        <div className="kampf-hp-zahl">
          <b style={{color:farbe}}>{g ? g.hp : (t.hp||0) + (t.tempHp||0)}</b>
          <span>/ {zeigMax}</span>
          {!g && (t.tempHp||0) > 0 && <i className="kampf-temp">🛡+{t.tempHp}</i>}
        </div>
        <div className="kampf-balken">
          <div className="kampf-balken-fuell" style={{width:(anteil*100)+'%', background:farbe}} />
        </div>
        <div className="kampf-hp-unter">
          {g && <span className="kampf-eigen-tp">eigene {(t.hp||0)} / {t.hpMax} · RK {t.ac}</span>}
          {(t.tempHp||0) > 0 && <span className="kampf-temp">+{t.tempHp} Temp HP</span>}
          {(t.tempMaxHp||0) > 0 && <span className="kampf-maxtemp">+{t.tempMaxHp} Temp. Max</span>}
        </div>
      </div>

      <div className="kampf-tasten">
        <div className="kampf-tasten-grid">
          <button className="kt dmg"  title="1 Schaden"   onClick={()=>onWert('schaden', 1)}>-1</button>
          <button className="kt dmg"  title="5 Schaden"   onClick={()=>onWert('schaden', 5)}>-5</button>
          <button className="kt dmg breit" onClick={()=>onFenster('schaden')}>Schaden…</button>
          <button className="kt heal" title="1 heilen"    onClick={()=>onWert('heilung', 1)}>+1</button>
          <button className="kt heal" title="5 heilen"    onClick={()=>onWert('heilung', 5)}>+5</button>
          <button className="kt heal breit" onClick={()=>onFenster('heilung')}>Heilen…</button>
          <button className="kt temp weit" onClick={()=>onFenster('temp')}>+Temp HP</button>
          {t.art === 'held' ? (
            <button className="kt max breit" onClick={()=>onFenster('maxtemp')}
              title="Temporäre maximale Trefferpunkte — Heldenmahl, Aid, ein Segen für diesen Abend">+Temp Max</button>
          ) : (
            <button className="kt max breit" onClick={()=>onFenster('maxhp')}
              title="Maximale Trefferpunkte setzen">Max TP</button>
          )}
        </div>
        {g ? (
          <button className="kt gestalt aus" onClick={onGestaltEnde}
            title="Zurück in die eigene Gestalt">🐺 Gestalt beenden</button>
        ) : onGestalt ? (
          <button className="kt gestalt" onClick={onGestalt}
            title="In ein Tier oder etwas anderes verwandeln — eigene TP und RK">🐺 Verwandeln…</button>
        ) : null}
        <button className={'kt zust' + (zustandOffen === t.id ? ' offen' : '')}
          aria-expanded={zustandOffen === t.id}
          onClick={()=>setZustandOffen(zustandOffen === t.id ? null : t.id)}>Zustände</button>
        {zustandOffen === t.id && (
          <>
            <div className="kampf-zust-schirm" onClick={()=>setZustandOffen(null)} />
            <ZustandWahl t={t} onZustand={onZustand} onErschoepfung={onErschoepfung}
              onMarke={onMarke} onSchliessen={()=>setZustandOffen(null)} />
          </>
        )}
      </div>

      {/* Bei 0 Trefferpunkten wird gewuerfelt. Steht ausgeklappt da, sobald
          es soweit ist — danach zu suchen waere genau im falschen Moment. */}
      {t.art === 'held' && (tot || lage !== 'offen') && (
        <TodesWuerfe stand={t.deathSaves} onSetzen={onTodes} />
      )}

      {detailOffen === t.id && t.art === 'held' && (
        <div className="kampf-detail">
          {t.saves && (
            <div className="kampf-detail-block">
              <div className="kampf-detail-titel">Rettungswürfe</div>
              <div className="kampf-saves">
                {Object.keys(t.saves).map(k => (
                  <div className="kampf-save" key={k}>
                    <span>{AL[k]}</span><b>{fnum(t.saves[k])}</b>
                  </div>
                ))}
              </div>
            </div>
          )}
          {(t.effekte||[]).length > 0 && (
            <div className="kampf-detail-block">
              <div className="kampf-detail-titel">Wirkt gerade</div>
              <div className="kampf-effekte">
                {(t.effekte||[]).map((e,i) => (
                  <span className="kampf-effekt" key={i}>
                    {e.source}: {EFFECT_LABELS[e.target] || e.target} {effectText(e)}
                  </span>
                ))}
              </div>
            </div>
          )}
          {(t.effekte||[]).length === 0 && !t.saves && (
            <div className="kampf-detail-leer">Keine besonderen Werte.</div>
          )}
        </div>
      )}

      <button className="kampf-raus" onClick={onEntfernen}
        title="Aus dem Kampf nehmen" aria-label={t.name + ' aus dem Kampf nehmen'}>✕</button>
    </div>
  );
};

// ── Spontan zusammenstellen ──────────────────────────────────────
// Nicht jeder Kampf ist vorbereitet. Hier werden Gegner direkt gewaehlt,
// ohne den Umweg ueber eine gespeicherte Begegnung.
// Eine gespeicherte Begegnung in den laufenden Kampf holen. Frueher war
// das die Startseite des Trackers; sie stand jedem Kampf im Weg, der ohne
// Begegnung anfangen sollte — und das ist der Normalfall am Tisch.
const BegegnungWahl = ({ encounters, enemies, advId, onLaden, onAbbrechen }) => {
  const waehlbar = encounters.filter(e => !e.adventure || e.adventure === advId);
  return (
    <Fenster onClick={onAbbrechen}>
      <div className="form-modal" onClick={e=>e.stopPropagation()} style={{maxWidth:520}}>
        <div className="form-title">📋 Begegnung laden</div>
        {waehlbar.length === 0 ? (
          <p className="kampf-leer">
            Keine Begegnung in diesem Abenteuer. Lege eine unter 📚 Datenbank › Begegnungen an.
          </p>
        ) : (
          <div className="kampf-start-liste">
            {waehlbar.map(b => {
              const anzahl  = (b.enemies||[]).reduce((s,t)=>s+(+t.count||1), 0);
              const fehlend = (b.enemies||[]).filter(t => !enemies.some(g=>g.id===t.enemyId)).length;
              return (
                <button key={b.id} className="kampf-start-eintrag"
                  disabled={anzahl === 0 || fehlend === anzahl}
                  onClick={()=>onLaden(b)}>
                  <span className="kampf-start-name">{b.name}</span>
                  <span className="kampf-start-sub">
                    {b.difficulty} · {anzahl} Gegner
                    {fehlend ? ' · ' + fehlend + ' Gegner fehlt in der Sammlung' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="form-actions">
          <button className="btn-cancel" onClick={onAbbrechen}>Abbrechen</button>
        </div>
      </div>
    </Fenster>
  );
};

// Was die Spielleitung einer KI vorlegt, damit hinten eine Gegnerliste
// herauskommt, die dieses Fenster lesen kann. Der letzte Absatz bleibt
// offen — dort steht, wer diesmal im Weg steht.
const KAMPF_KI_ANWEISUNG = [
  'Erstelle mir eine Gegnerliste für einen Kampf in Dungeons & Dragons 5e',
  'auf Deutsch. Antworte nur mit der Liste: keine Einleitung, keine',
  'Erklärung, keine Tabelle, keine Überschriften, keine Werteblöcke.',
  '',
  'Eine Zeile je Gegnerart, in dieser Form:',
  '  <Anzahl>x <Name> | <Trefferpunkte> TP | RK <Rüstungsklasse>',
  '',
  'Dabei gilt:',
  '- Die Anzahl darfst du weglassen, wenn es nur einer ist.',
  '- Trefferpunkte als feste Zahl oder als Würfel: „7 TP" oder „2W6 TP".',
  '  Gewürfelt wird hier, für jeden Gegner einzeln.',
  '- Gegner mit ihrem deutschen Namen: „Goblin", „Wolf", „Skelett".',
  '- Nur Name, Trefferpunkte und Rüstungsklasse — alles Weitere',
  '  (Angriffe, Zauber, Fähigkeiten) bleibt beim Spielleiter.',
  '- Keine Zwischenüberschriften, keine Gruppen, keine Gesamtsumme.',
  '',
  'Beispiel:',
  '4x Goblin | 7 TP | RK 15',
  'Goblin-Boss | 21 TP | RK 17',
  '2x Wolf | 2W6+2 TP | RK 13',
  '',
  'Und das soll im Weg stehen:',
  '',
].join('\n');

// Eine Zeile aus einem Namen: steht er in der Gegnersammlung, kommt die
// Vorlage mit — mit ihren Trefferwürfeln, ihrer Rüstungsklasse und der
// Kennung, an der später das Blatt hängt. Was die Liste selbst
// mitgebracht hat, sticht die Vorlage: wer „Goblin | 12 TP" schreibt,
// meint zwölf.
const gegnerZeile = (enemies, gelesen) => {
  const v = dbEintrag(enemies, gelesen.name);
  if (!v) return {...gelesen, ac: gelesen.ac === null ? '' : String(gelesen.ac), vorlageId: null};
  return {
    name: v.name,                               // Schreibweise der Sammlung
    tp: gelesen.tp || String(v.hpDice || v.hpMax || ''),
    ac: gelesen.ac === null ? String(v.ac || '') : String(gelesen.ac),
    anzahl: gelesen.anzahl,
    vorlageId: v.id,
  };
};

const NothelferFenster = ({ enemies, onAnlegen, onAbbrechen }) => {
  const [zeilen, setZeilen] = React.useState([{name:'', tp:'', ac:'', anzahl:1, vorlageId:null}]);
  const setZeile = (i, p) => setZeilen(z => z.map((x, j) => j === i ? {...x, ...p} : x));
  const gute = zeilen.filter(z => (z.name || '').trim());
  const leerZeile = {name:'', tp:'', ac:'', anzahl:1, vorlageId:null};

  // Der eingefügte Text wird zu Zeilen — nicht zu Gegnern. In die
  // Initiative geht erst der Knopf unten, und bis dahin steht jede Zahl
  // zum Ändern da.
  const uebernehmen = (roh) => {
    const g = gegnerAusText(roh);
    if (!g.length) return {gut: false, meldung: 'Daraus lässt sich nichts lesen. Eine Zeile je Gegner.'};
    const reihen = g.map(x => gegnerZeile(enemies, x));
    setZeilen(z => z.filter(x => (x.name || '').trim()).concat(reihen, [leerZeile]));
    const summe = reihen.reduce((s, x) => s + x.anzahl, 0);
    const ausDb = reihen.filter(x => x.vorlageId).length;
    return {gut: true, meldung: 'Übernommen: ' + reihen.length + (reihen.length === 1 ? ' Zeile' : ' Zeilen')
      + (summe !== reihen.length ? ', zusammen ' + summe + ' Gegner' : '')
      + (ausDb ? ' — ' + ausDb + ' davon aus der Sammlung, mit allem, was dort steht' : '')
      + '. Sieh sie durch, bevor sie in den Kampf gehen.'};
  };

  const fertig = () => onAnlegen(gute.map(z => ({
    name: z.name.trim(), tp: z.tp, ac: z.ac, vorlageId: z.vorlageId || null,
    anzahl: Math.max(1, Math.min(40, +z.anzahl || 1)),
  })));
  const taste = (e) => { if (e.key === 'Enter') fertig(); };
  const summe = gute.reduce((s, z) => s + Math.max(1, Math.min(40, +z.anzahl || 1)), 0);

  return (
    <Fenster onClick={onAbbrechen}>
      <div className="form-modal" style={{maxWidth:520}} onClick={e=>e.stopPropagation()}>
        <div className="form-title">✚ Nothelfer</div>
        <div className="einst-hinweis" style={{marginTop:0,marginBottom:12}}>
          Für den Wächter, der im Abenteuerbuch mit einem Satz abgehandelt ist.
          Sie kommen sofort in die Initiative und wandern nicht in die Gegnersammlung.
        </div>

        <ListeEinfuegen anweisung={KAMPF_KI_ANWEISUNG} aufschrift="Gegnerliste einfügen"
          onText={uebernehmen}
          platzhalter={'Eine Zeile je Gegner:\n\n4x Goblin | 7 TP | RK 15\nGoblin-Boss | 21 TP | RK 17\nWächter am Tor | 2W6 | 13'} />

        {/* Die Gegnersammlung als Vorschlagsliste — einmal für alle Zeilen. */}
        <datalist id="hb-db-gegner">
          {(enemies || []).map(e => <option key={e.id} value={e.name} />)}
        </datalist>

        <div className="not-zeilen">
          {/* Ausgefüllt sagen drei Zahlen nebeneinander nicht mehr, welche
              welche ist — deshalb stehen die Spalten oben angeschrieben. */}
          <div className="not-neu not-kopf">
            <span className="not-name">Name</span>
            <span>TP</span><span>RK</span><span>Anz.</span><span></span>
          </div>
          {zeilen.map((z, i) => (
            <div className={'not-neu' + (z.vorlageId ? ' aus-sammlung' : '')} key={i}>
              <input className="form-input not-name" autoFocus={i === 0} maxLength={60}
                list="hb-db-gegner" value={z.name}
                placeholder="z.B. Wächter am Tor"
                title={z.vorlageId ? 'Aus der Gegnersammlung — kommt mit Blatt und Bild'
                                   : 'Aus dem Stegreif'}
                onChange={e=>{
                  // Steht der Name in der Sammlung, kommt die Vorlage mit.
                  // Was schon in der Zeile steht, bleibt stehen.
                  const v = dbEintrag(enemies, e.target.value);
                  setZeile(i, {name: e.target.value, vorlageId: v ? v.id : null,
                    tp: z.tp || (v ? String(v.hpDice || v.hpMax || '') : ''),
                    ac: z.ac || (v ? String(v.ac || '') : '')});
                }} onKeyDown={taste} />
              {/* Trefferpunkte als Feld und nicht als Zahlenfeld: „2W6"
                  soll hier stehen dürfen, gewürfelt wird beim Anlegen. */}
              <input className="form-input" maxLength={12} placeholder="TP" value={z.tp}
                onChange={e=>setZeile(i, {tp: e.target.value})} onKeyDown={taste} />
              <input className="form-input" maxLength={3} placeholder="RK" value={z.ac}
                onChange={e=>setZeile(i, {ac: e.target.value})} onKeyDown={taste} />
              <input className="form-input" maxLength={2} placeholder="Anz." value={z.anzahl}
                onChange={e=>setZeile(i, {anzahl: e.target.value})} onKeyDown={taste} />
              <button className="konz-weg" title="Zeile weg"
                onClick={()=>setZeilen(z2 => z2.length > 1 ? z2.filter((_, j) => j !== i)
                                                          : [leerZeile])}>✕</button>
            </div>
          ))}
          <button className="bj-taste" onClick={()=>setZeilen(z => [...z, leerZeile])}>
            + Noch eine Zeile
          </button>
        </div>

        <div className="einst-hinweis" style={{marginTop:10}}>
          Die Initiative wird gewürfelt. Leere Felder bedeuten 1 Trefferpunkt und
          Rüstungsklasse 10; „2W6" wird für jeden Gegner einzeln geworfen.
          <b> Namen aus der Gegnersammlung</b> — hervorgehoben — bringen ihre Werte,
          ihr Blatt und ihr Bild mit; wer die Zahlen daneben ändert, ändert sie
          für diesen Kampf.
        </div>
        <div className="form-actions">
          <button className="btn-cancel" onClick={onAbbrechen}>Abbrechen</button>
          <button className="btn-save" disabled={!gute.length} onClick={fertig}>
            {gute.length ? (summe === 1 ? 'In den Kampf' : summe + ' in den Kampf') : 'Noch kein Name'}
          </button>
        </div>
      </div>
    </Fenster>
  );
};

const SpontanWahl = ({ enemies, laufend, onStarten, onAbbrechen }) => {
  const [suche, setSuche] = React.useState('');
  const [gewaehlt, setGewaehlt] = React.useState([]);

  const q = suche.trim();
  const treffer = enemies
    .filter(e => !q || containsFold(e.name||'', q) || containsFold((e.tags||[]).join(' '), q)
                 || containsFold(e.type||'', q))
    .sort((a,b) => crRang(a.cr)-crRang(b.cr) || (a.name||'').localeCompare(b.name||'','de'))
    .slice(0, q ? 25 : 15);

  const hinzu = (e) => setGewaehlt(g => {
    const drin = g.find(x => x.enemyId === e.id);
    return drin ? g.map(x => x.enemyId===e.id ? {...x, count:x.count+1} : x)
                : [...g, {enemyId:e.id, count:1, name:e.name}];
  });
  const anzahlSetzen = (id, n) => setGewaehlt(g => g.map(x => x.enemyId===id ? {...x, count:Math.max(1,n)} : x));
  const entfernen = (id) => setGewaehlt(g => g.filter(x => x.enemyId !== id));

  const gesamt = gewaehlt.reduce((s,x) => s + x.count, 0);

  return (
    <Fenster onClick={onAbbrechen}>
      <div className="form-modal spontan" onClick={e=>e.stopPropagation()}>
        <div className="form-title">
          {laufend ? '⚡ Gegner in den Kampf holen' : '⚡ Spontaner Kampf'}
        </div>

        {gewaehlt.length > 0 && (
          <div className="spontan-gewaehlt">
            {gewaehlt.map(x => {
              const g = enemies.find(e => e.id === x.enemyId);
              return (
                <div className="spontan-teil" key={x.enemyId}>
                  <span className="spontan-teil-name">
                    {x.name}
                    {g && <i>HG {g.cr} · RK {g.ac} · {g.hpMax} TP</i>}
                  </span>
                  <ZahlFeld className="form-input spontan-zahl" min={1} max={30}
                    wert={x.count} aria-label={'Anzahl ' + x.name}
                    onWert={v =>anzahlSetzen(x.enemyId, v)} />
                  <button type="button" className="fx-del" title="Entfernen"
                    onClick={()=>entfernen(x.enemyId)}>✕</button>
                </div>
              );
            })}
          </div>
        )}

        <input className="form-input spontan-suche" value={suche} autoFocus
          placeholder={enemies.length + ' Gegner durchsuchen…'} aria-label="Gegner suchen"
          onChange={e=>setSuche(e.target.value)} />

        <div className="spontan-treffer">
          {treffer.length === 0 ? (
            <div className="spontan-leer">Kein Gegner gefunden.</div>
          ) : treffer.map(e => (
            <button type="button" key={e.id} className="spontan-zeile" onClick={()=>hinzu(e)}>
              <span className="spontan-bild">
                {e.image ? <img src={e.image} alt="" /> : <span>💀</span>}
              </span>
              <span className="spontan-text">
                <b>{e.name}</b>
                <i>{e.size} · {e.type}</i>
              </span>
              <span className="spontan-werte">
                <span className="gegner-hg">HG {e.cr}</span>
                RK {e.ac} · {e.hpMax} TP
              </span>
            </button>
          ))}
        </div>

        <div className="form-actions">
          <button className="btn-cancel" onClick={onAbbrechen}>Abbrechen</button>
          <button className="btn-save" disabled={gesamt === 0}
            onClick={()=>onStarten(gewaehlt)}>
            {gesamt === 0 ? 'Noch nichts gewählt'
              : laufend ? gesamt + ' Gegner dazunehmen'
                        : 'Kampf mit ' + gesamt + (gesamt===1?' Gegner':' Gegnern') + ' starten'}
          </button>
        </div>
      </div>
    </Fenster>
  );
};

// ── Die Seitenspalte ─────────────────────────────────────────────
// Oben die Helden des Abenteuers mit ihrem Stand, unten die ganze
// Gegnersammlung mit einem Pluszeichen je Zeile. So kommt der Nachzuegler
// mit einem Klick in den Kampf, ohne Umweg ueber ein Fenster.
const KampfSeite = ({ helden, nsc, setDefs, enemies, imKampf, ueberlagert, onZu,
                      onGegnerDazu, onHeldDazu, onNscDazu }) => {
  const [suche, setSuche] = React.useState('');
  const q = suche.trim();
  const treffer = enemies
    .filter(e => !q || containsFold(e.name||'', q) || containsFold((e.tags||[]).join(' '), q)
                 || containsFold(e.type||'', q))
    .sort((a,b) => (a.name||'').localeCompare(b.name||'','de'))
    .slice(0, 200);

  return (
    <aside className="kampf-seite">
      <div className="kampf-seite-kopf">
        <span>⚔ Helden</span>
        {ueberlagert
          ? <button className="kampf-seite-zu" onClick={onZu} aria-label="Spalte schließen">✕</button>
          : <span className="kampf-seite-rechts">im Kampf</span>}
      </div>
      <div className="kampf-seite-helden">
        {helden.length === 0 && <div className="kampf-seite-leer">Kein Held im Abenteuer.</div>}
        {helden.map(h => {
          const w = charWerte(h, setDefs);
          const gesamt = Math.max(1, w.maxHp || 1);
          const anteil = Math.max(0, Math.min(1, (w.hp||0) / gesamt));
          const farbe = anteil > 0.5 ? '#56b183' : anteil > 0.25 ? 'var(--inspiration)' : '#e05a5a';
          const drin = imKampf.has(h.id);
          return (
            <div className={'kampf-seite-held' + (drin ? '' : ' draussen')} key={h.id}>
              <div className="kampf-seite-figur">{h.portrait ? <img src={h.portrait} alt="" /> : <span>🛡</span>}</div>
              <div className="kampf-seite-text">
                <b>{h.name}</b>
                <i>{h.charClass} {h.level} · AC {w.ac}</i>
                <div className="kampf-balken klein">
                  <div className="kampf-balken-fuell" style={{width:(anteil*100)+'%', background:farbe}} />
                </div>
                {(w.tempHp||0) > 0 && <span className="kampf-temp">+{w.tempHp} Temp HP</span>}
              </div>
              <div className="kampf-seite-zahl">
                <b style={{color:tinte(farbe)}}>{(w.hp||0) + (w.tempHp||0)}</b>/{w.maxHp}
                {!drin && (
                  <button className="kampf-seite-plus" title="In den Kampf holen"
                    onClick={()=>onHeldDazu(h)}>+</button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {(nsc || []).length > 0 && (
        <>
          <div className="kampf-seite-kopf nsc">
            <span>🎭 NSC</span>
            <span className="kampf-seite-rechts">{nsc.length}</span>
          </div>
          <div className="kampf-seite-helden">
            {nsc.map(c => {
              const w = charWerte(c, setDefs);
              const gesamt = Math.max(1, w.maxHp || 1);
              const anteil = Math.max(0, Math.min(1, (w.hp||0) / gesamt));
              const art = nscArt(c);
              const drin = imKampf.has(c.id);
              return (
                <div className={'kampf-seite-held' + (drin ? '' : ' draussen')} key={c.id}>
                  <div className="kampf-seite-figur">{c.portrait ? <img src={c.portrait} alt="" /> : <span>{art.zeichen}</span>}</div>
                  <div className="kampf-seite-text">
                    <b>{c.name}</b>
                    <i style={{color:tinte(art.farbe)}}>{art.imKampf} · AC {w.ac}</i>
                    <div className="kampf-balken klein">
                      <div className="kampf-balken-fuell" style={{width:(anteil*100)+'%', background:art.farbe}} />
                    </div>
                  </div>
                  <div className="kampf-seite-zahl">
                    <b style={{color:tinte(art.farbe)}}>{(w.hp||0) + (w.tempHp||0)}</b>/{w.maxHp}
                    {!drin && (
                      <button className="kampf-seite-plus" title={c.name + ' dazunehmen'}
                        aria-label={c.name + ' dazunehmen'} onClick={()=>onNscDazu(c)}>+</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="kampf-seite-kopf gegner">
        <span>💀 Gegner</span>
        <span className="kampf-seite-rechts">{enemies.length}</span>
      </div>
      <input className="kampf-seite-suche" value={suche} placeholder="🔍 Suchen…"
        aria-label="Gegner suchen" onChange={e=>setSuche(e.target.value)} />
      <div className="kampf-seite-gegner">
        {enemies.length === 0 ? (
          <div className="kampf-seite-leer">
            Noch keine Gegner. Unter 📚 Datenbank › 💀 Gegner eine Sammlung einlesen.
          </div>
        ) : treffer.length === 0 ? (
          <div className="kampf-seite-leer">Kein Gegner gefunden.</div>
        ) : treffer.map(e => (
          <div className="kampf-seite-gzeile" key={e.id}>
            <span className="kampf-seite-gtext">
              <b>{e.name}</b>
              <i>HP {e.hpMax} · AC {e.ac}</i>
            </span>
            <button className="kampf-seite-plus" title={e.name + ' dazunehmen'}
              aria-label={e.name + ' dazunehmen'} onClick={()=>onGegnerDazu(e)}>+</button>
          </div>
        ))}
      </div>
    </aside>
  );
};

// ── Der Kampf ────────────────────────────────────────────────────
const KampfAnsicht = ({ kampf, setKampf, enemies, encounters, helden: heldenRoh, nsc, setDefs,
                        abenteuer, advId, ansagen, onAnsageWeg, onSchliessen, onGegnerBlatt, onFrage,
                        onHeldAendern, heldNotizen, onHeldNotiz, onHeldNotizSichern, planerBegegnung,
                        tiere, onTiereLaden, serverKampf, onServerUebernehmen, onServerBeenden }) => {
  // Ueberall, wo ein Bogen zu einem Teilnehmer gesucht wird, zaehlen
  // Helden und NSC gleich: beide sind Boegen. Getrennt bleiben sie nur
  // dort, wo es um die Gruppe geht — beim Aufstellen und in der Spalte.
  const helden = React.useMemo(() => [...(heldenRoh || []), ...(nsc || [])], [heldenRoh, nsc]);
  const [zustandOffen, setZustandOffen] = React.useState(null);
  const [detailOffen, setDetailOffen] = React.useState(null);
  const [spontan, setSpontan] = React.useState(false);
  const [begegnungOffen, setBegegnungOffen] = React.useState(false);
  const [nothelferOffen, setNothelferOffen] = React.useState(false);
  const [protokollOffen, setProtokollOffen] = React.useState(false);
  const [karteOffen, setKarteOffen] = React.useState(false);
  const [protokollTab, setProtokollTab] = React.useState('jetzt');
  // Zaehlt jeden beendeten Kampf mit. Er steht am Archiv als Schluessel,
  // damit es nach einem Ende neu aus dem Speicher liest.
  const [archivStand, setArchivStand] = React.useState(0);
  const [mitZahlen, setMitZahlen] = React.useState(true);
  const [mitKarte, setMitKarte] = React.useState(true);
  const [kopiert, setKopiert] = React.useState(null);
  const [wertDlg, setWertDlg] = React.useState(null);   // {id, modus}
  const [zugFenster, setZugFenster] = React.useState(null);   // {id, ansage}
  // Auf dem Telefon traegt jede Zeile sonst ihren ganzen Tastenblock —
  // fuenf Figuren sind dann fast zwei Bildschirme, ohne dass man die
  // Reihenfolge sieht. Aufgeklappt ist, wer dran ist, und was man antippt.
  const [zeileOffen, setZeileOffen] = React.useState(null);
  const [mehrOffen, setMehrOffen] = React.useState(false);
  // Am schmalen Schirm liegt die Seitenspalte uebereinander statt daneben.
  const [seiteOffen, setSeiteOffen] = React.useState(false);

  // Der Tracker geht in der Vorbereitung auf: die Helden stehen schon da,
  // Gegner und Initiativen kommen dazu. Frueher stand hier eine Startseite
  // mit der Begegnungsliste — die war im Weg, weil der haeufigste Fall
  // keiner Begegnung entspricht: die Gruppe laeuft in etwas hinein, und
  // die Gegner kommen einzeln dazu. Wer eine vorbereitete Begegnung will,
  // laedt sie hier nach; aufgestellt ist dann alles.
  React.useEffect(() => {
    if (!kampf || !kampf.aktiv) {
      setKampf(kampfAufstellen({name: 'Kampf', enemies: []}, enemies, heldenRoh, setDefs));
    }
  }, []);

  // Bis v4.1 lag die Heldennotiz im Kampf und war mit ihm weg. Ein Kampf,
  // der jetzt noch offen ist, traegt seine Notizen also im alten Feld —
  // die werden einmalig herausgehoben, damit sie nicht doch noch
  // verlorengehen. Danach ist die Bibliothek die einzige Quelle.
  React.useEffect(() => {
    if (!kampf || !kampf.aktiv) return;
    const alt = kampf.teilnehmer.filter(t => t.art === 'held' && t.notiz
                                             && !((heldNotizen || {})[t.charId]));
    if (!alt.length) return;
    alt.forEach(t => onHeldNotiz(t.charId, t.notiz));
    setKampf(k => k && ({...k, teilnehmer: k.teilnehmer.map(t =>
      t.art === 'held' ? {...t, notiz: ''} : t)}));
  }, []);

  // Bis v5.6 fuehrte der Kampf die Erschöpfung der Helden selbst. Steht in
  // einem offenen Kampf noch eine, und der Bogen kennt keine, wandert sie
  // einmal hinueber — sonst waere sie beim Umstellen stillschweigend weg.
  React.useEffect(() => {
    if (!kampf || !kampf.aktiv) return;
    const alt = kampf.teilnehmer.filter(t => t.art === 'held' && (+t.erschoepfung || 0) > 0);
    if (!alt.length) return;
    alt.forEach(t => {
      const h = (helden || []).find(x => x.id === t.charId);
      if (h && !(+h.erschoepfung)) onHeldAendern(h.id, {erschoepfung: +t.erschoepfung}, h.name);
    });
    setKampf(k => k && ({...k, teilnehmer: k.teilnehmer.map(t =>
      t.art === 'held' ? {...t, erschoepfung: 0} : t)}));
  }, []);

  // Wer am Zug ist, gehoert ins Protokoll — und zwar gleich, wodurch er
  // es wurde. Am Knopf "Naechster Zug" zu haengen liess genau die Faelle
  // aus, in denen niemand ihn drueckt: die allererste Runde, das
  // Wuerfeln der Initiative, ein Nachzuegler, der sich davorschiebt, eine
  // Figur, die aus der Reihe genommen wird. Deshalb haengt der Eintrag am
  // Zustand.
  //
  // Der Schluessel ist Runde und Figur zusammen: dieselbe Figur in der
  // naechsten Runde ist ein neuer Zug, dieselbe Figur nach dem dritten
  // Neuzeichnen nicht.
  const dranRoh = (kampf && kampf.aktiv && !inVorbereitung(kampf))
    ? kampf.teilnehmer[kampf.zug] : null;
  const zugSchluessel = dranRoh ? kampf.runde + ':' + dranRoh.id : null;
  const zuletztAmZug = React.useRef(undefined);
  if (zuletztAmZug.current === undefined) {
    // Beim Oeffnen eines laufenden Kampfes steht schon im Protokoll, wer
    // dran ist. Ohne diese Zeile stuende es nach jedem Aufklappen erneut da.
    const frueher = [...((kampf && kampf.log) || [])].reverse().find(e => e.art === 'zug');
    zuletztAmZug.current = frueher ? frueher.r + ':' + frueher.id : null;
  }
  React.useEffect(() => {
    if (!zugSchluessel || zuletztAmZug.current === zugSchluessel) return;
    zuletztAmZug.current = zugSchluessel;
    const c = dranRoh.art === 'held' ? helden.find(h => h.id === dranRoh.charId) : null;
    const name  = c ? c.name : (dranRoh.name || '');
    const unter = c ? ((c.race ? c.race + ' · ' : '') + c.charClass + ' ' + c.level) : '';
    protokollieren({art: 'zug', id: dranRoh.id,
      wer: name + (unter ? ' (' + unter + ')' : '')});
  }, [zugSchluessel]);

  // Die Schritte zum Zuruecknehmen. Sie leben nur, solange der Tracker
  // offen ist — ein Rueckgaengig nach dem Neuladen wuerde auf einen Stand
  // zielen, den niemand mehr vor Augen hat. `offen` ist der Schritt, in
  // den der laufende Handgriff gerade schreibt; er schliesst sich, sobald
  // der Handgriff durch ist.
  // Hat ein Held seine Konzentration inzwischen geloest — im Bogen, auf
  // seinem Geraet —, endet auch, was er damit hielt. Nur bei leerer
  // Konzentration: beim Wechsel auf einen neuen Zauber stehen Bogen und
  // Liste einen Augenblick lang verschieden da, und das ist kein Ende.
  React.useEffect(() => {
    if (!kampf || !kampf.aktiv || inVorbereitung(kampf)) return;
    const weg = (kampf.laufend || []).filter(w => {
      if (!w.konz || w.seite !== 'held') return false;
      const t = (kampf.teilnehmer || []).find(x => x.id === w.vonId);
      const h = t && (helden || []).find(x => x.id === t.charId);
      return !!h && !(h.konzentration && h.konzentration.name);
    });
    if (!weg.length) return;
    setKampf(k => k && mitLogRoh({...k, laufend: (k.laufend || []).filter(w => !weg.some(x => x.id === w.id))},
      weg.map(w => ({art: 'wirkungAus', r: k.runde, was: w.name, wer: w.von}))));
  }, [helden]);

  const rueckStapel = React.useRef([]);
  const rueckOffen  = React.useRef(null);
  const [, setRueckZahl] = React.useState(0);

  // Ein Bild lang gibt es noch keinen Kampf — der Effekt oben stellt ihn
  // auf. Etwas anzuzeigen, das sofort wieder verschwindet, waere Flackern.
  if (!kampf || !kampf.aktiv) return null;

  // Alles, was aus dem Bogen kommt, wird bei jedem Rendern neu gelesen:
  // Ruestungsklasse, Trefferpunkte, Immunitaeten, Rettungswuerfe. Legt ein
  // Held mitten im Kampf einen Schild an, steht seine RK hier sofort
  // richtig — und was hier eingetragen wird, steht dort sofort.
  const liste = kampf.teilnehmer.map(t => {
    if (t.art !== 'held') return t;
    const c = helden.find(h => h.id === t.charId);
    if (!c) return {...t, fehlt: true, name: t.name || 'Fehlt', hp: 0, hpMax: 1, ac: 10};
    const w = charWerte(c, setDefs);
    return {...t,
      name: c.name,
      unterzeile: (c.race ? c.race + ' · ' : '') + c.charClass + ' ' + c.level,
      ac: w.ac, hpMax: w.maxHp, hp: w.hp, tempHp: w.tempHp, dex: w.dex,
      tempMaxHp: +c.tempMaxHp || 0,
      deathSaves: c.deathSaves || TODES_LEER,
      // Die Erschöpfung steht seit v5.7 im Bogen — die Rast setzt sie,
      // und der Tracker liest sie von dort, statt eine eigene zu führen.
      erschoepfung: Math.max(0, Math.min(6, +c.erschoepfung || 0)),
      notiz: (heldNotizen || {})[c.id] || '',
      bild: c.portrait || null,
      passive: w.passive, saves: w.saves, effekte: w.effekte,
      flags: w.flags.map(f => f.label),
    };
  });
  // In der Vorbereitung ist niemand am Zug. Die Reihe steht schon, aber
  // gehandelt hat noch keiner — wer dort hervorgehoben ist, sieht aus,
  // als warte die Gruppe auf ihn.
  const amZug = inVorbereitung(kampf) ? null : (liste[kampf.zug] || null);

  // Dazwischen: eine legendäre Aktion, eine bereitgehaltene Aktion, ein
  // Schauplatz, der sich rührt. Der Zug bleibt stehen, wo er steht —
  // hier handelt nur jemand anders, und danach geht es weiter, wo es
  // unterbrochen wurde. Steht die Kennung für niemanden mehr (der
  // Gegner ist inzwischen weg), ist es keine Unterbrechung mehr.
  const zwischen = (!inVorbereitung(kampf) && kampf.zwischen)
    ? (liste.find(t => t.id === kampf.zwischen) || null) : null;
  const handelnd = zwischen || amZug;
  const imKampf = new Set(kampf.teilnehmer.filter(t => t.art === 'held').map(t => t.charId));

  // Was zum Kampf gehoert, bleibt im Kampf.
  const aendernKampf = (id, fn) =>
    setKampf(k => ({...k, teilnehmer: k.teilnehmer.map(t => t.id===id ? fn(t) : t)}));
  const [gestaltDlg, setGestaltDlg] = React.useState(null);   // Kennung dessen, der sich verwandelt

  // Vor einem Handgriff: den Stand ablegen. `ganz` heisst, die Reihe
  // selbst aendert sich (jemand kommt dazu oder geht, Initiativen), und
  // beim Zuruecknehmen kommt die ganze Aufstellung zurueck.
  const merken = (was, ganz) => {
    const schritt = {was, ganz: !!ganz, kampf, helden: {}};
    rueckStapel.current = [...rueckStapel.current.slice(-(RUECK_MAX - 1)), schritt];
    rueckOffen.current = schritt;
    // Alles, was der Handgriff schreibt, geschieht in diesem Durchlauf.
    setTimeout(() => { if (rueckOffen.current === schritt) rueckOffen.current = null; }, 0);
    setRueckZahl(n => n + 1);
  };
  // Derselbe Weg in den Bogen wie vorher — nur dass der offene Schritt
  // mitschreibt, was dort vorher stand.
  const heldAendern = (charId, patch, name) => {
    rueckHeldMerken(rueckOffen.current, (helden || []).find(h => h.id === charId), patch);
    onHeldAendern(charId, patch, name);
  };
  const rueckLetzter = rueckStapel.current[rueckStapel.current.length - 1] || null;
  const rueckgaengig = () => {
    const schritt = rueckStapel.current[rueckStapel.current.length - 1];
    if (!schritt) return;
    const ausfuehren = () => {
      rueckStapel.current = rueckStapel.current.slice(0, -1);
      rueckOffen.current = null;
      Object.keys(schritt.helden).forEach(id => {
        const rec = schritt.helden[id];
        if ((helden || []).some(h => h.id === id)) onHeldAendern(id, rec.alt, rec.name);
      });
      // Wer davor dran war, steht schon im Protokoll — ohne das hier
      // schriebe der Zugwechsel ihn gleich ein zweites Mal hinein.
      const vor = schritt.kampf;
      const dran = (vor.teilnehmer || [])[vor.zug];
      zuletztAmZug.current = dran ? vor.runde + ':' + dran.id : null;
      setKampf(k => k ? rueckKampf(k, schritt) : k);
      setRueckZahl(n => n + 1);
    };
    const konflikte = rueckKonflikte(schritt, helden);
    if (konflikte.length) {
      onFrage('Seit diesem Handgriff hat jemand außerhalb des Trackers etwas geändert — '
        + konflikte.join(', ') + '. Trotzdem auf den Stand davor zurück? '
        + 'Was dort seitdem eingetragen wurde, geht dann verloren.', ausfuehren, 'Zurücknehmen');
    } else {
      ausfuehren();
    }
  };

  // Eine Zeile ins Protokoll. Die Runde kommt aus dem Kampf selbst, nicht
  // aus dem Aufrufer — sonst stuende ein Eintrag in der falschen Runde,
  // wenn er im selben Atemzug mit dem Zugwechsel kommt.
  // In der Vorbereitung schreibt sie nichts: was dort geschieht — Gegner
  // aufstellen, Initiativen eintragen, einem Helden die Trefferpunkte
  // richtigstellen — ist kein Teil des Kampfes und stuende sonst schon
  // in Runde 1, bevor der Kampf begonnen hat.
  const protokollieren = (eintrag) => setKampf(k =>
    (!k || inVorbereitung(k)) ? k
      : {...k, log: [...(k.log || []), {...eintrag, r: k.runde}]});
  // Dasselbe fuer die beiden Stellen, die gleich mehrere Zeilen schreiben.
  const mitLog = (k, eintraege) => inVorbereitung(k) ? k
    : {...k, log: [...(k.log || []), ...eintraege]};

  // Was zum Helden gehoert, geht in den Bogen — sofort, nicht am Ende.
  const aendernWerte = (id, fn, eintrag) => {
    const t = liste.find(x => x.id === id);
    if (!t || t.fehlt) return;
    const neu = fn(t);

    // Erst notieren, was geschehen ist — mit dem Stand davor und danach.
    if (eintrag) {
      if (eintrag.art === 'todes') {
        const d = neu.deathSaves || TODES_LEER;
        protokollieren({art: 'todes', wer: t.name, erfolge: d.erfolge || 0, fehler: d.fehler || 0,
               lage: todesStand(d)});
      } else {
        protokollieren({...eintrag, wer: t.name, von: (t.hp || 0), auf: (neu.hp || 0)});
      }
    }
    // Wer einen Zauber hält und Schaden nimmt, muss ihn halten koennen.
    // Die Zeile steht hier, weil hier jeder Schaden durchgeht — aus dem
    // Zugfenster, von der Karte, aus dem Bogen.
    if (t.art === 'held' && eintrag && eintrag.art === 'schaden' && (+eintrag.wert || 0) > 0) {
      const held = (helden || []).find(h => h.id === t.charId);
      const k = held && held.konzentration;
      if (k && k.name) {
        protokollieren({art: 'konz', wer: t.name, was: k.name,
                        sg: konzentrationSG(eintrag.wert)});
      }
    }
    // Und die beiden Augenblicke, die man spaeter nachliest.
    if ((t.hp || 0) > 0 && (neu.hp || 0) <= 0) protokollieren({art: 'nieder', wer: t.name});
    if ((t.hp || 0) <= 0 && (neu.hp || 0) > 0) protokollieren({art: 'auf', wer: t.name, auf: neu.hp});

    if (t.art === 'held') {
      const p = {hp: neu.hp, tempHp: neu.tempHp};
      if (neu.tempMaxHp  !== undefined) p.tempMaxHp  = neu.tempMaxHp;
      if (neu.deathSaves !== undefined) p.deathSaves = neu.deathSaves;
      // Wer wieder ueber null steht, wuerfelt nicht mehr ums Ueberleben.
      if (neu.hp > 0) p.deathSaves = TODES_LEER;
      // Wer umfällt, hält nichts mehr. Dafür gibt es keinen
      // Rettungswurf — der Zauber ist einfach weg.
      if ((t.hp || 0) > 0 && (neu.hp || 0) <= 0) {
        const h = (helden || []).find(x => x.id === t.charId);
        if (h && h.konzentration && h.konzentration.name) {
          p.konzentration = null;
          protokollieren({art: 'konzAus', wer: t.name, was: h.konzentration.name});
          setKampf(k => k && ({...k, laufend: (k.laufend || []).filter(w => !(w.vonId === t.id && w.konz))}));
        }
      }
      heldAendern(t.charId, p, t.name);
    } else {
      aendernKampf(id, fn);
    }
  };

  const schaden = (t, n) => {
    // Temporäre Punkte fangen zuerst — so steht es im Regelwerk.
    const vomTemp = Math.min(t.tempHp || 0, n);
    return {...t, tempHp: (t.tempHp||0) - vomTemp, hp: Math.max(0, (t.hp||0) - (n - vomTemp))};
  };
  const heilen = (t, n) => ({...t, hp: Math.min(t.hpMax, Math.max(0, (t.hp||0) + n))});
  const temp   = (t, n) => ({...t, tempHp: Math.max(0, n < 0 ? (t.tempHp||0) + n : Math.max(t.tempHp||0, n))});

  // Auf der Karte: die kleinen Schritte ohne Fenster.
  // "extra" traegt mit, was aus dem Zugfenster kommt und in die Zeile
  // gehoert — heute die Aufteilung des Schadens nach Arten.
  const verwandeln = (id, g) => {
    const t = liste.find(x => x.id === id);
    merken('Verwandlung');
    const hp = Math.max(1, Math.round(+g.hp || 1));
    aendernKampf(id, x => ({...x, gestalt: {name: g.name, hp, hpMax: Math.max(hp, Math.round(+g.hpMax || hp)), ac: Math.max(1, Math.round(+g.ac || 10))}}));
    protokollieren({art: 'gestalt', wer: t ? t.name : '?', was: g.name, tp: hp, rk: Math.round(+g.ac || 10)});
    setGestaltDlg(null);
  };
  const gestaltEnde = (id, ueber) => {
    const roh = kampf.teilnehmer.find(x => x.id === id);
    if (!roh || !roh.gestalt) return;
    const t = liste.find(x => x.id === id);
    aendernKampf(id, x => { const {gestalt, ...rest} = x; return rest; });
    protokollieren({art: 'gestaltEnde', wer: t ? t.name : '?', was: roh.gestalt.name, ueber: ueber || 0});
  };
  // In einer Gestalt trifft Schaden zuerst sie. Fällt sie auf 0, endet sie,
  // und der Rest geht auf die eigene Form — über denselben Weg wie jeder
  // andere Schaden (Konzentration, Bewusstlosigkeit, Bogen).
  const gestaltWert = (id, g, modus, n, extra) => {
    const t = liste.find(x => x.id === id);
    const wer = (t ? t.name : '?') + ' (' + g.name + ')';
    if (modus === 'heilung') {
      const auf = Math.min(g.hpMax, g.hp + n);
      aendernKampf(id, x => x.gestalt ? {...x, gestalt: {...x.gestalt, hp: auf}} : x);
      protokollieren({art: 'heilung', wert: n, ...(extra || {}), wer, von: g.hp, auf});
      return;
    }
    const rest = g.hp - n;
    protokollieren({art: 'schaden', wert: n, ...(extra || {}), wer, von: g.hp, auf: Math.max(0, rest)});
    if (t && t.art === 'held' && n > 0) {
      const held = (helden || []).find(h => h.id === t.charId);
      if (held && held.konzentration && held.konzentration.name) {
        protokollieren({art: 'konz', wer: t.name, was: held.konzentration.name, sg: konzentrationSG(n)});
      }
    }
    if (rest > 0) { aendernKampf(id, x => x.gestalt ? {...x, gestalt: {...x.gestalt, hp: rest}} : x); return; }
    gestaltEnde(id, -rest);
    if (rest < 0) aendernWerte(id, x => schaden(x, -rest), {art: 'schaden', wert: -rest});
  };
  const wertDirekt = (id, modus, n, extra) => {
    const roh = kampf.teilnehmer.find(x => x.id === id);
    if (roh && roh.gestalt && (modus === 'schaden' || modus === 'heilung')) {
      gestaltWert(id, roh.gestalt, modus, n, extra);
      return;
    }
    if (modus === 'schaden') aendernWerte(id, t => schaden(t, n), {art:'schaden', wert:n, ...(extra||{})});
    if (modus === 'heilung') aendernWerte(id, t => heilen(t, n),  {art:'heilung', wert:n, ...(extra||{})});
  };

  // Was im Zugfenster steht, geht denselben Weg wie alles andere: erst die
  // Zeilen ins Protokoll, dann die Werte durch wertDirekt in die Boegen.
  // Kein zweiter Rechenweg, der auseinanderlaufen kann.
  const zugAnwenden = ({eintraege, treffer, platz, plaetze, verbrauch, konz, zustaende, ressource,
                        ressourcen, laufend}, weiter, ansageId) => {
    merken('Zug');
    // Was eingetragen ist, muss nicht mehr angesagt bleiben.
    if (ansageId && onAnsageWeg) onAnsageWeg(ansageId);
    // Steht noch etwas in der Reihe, wird nicht zugemacht: es geht
    // gleich mit der naechsten Ansage weiter, und die fuellt das
    // Fenster selbst — samt Waffe, Zielen und Text.
    const naechste = schlange.length
      ? (ansagen || []).find(a => a.id === schlange[0]) : null;
    if (schlange.length) setSchlange(schlange.slice(1));
    if (naechste) zugFuerAnsage(naechste);
    else if (!weiter) setZugFenster(null);
    else setZugFenster(z => z && ({id: z.id}));
    (eintraege || []).forEach(e => protokollieren(e));
    (treffer || []).forEach(({id, modus, n, teile, minderung}) =>
      wertDirekt(id, modus, n, (teile || minderung) ? {teile, minderung} : null));
    // Die Zustaende nach dem Schaden, in derselben Reihenfolge wie in der
    // Vorschau. Nicht ueber zustand(): das schriebe die Zeile ein zweites
    // Mal, und es schaltet nur um, statt an oder aus zu setzen.
    (zustaende || []).forEach(({id, ...e}) => {
      protokollieren(e);
      aendernKampf(id, t2 => {
        const hat = (t2.zustaende || []).filter(x => x !== e.was);
        return {...t2, zustaende: e.an ? [...hat, e.was] : hat};
      });
    });
    // Was gehalten wird, gehoert in den Bogen: es ueberlebt den Kampf,
    // und der Bogen zeigt es an.
    if (konz) {
      const c = helden.find(h => h.id === konz.charId);
      if (c) heldAendern(konz.charId, {konzentration: konz.wert}, c.name);
    }
    // Der Zauberplatz gehoert in den Bogen, nicht in den Kampf. Es koennen
    // mehrere sein — der Zauber und das Niederstrecken dazu —, und sie
    // gehen in einem Zug ab, damit keiner den anderen ueberschreibt.
    const allePlaetze = [...(platz ? [platz] : []), ...(plaetze || [])];
    [...new Set(allePlaetze.map(p => p.charId))].forEach(cid => {
      const c = helden.find(h => h.id === cid);
      if (!c) return;
      const slots = {...(c.spellSlots || {})};
      allePlaetze.filter(p => p.charId === cid).forEach(p => {
        const alt = slots[p.grad] || {max:0, used:0};
        slots[p.grad] = {...alt, used: Math.min(+alt.max || 0, (+alt.used || 0) + 1)};
      });
      heldAendern(cid, {spellSlots: slots}, c.name);
    });
    // Wer eine neue Konzentration beginnt, laesst die alte fallen — auch
    // in der Liste dessen, was laeuft. Dann kommt das Neue hinzu.
    if (konz || laufend) {
      const vonId = laufend ? laufend.vonId
        : ((liste.find(x => x.art === 'held' && x.charId === konz.charId) || {}).id);
      const neuName = konz ? konz.wert.name : null;
      setKampf(k => {
        let l = (k.laufend || []).filter(w => !(w.vonId === vonId && w.konz
          && ((laufend && laufend.konz) || (neuName && w.name !== neuName))));
        if (laufend) {
          const {runden, ...rest} = laufend;
          l = [...l, {...rest, id: 'lw-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
                      bisRunde: runden == null ? null : k.runde + runden}];
        }
        return {...k, laufend: l};
      });
    }
    // Was das Merkmal gekostet hat, geht vom Zaehler im Bogen ab.
    const alleRes = [...(ressource ? [ressource] : []), ...(ressourcen || [])];
    [...new Set(alleRes.map(r => r.charId))].forEach(cid => {
      const c = helden.find(h => h.id === cid);
      if (!c) return;
      const meine = alleRes.filter(r => r.charId === cid);
      heldAendern(cid, {resources: (c.resources || []).map(r => {
        const k = meine.filter(x => x.resId === r.id).reduce((s, x) => s + x.kosten, 0);
        return k ? {...r, used: Math.min(+r.max || 0, (+r.used || 0) + k)} : r;
      })}, c.name);
    });
    // Ebenso der verbrauchte Gegenstand. Bei null bleibt er im Inventar
    // stehen — leer, aber auffindbar; nachgefuellt wird im Bogen.
    if (verbrauch) {
      const c = helden.find(h => h.id === verbrauch.charId);
      if (c) {
        heldAendern(verbrauch.charId, {inventory: (c.inventory || []).map(i =>
          i.id === verbrauch.itemId ? gegenstandVerbraucht(i) : i)}, c.name);
      }
    }
  };

  const fensterAnwenden = (n) => {
    const {id, modus} = wertDlg;
    setWertDlg(null);
    if (!n) return;
    merken('Trefferpunkte');
    if (modus === 'schaden') aendernWerte(id, t => n > 0 ? schaden(t, n) : heilen(t, -n),
                                          n > 0 ? {art:'schaden', wert:n} : {art:'heilung', wert:-n});
    if (modus === 'heilung') aendernWerte(id, t => n > 0 ? heilen(t, n) : schaden(t, -n),
                                          n > 0 ? {art:'heilung', wert:n} : {art:'schaden', wert:-n});
    if (modus === 'temp')    aendernWerte(id, t => temp(t, n), {art:'temp', wert:n});
    if (modus === 'maxtemp') aendernWerte(id, t => ({...t, tempMaxHp: Math.max(0, (t.tempMaxHp||0) + n)}),
                                          {art:'maxtemp', wert:n});
    // Sinkt die Obergrenze unter den aktuellen Stand, sinkt der Stand mit.
    if (modus === 'maxhp') {
      const ziel = liste.find(x => x.id === id);
      if (ziel) protokollieren({art:'maxhp', wer: ziel.name, wert: n});
      aendernKampf(id, t => {
        const m = Math.max(1, (t.hpMax||1) + n);
        return {...t, hpMax: m, hp: Math.min(t.hp, m)};
      });
    }
  };

  const zustand = (id, z) => {
    merken('Zustand');
    const t = liste.find(x => x.id === id);
    if (t) protokollieren({art:'zustand', wer: t.name, was: z, an: !(t.zustaende||[]).includes(z)});
    aendernKampf(id, t2 => ({...t2,
      zustaende: (t2.zustaende||[]).includes(z) ? (t2.zustaende||[]).filter(x=>x!==z) : [...(t2.zustaende||[]), z]}));
  };
  const marke = (id, k) => {
    merken('Vorteil/Nachteil');
    const t = liste.find(x => x.id === id);
    if (t) protokollieren({art:'marke', wer: t.name, was: k === 'vorteil' ? 'Vorteil' : 'Nachteil', an: !t[k]});
    aendernKampf(id, t2 => ({...t2, [k]: !t2[k]}));
  };
  const erschoepfung = (id, stufe) => {
    merken('Erschöpfung');
    const t = liste.find(x => x.id === id);
    const neu = Math.max(0, Math.min(6, stufe));
    if (t && (t.erschoepfung||0) !== neu) protokollieren({art:'ersch', wer: t.name, wert: neu});
    // Beim Helden in den Bogen, wie die Trefferpunkte — beim Gegner bleibt
    // sie im Kampf.
    if (t && t.art === 'held' && !t.fehlt) heldAendern(t.charId, {erschoepfung: neu}, t.name);
    else aendernKampf(id, t2 => ({...t2, erschoepfung: neu}));
  };
  // Die Notiz zu einem Helden gehoert zu ihm, nicht zu diesem Kampf —
  // deshalb denselben Weg wie die Trefferpunkte: hinaus aus dem Kampf.
  const notiz = (id, v) => {
    const t = liste.find(x => x.id === id);
    if (t && t.art === 'held' && !t.fehlt) onHeldNotiz(t.charId, v);
    else aendernKampf(id, alt => ({...alt, notiz: v}));
  };

  // Der Kampf speichert von Helden nur, was zum Kampf gehoert — zum
  // Sortieren fehlt dort die Geschicklichkeit. Sie kommt fuer den
  // Vergleich aus dem Bogen und wird nicht mitgespeichert.
  const heldDex = (t) => {
    if (t.art !== 'held') return t.dex || 10;
    const c = helden.find(h => h.id === t.charId);
    return c ? charWerte(c, setDefs).dex : 10;
  };
  const heldName = (t) => {
    if (t.art !== 'held') return t.name || '';
    const c = helden.find(h => h.id === t.charId);
    return c ? c.name : (t.name || '');
  };
  // Sortiert die rohen Eintraege und behaelt sie roh: sortiert wird auf
  // einer angereicherten Kopie, zurueck kommen die Originale.
  const sortiereRoh = (teilnehmer) => {
    const reihe = sortiereNachIni(teilnehmer.map(t => ({...t, dex: heldDex(t), name: heldName(t)})));
    return reihe.map(x => teilnehmer.find(t => t.id === x.id));
  };
  const neuOrdnen = (k, teilnehmer) => {
    const dranId = k.teilnehmer[k.zug] && k.teilnehmer[k.zug].id;
    const reihe = sortiereRoh(teilnehmer);
    return {...k, teilnehmer: reihe, zug: Math.max(0, reihe.findIndex(t => t.id === dranId))};
  };

  const ini = (id, v) => setKampf(k => {
    const n = v === '' ? null : parseInt(v, 10);
    return neuOrdnen(k, k.teilnehmer.map(t => t.id===id ? {...t, ini: Number.isFinite(n) ? n : null} : t));
  });

  const entfernen = (id) => { merken('Entfernen', true); setKampf(k => {
    const raus = k.teilnehmer.find(t => t.id === id);
    const idx = k.teilnehmer.findIndex(t => t.id === id);
    const teilnehmer = k.teilnehmer.filter(t => t.id !== id);
    const zug = idx < k.zug ? Math.max(0, k.zug-1) : Math.min(k.zug, Math.max(0, teilnehmer.length-1));
    return mitLog({...k, teilnehmer, zug},
      [{art:'weg', r: k.runde, wer: (raus && (heldName(raus) || raus.name)) || 'Jemand'}]);
  }); };

  const dazu = (neue) => { merken('Dazu', true); setKampf(k => mitLog(neuOrdnen(k, [...k.teilnehmer, ...neue]),
    neue.map(t => ({art:'dazu', r: k.runde,
                    wer: heldName(t) || t.name, hp: t.hpMax, ac: t.ac})))); };

  // Eine vorbereitete Begegnung in den laufenden Kampf. Steht noch kein
  // Gegner drin und heisst der Kampf noch wie der leere, uebernimmt er den
  // Namen der Begegnung — das ist der Fall, in dem der Tracker gerade erst
  // aufgegangen ist.
  const begegnungLaden = (b) => {
    setBegegnungOffen(false);
    const neue = gegnerAusBegegnung(b, enemies);
    if (!neue.length) return;
    merken('Begegnung', true);
    setKampf(k => {
      const leer = !k.teilnehmer.some(t => t.art === 'gegner');
      return neuOrdnen({...k, name: (leer && b.name) ? b.name : k.name},
                       [...k.teilnehmer, ...neue]);
    });
  };

  // Aus dem Abenteuerplaner: eine Zufallsbegegnung auf der Reise. Gefragt
  // wird trotzdem — der Tracker kann gerade einen anderen Kampf führen.
  // Die Begegnungen kommen erst mit dem DM-Modus; bis dahin wartet es.
  const planerGesehen = React.useRef(0);
  React.useEffect(() => {
    const pb = planerBegegnung;
    if (!pb || planerGesehen.current === pb.n) return;
    const b = (encounters || []).find(e => e.id === pb.begegnungId);
    if (!b) {
      if (!(encounters || []).length) return;
      planerGesehen.current = pb.n;
      onFrage('Die Begegnung „' + (pb.name || pb.begegnungId) + '“ aus dem Abenteuerplaner gibt es in 📚 Datenbank › Begegnungen nicht (mehr).', null, 'Verstanden');
      return;
    }
    planerGesehen.current = pb.n;
    const laeuft = kampf && kampf.aktiv && kampf.teilnehmer.some(t => t.art === 'gegner');
    onFrage('Begegnung „' + b.name + '“ aus dem Abenteuerplaner in den Kampftracker laden?'
      + (laeuft ? ' Die Gegner kommen zu denen dazu, die schon im Kampf stehen.' : ''),
      () => begegnungLaden(b), 'Laden');
  }, [planerBegegnung && planerBegegnung.n, (encounters || []).length]);

  // ── Vorbereitung → Kampf → Vorbereitung ────────────────────────
  // Der Start macht aus der Aufstellung Runde 1. Von hier an zaehlt die
  // Runde, und das Protokoll faengt an mitzuschreiben.
  const starten = () => {
    zuletztAmZug.current = null;          // der erste am Zug gehoert hinein
    setKampf(k => ({...k, phase: 'kampf', runde: 1, zug: 0, zwischen: null,
      teilnehmer: sortiereRoh(k.teilnehmer),
      log: [{art: 'start', r: 1, wer: k.name || 'Kampf'}]}));
  };

  // Das Ende fuehrt nicht hinaus, sondern zurueck an den Anfang: der
  // Verlauf wandert ins Gesamtprotokoll, die Gegner sind erledigt, die
  // Helden stehen wieder bereit. Am Tisch folgt auf einen Kampf meistens
  // der naechste, nicht das Heldenbuch.
  const beenden = () => onFrage(
    'Kampf beenden? Der Verlauf wandert ins Gesamtprotokoll, die Trefferpunkte '
    + 'stehen schon in den Bögen. Danach steht wieder die Vorbereitung da — '
    + 'ohne Gegner, ohne Initiativen.',
    () => {
      // Die letzte Stellung gehoert noch dazu. Sie faellt sonst weg: der
      // Kampf endet mitten in einer Runde, und die naechste, die eine
      // Aufnahme gelegt haette, kommt nicht mehr.
      const log = logMitAufnahme(kampf.log, karteAufnahme(kampf.karte, liste), kampf.runde);
      // Eine Karte allein ist kein Kampf — sonst landete jede Aufstellung,
      // in der nichts geschah, im Archiv.
      const eigen = log.filter(e => e.art !== 'start' && e.art !== 'karte');
      if (eigen.length) {
        archivLegen({
          id: 'kl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,6),
          name: kampf.name || 'Kampf', zeit: Date.now(), runden: kampf.runde,
          abenteuer: ((abenteuer || []).find(a => a.id === advId) || {}).name || '',
          log,
        });
        setArchivStand(n => n + 1);
      }
      zuletztAmZug.current = null;
      rueckStapel.current = [];
      setKampf(kampfAufstellen({name: 'Kampf', enemies: []}, enemies, heldenRoh, setDefs));
    }, 'Beenden');

  // Beendet eine Wirkung — von Hand oder weil ihre Zeit um ist. Haelt ein
  // Held sie mit Konzentration, ist die im Bogen danach auch weg.
  const heldKonzLoesen = (w) => {
    if (!w.konz || w.seite !== 'held') return;
    const t = liste.find(x => x.id === w.vonId);
    const h = t && (helden || []).find(x => x.id === t.charId);
    if (h && h.konzentration && h.konzentration.name === w.name)
      heldAendern(h.id, {konzentration: null}, h.name);
  };
  const wirkungEnde = (id) => {
    const w = (kampf.laufend || []).find(x => x.id === id);
    if (!w) return;
    merken('Wirkung beendet');
    heldKonzLoesen(w);
    setKampf(k => mitLog({...k, laufend: (k.laufend || []).filter(x => x.id !== id)},
      [{art: 'wirkungAus', r: k.runde, was: w.name, wer: w.von}]));
  };
  const naechster = () => {
    merken('Zugwechsel');
    // Was zu Beginn des naechsten Zuges endet, wird vorher bestimmt — die
    // Konzentration im Bogen muss ausserhalb von setKampf geloest werden.
    if (!inVorbereitung(kampf)) {
      const st = naechsterStand(kampf);
      const dran = (kampf.teilnehmer || [])[st.zug];
      laufendAmZugbeginn(kampf.laufend, st.runde, dran && dran.id).endet.forEach(heldKonzLoesen);
    }
    setKampf(k => {
    const vorher = k;
    const weiter = (() => {
    if (!k.teilnehmer.length) return k;
    const naechsterZug = k.zug + 1;
    if (naechsterZug < k.teilnehmer.length)
      return {...k, zwischen: null, zug: naechsterZug};
    // Die Runde ist um. Bevor die naechste anfaengt, haelt der Verlauf
    // fest, wie das Feld danach aussah — sonst stuende darin nur, wer
    // wohin gezogen ist, und nie, was dabei herauskam.
    return {...k, zwischen: null, zug: 0, runde: k.runde + 1,
      log: inVorbereitung(k) ? k.log
        : logMitAufnahme(k.log, karteAufnahme(k.karte, liste), k.runde)};
    })();
    if (inVorbereitung(vorher) || weiter === vorher) return weiter;
    const dran = (weiter.teilnehmer || [])[weiter.zug];
    const {endet, bleibt} = laufendAmZugbeginn(weiter.laufend, weiter.runde, dran && dran.id);
    if (!endet.length) return weiter;
    return {...weiter, laufend: bleibt, log: [...(weiter.log || []),
      ...endet.map(w => ({art: 'wirkungAus', r: weiter.runde, was: w.name, wer: w.von}))]};
    });
  };

  // Jemand kommt dazwischen — und danach geht es weiter, wo es
  // unterbrochen wurde. Deshalb ruehrt das den Zug nicht an.
  const dazwischen = (t) => {
    merken('Dazwischen');
    setKampf(k => k && ({...k, zwischen: t.id}));
    protokollieren({art: 'zwischen', id: t.id, wer: t.name});
  };
  const zwischenEnde = () => setKampf(k => k && ({...k, zwischen: null}));

  // Wuerfelt nur fuer die, bei denen noch nichts steht — eine angesagte
  // Zahl wird nicht ueberschrieben.
  const alleIni = () => merken('Initiativen', true) || setKampf(k => neuOrdnen(k, k.teilnehmer.map(t =>
    t.ini !== null ? t : {...t, ini: w20() + mod(heldDex(t))})));

  const protokollKopieren = async () => {
    const gut = await inZwischenablage(protokollText(kampf, mitZahlen, null, mitKarte,
      karteAufnahme(kampf.karte, liste)));
    setKopiert(gut ? 'gut' : 'weg');
    setTimeout(() => setKopiert(null), 4000);
  };

  const ohneIni = liste.filter(t => t.ini === null).length;
  const dlgZiel = wertDlg && liste.find(t => t.id === wertDlg.id);
  // Die Reihe der Ansagen, die noch abzuarbeiten sind. Sie steht hier
  // und nicht im Zugfenster: das wird fuer jede Ansage neu aufgebaut,
  // weil daran das Vorausfuellen haengt.
  const [schlange, setSchlange] = React.useState([]);
  const zugFuerAnsage = (a) => {
    const ziel = (liste || []).find(x => x.art === 'held' && x.charId === a.charId);
    if (!ziel) return;
    setZugFenster({id: ziel.id, ansage: a});
  };
  const schlangeStarten = (ids) => {
    const gewaehlt = (ansagen || []).filter(a => ids.includes(a.id));
    if (!gewaehlt.length) return;
    setSchlange(gewaehlt.slice(1).map(a => a.id));
    zugFuerAnsage(gewaehlt[0]);
  };

  const zugZiel = zugFenster && liste.find(t => t.id === zugFenster.id);
  // Alles, was seit dem letzten Zugwechsel im Protokoll steht — das
  // Fenster zeigt es an, damit man den ganzen Zug vor sich hat.
  const bisherImZug = (() => {
    const log = kampf.log || [];
    let i = log.length - 1;
    while (i >= 0 && log[i].art !== 'zug') i--;
    return i < 0 ? [] : log.slice(i + 1);
  })();
  const vorbereitung = inVorbereitung(kampf);
  // Der Knopf laesst sich je Abenteuer abschalten — fuer Runden, die ohne
  // Mitschrift spielen. Ohne Eintrag ist er da.
  const advObj = (abenteuer || []).find(a => a.id === advId) || null;
  const zugfensterAn = !advObj || advObj.zugfenster !== false;
  // Zeigt das Abenteuer den Kampf erst auf Ansage, braucht die
  // Spielleitung einen Knopf dafuer. Bei "von allein" und "gar nicht"
  // gibt es nichts zu druecken.
  const sichtAnsage = !!advObj && advObj.kampfSicht === 'ansage';
  // Der Verbuendete steht bei den Helden, der feindliche NSC bei den Gegnern.
  const zahlHelden = liste.filter(t => t.art === 'held' && t.lager !== 'feind').length;
  const zahlGegner = liste.length - zahlHelden;

  return (
    <div className={'kampf-schirm' + (seiteOffen ? ' seite-offen' : '')
                    + (vorbereitung ? ' vorbereitung' : '')}>
      <KampfSeite helden={heldenRoh} nsc={nsc || []} setDefs={setDefs} enemies={enemies} imKampf={imKampf}
        ueberlagert={seiteOffen} onZu={()=>setSeiteOffen(false)}
        onGegnerDazu={(e)=>{ dazu([gegnerAusVorlage(e)]); setSeiteOffen(false); }}
        onNscDazu={(c)=>{ dazu([nscImKampf(c)]); setSeiteOffen(false); }}
        onHeldDazu={(h)=>{ dazu([{id:'held-'+h.id, art:'held', charId:h.id, ini:null,
                                zustaende:[], erschoepfung:0, notiz:'', vorteil:false, nachteil:false}]);
                           setSeiteOffen(false); }} />

      <div className="kampf-haupt">
        {/* Bei den Spielern laeuft ein Kampf, den dieses Geraet nicht hat. */}
        {serverKampf && (
          <div className="kampf-server-hinweis" role="status">
            <span>⚔ Bei den Spielern läuft <b>{serverKampf.name || 'ein Kampf'}</b>
              {' '}· Runde {serverKampf.runde} · {serverKampf.zahl} {serverKampf.zahl === 1 ? 'Teilnehmer' : 'Teilnehmer'}
              {' '}— hier im Tracker steht er nicht.</span>
            <span className="kampf-server-knoepfe">
              {onServerUebernehmen && <button className="btn-save" onClick={onServerUebernehmen}>↧ Übernehmen</button>}
              {onServerBeenden && <button className="btn-icon" onClick={onServerBeenden}>Bei den Spielern beenden</button>}
            </span>
          </div>
        )}
        <div className="kampf-kopf">
          <button className="kampf-seite-knopf" onClick={()=>setSeiteOffen(true)}
            title="Helden und Gegner" aria-label="Helden und Gegner">☰</button>
          <div className="kampf-titel">⚔ {kampf.name}</div>
          {vorbereitung
            ? <div className="kampf-phase">Vorbereitung</div>
            : <div className="kampf-runde"><span>Runde</span><b>{kampf.runde}</b></div>}
          <div className="kampf-dran">
            {vorbereitung
              ? <>Aufgestellt: <b>{zahlHelden}</b> {zahlHelden === 1 ? 'Held' : 'Helden'},{' '}
                  <b>{zahlGegner}</b> {zahlGegner === 1 ? 'Gegner' : 'Gegner'}</>
              : zwischen
                ? <>⚡ Dazwischen: <b>{zwischen.name}</b>
                    {amZug && <span className="kampf-danach"> · danach wieder {amZug.name}</span>}</>
              : amZug ? <>Am Zug: <b>{amZug.name}</b></> : 'Niemand am Zug'}
          </div>
          <button className="kampf-mehr-knopf" onClick={()=>setMehrOffen(o=>!o)}
            aria-expanded={mehrOffen} title="Weitere Handgriffe">⋯</button>

          <div className={'kampf-kopf-mehr' + (mehrOffen ? ' offen' : '')}>
          <button className="kampf-kopf-btn" onClick={alleIni}
            title="Für alle ohne Zahl würfeln">🎲 Alle Init.</button>
          <button className="kampf-kopf-btn zusatz" onClick={()=>setSpontan(true)}
            title="Gegner nachträglich dazunehmen">⚡ Gegner</button>
          <button className="kampf-kopf-btn zusatz" onClick={()=>setBegegnungOffen(true)}
            title="Eine vorbereitete Begegnung dazuladen">📋 Begegnung</button>
          <button className="kampf-kopf-btn zusatz" onClick={()=>setNothelferOffen(true)}
            title="Gegner aus dem Stegreif: Name, Trefferpunkte, Rüstungsklasse">✚ Nothelfer</button>
          {sichtAnsage && !vorbereitung && (
            <button className={"kampf-kopf-btn sicht" + (kampf.gezeigt ? " an" : "")}
              onClick={()=>setKampf(k => k && ({...k, gezeigt: !k.gezeigt}))}
              title={kampf.gezeigt
                ? 'Die Runde sieht die Initiativliste und wie es den Figuren geht — nie die Zahlen der Gegner'
                : 'Der Runde zeigen: Reihenfolge, wer am Zug ist, wie es den Figuren geht'}>
              {kampf.gezeigt ? '👁 Gezeigt' : '👁 Zeigen'}
            </button>
          )}
          <button className={"kampf-kopf-btn zusatz" + (karteOffen ? " an" : "")}
            onClick={()=>setKarteOffen(o=>!o)}
            title="Wer wo steht — ein Raster, das sich kopieren lässt">
            🗺 Karte{kampf.karte ? ' · ' + kampf.karte.breite + '×' + kampf.karte.hoehe : ''}
          </button>
          <button className={"kampf-kopf-btn zusatz" + (protokollOffen ? " an" : "")}
            onClick={()=>setProtokollOffen(o=>!o)}
            title="Was in diesem Kampf geschehen ist">
            📜 Protokoll{!vorbereitung && (kampf.log||[]).length > 1
              ? ' · ' + (kampf.log||[]).length : ''}
          </button>
          {/* Ein Kampf wird einmal beendet und dreissigmal weitergeklickt —
              deshalb steht das Beenden bei den selteneren Handgriffen. */}
          {!vorbereitung && (
            <button className="kampf-kopf-btn ende" onClick={beenden}>⏹ Kampf beenden</button>
          )}
          </div>

          {vorbereitung ? (
            <button className="kampf-weiter start" onClick={starten} disabled={!liste.length}
              title={liste.length ? 'Runde 1 beginnt — ab hier schreibt das Protokoll mit'
                                  : 'Erst jemanden aufstellen'}>▶ Kampf starten</button>
          ) : (
            // Nach der Unterbrechung führt der Knopf nicht weiter, sondern
            // zurück: der Zug, der unterbrochen wurde, ist noch nicht vorbei.
            zwischen ? (
              <button className="kampf-weiter zurueck" onClick={zwischenEnde}
                title="Die Unterbrechung ist vorbei — weiter im Zug, der lief">
                ↩ Zurück{amZug ? ' zu ' + amZug.name : ''}
              </button>
            ) : (
              <button className="kampf-weiter" onClick={naechster}>Nächster ▶</button>
            )
          )}
          {/* Neben dem Weiterklicken, nicht hinter den drei Punkten: gebraucht
              wird es genau dann, wenn man sich gerade verklickt hat. */}
          <button className="kampf-rueck" onClick={rueckgaengig} disabled={!rueckLetzter}
            aria-label="Letzten Handgriff zurücknehmen"
            title={rueckLetzter ? 'Zurücknehmen: ' + rueckLetzter.was
                                : 'Noch nichts zum Zurücknehmen'}>↶</button>
          <MiniKnopf className="kampf-kopf-mini" />
          <button className="kampf-kopf-x" onClick={onSchliessen}
            title="Nur schließen, der Kampf läuft weiter" aria-label="Kampftracker schließen">✕</button>
        </div>

        {/* Was die Runde angesagt hat, steht offen da. Es lag bis v5.1
            hinter einem Knopf, und damit sah die Spielleitung erst nach
            einem Griff, dass jemand etwas vorhat — bei einer Sache, die
            genau dann gebraucht wird, wenn man ohnehin schon zwei andere
            im Kopf hat. Lang werden kann die Liste trotzdem: sie rollt
            dann in sich selbst und schiebt den Tracker nicht weg. */}
        {(ansagen || []).length > 0 && (
          <div className="kampf-ansagen">
            <div className="kampf-ansagen-kopf">
              📣 Angesagt · {(ansagen || []).length} — eintragen füllt das Zugfenster schon aus
            </div>
            <div className="kampf-ansagen-liste">
            {(ansagen || []).map(a => {
              const held = (helden || []).find(h => h.id === a.charId);
              const zeile = liste.find(x => x.art === 'held' && x.charId === a.charId);
              return (
                <div className="kampf-ansage" key={a.id}>
                  <span className="ka-wer">{a.geheim ? '🔒 ' : ''}{held ? held.name : 'Jemand'}</span>
                  <span className="ka-was">
                    {a.was ? <b>{(AKTION_WORT[a.art] || 'Angriff') + ': '}{a.was}
                      {a.waffe ? ' mit ' + a.waffe : ''}
                      {a.grad ? ' · ' + a.grad + '. Grad' : ''}</b> : null}
                    {ansageDazuText(a) ? <span> {ansageDazuText(a)}</span> : null}
                    {(a.ziele || []).length ? <span> → {(a.ziele || []).join(', ')}</span> : null}
                    {a.text ? <i>„{a.text}“</i> : null}
                  </span>
                  {zeile && (
                    <button className="btn-icon" title="Ins Zugfenster übernehmen"
                      onClick={()=>setZugFenster({id: zeile.id, ansage: a})}>
                      ✍ Eintragen
                    </button>
                  )}
                  <button className="fx-del" title="Erledigt, weg damit"
                    onClick={()=>onAnsageWeg && onAnsageWeg(a.id)}>✕</button>
                </div>
              );
            })}
            </div>
          </div>
        )}


        {protokollOffen && (
          <div className="kampf-protokoll">
            <div className="kampf-protokoll-kopf">
              <div className="kampf-protokoll-reiter">
                <button type="button" className={protokollTab === 'jetzt' ? 'an' : ''}
                  onClick={()=>setProtokollTab('jetzt')}>📜 Dieser Kampf</button>
                <button type="button" className={protokollTab === 'archiv' ? 'an' : ''}
                  onClick={()=>setProtokollTab('archiv')}>🗄 Frühere</button>
              </div>
              <label className="kampf-protokoll-schalter" title="Ohne Häkchen stehen nur die Beträge da, nicht die Trefferpunktstände">
                <input type="checkbox" checked={mitZahlen}
                  onChange={e=>setMitZahlen(e.target.checked)} />
                Trefferpunkte
              </label>
              <label className="kampf-protokoll-schalter"
                title="Am Ende jeder Runde, wie das Feld danach aussah. Hier steht das Raster, in der Kopie der ganze Block mit Figuren und Entfernungen.">
                <input type="checkbox" checked={mitKarte}
                  onChange={e=>setMitKarte(e.target.checked)} />
                Karte
              </label>
              {protokollTab === 'jetzt' && (
                <button className="btn-icon" onClick={protokollKopieren}>
                  {kopiert === 'gut' ? '✓ Kopiert'
                    : kopiert === 'weg' ? '✕ Ging nicht' : '📋 Kopieren'}
                </button>
              )}
            </div>
            {protokollTab === 'jetzt' ? (
              <div className="kampf-protokoll-text">
                {vorbereitung ? (
                  <i>Der Kampf läuft noch nicht. Ab „Kampf starten“ steht hier, was geschieht —
                     und beim Beenden wandert es unter „Frühere“.</i>
                ) : (kampf.log || []).length <= 1 ? (
                  <i>Noch nichts geschehen. Was du einträgst, steht hier.</i>
                ) : (
                  <ProtokollZeilen log={kampf.log} mitZahlen={mitZahlen} mitKarte={mitKarte} />
                )}
              </div>
            ) : (
              <KampfArchiv key={archivStand} mitZahlen={mitZahlen} mitKarte={mitKarte} />
            )}
          </div>
        )}

        {vorbereitung && (
          <div className="kampf-vorband">
            <b>Vorbereitung.</b> Gegner dazustellen, Initiativen eintragen, Helden ein- und
            ausladen. Die Runde läuft noch nicht — ins Protokoll kommt erst etwas,
            wenn der Kampf gestartet ist.
          </div>
        )}

        {ohneIni > 0 && !vorbereitung && (
          <div className="kampf-hinweis">
            {ohneIni === 1 ? 'Bei einer Figur fehlt die Initiative' : 'Bei ' + ohneIni + ' Figuren fehlt die Initiative'} —
            sie stehen unten, bis die Zahl eingetragen ist. Links auf die Zahl tippen oder oben würfeln lassen.
          </div>
        )}

        {nothelferOffen && (
          <NothelferFenster enemies={enemies}
            onAbbrechen={()=>setNothelferOffen(false)}
            onAnlegen={(reihen)=>{
              setNothelferOffen(false);
              const neue = [];
              reihen.forEach(z => {
                const vorlage = z.vorlageId ? enemies.find(e => e.id === z.vorlageId) : null;
                // Die Sammlung schreibt den Namen: „goblin" getippt oder
                // eingefügt steht als Goblin in der Initiative. Ein
                // wirklich anderer Name hätte die Vorlage gar nicht erst
                // gefunden — dann gilt ohnehin, was dasteht.
                const grund = vorlage ? vorlage.name : z.name;
                for (let i = 0; i < z.anzahl; i++) {
                  const name = z.anzahl > 1 ? grund + ' ' + (i+1) : grund;
                  // Eine Würfelangabe wird für jeden einzeln geworfen —
                  // vier Goblins sind vier verschiedene Zahlen.
                  const tp = /[dw]/i.test(z.tp) ? wuerfelTP({hpDice: z.tp, hpMax: 1}) : z.tp;
                  if (!vorlage) { neue.push(nothelferAnlegen(name, tp, z.ac)); continue; }
                  // Steht der Name in der Sammlung, kommt der ganze Gegner
                  // von dort: Blatt, Bild, Initiative nach Geschicklichkeit.
                  // Die Zahlen aus der Zeile gelten trotzdem — sie standen
                  // der Spielleitung zum Ändern da.
                  const g = gegnerAusVorlage(vorlage, name);
                  if (String(z.tp).trim()) { g.hpMax = Math.max(1, Math.round(+tp) || 1); g.hp = g.hpMax; }
                  if (String(z.ac).trim()) g.ac = Math.max(1, Math.round(+z.ac) || g.ac);
                  neue.push(g);
                }
              });
              if (neue.length) dazu(neue);
            }} />
        )}

        {begegnungOffen && (
          <BegegnungWahl encounters={encounters} enemies={enemies} advId={advId}
            onAbbrechen={()=>setBegegnungOffen(false)} onLaden={begegnungLaden} />
        )}

        {spontan && (
          <SpontanWahl enemies={enemies} laufend={true}
            onAbbrechen={()=>setSpontan(false)}
            onStarten={(auswahl)=>{
              setSpontan(false);
              const frisch = [];
              auswahl.forEach(({enemyId, count}) => {
                const v = enemies.find(e => e.id === enemyId);
                if (!v) return;
                const n = Math.max(1, +count || 1);
                for (let i = 0; i < n; i++) frisch.push(gegnerAusVorlage(v, n > 1 ? v.name + ' ' + (i+1) : v.name));
              });
              dazu(frisch);
            }} />
        )}

        {wertDlg && dlgZiel && (
          <WertDialog modus={wertDlg.modus} name={dlgZiel.name} start={0}
            onAbbrechen={()=>setWertDlg(null)} onAnwenden={fensterAnwenden} />
        )}

        {zugZiel && (
          <ZugFenster t={zugZiel} liste={liste} helden={helden} setDefs={setDefs}
            klassen={advKlassen(advObj)} runde={kampf.runde} bisher={bisherImZug}
            ansage={zugFenster.ansage} key={(zugFenster.ansage || {}).id || zugFenster.id} karte={kampf.karte}
            ansagen={ansagen} onAnsageWeg={onAnsageWeg}
            schlangeRest={schlange} onSchlange={schlangeStarten}
            onAbbrechen={()=>setZugFenster(null)} onAnwenden={zugAnwenden} />
        )}

        <div className="kampf-liste">
          {liste.map(t => (
            <KampfZeile key={t.id} t={t} karte={kampf.karte}
              dran={!!handelnd && handelnd.id === t.id}
              wartet={!!zwischen && !!amZug && amZug.id === t.id}
              onDazwischen={!vorbereitung && (!handelnd || handelnd.id !== t.id)
                ? ()=>dazwischen(t) : undefined}
              zustandOffen={zustandOffen} setZustandOffen={setZustandOffen}
              detailOffen={detailOffen} setDetailOffen={setDetailOffen}
              onWert={(modus,n)=>{ merken('Trefferpunkte'); wertDirekt(t.id, modus, n); }}
              onFenster={(modus)=>setWertDlg({id:t.id, modus})}
              onZug={zugfensterAn ? ()=>setZugFenster({id: t.id}) : undefined}
              onIni={v=>ini(t.id,v)} onNotiz={v=>notiz(t.id,v)}
              onNotizFertig={t.art === 'held' ? onHeldNotizSichern : undefined}
              onZustand={z=>zustand(t.id,z)} onMarke={k=>marke(t.id,k)}
              onErschoepfung={st=>erschoepfung(t.id,st)}
              onTodes={(d)=>merken('Todesrettungswurf') || aendernWerte(t.id, alt => ({...alt, deathSaves:d}), {art:'todes'})}
              onEntfernen={()=>entfernen(t.id)} onBlatt={onGegnerBlatt}
              wirkungen={laufendAn(kampf.laufend, t.id, kampf.runde)} onWirkungEnde={wirkungEnde}
              auf={(handelnd && handelnd.id === t.id) || zeileOffen === t.id}
              onAufklappen={()=>setZeileOffen(o => o === t.id ? null : t.id)}
              onGestalt={()=>setGestaltDlg(t.id)} onGestaltEnde={()=>{ merken('Verwandlung'); gestaltEnde(t.id); }} />
          ))}
        </div>
        {gestaltDlg && liste.find(x => x.id === gestaltDlg) && (
          <GestaltDialog t={liste.find(x => x.id === gestaltDlg)} tiere={tiere} enemies={enemies}
            onLaden={onTiereLaden} onVerwandeln={(g)=>verwandeln(gestaltDlg, g)}
            onAbbrechen={()=>setGestaltDlg(null)} />
        )}
      </div>

      {/* Die Karte steht in einem eigenen Fenster, nicht mehr im Kasten:
          waehrend sie offen ist, wird an der Reihe weitergearbeitet, und
          ein Feld, das die Liste zwei Schirmlaengen nach unten schiebt,
          hilft dabei nicht. Wo es steht und ob es eingeklappt ist, merkt
          sich das Geraet. */}
      {karteOffen && (
        <Schiebefenster schluessel="hb_kampfkarte" groessbar
          leiste={{id: 'kampfkarte', titel: 'Karte', symbol: '🗺',
                   zaehler: kampf.karte ? kampf.karte.breite + '×' + kampf.karte.hoehe : ''}}
          standard={{x: 40, y: 90}}
          titel={<>🗺 Karte{kampf.karte
            ? ' · ' + kampf.karte.breite + '×' + kampf.karte.hoehe : ''}</>}
          onSchliessen={()=>setKarteOffen(false)}>
          <KarteFeld kampf={kampf} setKampf={setKampf} liste={liste}
            amZug={amZug} onFrage={onFrage} onLog={protokollieren} />
        </Schiebefenster>
      )}
    </div>
  );
};
