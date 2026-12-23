// Heldenbuch — Wurzelkomponente: Zustand, Server-Sync, Seitenleiste,
// Dialoge. Haelt alles, was der Bogen ueber SheetCtx bekommt.

// ── Der Kampf im Geraet ──────────────────────────────────────────
// Der Bodenplan unter der Karte liegt in einem eigenen Fach. Er ist um
// Groessenordnungen groesser als der ganze uebrige Kampf, und wenn der
// Speicher voll ist, soll das Bild ausfallen und nicht die
// Initiativreihenfolge. Deshalb wird er beim Schreiben abgetrennt und
// beim Lesen wieder angehaengt.
//
// Seit v6.8 je Abenteuer ein Fach. Bis dahin gab es eines fuer das ganze
// Geraet: wer mitten im Kampf auf ein anderes Abenteuer umschaltete,
// spiegelte diesen Kampf auf den Server des anderen — dessen Runde sah
// dann einen fremden Kampf. Jetzt traegt der Kampf sein Abenteuer
// (advId), und jedes Abenteuer hat seinen eigenen.
const KAMPF_FACH = 'hb_kampf';
const KAMPF_BILD_FACH = 'hb_kampf_bild';
const kampfFach = (advId) => KAMPF_FACH + ':' + (advId || '');
const kampfBildFach = (advId) => KAMPF_BILD_FACH + ':' + (advId || '');

const kampfLesen = (advId, umziehen) => {
  try {
    let roh = localStorage.getItem(kampfFach(advId));
    // Der Kampf aus der Zeit vor den Faechern gehoert dem Abenteuer, das
    // zuerst danach fragt — das ist das, in dem das Geraet zuletzt war.
    // Aber erst, wenn die Bibliothek vom Server da ist (umziehen): vorher
    // kann kurz ein anderes Abenteuer offen sein, und der Kampf landete
    // dort.
    if (roh === null && advId && umziehen) {
      const alt = localStorage.getItem(KAMPF_FACH);
      if (alt !== null) {
        roh = alt;
        localStorage.setItem(kampfFach(advId), alt);
        const altBild = localStorage.getItem(KAMPF_BILD_FACH);
        if (altBild !== null) localStorage.setItem(kampfBildFach(advId), altBild);
        localStorage.removeItem(KAMPF_FACH);
        localStorage.removeItem(KAMPF_BILD_FACH);
      }
    }
    const k = JSON.parse(roh || 'null');
    if (!k) return null;
    const mit = {...k, advId: advId || ''};
    if (!k.karte) return mit;
    const bild = localStorage.getItem(kampfBildFach(advId)) || null;
    return bild ? {...mit, karte: {...k.karte, bild}} : mit;
  } catch { return null; }
};

const kampfSchreiben = (advId, neu) => {
  if (!neu) {
    try { localStorage.removeItem(kampfFach(advId)); } catch {}
    try { localStorage.removeItem(kampfBildFach(advId)); } catch {}
    return;
  }
  const bild = ((neu.karte || {}).bild) || null;
  const ohne = neu.karte ? {...neu, karte: {...neu.karte, bild: null}} : neu;
  try { localStorage.setItem(kampfFach(advId), JSON.stringify(ohne)); } catch {}
  // Das Bild danach und fuer sich: schlaegt es fehl, steht der Kampf schon.
  try {
    if (bild) localStorage.setItem(kampfBildFach(advId), bild);
    else localStorage.removeItem(kampfBildFach(advId));
  } catch {}
};

function App() {
  const [chars,  setChars]   = useState([]);
  const [sel,    setSel]     = useState(null);
  const [tab,    setTab]     = useState("stats");
  const [mv,     setMv]      = useState("list");
  const [showCF, setShowCF]  = useState(false);
  const [austausch, setAustausch] = useState(false);
  // „Der Bogen als Text" — das Fenster gehoert zum Bogen, der Schalter
  // aber auch in die obere Leiste am Telefon.
  const [textOffen, setTextOffen] = useState(false);
  const [mobilMehr, setMobilMehr] = useState(false);
  // Das Sitzungstagebuch: die Abende dieses Abenteuers, samt Einträgen
  // und Bildern. Geladen wird erst, wenn jemand es aufmacht.
  const [tagebuch, setTagebuch] = useState(null);      // null = zu
  const [tbDaten, setTbDaten] = useState({sitzungen: [], ich: 0, dm: false});
  const [tbLaedt, setTbLaedt] = useState(false);
  const [tbFehler, setTbFehler] = useState('');
  const [tbLogs, setTbLogs] = useState([]);
  const [showWF, setShowWF]  = useState(false);
  const [showFF,     setShowFF]     = useState(false);
  const [ffEditId,   setFfEditId]   = useState(null);
  const [ff,         setFf]         = useState({name:'',source:'',description:'',effects:[],effectsActive:true});
  const [exFeature,  setExFeature]  = useState(null);
  const [slotsEdit,  setSlotsEdit]  = useState(false);
  const [spEdit,     setSpEdit]     = useState(false);
  const [resEdit,    setResEdit]    = useState(false);
  const [statsEdit,  setStatsEdit]  = useState(false);
  const [showSF, setShowSF]  = useState(false);
  const [sfEditId, setSfEditId] = useState(null);
  const [invRarity,  setInvRarity]  = useState('all');
  const [imgViewer,  setImgViewer]  = useState(null);  // {name, imageData}
  // Der PDF-Leser: welcher Anhang offen ist (2p-anhang.jsx).
  const [pdfLeser,   setPdfLeser]   = useState(null);  // {id, ablage, datei, name, bytes}
  const [itemViewer,    setItemViewer]    = useState(null);
  // Nur die id: die Waffe wird beim Rendern frisch aus cur geholt, damit die
  // Detailansicht nach einer Bearbeitung nicht auf einer Kopie stehen bleibt.
  const [weaponViewer,  setWeaponViewer]  = useState(null);
  const [showLog,      setShowLog]      = useState(false);
  const [logEntries,   setLogEntries]   = useState([]);
  const [logLoading,   setLogLoading]   = useState(false);
  const [showAdventLog,setShowAdventLog]= useState(false);
  const [adventEntries,setAdventEntries]= useState([]);
  const [adventSearch, setAdventSearch] = useState('');
  const [adventTabFilter,setAdventTabFilter] = useState([]);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [invTagFilter, setInvTagFilter] = useState([]);
  const [showNF,     setShowNF]     = useState(false);
  const [nfEditId,   setNfEditId]   = useState(null);
  const [nf,         setNf]         = useState({title:'',content:''});
  const [noteTagFilter, setNoteTagFilter] = useState([]);
  const [exNote,     setExNote]     = useState(null);
  const [showIF, setShowIF]  = useState(false);
  // Welches Register in den Bearbeiten-Fenstern offen ist. Jedes Fenster
  // geht auf seiner ersten Seite auf — beim Öffnen und Schließen leer.
  const [reiterWahl, setReiterWahl] = useState({});
  // Benutzen am Bogen (2r-benutzen.jsx): der Zauber, dessen Grad gerade
  // gewählt wird, und der Hinweis danach.
  const [wirkenDlg, setWirkenDlg] = useState(null);         // id des Zaubers
  const [benutztHinweis, setBenutztHinweis] = useState(null); // {text, t}
  const reiterVon = (fenster, erste) => reiterWahl[fenster] || erste;
  const reiterSetzen = (fenster) => (k) => setReiterWahl(r => ({...r, [fenster]: k}));
  useEffect(() => { setReiterWahl({}); }, [showIF, showSF, showFF, showWF]);
  const [itfEditId, setItfEditId] = useState(null);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferSel,  setTransferSel]  = useState(new Set());
  const [transferMode, setTransferMode] = useState(false);
  // Welche Liste in der Seitenleiste steht: die Helden, das Archiv oder
  // die NSC der Spielleitung.
  const [listeArt,     setListeArt]     = useState('aktiv');
  const showArchive = listeArt === 'archiv';
  const [charSearch,   setCharSearch]   = useState('');
  // Die Heldenliste bleibt stehen, wo der Benutzer sie gelassen hat.
  // Vorher klappte sie sich beim Auswaehlen eines Helden selbst weg, und
  // zurueck ging es nur ueber einen fingerbreiten Streifen am linken Rand
  // — auf Geraeten ueber 1024px (dazu zaehlt ein Tablet im Querformat)
  // war das der einzige Weg zurueck zur Uebersicht und schlicht nicht zu
  // finden.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // ── Dialoge: Escape und Tastaturfokus ────────────────────────────
  // Beides fehlte in allen 20 Dialogen. Statt jeden einzeln umzubauen, hier
  // einmal generisch: gesucht wird der zuletzt geoeffnete .form-overlay.
  //
  // Escape drueckt den Abbrechen- bzw. Schliessen-Knopf des Dialogs — also
  // genau das, was der Knopf ohnehin tut, samt Aufraeumen der Bearbeiten-Id.
  //
  // Bewusst NICHT vereinheitlicht: dass manche Dialoge per Klick auf den
  // Hintergrund schliessen und andere nicht. Ansichten tun es, Formulare
  // nicht — sonst kostet ein Fehlklick die Eingaben. Das ist Absicht.
  useEffect(() => {
    const fokussierbar = (wurzel) => [...wurzel.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable]'
    )].filter(el => !el.disabled && el.offsetParent !== null);

    const aufTaste = (e) => {
      const overlays = document.querySelectorAll('.form-overlay');
      if (!overlays.length) return;
      const oben = overlays[overlays.length - 1];

      if (e.key === 'Escape') {
        const knopf = [...oben.querySelectorAll('button')].find(b =>
          /abbrechen|schlie(ss|ß)en|verstanden|^✕$/i.test(b.textContent.trim()));
        if (knopf) { e.preventDefault(); knopf.click(); }
        return;
      }

      if (e.key === 'Tab') {
        const ziele = fokussierbar(oben);
        if (!ziele.length) return;
        // Steht der Fokus noch ausserhalb, zuerst hineinholen.
        if (!oben.contains(document.activeElement)) {
          e.preventDefault();
          ziele[0].focus();
          return;
        }
        const erster = ziele[0], letzter = ziele[ziele.length - 1];
        if (e.shiftKey && document.activeElement === erster) { e.preventDefault(); letzter.focus(); }
        else if (!e.shiftKey && document.activeElement === letzter) { e.preventDefault(); erster.focus(); }
      }
    };
    document.addEventListener('keydown', aufTaste);
    return () => document.removeEventListener('keydown', aufTaste);
  }, []);
  // Das Buch-Gewand (v6.16): neben dem dunklen, je Gerät umschaltbar in
  // „Mein Konto". Die Seitenleiste fällt dort weg, Held und Abenteuer
  // wechselt man am Namen im Buch.
  const [buchAn, setBuchAn] = useEingeklappt('hb_buch', false);
  // Muss mit dem CSS-Breakpoint (max-width:1024px) übereinstimmen: nur der
  // aktive Bogen wird gerendert, statt beide zu bauen und einen zu verstecken.
  // Das Buch passt auch aufs Tablet; nur am Telefon bleibt der Touch-Bogen.
  const schirmSchmal  = useMedien('(max-width:1024px)');
  const schirmTelefon = useMedien('(max-width:699px), (max-width:1024px) and (max-height:559px)');
  // Hochkant hat das Buch eine Seite statt zwei (v6.25).
  const schirmHoch    = useMedien('(max-width:1100px) and (orientation:portrait), (max-width:999px)');
  const isTouchLayout = buchAn ? schirmTelefon : schirmSchmal;
  const buchBreit = buchAn && !isTouchLayout;
  const buchHoch  = buchBreit && schirmHoch;
  window.HB_BUCH = buchBreit;  // fuer tinte(): schon beim Zeichnen, nicht erst danach
  useEffect(() => {
    document.body.classList.toggle('buch-an', buchBreit);
    return () => document.body.classList.remove('buch-an');
  }, [buchBreit]);
  const [charMenuOpen, setCharMenuOpen] = useState(false);
  const [ec,     setEc]      = useState(null);
  const [wf,     setWf]      = useState(newWeapon());
  const [wfEditId, setWfEditId] = useState(null);
  const [sf,     setSf]      = useState(newSpell());
  const [itf,    setItf]     = useState(newItem());
  const [exSpell,setExSpell] = useState(null);
  const [collapsedLevels, setCollapsedLevels] = useState(() => isTouchLayout ? new Set([0,1,2,3,4,5,6,7,8,9]) : new Set());
  const [spellTagFilter, setSpellTagFilter] = useState({classes:[], dmg:[]});
  const [openUnprepared, setOpenUnprepared] = useState(new Set());
  const [exItem, setExItem]  = useState(null);
  const [showTpl,  setShowTpl]  = useState(null); // 'spell' | 'weapon' | 'wildshape'
  const [tplData,  setTplData]  = useState(null);
  const [userLibrary, setUserLibrary] = useState(() => {
    try { return JSON.parse(localStorage.getItem('hb_library') || '{}'); } catch { return {}; }
  });
  // Ob die geteilte Datenbank schon vorliegt. Nur dann sind die
  // Einstellungen des Abenteuers bekannt — und nur dann duerfen verdeckte
  // Trefferpunkte als Zahl erscheinen.
  const [libGeladen, setLibGeladen] = useState(() => {
    try { return !!localStorage.getItem('hb_library'); } catch { return false; }
  });
  const libTimer = useRef(null);
  const [tplSearch,setTplSearch]= useState('');
  const [tplFilter,setTplFilter]= useState('all');
  const [tplClassFilter, setTplClassFilter] = useState([]);
  const [tplDmgFilter, setTplDmgFilter] = useState([]);
  const [wsFilter, setWsFilter] = useState({cr:'all', tag:'all'});
  const [wsExpand, setWsExpand] = useState(null);
  const toggleWsFav = (name) => {
    const favs = cur.wsFavorites || [];
    patchChar({wsFavorites: favs.includes(name) ? favs.filter(n=>n!==name) : [...favs, name]});
  };

  // Server-Sync
  const [svUrl,      setSvUrl]      = useState('');
  const [svCode,     setSvCode]     = useState('');
  const [svPass,     setSvPass]     = useState('');
  const [syncStatus, setSyncStatus] = useState('idle');
  const [syncMsg,    setSyncMsg]    = useState('');
  const [offeneAenderungen, setOffeneAenderungen] = useState(0);
  const [isDmMode,   setIsDmMode]   = useState(false);
  const [dmPass,     setDmPass]     = useState('');
  const [dmLibrary,  setDmLibrary]  = useState({});
  // Das angemeldete Konto: {id, name, ist_admin, muss_wechseln, gruppen}.
  // Null heisst "ueber das Gruppenpasswort verbunden" — der alte Weg, der
  // weiterlaeuft, bis jeder ein Konto hat.
  const [konto,      setKonto]      = useState(null);
  const [passwortDlg, setPasswortDlg] = useState(null);   // {alt, neu, neu2, err, pflicht}
  // Wem welcher Bogen gehoert: {charId: userId}. Kommt aus einer eigenen
  // Spalte und wird nie in den Charakter geschrieben — was die Anwendung
  // schreibt, darf nicht ueber Rechte entscheiden.
  const [besitzer,   setBesitzer]   = useState({});
  // Wer welches Abenteuer leitet: {advId: [userId]}. Leer heisst "niemand
  // eingetragen" und damit: jede Spielleitung der Gruppe.
  const [advDms,     setAdvDms]     = useState({});
  const [logTage,    setLogTage]    = useState(180);
  const [kontoDlg,   setKontoDlg]   = useState(null);   // {daten, laedt, err}
  const [verwaltung, setVerwaltung] = useState(null);   // {laedt, users, mitglied, err, …}
  const [mitglieder, setMitglieder] = useState([]);
  const [showSetup,  setShowSetup]  = useState(false);
  // Ob dieser Server sein erstes Konto noch braucht. null heisst „noch
  // nicht gefragt" — dann steht der Weg dorthin auch nicht da. Gefragt
  // wird einmal, wenn die Maske aufgeht.
  const [setupLeer,  setSetupLeer]  = useState(null);
  const [showDB,     setShowDB]     = useState(false);
  const [patchnotesOffen, setPatchnotesOffen] = useState(false);
  const [confirmDlg, setConfirmDlg] = useState(null); // {msg, onOk}
  const appConfirm = (msg, onOk, okLabel) => setConfirmDlg({msg, onOk, okLabel});
  // Hinweis ohne Rueckfrage — nutzt denselben Dialog, damit Meldungen im
  // Bogen bleiben statt als Systemfenster des Browsers aufzupoppen.
  const appAlert = (msg) => setConfirmDlg({msg, onOk: null, okLabel: 'Verstanden'});
  const [dbTab,      setDbTab]      = useState('spell');
  const [dbForm,     setDbForm]     = useState(null);
  const [dbFormId,   setDbFormId]   = useState(null);
  const [dbListTick,  setDbListTick]  = useState(0);
  const [dbExpandedEntry, setDbExpandedEntry] = useState(null);
  const [dbGradeFilter, setDbGradeFilter] = useState('');
  const [setupForm,  setSetupForm]  = useState({code:'',pass:''});
  const [setupErr,   setSetupErr]   = useState('');
  const [setupBusy,  setSetupBusy]  = useState(false);
  const [gearReady,  setGearReady]  = useState(false);   // Serverstand da, Umstellung darf laufen
  const [ansichtBereit, setAnsichtBereit] = useState(false); // Merker gelesen, ab jetzt schreiben
  // Welches Abenteuer gerade offen ist. Steht im Geraet, nicht am Server:
  // zwei Spieler duerfen gleichzeitig in verschiedenen Kampagnen blaettern.
  const [advAktiv,   setAdvAktiv]   = useState(() => { try { return localStorage.getItem('hb_adventure') || ''; } catch { return ''; } });
  const [showAdvVerwaltung, setShowAdvVerwaltung] = useState(false);
  const [advEinstellung, setAdvEinstellung] = useState(null);  // Abenteuer im Einstellungsfenster
  // Gegner der Spielleitung. Nur im DM-Modus geladen, eigene Tabelle.
  const [enemies, setEnemies] = useState([]);
  const [enemiesGeladen, setEnemiesGeladen] = useState(false);
  const [enemyForm, setEnemyForm] = useState(null);   // offener Bearbeiten-Dialog
  const [enemyView, setEnemyView] = useState(null);   // offene Werteübersicht
  const [enemyImportBusy, setEnemyImportBusy] = useState(false);
  const [encounters, setEncounters] = useState([]);
  // (kampfLesen und kampfSchreiben stehen ueber der Anwendung.)
  // Der laufende Kampf liegt im Geraet, nicht nur im Arbeitsspeicher: im
  // alten Tracker kostete ein versehentliches Neuladen mitten im Kampf die
  // ganze Initiativreihenfolge. Er gehoert der Spielleitung an diesem
  // Geraet, deshalb reicht der lokale Speicher — auf dem Server waere er
  // ein Fremdkoerper zwischen den Charakterboegen.
  const [kampf, setKampfRoh] = useState(() => kampfLesen(advAktiv));
  // Wem der Kampf gehoert, der gerade im Tracker steht — gesetzt, sobald
  // feststeht, welches Abenteuer offen ist (siehe unter advId).
  const kampfAdv = useRef(advAktiv);
  const [showKampf, setShowKampf] = useState(false);
  // Eine Begegnung, die der Abenteuerplaner in den Kampftracker schickt:
  // {begegnungId, name, n}. Der Tracker fragt, bevor er sie lädt.
  const [planerBegegnung, setPlanerBegegnung] = useState(null);
  const setKampf = (wertOderFn) => setKampfRoh(vorher => {
    let neu = typeof wertOderFn === 'function' ? wertOderFn(vorher) : wertOderFn;
    const adv = kampfAdv.current || '';
    if (neu && neu.advId !== adv) neu = {...neu, advId: adv};
    kampfSchreiben(adv, neu);
    return neu;
  });
  const [encForm, setEncForm] = useState(null);
  // Die Chronik liegt als ein Stueck am Server: "die Gruppe schlaeft drei
  // Tage" ruehrt jedes offene Ereignis an, das waere zeilenweise ein
  // Dutzend Anfragen fuer einen Knopfdruck.
  const [chronik, setChronik] = useState({zeit:{}, ereignisse:[]});
  const [showChronik, setShowChronik] = useState(() => {
    try { return localStorage.getItem('hb_chronik_offen') === '1'; } catch { return false; }
  });
  const [ereignisForm, setEreignisForm] = useState(null);  // {e, neu}
  // Der Automat in der Taverne. Zeitvertreib fuer alle, nicht nur die
  // Spielleitung — und ohne jede Verbindung zum Charakterbogen.
  const [showAutomat, setShowAutomat] = useState(false);
  // Die Fensterleiste. Wer ein Fenster über seinen Knopf in der Seite
  // öffnet, das schon offen, aber minimiert ist, bekommt es zurück — statt
  // dass nichts geschieht oder es zugeht.
  const leiste = useFensterLeiste();
  const [zeitOffen, setZeitOffen] = useState(false);
  const [encNurAktives, setEncNurAktives] = useState(true);
  const [enemySuche, setEnemySuche] = useState('');
  const [enemyCr,    setEnemyCr]    = useState('');
  const [enemyTag,   setEnemyTag]   = useState('');
  const [advMenuOffen, setAdvMenuOffen] = useState(false);
  const [gearPick,   setGearPick]   = useState(null);    // offener Platz im Auswahldialog
  const saveTimer = useRef(null);
  const autoSyncTimer = useRef(null);
  // Hintergrundabgleich: die Kennung (billig statt bcrypt), der zuletzt
  // gesehene Stand und ein Zaehler ruhiger Runden fuer die Bremse.
  const pollToken   = useRef(null);
  const revRef      = useRef(null);
  const ruheRef     = useRef(0);
  // Der Puls (weiter unten): wann er zuletzt geantwortet hat, ab welcher
  // Serverzeit die Boegen geladen sind, und der Weg, den Bogenabgleich
  // sofort anzustossen. Solange der Puls lebt, sind die Takte der
  // einzelnen Abfragen nur noch ein Netz unter ihm und duerfen langsam
  // schlagen.
  const pulsZeit    = useRef(0);
  const ladeZeitRef = useRef(0);
  const boegenJetzt = useRef(null);
  const pulsLebt    = () => Date.now() - pulsZeit.current < 45000;
  // Fuer js/neu.js: darf sich die Seite selbst neu laden, wenn eine neue
  // Fassung da ist? Nicht, solange eigene Aenderungen auf dem Weg sind,
  // und nicht, solange ein Dialog offen steht — darin koennte etwas
  // Eingetipptes stehen, das noch niemand gespeichert hat.
  useEffect(() => {
    window.hbOffen = () => !!pendingRef.current || !!document.querySelector('.form-overlay');
    return () => { if (window.hbOffen) delete window.hbOffen; };
  }, []);
  const nebenPuls   = (ms) => pulsLebt() ? Math.max(ms, 15000) : ms;
  // Wo man beim letzten Mal war. Wird einmal nach dem Laden angewandt.
  const ansichtGeholt = useRef(false);
  const charsRef = useRef([]);
  const selRef   = useRef(null);
  const pendingRef     = useRef(false);
  const pendingChars   = useRef({});       // {charId: charWithoutInventory}
  const pendingDeletes = useRef(new Set()); // charIds to delete
  const pendingItems   = useRef({});       // {charId_itemId: itemData}
  const pendingItemDel = useRef(new Set()); // "charId_itemId" to delete
  const selectChar = (id) => { selRef.current = id; setSel(id); };

  // ── Lokale Kopie ────────────────────────────────────────────────
  // Der Browser gibt einer Seite rund 5 MB. Mit Heldenbildern und
  // Gegenstandsbildern ist das erreichbar, und dann wirft setItem. Bisher
  // riss das die Anmeldung mit: der Fehler landete ungefangen im
  // Anmeldefenster ("exceeded the quota") und niemand kam mehr hinein.
  //
  // Die Kopie ist eine Bequemlichkeit — sie zeigt den letzten Stand, bis
  // der Server antwortet. Ihr Fehlen darf nichts blockieren: die Daten
  // liegen auf dem Server, und die Warteschlange merkt sich Kennungen,
  // keine Inhalte.
  //
  // Passt sie nicht mehr in den Browserspeicher, wird ohne sie
  // weitergearbeitet. Angezeigt wird das nicht mehr: es war eine Warnung
  // ueber etwas, das niemanden betrifft — geladen wird ohnehin vom
  // Server. Fuer die Fehlersuche steht es in der Konsole.
  const spiegleChars = (json) => {
    try {
      localStorage.setItem('dnd_chars', json);
      return true;
    } catch (e) {
      // Platz schaffen: die Bibliothek laesst sich jederzeit neu laden.
      try { localStorage.removeItem('hb_library'); } catch {}
      try { localStorage.removeItem('hb_dm_library'); } catch {}
      try { localStorage.setItem('dnd_chars', json); return true; } catch {}
      // Ein unvollstaendiger Stand waere schlimmer als keiner: er saehe
      // aus wie Datenverlust. Lieber gar keine Kopie.
      try { localStorage.removeItem('dnd_chars'); } catch {}
      console.warn('[Heldenbuch] Lokale Kopie passt nicht in den Browserspeicher:', e && e.message);
      return false;
    }
  };

  // ── Warteschlange zum Server ────────────────────────────────────
  // Sie lag bisher nur im Arbeitsspeicher. Wer aenderte, waehrend der
  // Server nicht erreichbar war, und dann das Fenster schloss, verlor die
  // Aenderung stillschweigend: beim naechsten Laden stand pendingRef auf
  // false, und der Serverstand ueberschrieb die lokale Kopie. Jetzt liegt
  // sie neben den Daten und wird beim Start wieder aufgenommen — was
  // einmal geaendert wurde, geht zum Server, sobald er antwortet.
  const WARTESCHLANGE = 'hb_pending';
  const zaehleOffen = () =>
    Object.keys(pendingChars.current).length + Object.keys(pendingItems.current).length +
    pendingDeletes.current.size + pendingItemDel.current.size;
  // Gemerkt wird nur, WAS offen ist — nicht der Inhalt. Der steht ohnehin
  // in dnd_chars. Ihn danebenzulegen hat den Browserspeicher gesprengt:
  // Heldenbilder und Gegenstandsbilder wiegen je einige zehn Kilobyte, und
  // mit sechs Helden ist die Grenze von rund 5 MB schnell erreicht. So
  // bleiben ein paar hundert Byte, und beim Senden wird ohnehin der
  // aktuelle Stand gelesen statt eines alten Abzugs.
  const merkeWarteschlange = () => {
    try {
      const offen = zaehleOffen();
      setOffeneAenderungen(offen);
      if (offen === 0) { localStorage.removeItem(WARTESCHLANGE); return; }
      localStorage.setItem(WARTESCHLANGE, JSON.stringify({
        chars:    Object.keys(pendingChars.current),
        items:    Object.keys(pendingItems.current),
        delChars: [...pendingDeletes.current],
        delItems: [...pendingItemDel.current],
      }));
    } catch {}
  };
  const ladeWarteschlange = () => {
    try {
      const roh = JSON.parse(localStorage.getItem(WARTESCHLANGE) || 'null');
      if (!roh) return false;
      // Aus den Kennungen den heutigen Stand zusammensuchen. Was es nicht
      // mehr gibt, faellt weg — dafuer gibt es nichts mehr zu senden.
      pendingChars.current = {};
      (roh.chars || []).forEach(id => {
        const c = charsRef.current.find(x => x.id === id);
        // Nach einem Neustart weiss niemand mehr, welche Werte diese
        // Aenderung betraf. Dann gehen alle mit — die oertliche Kopie ist
        // das Letzte, was jemand gesehen hat.
        if (c) pendingChars.current[id] = {c: {...c, inventory: []}, vitals: [...VITAL_FELDER]};
      });
      pendingItems.current = {};
      (roh.items || []).forEach(k => {
        const [charId, itemId] = k.split('__');
        const c = charsRef.current.find(x => x.id === charId);
        const item = c && (c.inventory || []).find(i => i.id === itemId);
        if (item) pendingItems.current[k] = {charId, itemId, item};
      });
      pendingDeletes.current = new Set(roh.delChars || []);
      pendingItemDel.current = new Set(roh.delItems || []);
      const offen = zaehleOffen();
      pendingRef.current = offen > 0;
      setOffeneAenderungen(offen);
      return pendingRef.current;
    } catch { return false; }
  };
  const libRef = useRef({});
  const dmLibRef = useRef({});
  const isDmRef = useRef(false);
  const dmPassRef = useRef('');
  const kontoRef    = useRef(null);
  const besitzerRef = useRef({});
  const advDmsRef   = useRef({});
  // Welches Abenteuer gerade offen ist. Als Referenz, weil addLog weiter
  // oben steht als advId — und weil die Logzeile sonst nicht sagen
  // koennte, wohin sie gehoert.
  const advIdRef  = useRef('');

  // charsRef muss synchron mitlaufen: save() difft gegen charsRef.current und
  // stellt jeden dort vorhandenen, in der neuen Liste fehlenden Charakter zur
  // Löschung auf dem Server. Eine veraltete Referenz löscht also echte Daten.
  // Deshalb nur über applyChars setzen — nie setChars(...) allein aufrufen.
  const applyChars = (next) => { charsRef.current = next; setChars(next); };

  // charsRef is set synchronously in save() and load ops — NOT via useEffect
  // selRef is updated directly in selectChar below
  useEffect(() => { libRef.current = userLibrary; }, [userLibrary]);
  useEffect(() => { dmLibRef.current = dmLibrary; }, [dmLibrary]);
  useEffect(() => { isDmRef.current = isDmMode; }, [isDmMode]);
  useEffect(() => { dmPassRef.current = dmPass; }, [dmPass]);
  useEffect(() => { kontoRef.current = konto; }, [konto]);
  useEffect(() => { besitzerRef.current = besitzer; }, [besitzer]);
  useEffect(() => { advDmsRef.current = advDms; }, [advDms]);

  // ── Wer darf was ────────────────────────────────────────────────
  // Verbunden ist, wer angemeldet ist und weiss, zu welcher Gruppe. Seit
  // Stufe 7 gibt es keinen zweiten Weg mehr — das Gruppenpasswort ist
  // abgeschaltet, und der Server nimmt es auch nicht mehr an.
  const verbunden = (c) => !!c.url && !!c.code && !!c.token;
  // Die Rolle des Kontos in einer Gruppe. Ohne Konto: leer — dann gilt der
  // alte Weg, und der darf alles.
  const rolleIn = (k, code) => {
    if (!k) return '';
    if (k.ist_admin) return 'admin';
    const g = (k.gruppen || []).find(x => x.session_code === code);
    return (g && g.rolle) || '';
  };
  const kontoIstDm = (k, code) => ['dm', 'admin'].includes(rolleIn(k, code));
  // Darf dieser Bogen ueberhaupt zum Server? Der Server entscheidet das
  // ohnehin — hier steht es nur, damit gar nicht erst gefragt wird.
  //
  // Das ist kein Schoenheitsfehler: die Anwendung raeumt beim Laden in
  // jedem Bogen auf (fehlende Felder, alte Ausruestungsformate). Ohne
  // diese Zeile ginge dieses Aufraeumen auch an fremde Boegen, kaeme
  // jedes Mal als Ablehnung zurueck, und der Spieler saehe bei jedem
  // Laden "Aenderung abgelehnt" — endlos, weil die Aenderung nie ankommt.
  const darfBogen = (c, k, karte, bes, code) => {
    if (!c) return false;
    if (!k) return true;
    if (k.ist_admin) return true;
    if (leitetAbenteuer(k, karte, code, c.adventure || '')) return true;
    const b = (bes || {})[c.id];
    return !b || b === k.id;
  };
  // Beim Speichern zaehlt der Stand von jetzt, und der steht in den
  // Referenzen — der Zustand hinkt dort um einen Durchlauf hinterher.
  const darfSchreiben = (c) => darfBogen(c, kontoRef.current, advDmsRef.current,
    besitzerRef.current, localStorage.getItem('sv_code') || '');
  // Leitet dieses Konto dieses Abenteuer? Wer dafuer eingetragen ist,
  // leitet es — gleich welche Rolle er sonst in der Gruppe hat. Wer
  // Eberron leitet, kann in Strahd mitspielen.
  //
  // Ist fuer ein Abenteuer niemand eingetragen, gilt die Rolle in der
  // Gruppe: dieselbe einseitige Regel wie beim Besitz. Eintragen grenzt
  // ein, nichts eintragen aendert nichts.
  const leitetAbenteuer = (k, karte, code, advId) => {
    if (!k) return true;                       // der alte Weg leitet alles
    if (k.ist_admin) return true;
    const liste = (karte || {})[advId];
    if (Array.isArray(liste) && liste.length) return liste.includes(k.id);
    return rolleIn(k, code) === 'dm';
  };
  // Die Spielleitung erreicht ihre Sachen entweder mit dem DM-Passwort
  // oder ueber ihr Konto. Wer hier steht, ist ohnehin schon im DM-Modus —
  // und ob er darf, hat der Server beim Betreten entschieden und
  // entscheidet er bei jeder Anfrage erneut. Diese Zeile verhindert nur
  // Anfragen, die gar keinen Absender haetten.
  const dmBereit = () => !!dmPassRef.current || !!kontoRef.current;


  // ── Was gerade unterwegs ist ────────────────────────────────────
  // Der Speicherlauf gibt die Warteschlange frei, sobald er sie
  // abgeschickt hat — nicht erst, wenn die Antwort da ist. In genau
  // diesem Augenblick darf der Hintergrundabgleich laufen, und er
  // bekommt vom Server noch die alten Trefferpunkte: die neuen sind ja
  // noch unterwegs. Er schrieb sie dann ueber die frisch eingetragenen.
  //
  // Das war der Grund, warum im Kampftracker eingetragener Schaden nach
  // kurzer Zeit wieder verschwand.
  //
  // Deshalb merkt sich diese Karte, wessen Trefferpunkte gerade fliegen.
  // Fuer sie laesst der Abgleich die Finger von den Werten. Die
  // Nachfrist faengt den anderen Fall: eine Abgleich-Anfrage, die schon
  // unterwegs war, bevor wir geschrieben haben, und deren Antwort erst
  // danach eintrifft.
  const imFlug = useRef(new Map());          // charId -> geschuetzt bis
  const FLUG_NACHFRIST = 2000;
  const flugAn  = (id) => imFlug.current.set(id, Infinity);
  const flugAus = (id) => imFlug.current.set(id, Date.now() + FLUG_NACHFRIST);
  const fliegt  = (id) => {
    const bis = imFlug.current.get(id);
    if (bis === undefined) return false;
    if (Date.now() < bis) return true;
    imFlug.current.delete(id);
    return false;
  };
  // Ein voller Ladevorgang ersetzt alle Boegen auf einmal. Was gerade
  // unterwegs ist oder noch in der Warteschlange steht, darf er nicht
  // mit ersetzen: der Server hat unsere Zahl noch nicht, seine Antwort
  // traegt die alte.
  //
  // Genau hier verschwand im Kampftracker eingetragener Schaden. Nicht
  // am Abgleich der Trefferpunkte — der laedt nur die vier Werte und
  // laesst die eigenen in Ruhe —, sondern am vollen Ladevorgang, den
  // dieses Geraet erst dann macht, wenn ein anderes am Tisch etwas
  // gespeichert hat. Am Spielabend ist das dauernd der Fall.
  const mitEigenen = (vomServer) => (vomServer || []).map(sc => {
    if (!fliegt(sc.id) && !pendingChars.current[sc.id]) return sc;
    const eigen = charsRef.current.find(c => c.id === sc.id);
    return eigen || sc;
  });

  // Auto-sync every 5 seconds in background (silent)
  // Interval sync: push localStorage to server every 3 seconds if pending
  useEffect(() => {
    const tick = async () => {
      if (!pendingRef.current) return;
      const zug = serverCreds();
      const {url, code, pass} = zug;
      if (!verbunden(zug)) return;

      // Snapshot and optimistically reset
      const toSave    = {...pendingChars.current};
      const toDelete  = new Set(pendingDeletes.current);
      const toSaveI   = {...pendingItems.current};
      const toDeleteI = new Set(pendingItemDel.current);
      pendingRef.current = false;
      pendingChars.current = {};
      pendingDeletes.current = new Set();
      pendingItems.current = {};
      pendingItemDel.current = new Set();
      // Die gespeicherte Warteschlange bleibt hier absichtlich stehen. Wer
      // sie schon jetzt loeschte, verloere alles, wenn das Fenster
      // ausgerechnet waehrend des Sendens zugeht. Geleert wird sie erst,
      // wenn der Server bestaetigt hat. Ein doppelt gesendeter Eintrag
      // schadet nicht: save_char und save_item ueberschreiben denselben
      // Datensatz, und Loeschungen sind ohnehin wiederholbar.

      // Jeder Auftrag einzeln, damit ein abgelehnter nicht die anderen
      // mitreisst — und damit erkennbar bleibt, welcher es war.
      Object.values(toSave).forEach(e => flugAn(e.c.id));
      // Gesendet wird der Stand von jetzt, nicht der von damals. Zwischen
      // Einreihen und Senden koennen Sekunden liegen, und in denen kann
      // der Abgleich neuere Trefferpunkte gebracht haben — vom Kampf am
      // Tisch. Ein alter Abzug schriebe sie wieder weg, und auf jedem
      // anderen Geraet saehe es aus, als spraengen die Trefferpunkte
      // zurueck. Genau so geschah es: nicht dieses Geraet las Altes,
      // sondern ein anderes schrieb Altes.
      const frisch = (e) => {
        const jetzt = charsRef.current.find(x => x.id === e.c.id);
        const bogen = {...(jetzt || e.c), inventory: []};
        // Was dieses Geraet nicht geaendert hat, laesst es weg. Der Server
        // behaelt dann, was dort steht.
        VITAL_FELDER.forEach(f => { if (!e.vitals.includes(f)) delete bogen[f]; });
        return bogen;
      };
      const auftraege = [
        ...Object.values(toSave).map(e =>
          ({art: 'char', id: e.c.id,
            zurueck: () => { pendingChars.current[e.c.id] = e; },
            tun: () => apiSaveChar(url, code, pass, e.c.id, frisch(e))})),
        ...Object.values(toSaveI).map(o =>
          ({art: 'item', charId: o.charId, itemId: o.itemId,
            zurueck: () => { pendingItems.current[o.charId+'__'+o.itemId] = o; },
            tun: () => apiSaveItem(url, code, pass, o.charId, o.itemId, o.item)})),
        ...[...toDelete].map(id =>
          ({zurueck: () => pendingDeletes.current.add(id),
            tun: () => apiDeleteChar(url, code, pass, id)})),
        ...[...toDeleteI].map(k => { const [cid, iid] = k.split('__');
          return {zurueck: () => pendingItemDel.current.add(k),
                  tun: () => apiDeleteItem(url, code, pass, cid, iid)}; }),
      ];
      const ergebnisse = auftraege.length ? await Promise.allSettled(auftraege.map(a => a.tun())) : [];
      Object.values(toSave).forEach(e => flugAus(e.c.id));

      const staende = [];
      let abgelehnt = 0, letzterFehler = null;
      ergebnisse.forEach((e, i) => {
        if (e.status === 'fulfilled') {
          if (e.value && typeof e.value.rev === 'number') staende.push(e.value.rev);
          return;
        }
        const grund = e.reason || {};
        // 403 heisst: der Server wird das nie annehmen — ein fremder Bogen.
        // Wieder einzureihen hiesse, es jede Sekunde erneut zu versuchen
        // und die Anzeige dauerhaft auf "nicht gesichert" zu stellen. Die
        // oertliche Aenderung faellt beim naechsten Abgleich ohnehin weg.
        if (grund.status === 403) { abgelehnt++; return; }
        letzterFehler = grund;
        auftraege[i].zurueck();
      });
      // Was der Server als Datei abgelegt hat, steht ab jetzt auch hier
      // als Pfad — sonst ginge das Portraet mit jedem Speichern wieder
      // hoch. Ohne Eintrag in die Warteschlange: der Server hat es schon.
      const tausch = ergebnisse.map((e, i) => ({a: auftraege[i],
        bilder: e.status === 'fulfilled' && e.value && Array.isArray(e.value.bilder) ? e.value.bilder : []}))
        .filter(t => t.bilder.length && (t.a.art === 'char' || t.a.art === 'item'));
      if (tausch.length) {
        const vorher = charsRef.current;
        let next = vorher;
        tausch.forEach(({a, bilder}) => {
          next = next.map(c => {
            if (a.art === 'char' && c.id === a.id) return bilderEinsetzen(c, bilder);
            if (a.art === 'item' && c.id === a.charId) {
              const inv = (c.inventory || []).map(it => it.id === a.itemId ? bilderEinsetzen(it, bilder) : it);
              return inv.some((x, j) => x !== c.inventory[j]) ? {...c, inventory: inv} : c;
            }
            return c;
          });
        });
        if (next.some((c, j) => c !== vorher[j])) { applyChars(next); spiegleChars(JSON.stringify(next)); }
      }
      // Jede Antwort traegt den Stand nach dem Schreiben. Ihn hier zu
      // uebernehmen heisst: der naechste Abgleich erkennt die eigene
      // Aenderung und laedt sie nicht noch einmal herunter.
      if (staende.length) revRef.current = Math.max(revRef.current || 0, ...staende);
      if (letzterFehler) pendingRef.current = true;
      // Waehrend des Wartens kann schon wieder etwas dazugekommen sein —
      // deshalb den aktuellen Stand sichern, nicht blind leeren.
      merkeWarteschlange();
      if (letzterFehler) { setSyncStatus('err'); setSyncMsg(letzterFehler.message || 'Fehler'); }
      else if (abgelehnt)  {
        // Was der Server nicht angenommen hat, darf oertlich nicht stehen
        // bleiben — sonst sieht der Spieler eine Aenderung, die es
        // nirgends gibt, und haelt sie fuer gespeichert. Ein Stand, den
        // der Server nie vergeben kann, laesst den naechsten Abgleich den
        // echten Bogen holen.
        revRef.current = -1;
        setSyncStatus('err');
                             setSyncMsg(abgelehnt === 1 ? 'Änderung abgelehnt — fremder Bogen'
                                                        : abgelehnt + ' Änderungen abgelehnt — fremde Bögen'); }
      else { setSyncStatus('ok'); setSyncMsg('Gespeichert ✓'); }
    };
    // Alle 0,3 Sekunden statt jeder Sekunde: eine eigene Aenderung soll
    // bei den anderen ankommen, bevor man den Blick hebt. Ohne Wartendes
    // kostet der Takt nichts — er schaut nur in die eigene Warteschlange.
    const id = setInterval(tick, 300);
    return () => clearInterval(id);
  }, []);


  // ── Hintergrundabgleich ─────────────────────────────────────────
  // Damit der Spieler seine Trefferpunkte fallen sieht, waehrend die
  // Spielleitung sie eintraegt. Gebaut auf der Annahme, dass sich fast
  // immer nichts geaendert hat — der Normalfall muss deshalb so gut wie
  // nichts kosten:
  //
  //   · Die Anfrage traegt eine abgeleitete Kennung statt des Passworts.
  //     bcrypt ist mit Absicht langsam und liefe sonst alle paar Sekunden
  //     auf jedem Geraet der Gruppe.
  //   · Die Antwort sind ein Zaehler und die Trefferpunkte — ein paar
  //     hundert Byte. Ein voller Ladevorgang mit allen Bildern laeuft nur,
  //     wenn sich am Bogen wirklich etwas geaendert hat.
  //   · Im Hintergrund liegendes Fenster: gar nichts. Sichtbar werden
  //     loest sofort einen Abgleich aus.
  //   · Eigene offene Aenderungen: gar nichts. Erst senden, dann fragen.
  //   · Bleibt es ruhig, wird der Abstand groesser.
  const POLL_SCHNELL = 5000, POLL_RUHIG = 15000, POLL_LEISE = 60000;
  const pollAbstand = () => pulsLebt() ? 30000
                          : ruheRef.current < 12 ? POLL_SCHNELL
                          : ruheRef.current < 50 ? POLL_RUHIG : POLL_LEISE;

  // Die vier Werte aus der Antwort in die Charaktere schreiben. Bewusst
  // ueber applyChars und nicht ueber save: was vom Server kommt, darf
  // nicht als eigene Aenderung wieder hochgehen.
  const vitalsAnwenden = (vitals) => {
    if (!vitals) return false;
    let geaendert = false;
    const neu = charsRef.current.map(c => {
      const v = vitals[c.id];
      if (!v) return c;
      // Unsere eigene Aenderung ist noch unterwegs oder wartet noch: dann
      // ist die Zahl vom Server aelter als unsere, nicht neuer.
      if (fliegt(c.id) || pendingChars.current[c.id]) return c;
      const p = {};
      ['hp','tempHp','tempMaxHp'].forEach(k => {
        if (v[k] !== undefined && (+v[k]||0) !== (+c[k]||0)) p[k] = +v[k]||0;
      });
      if (JSON.stringify(v.deathSaves||null) !== JSON.stringify(c.deathSaves||null)) {
        p.deathSaves = v.deathSaves;
      }
      if (!Object.keys(p).length) return c;
      geaendert = true;
      return {...c, ...p};
    });
    if (geaendert) { applyChars(neu); spiegleChars(JSON.stringify(neu)); }
    return geaendert;
  };

  useEffect(() => {
    let beendet = false, timer = null, imLauf = false, nochmal = false;
    const plan = (ms) => { if (!beendet) timer = setTimeout(lauf, ms); };

    const lauf = async () => {
      if (beendet) return;
      // Stoesst der Puls an, waehrend schon gefragt wird: danach gleich
      // noch einmal, statt zwei Abfragen nebeneinander laufen zu lassen.
      if (imLauf) { nochmal = true; return; }
      imLauf = true;
      try { await einLauf(); } finally { imLauf = false; }
      if (nochmal) { nochmal = false; if (timer) clearTimeout(timer); plan(0); }
    };
    const einLauf = async () => {
      const {url, code, pass} = serverCreds();
      const tok = pollToken.current;
      // Nichts zu tun — und das ist der haeufigste Fall.
      if (!url || !code || !tok || pendingRef.current
          || (typeof document !== 'undefined' && document.hidden)) {
        // Mit Puls bald wieder: er hat vielleicht gerade etwas gemeldet,
        // und eigene Aenderungen sind nach einer Sekunde meist unterwegs.
        plan(pulsLebt() ? 1000 : POLL_RUHIG);
        return;
      }
      try {
        const d = await apiPoll(url, code, tok);
        const etwasNeu = vitalsAnwenden(d.vitals);
        const revNeu = d.rev != null && revRef.current != null && d.rev !== revRef.current;
        if (revNeu) {
          // Am Bogen hat sich mehr geaendert als Trefferpunkte — jetzt
          // lohnt der volle Ladevorgang, und nur jetzt.
          revRef.current = d.rev;
          // Nur, was sich seit dem letzten Laden geaendert hat — zwei
          // Sekunden Spielraum, die Zeitspalte ist sekundengenau.
          const seit = ladeZeitRef.current;
          const data = seit ? await apiLoadSeit(url, code, pass, seit - 2) : await apiLoad(url, code, pass);
          if (data.zeit) ladeZeitRef.current = data.zeit;
          if (!pendingRef.current) {
            const vomServer = data.delta ? boegenEinfuegen(charsRef.current, data.chars, data.ids) : data.chars;
            const eigene = mitEigenen(vomServer);
            applyChars(eigene);
            spiegleChars(JSON.stringify(eigene));
            if (data.library) { setUserLibrary(data.library); setLibGeladen(true); safeSetItem('hb_library', JSON.stringify(data.library)); }
          }
          // Die Bibliothek in Teilen — auch dann, wenn Boegen noch
          // unterwegs sind: die Teile kommen nur dieses eine Mal, und die
          // Warteschlange betrifft die Boegen, nicht die Bibliothek.
          if (data.bib_teile) {
            setUserLibrary(prev => {
              const n = bibTeileAnwenden(prev, data.bib_teile);
              if (n !== prev) safeSetItem('hb_library', JSON.stringify(n));
              return n;
            });
          }
          if (data.rev != null) revRef.current = data.rev;
        } else if (revRef.current == null && d.rev != null) {
          revRef.current = d.rev;
        }
        ruheRef.current = (etwasNeu || revNeu) ? 0 : ruheRef.current + 1;
      } catch (e) {
        // Still bleiben: der Sekundentakt des Sendens meldet Fehler
        // ohnehin, und eine zweite rote Zeile fuer einen misslungenen
        // Abgleich waere nur Laerm. Aber weit zurueckschalten: gegen einen
        // Server, der nicht antwortet oder die Kennung nicht mehr kennt,
        // hilft haeufiges Fragen nichts. Ein gelungener Ladevorgang setzt
        // die Bremse wieder zurueck.
        ruheRef.current = 50;
      }
      plan(pollAbstand());
    };

    // Sichtbar werden heisst: es kann etwas verpasst worden sein.
    const wach = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        ruheRef.current = 0;
        if (timer) clearTimeout(timer);
        plan(300);
      }
    };
    // Der Puls meldet: an den Boegen oder an den Trefferpunkten hat sich
    // etwas bewegt — jetzt fragen, nicht erst mit dem Takt.
    boegenJetzt.current = () => {
      if (beendet) return;
      ruheRef.current = 0;
      if (timer) clearTimeout(timer);
      plan(0);
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wach);
    plan(POLL_SCHNELL);
    return () => {
      beendet = true;
      if (timer) clearTimeout(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', wach);
    };
  }, []);

  // ── Wo man war ──────────────────────────────────────────────────
  // Ein Neuladen mitten in der Sitzung warf einen bisher auf den
  // Startschirm zurueck — offener Held weg, offener Reiter weg. Gemerkt
  // wird das im Geraet, nicht am Server: zwei Leute duerfen gleichzeitig
  // verschiedene Boegen offen haben.
  const ANSICHT = 'hb_ansicht';

  // Zuerst lesen, dann schreiben. Andersherum ueberschriebe der leere
  // Startzustand den Merker, bevor ihn jemand gelesen hat — genau das
  // hatte diesen Einbau im ersten Anlauf wirkungslos gemacht.
  useEffect(() => {
    if (ansichtGeholt.current) return;
    if (!chars.length && !gearReady) return;   // noch nichts zum Wiederfinden
    ansichtGeholt.current = true;
    let a = null;
    try { a = JSON.parse(localStorage.getItem(ANSICHT) || 'null'); } catch {}
    if (a) {
      if (typeof a.sidebar === 'boolean') setSidebarCollapsed(a.sidebar);
      // Nur, wenn es den Helden noch gibt und er zum offenen Abenteuer
      // gehoert — sonst landet man auf einem Bogen, der nicht dazu passt.
      const held = chars.find(c => c.id === a.sel && !c.archived && imAbenteuer(c));
      if (held) {
        selectChar(held.id);
        if (a.tab) setTab(a.tab);
        if (a.mv === 'sheet') setMv('sheet');
      }
    }
    setAnsichtBereit(true);
  }, [chars, gearReady]);

  useEffect(() => {
    if (!ansichtBereit) return;
    try {
      localStorage.setItem(ANSICHT, JSON.stringify({
        sel, tab, mv, sidebar: sidebarCollapsed, kampf: showKampf,
      }));
    } catch {}
  }, [ansichtBereit, sel, tab, mv, sidebarCollapsed, showKampf]);

  // tplData only loaded when template picker opens (openTpl)

  useEffect(() => {
    const zug = serverCreds();
    const {url, code, pass, token} = zug;
    setSvUrl(url); setSvCode(code); setSvPass(pass);
    // Was vom alten Zugang noch im Speicher liegt, wird hier still
    // entsorgt — gebraucht wird es nicht mehr, und liegenlassen hiesse,
    // ein Passwort aufzubewahren, das niemandem mehr etwas nuetzt.
    try { localStorage.removeItem('sv_pass'); } catch {}
    // Wer angemeldet ist, holt zuerst sein Konto: davon haengt ab, ob der
    // Knopf fuer die Spielleitung ueberhaupt dasteht. Faellt es aus, ist
    // die Kennung abgelaufen oder zurueckgesetzt worden — dann muss man
    // sich neu anmelden, und der Speicher darf sie nicht behalten.
    if (token) {
      apiMe(url).then(d => setKonto(d.user || null)).catch(() => {
        try { localStorage.removeItem('sv_token'); } catch {}
        setKonto(null);
        setShowSetup(true);
      });
    } else {
      // Keine Kennung, kein Zugang: die Maske gleich aufmachen, statt den
      // Bogen leer dastehen zu lassen.
      setShowSetup(true);
    }
    if (verbunden(zug)) {
      // Load localStorage immediately for instant display while server loads
      try { const v=localStorage.getItem('dnd_chars'); if(v) applyChars(JSON.parse(v)); } catch {}
      try { const lib=localStorage.getItem('hb_library'); if(lib) { setUserLibrary(JSON.parse(lib)); setLibGeladen(true); } } catch {}
      // Offene Aenderungen der letzten Sitzung zuerst aufnehmen: sie setzen
      // pendingRef, und der Ladevorgang unten laesst die lokale Kopie dann
      // stehen, statt sie mit dem Serverstand zu ueberschreiben. Der
      // Sekundentakt schiebt sie hoch, sobald der Server antwortet.
      ladeWarteschlange();
      // Load server data on startup — but only apply if no unsaved local changes
      apiLoadChars(url, code, pass).then(d => {
        pollToken.current = d.poll_token || null;
        revRef.current    = d.rev != null ? d.rev : null;
        setBesitzer(d.owners || {});
        setAdvDms(d.adv_dms || {});
        if (d.log_tage) setLogTage(d.log_tage);
        if (d.library) { setUserLibrary(d.library); setLibGeladen(true); safeSetItem('hb_library', JSON.stringify(d.library)); }
        if (!pendingRef.current) {
          // No unsaved local changes — server is authoritative
          applyChars(d.chars || []);
          spiegleChars(JSON.stringify(d.chars || []));
        }
        // If pendingRef=true: local has newer unsaved data — keep it, interval will push to server
        setSyncStatus('ok'); setSyncMsg('Verbunden ✓');
        setGearReady(true);
      }).catch((e) => {
        // Kein "Lokal ✓": das las sich wie ein gelungener Speichervorgang,
        // obwohl nichts beim Server angekommen ist. Der Zustand ist ein
        // Fehler, kein Betriebsmodus — und wird auch so angezeigt.
        //
        // Gezeigt wird der Grund, den der Server nennt, nicht ein
        // geratener. "Server nicht erreichbar" stimmt nur, wenn die
        // Verbindung selbst scheitert; ein falsches Passwort oder eine
        // Absage der Datenbank sehen von hier genauso aus und wuerden
        // sonst unter der falschen Ueberschrift landen.
        const grund = (e && e.message) ? e.message : 'Laden fehlgeschlagen';
        console.error('[Heldenbuch] Laden fehlgeschlagen:', e);
        setSyncStatus('err'); setSyncMsg(grund);
        setGearReady(true);
      });
    } else {
      // Ohne Gruppe wird nichts geladen. Sonst laege hinter dem
      // Anmeldefenster ein Stand, an dem man arbeiten koennte, ohne dass
      // er je irgendwo ankommt.
      setShowSetup(true);
      setGearReady(true);
    }
  }, []);

  // Beim Schliessen warnen, solange etwas aussteht. Der Browser zeigt dazu
  // seine eigene Rueckfrage; Text laesst sich nicht vorgeben.
  useEffect(() => {
    const warnen = (e) => { if (pendingRef.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warnen);
    return () => window.removeEventListener('beforeunload', warnen);
  }, []);

  // Umstellung auf Ausruestungsplaetze, einmal je Held.
  //
  // Sie wartet den Serverstand ab: jedes Speichern setzt pendingRef, und der
  // Ladevorgang oben uebernimmt die Serverdaten nur, solange pendingRef falsch
  // ist. Liefe die Umstellung vorher, wuerde sie den lokalen Stand fest-
  // schreiben und den vom Server verwerfen — auf einem Geraet, das laenger
  // nicht offen war, waere das echter Datenverlust.
  useEffect(() => {
    if (!gearReady) return;
    const liste = charsRef.current;
    if (!liste.length) return;
    if (!liste.some(c => (c.gearMigrated||0) < GEAR_MIGRATION)) return;
    save(liste.map(c => { const p = migrateGear(c); return p ? {...c, ...p} : c; }));
  }, [gearReady, chars]);

  // Die Initiative, einmal je Held geradegezogen (initiativeMigration).
  useEffect(() => {
    if (!gearReady) return;
    const neu = initiativeMigration(charsRef.current);
    if (neu) save(neu);
  }, [gearReady, chars]);

  // Aus den alten DM-Helden werden NSC. Sie waren schon dasselbe: ein
  // Bogen, den nur die Spielleitung sieht. Jetzt haben sie dazu eine
  // Haltung — und stehen nicht mehr in der Heldenauswahl.
  useEffect(() => {
    if (!gearReady) return;
    const neu = nscMigration(charsRef.current);
    if (neu) save(neu);
  }, [gearReady, chars]);

  // Abenteuer anlegen und Helden zuordnen. Wie die Ausruestungsumstellung
  // wartet auch das den Serverstand ab — sonst schriebe es den lokalen
  // Stand fest und der vom Server ginge verloren.
  useEffect(() => {
    if (!gearReady) return;
    const ergebnis = advMigration(userLibrary, charsRef.current);
    if (!ergebnis) return;
    if (ergebnis.libGeaendert)   saveLibrary(ergebnis.lib);
    if (ergebnis.charsGeaendert) save(ergebnis.chars);
  }, [gearReady, chars, userLibrary]);

  // Die Inhalte der geteilten Bibliothek. Alles mit einem Unterstrich
  // davor — _adventures, _laeden — sind Einstellungen und keine
  // Sammlung.
  const LIB_INHALT = ['spell', 'weapon', 'item', 'set', 'wildshape', 'talent', 'merkmal'];
  // Die Schlüssel heissen englisch, seit es die Datei gibt. In einer
  // Rückfrage haben sie nichts verloren: „12 × spell" liest niemand.
  const LIB_WORT = {spell: ['Zauber', 'Zauber'], weapon: ['Waffe', 'Waffen'],
    item: ['Gegenstand', 'Gegenstände'], set: ['Ausrüstungssatz', 'Ausrüstungssätze'],
    wildshape: ['Tierverwandlung', 'Tierverwandlungen'], talent: ['Talent', 'Talente'],
    merkmal: ['Merkmal', 'Merkmale']};
  const libWort = (k, n) => (LIB_WORT[k] || [k, k])[n === 1 ? 0 : 1];
  const libZaehlen = (l) => LIB_INHALT
    .reduce((s, k) => s + (((l || {})[k] || []).length), 0);

  // saveLibrary nimmt eine Bibliothek oder eine Funktion, die aus der
  // gerade geltenden eine neue macht. Die Funktion ist der sichere Weg:
  // wer {...userLibrary, x} schreibt, schreibt den Stand, den sein Bild
  // gerade kannte — und der kann aelter sein als der auf dem Server.
  // Die Bilder, die der Server beim Speichern der Bibliothek ausgelagert
  // hat, stehen danach auch hier als Pfad.
  const libBilder = (d) => {
    if (!d || !Array.isArray(d.bilder) || !d.bilder.length) return;
    setUserLibrary(prev => {
      const n = bilderEinsetzen(prev, d.bilder);
      if (n !== prev) safeSetItem('hb_library', JSON.stringify(n));
      return n;
    });
  };
  const dmLibBilder = (d) => {
    if (d && Array.isArray(d.bilder) && d.bilder.length) setDmLibrary(prev => bilderEinsetzen(prev, d.bilder));
  };

  const saveLibrary = (libOderFn) => {
    // Setzt bewusst nicht libGeladen: hier kommt auch die
    // Abenteuer-Umstellung durch, die ein Abenteuer ohne Einstellungen
    // erfindet. Das darf nicht als "Einstellungen bekannt" gelten, sonst
    // stuenden verdeckte Trefferpunkte doch wieder offen da.
    setUserLibrary(prev => {
      const lib = (typeof libOderFn === 'function') ? libOderFn(prev) : libOderFn;
      // Das Netz darunter: eine Einstellung darf keine Sammlung
      // ausloeschen. Wer 200 Zauber hatte und ploetzlich keinen mehr
      // schreiben will, hat sich verrechnet — dann wird nicht
      // geschrieben, sondern gesagt.
      if (libZaehlen(prev) > 0 && libZaehlen(lib) === 0) {
        appAlert('Abgebrochen: dieser Schritt hätte die Datenbank geleert. '
          + 'Es wurde nichts gespeichert. Bitte einmal neu laden.');
        return prev;
      }
      safeSetItem('hb_library', JSON.stringify(lib));
      const zug = serverCreds();
      if (verbunden(zug)) {
        apiSaveLibrary(zug.url, zug.code, zug.pass, null, libPatch(prev, lib))
          .then(libBilder)
          // Frueher verschwand ein Fehler hier lautlos — die Bibliothek
          // stand dann oertlich anders da als auf dem Server. Gesagt wird
          // deshalb auch, was das bedeutet: oertlich ist es geschrieben,
          // auf dem Server nicht, und der naechste Ladevorgang holt den
          // alten Stand. Wer jetzt sichert, verliert nichts.
          .catch(e => appAlert('Die Datenbank konnte nicht gespeichert werden: '
            + (e.message || 'unbekannter Fehler')
            + ' — auf diesem Gerät steht sie damit anders da als auf dem Server. '
            + 'Mach eine Sicherung (⬇ unten im Datenbankfenster), bevor du neu lädst.'));
      }
      return lib;
    });
  };

  // ── Sichern und einspielen ──────────────────────────
  // Die Datenbank einer Runde ist über Jahre gewachsen und liegt an
  // genau einer Stelle. Bis hierher gab es keinen Weg, sie in die Hand
  // zu bekommen — wer sie verlor, hatte sie verloren.
  const dbSichern = () => {
    try {
      const text = JSON.stringify(userLibrary || {}, null, 1);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
      const heute = new Date().toISOString().slice(0, 10);
      a.download = 'heldenbuch-datenbank-' + heute + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { appAlert('Die Sicherung ging nicht: ' + (e.message || '')); }
  };

  // Eingespielt wird **dazu**, nicht darüber: was denselben Namen trägt,
  // bleibt stehen, wie es ist. Eine Sicherung von gestern soll nicht die
  // Arbeit von heute wegnehmen — und die Einstellungen (alles mit einem
  // Unterstrich davor) bleiben ohnehin unberührt.
  const dbEinspielen = async (datei) => {
    if (!datei) return;
    let fremd = null;
    try { fremd = JSON.parse(await datei.text()); }
    catch { appAlert('Das ist keine Sicherung des Heldenbuchs.'); return; }
    if (!fremd || typeof fremd !== 'object') { appAlert('Das ist keine Sicherung des Heldenbuchs.'); return; }

    // Doppelt ist doppelt, auch wenn die Großschreibung abweicht oder
    // ein Leerzeichen zu viel darin steht. „Seil, 15 m“ und „Seil,15 m“
    // sind dasselbe Seil, und zwei davon nebeneinander sind ein Ärgernis,
    // das niemand mehr aufräumt.
    const schluessel = (n) => String(n || '').toLowerCase()
      .replace(/[\s,.·–—_-]+/g, ' ').trim();

    // Was wirklich dazukäme — einmal ausgerechnet, dann gezeigt und
    // danach genau so geschrieben.
    const dazu = {};
    let doppelt = 0;
    LIB_INHALT.forEach(k => {
      const da = new Set((((userLibrary || {})[k]) || []).map(e => schluessel(e.name)));
      const liste = [];
      (fremd[k] || []).forEach(e => {
        if (!e || !e.name) return;
        const sk = schluessel(e.name);
        // Auch gegen sich selbst: eine Datei kann denselben Eintrag
        // zweimal enthalten.
        if (da.has(sk)) { doppelt++; return; }
        da.add(sk);
        liste.push(e);
      });
      if (liste.length) dazu[k] = liste;
    });

    const zaehlung = Object.keys(dazu).map(k => dazu[k].length + ' ' + libWort(k, dazu[k].length));
    if (!zaehlung.length) {
      appAlert(doppelt
        ? 'Alle ' + doppelt + ' Einträge stehen schon in der Datenbank.'
        : 'Darin steht nichts, was hier noch fehlt.');
      return;
    }

    // Erst zeigen, dann ändern — wie überall sonst auch.
    appConfirm('Das kommt dazu: ' + zaehlung.join(' · ')
      + (doppelt ? '. Übersprungen werden ' + doppelt + ', die es schon gibt.' : '.'), () => {
      saveLibrary(alt => {
        const raus = {...alt};
        Object.keys(dazu).forEach(k => {
          raus[k] = [...((alt || {})[k] || []), ...dazu[k]];
        });
        return raus;
      });
    });
  };

  const addToLibrary = (type, entry) => {
    saveLibrary(alt => {
      const lib = {...alt};
      lib[type] = [...(lib[type] || [])];
      if (!lib[type].some(e => e.name === entry.name)) lib[type].push({...entry, _custom: true});
      return lib;
    });
  };

  const removeFromLibrary = (type, name) => {
    saveLibrary(alt => ({...alt, [type]: (alt[type] || []).filter(e => e.name !== name)}));
  };

  const newDbEntry = type => {
    if (type==='spell')  return {name:'',level:1,school:'Hervorrufung',castingTime:'1 Aktion',range:'9 m',duration:'Sofort',components:'V, S',description:'',classes:[],damageTags:[]};
    if (type==='item')   return {name:'',qty:1,weight:'',rarity:'gewöhnlich',description:'',tags:[],source:'',icon:'🎒',imageData:'',
                                 gearKind:'',armorType:'',baseAC:0,acBonus:0,effects:[],setName:''};
    if (type==='weapon') return {name:'',damage:'1W6',damageType:'Hieb',range:'1,5 m',description:'',properties:[]};
    // stufen: ab wie vielen getragenen Teilen welche Effekte dazukommen.
    if (type==='set')    return {name:'',description:'',stufen:[{teile:2,effects:[]}]};
    // Ein Talent: Voraussetzung, Beschreibung, Effekte — und die Liste
    // der Attribute, von denen es eines um 1 steigert. Leer heisst: es
    // ist ein ganzes Talent und ruehrt die Attribute nicht an.
    if (type==='talent')  return {name:'',voraussetzung:'',description:'',halb:[],effects:[]};
    // Ein Merkmal der Gruppe: es haengt an einer Klasse und einer Stufe,
    // wahlweise auch an einer Unterklasse. Der Aufstieg bietet es dann
    // dort an, wo es hingehoert.
    if (type==='merkmal') return {name:'',klasse:'',unterklasse:'',stufe:1,description:'',effects:[]};
    return {name:'',cr:'1/4',size:'Mittel',type:'Tier',ac:10,hp:10,speed:'9 m',str:10,dex:10,con:10,int:3,wis:12,cha:6,senses:'',skills:'',tagsStr:'',abilitiesStr:'',actions:[{name:'',desc:''}]};
  };

  const openDbForm = (type, entry) => {
    if (!entry) { setDbForm(newDbEntry(type)); setDbFormId(null); return; }
    const form = {...entry};
    if (type==='wildshape') {
      form.tagsStr = (entry.tags||[]).join(', ');
      form.abilitiesStr = (entry.abilities||[]).join('\n');
      if (!form.actions || form.actions.length===0) form.actions = [{name:'',desc:''}];
    }
    setDbForm(form);
    setDbFormId(entry.name);
  };

  const saveDbEntry = () => {
    if (!dbForm || !dbForm.name.trim()) { appAlert('Name darf nicht leer sein.'); return; }
    let entry = {...dbForm, _custom:true};
    if (dbTab==='wildshape') {
      entry.tags = (dbForm.tagsStr||'').split(',').map(t=>t.trim()).filter(Boolean);
      entry.abilities = (dbForm.abilitiesStr||'').split('\n').map(a=>a.trim()).filter(Boolean);
      entry.actions = (dbForm.actions||[]).filter(a=>a.name.trim());
      delete entry.tagsStr; delete entry.abilitiesStr;
    }
    const type = dbTab;
    const editId = dbFormId;
    const finalEntry = entry;

    const updater = prev => {
      const entries = [...(prev[type]||[])];
      if (editId !== null) {
        const idx = entries.findIndex(e=>e.name===editId);
        if (idx>=0) entries[idx]=finalEntry; else entries.push(finalEntry);
      } else {
        if (entries.some(e=>e.name===finalEntry.name)) { appAlert('Ein Eintrag mit diesem Namen existiert bereits.'); return prev; }
        entries.push(finalEntry);
      }
      return {...prev, [type]: entries};
    };

    const {url, code, pass} = serverCreds();
    if (isDmMode) {
      setDmLibrary(prev => {
        const lib = updater(prev);
        apiDmSaveLibrary(url, code, pass, dmPassRef.current, lib).then(dmLibBilder).catch(()=>{});
        return lib;
      });
    } else {
      setUserLibrary(prev => {
        const lib = updater(prev);
        safeSetItem('hb_library', JSON.stringify(lib));
        apiSaveLibrary(url, code, pass, null, libPatch(prev, lib)).then(libBilder).catch(()=>{});
        return lib;
      });
    }
    setDbForm(null); setDbFormId(null);
  };

  const deleteDbEntry = (type, name) => {
    appConfirm('"'+name+'" aus der Bibliothek löschen?', () => {
      const {url, code, pass} = serverCreds();
      if (isDmMode) {
        setDmLibrary(prev => {
          const lib = {...prev, [type]: (prev[type]||[]).filter(e=>e.name!==name)};
          apiDmSaveLibrary(url, code, pass, dmPassRef.current, lib).catch(()=>{});
          return lib;
        });
      } else {
        setUserLibrary(prev => {
          const lib = {...prev, [type]: (prev[type]||[]).filter(e=>e.name!==name)};
          safeSetItem('hb_library', JSON.stringify(lib));
          apiSaveLibrary(url, code, pass, null, libPatch(prev, lib)).catch(()=>{});
          return lib;
        });
      }
    });
  };

  const doSyncLoad = async (url, code, pass) => {
    setSyncStatus('busy'); setSyncMsg('Lade vom Server...');
    try {
      const data = await apiLoad(url, code, pass);
      pollToken.current = data.poll_token || null;
      revRef.current    = data.rev != null ? data.rev : null;
      ladeZeitRef.current = data.zeit || 0;
      ruheRef.current   = 0;
      // User explicitly requested reload — always apply server data
      pendingRef.current = false;   // cancel any pending local saves
      applyChars(data.chars || []);
      spiegleChars(JSON.stringify(data.chars || []));
      if (data.library) { setUserLibrary(data.library); setLibGeladen(true); safeSetItem('hb_library', JSON.stringify(data.library)); }
      setBesitzer(data.owners || {});
      setAdvDms(data.adv_dms || {});
      if (data.log_tage) setLogTage(data.log_tage);
      setSyncStatus('ok'); setSyncMsg('Geladen ✓');
    } catch(e) {
      setSyncStatus('err'); setSyncMsg(e.message);
    }
  };

  // Wer in der Gruppe ist. Gebraucht wird das an zwei Stellen: beim
  // Betreten des DM-Bereichs und in den Einstellungen eines Abenteuers.
  // Die Verwaltung kommt in die Einstellungen, ohne vorher in den
  // DM-Modus zu wechseln — dann war die Liste leer, und das Fenster
  // behauptete, in der Gruppe habe niemand ein Konto.
  const mitgliederLaden = async (dm) => {
    const {url, code, pass} = serverCreds();
    try {
      const m = await apiMitglieder(url, code, pass, dm !== undefined ? dm : dmPassRef.current);
      setMitglieder(Array.isArray(m.mitglieder) ? m.mitglieder : []);
      return true;
    } catch(e) { setMitglieder([]); return false; }
  };

  // Der DM-Bereich, geoeffnet mit dem DM-Passwort oder — wer angemeldet
  // ist und die Rolle hat — mit einer leeren Zeichenkette. Der Server
  // entscheidet; hier steht nur, was mitgeschickt wird.
  const dmLaden = async (dm) => {
    {
      const {url, code, pass} = serverCreds();
      const data = await apiDmLoad(url, code, pass, dm);
      setDmLibrary(data.dm_library || {});
      setDmPass(dm);
      setIsDmMode(true);
      // Ueber das Konto betreten: fuer diesen Tab merken, damit ein
      // Neuladen — von Hand oder von js/neu.js bei einer neuen Fassung —
      // die Spielleitung nicht stillschweigend zum Spieler macht. Dann
      // fehlten ihr Post, Kampf und Gegner, ohne dass sie es merkt.
      if (dm === '') { try { sessionStorage.setItem(DM_MERKER, '1'); } catch (e) {} }
      // Gegner kommen aus einer eigenen Tabelle und nur fuer die
      // Spielleitung. Faellt der Abruf aus, bleibt der DM-Modus trotzdem
      // nutzbar — die Gegnerliste sagt dann, dass sie nicht geladen ist.
      try {
        const [g, b] = await Promise.all([
          apiDmLoadEnemies(url, code, pass, dm),
          apiDmLoadEncounters(url, code, pass, dm),
        ]);
        setEnemies(Array.isArray(g.enemies) ? g.enemies : []);
        setEncounters(Array.isArray(b.encounters) ? b.encounters : []);
        setEnemiesGeladen(true);
      } catch(e) {
        setEnemies([]); setEncounters([]); setEnemiesGeladen(false);
        console.error('[Heldenbuch] Gegner konnten nicht geladen werden:', e);
      }
      await mitgliederLaden(dm);
      // Eigener Versuch: faellt die Chronik aus, bleibt die Gegnerliste
      // trotzdem geladen. Sie haengen sachlich nicht zusammen.
      try {
        const ch = await apiDmLoadChronik(url, code, pass, dm);
        setChronik(ch.chronik && typeof ch.chronik === 'object'
          ? {zeit: ch.chronik.zeit || {}, ereignisse: ch.chronik.ereignisse || []}
          : {zeit:{}, ereignisse:[]});
      } catch(e) {
        setChronik({zeit:{}, ereignisse:[]});
        console.error('[Heldenbuch] Chronik konnte nicht geladen werden:', e);
      }
      // Der Kampfschirm braucht den DM-Modus und kann deshalb erst hier
      // zurueckkommen. Nur, wenn ein Kampf laeuft und er vorher offen war
      // — wer ihn zugeklappt hat, will ihn nicht wiederhaben.
      try {
        const a = JSON.parse(localStorage.getItem(ANSICHT) || 'null');
        if (a && a.kampf && kampf) setShowKampf(true);
      } catch {}
    }
  };

  // Wer als Spielleitung angemeldet ist, braucht kein zweites Passwort.
  const dmMitKonto = async () => {
    try { await dmLaden(''); }
    catch(e) { appAlert('Der DM-Bereich ließ sich nicht öffnen: ' + (e.message || '')); }
  };

  // Einen Bogen einem Konto zuordnen — oder die Zuordnung aufheben.
  // Danach steht der Besitz auch oertlich richtig, ohne alles neu zu laden.
  // Wer ein Abenteuer leitet, bestimmt die Verwaltung.
  const advDmSetzen = async (advId2, userIds) => {
    const {url, code} = serverCreds();
    try {
      const a = await apiAdvDmSetzen(url, code, advId2, userIds);
      setAdvDms(a.adv_dms || {});
    } catch(e) { appAlert('Das ging nicht: ' + (e.message || '')); }
  };

  const besitzerSetzen = async (charId, userId) => {
    const {url, code, pass} = serverCreds();
    try {
      await apiBesitzerSetzen(url, code, pass, dmPassRef.current, charId, userId || null);
      setBesitzer(b => {
        const n = {...b};
        if (userId) n[charId] = +userId; else delete n[charId];
        return n;
      });
    } catch(e) {
      appAlert('Die Zuordnung ging nicht: ' + (e.message || ''));
    }
  };

  const doDmLogout = () => {
    try { sessionStorage.removeItem(DM_MERKER); } catch (e) {}
    setIsDmMode(false);
    setDmPass('');
    setDmLibrary({});
    // Nichts von der Spielleitung bleibt im Speicher zurueck, wenn jemand
    // das Geraet weiterreicht.
    setEnemies([]); setEncounters([]); setEnemiesGeladen(false);
    setMitglieder([]);
    setChronik({zeit:{}, ereignisse:[]}); setShowChronik(false);
    setEreignisForm(null); setZeitOffen(false); setAdvEinstellung(null);
  };

  // Einmaliges Einlesen einer Sammlung aus einer JSON-Datei. Geht in einem
  // Zug zum Server statt in 360 Einzelanfragen — das waere langsam und
  // wuerde die Anfragebremse reizen.
  const importEnemies = async (datei) => {
    if (!datei) return;
    setEnemyImportBusy(true);
    try {
      const text = await datei.text();
      const liste = JSON.parse(text);
      if (!Array.isArray(liste)) throw new Error('Die Datei enthält keine Liste.');
      const brauchbar = liste.filter(e => e && e.id && e.name);
      if (!brauchbar.length) throw new Error('Kein Eintrag mit Kennung und Namen gefunden.');
      const {url, code, pass} = serverCreds();
      const antwort = await apiDmImportEnemies(url, code, pass, dmPassRef.current, brauchbar);
      const g = await apiDmLoadEnemies(url, code, pass, dmPassRef.current);
      setEnemies(Array.isArray(g.enemies) ? g.enemies : []);
      setEnemiesGeladen(true);
      const uebersprungen = (liste.length - brauchbar.length) + (antwort.skipped || 0);
      appAlert(antwort.imported + ' Gegner eingelesen.'
        + (uebersprungen ? ' ' + uebersprungen + ' übersprungen (ohne Kennung oder zu groß).' : ''));
    } catch (err) {
      appAlert('Einlesen fehlgeschlagen: ' + (err.message || 'unbekannter Fehler'));
    }
    setEnemyImportBusy(false);
  };

  // ── Gegner ──────────────────────────────────────────────────────
  // Jeder Gegner wird einzeln gespeichert. Fehler werden gezeigt statt
  // verschluckt: eine stille Absage saehe aus wie ein gelungenes Speichern.
  const saveEnemy = async (e) => {
    if (!e || !e.id) return false;
    setEnemies(list => list.some(x=>x.id===e.id) ? list.map(x=>x.id===e.id?e:x) : [...list, e]);
    const {url, code, pass} = serverCreds();
    try {
      const d = await apiDmSaveEnemy(url, code, pass, dmPassRef.current, e.id, e);
      // Das Gegnerbild liegt jetzt als Datei; hier steht ab jetzt der Pfad.
      if (d && Array.isArray(d.bilder) && d.bilder.length)
        setEnemies(list => list.map(x => x.id === e.id ? bilderEinsetzen(x, d.bilder) : x));
      return true;
    } catch (err) {
      appAlert('Gegner konnte nicht gespeichert werden: ' + (err.message || 'unbekannter Fehler'));
      return false;
    }
  };
  const saveEncounter = async (b) => {
    if (!b || !b.id) return false;
    setEncounters(list => list.some(x=>x.id===b.id) ? list.map(x=>x.id===b.id?b:x) : [...list, b]);
    const {url, code, pass} = serverCreds();
    try {
      await apiDmSaveEncounter(url, code, pass, dmPassRef.current, b.id, b);
      return true;
    } catch (err) {
      appAlert('Begegnung konnte nicht gespeichert werden: ' + (err.message || 'unbekannter Fehler'));
      return false;
    }
  };
  const deleteEncounter = (b) => appConfirm('Begegnung „' + (b.name||'') + '“ löschen?', async () => {
    const vorher = encounters;
    setEncounters(list => list.filter(x=>x.id!==b.id));
    const {url, code, pass} = serverCreds();
    try { await apiDmDeleteEncounter(url, code, pass, dmPassRef.current, b.id); }
    catch (err) {
      setEncounters(vorher);
      appAlert('Begegnung konnte nicht gelöscht werden: ' + (err.message || 'unbekannter Fehler'));
    }
  }, 'Löschen');

  const deleteEnemy = (id) => appConfirm('Gegner wirklich löschen?', async () => {
    const vorher = enemies;
    setEnemies(list => list.filter(x=>x.id!==id));
    const {url, code, pass} = serverCreds();
    try { await apiDmDeleteEnemy(url, code, pass, dmPassRef.current, id); }
    catch (err) {
      setEnemies(vorher);   // nicht so tun, als waere er weg
      appAlert('Gegner konnte nicht gelöscht werden: ' + (err.message || 'unbekannter Fehler'));
    }
  }, 'Löschen');

  // ── Chronik ─────────────────────────────────────────────────────
  // Wie bei den Gegnern: ein Fehlschlag wird gezeigt, nicht verschluckt.
  // Eine stille Absage saehe aus wie ein gelungenes Speichern, und die
  // naechste Sitzung faenge dann am falschen Tag an.
  // Der Kampftracker schreibt sofort in den Bogen, nicht erst am Ende.
  // Dieselbe Warteschlange wie jede andere Aenderung, damit die Anzeige
  // "N nicht gesichert" stimmt und nichts an ihr vorbeigeht.
  const heldImKampfAendern = (charId, patch, name) => {
    const vorher = charsRef.current.find(c => c.id === charId);
    if (!vorher) return;
    save(charsRef.current.map(c => c.id === charId ? {...c, ...patch} : c), true);
    // Ins Log kommen nur die beiden Augenblicke, die man spaeter
    // nachlesen will. Jeder einzelne Treffer waere eine Zeile, und nach
    // einem Kampf stuenden dreissig davon im Abenteuerlog.
    const alt = +vorher.hp || 0, neu = patch.hp;
    if (neu !== undefined && alt > 0 && neu <= 0) {
      addLog(charId, name || vorher.name, 'charakter', 'Bei 0 Trefferpunkten',
        {kampf: (kampf && kampf.name) || undefined});
    } else if (neu !== undefined && alt <= 0 && neu > 0) {
      addLog(charId, name || vorher.name, 'charakter', 'Wieder auf den Beinen: ' + neu + ' TP',
        {kampf: (kampf && kampf.name) || undefined});
    }
  };

  const saveChronik = (ch) => {
    setChronik(ch);
    chronikMerkmaleAbgleichen(ch);
    const {url, code, pass} = serverCreds();
    if (!verbunden(serverCreds()) || !dmBereit()) return;
    apiDmSaveChronik(url, code, pass, dmPassRef.current, ch, advId).catch(err =>
      appAlert('Chronik konnte nicht gespeichert werden: ' + (err.message || 'unbekannter Fehler')));
  };

  // Die Chronik-Merkmale werden nicht gesetzt und irgendwann wieder
  // entfernt, sondern nach jeder Aenderung neu abgeleitet. Was abgeleitet
  // wird, kann nicht haengenbleiben — und ein zurueckgedrehter Tag bringt
  // den Fluch von selbst zurueck.
  const chronikMerkmaleAbgleichen = (ch) => {
    const soll = chronikMerkmale(ch, advId);
    const dazu = [], weg = [];
    let geaendert = false;
    const neu = charsRef.current.map(c => {
      // Nur Helden des offenen Abenteuers: die Uhr eines anderen Abenteuers
      // sagt ueber sie nichts aus, und ihre Merkmale duerfen nicht fallen.
      if ((c.adventure || '') !== advId) return c;
      const alt   = (c.features||[]).filter(istChronikMerkmal);
      const neuF  = soll[c.id] || [];
      if (JSON.stringify(alt) === JSON.stringify(neuF)) return c;
      geaendert = true;
      neuF.filter(f => !alt.some(a => a.id === f.id)).forEach(f => dazu.push({c, f}));
      alt.filter(f => !neuF.some(n2 => n2.id === f.id)).forEach(f => weg.push({c, f}));
      return {...c, features: [...(c.features||[]).filter(f => !istChronikMerkmal(f)), ...neuF]};
    });
    if (!geaendert) return;
    save(neu);
    dazu.forEach(({c,f}) => addLog(c.id, c.name, 'attribute', 'Aus der Chronik: ' + f.name, {wirkt: 'ab jetzt'}));
    weg.forEach(({c,f})  => addLog(c.id, c.name, 'attribute', 'Aus der Chronik beendet: ' + f.name));
  };
  const chronikUmschalten = () => setShowChronik(v => {
    try { localStorage.setItem('hb_chronik_offen', v ? '0' : '1'); } catch {}
    return !v;
  });
  const chronikJetzt = () => zeitDerUhr(chronik, advId);
  const ereignisSpeichern = (e) => {
    const liste = chronik.ereignisse || [];
    saveChronik({...chronik, ereignisse: liste.some(x=>x.id===e.id)
      ? liste.map(x=>x.id===e.id?e:x) : [...liste, e]});
    setEreignisForm(null);
  };
  const ereignisLoeschen = (e) => appConfirm('Ereignis „' + (e.name||'') + '“ löschen?', () => {
    saveChronik({...chronik, ereignisse: (chronik.ereignisse||[]).filter(x=>x.id!==e.id)});
  }, 'Löschen');
  // Abhaken heisst nur "zur Kenntnis genommen". Es schreibt nichts in
  // fremde Boegen — das tut allein das Zeitfenster, und dort ausdruecklich.
  const ereignisAbhaken = (e) => {
    const jetzt = chronikJetzt();
    saveChronik({...chronik, ereignisse: (chronik.ereignisse||[]).map(x => {
      if (x.id !== e.id) return x;
      if (x.wiederholung > 0 && x.faellig != null) {
        let f = x.faellig;
        while (f <= jetzt) f += x.wiederholung;
        return {...x, faellig: f};
      }
      return {...x, erledigt: true, erledigtBei: x.faellig != null ? x.faellig : jetzt};
    })});
  };
  const ereignisWiederOeffnen = (e) => saveChronik({...chronik,
    ereignisse: (chronik.ereignisse||[]).map(x => x.id===e.id ? {...x, erledigt:false} : x)});
  const uhrStellen = (stunde) => saveChronik({...chronik,
    zeit: {...(chronik.zeit||{}), [advId]: Math.max(0, stunde)}});

  // Die Uhr weiterdrehen. Faellige Ereignisse werden abgelegt oder — wenn
  // sie sich wiederholen — auf den naechsten Termin gesetzt. Die Merkmale
  // gehen denselben Speicherweg wie jede andere Aenderung am Bogen.
  const zeitAnwenden = (delta, feuert, bindungen) => {
    const jetzt = chronikJetzt();
    const nachher = jetzt + delta;
    const gefeuert = new Set(feuert.map(e => e.id));
    const ereignisse = (chronik.ereignisse||[]).map(e => {
      if (!gefeuert.has(e.id)) return e;
      if (e.wiederholung > 0 && e.faellig != null) {
        let f = e.faellig;
        while (f <= nachher) f += e.wiederholung;
        return {...e, faellig: f};
      }
      return {...e, erledigt: true, erledigtBei: e.faellig};
    });
    saveChronik({...chronik, zeit: {...(chronik.zeit||{}), [advId]: nachher}, ereignisse});

    if (bindungen && bindungen.length) {
      save(charsRef.current.map(c => {
        const treffer = bindungen.filter(b => b.charId === c.id);
        if (!treffer.length) return c;
        return {...c, features: (c.features||[]).map(f => {
          const b = treffer.find(x => x.featureId === f.id);
          return b ? {...f, effectsActive: b.wirkung === 'an'} : f;
        })};
      }));
      // Im Abenteuerlog nachvollziehbar: es sind fremde Boegen.
      bindungen.forEach(b => addLog(b.charId, b.charName, 'attribute',
        'Merkmal ' + (b.wirkung === 'an' ? 'eingeschaltet' : 'abgeschaltet') + ': ' + b.featureName,
        {ereignis: b.ereignis || undefined, tag: uhrTag(nachher)}));
    }
  };

  // ── Notizen der Spielleitung zu den Helden ────────────────────
  // Sie lagen bis v4.1 im Kampf und waren mit ihm weg. Jetzt liegen sie in
  // der DM-Bibliothek: dort ueberstehen sie das Kampfende, den Neustart und
  // den Geraetewechsel — und sie sind, anders als ein Feld im Bogen, auch
  // auf dem Server hinter dem DM-Passwort. Ein Spieler bekommt sie nie zu
  // sehen, nicht einmal in der Antwort des Servers.
  //
  // Beim Tippen wird nicht gespeichert: die Bibliothek geht als ein Stueck
  // hoch, und das je Tastendruck waere teuer. Stattdessen kurz nach dem
  // letzten Zeichen und beim Verlassen des Feldes.
  const notizTimer = useRef(null);
  const heldNotizSichern = () => {
    if (notizTimer.current) { clearTimeout(notizTimer.current); notizTimer.current = null; }
    const {url, code, pass} = serverCreds();
    if (!verbunden(serverCreds()) || !dmBereit()) return;
    apiDmSaveLibrary(url, code, pass, dmPassRef.current, dmLibRef.current).catch(()=>{});
  };
  const heldNotizSetzen = (charId, text) => {
    // Funktional, damit zwei Notizen im selben Durchlauf einander nicht
    // ueberschreiben — beim einmaligen Uebernehmen alter Kampfnotizen
    // kommen sie genau so.
    setDmLibrary(prev => {
      const notizen = {...((prev && prev.heldNotizen) || {})};
      if (text) notizen[charId] = text; else delete notizen[charId];
      return {...(prev || {}), heldNotizen: notizen};
    });
    if (notizTimer.current) clearTimeout(notizTimer.current);
    notizTimer.current = setTimeout(heldNotizSichern, 900);
  };
  // Was noch im Zeitgeber haengt, geht beim Verlassen der Seite trotzdem raus.
  useEffect(() => {
    const raus = () => { if (notizTimer.current) heldNotizSichern(); };
    window.addEventListener('pagehide', raus);
    return () => { window.removeEventListener('pagehide', raus); raus(); };
  }, []);

  const saveDmLibrary = (lib) => {
    setDmLibrary(lib);
    const {url, code, pass} = serverCreds();
    if (!verbunden(serverCreds()) || !dmBereit()) return;
    apiDmSaveLibrary(url, code, pass, dmPassRef.current, lib).then(dmLibBilder).catch(()=>{});
  };

  // vomNutzer sagt, ob dahinter ein Klick steht. Nur dann wird ein
  // abgewiesener Bogen gemeldet: das Aufraeumen beim Laden geht ueber
  // dieselbe Stelle, und dessen Abweisungen sind kein Ereignis.
  const save = (u, vomNutzer) => {
    const prev = charsRef.current;
    applyChars(u);
    let verweigert = 0;

    const prevMap = new Map(prev.map(c => [c.id, c]));
    const newMap  = new Map(u.map(c => [c.id, c]));

    for (const [charId, c] of newMap) {
      const prevC = prevMap.get(charId);
      // Diff inventory separately
      // Was ohnehin abgelehnt wuerde, wird gar nicht erst eingereiht.
      if (!darfSchreiben(c)) {
        // Auch eine Änderung nur am Inventar zählt — sie fiel früher
        // stillschweigend weg (so verschwanden übergebene Gegenstände).
        if (JSON.stringify(c) !== JSON.stringify(prevC || null)) verweigert++;
        continue;
      }
      const prevInv = new Map((prevC?.inventory||[]).map(i => [i.id, i]));
      const newInv  = new Map((c.inventory||[]).map(i => [i.id, i]));
      for (const [itemId, item] of newInv) {
        if (JSON.stringify(item) !== JSON.stringify(prevInv.get(itemId))) {
          pendingItems.current[charId+'__'+itemId] = {charId, itemId, item};
          pendingItemDel.current.delete(charId+'__'+itemId);
        }
      }
      for (const [itemId] of prevInv) {
        if (!newInv.has(itemId)) {
          pendingItemDel.current.add(charId+'__'+itemId);
          delete pendingItems.current[charId+'__'+itemId];
        }
      }
      // Diff char without inventory
      const cNoInv = {...c, inventory:[]};
      const prevNoInv = prevC ? {...prevC, inventory:[]} : null;
      if (JSON.stringify(cNoInv) !== JSON.stringify(prevNoInv)) {
        // Welche der vier Werte, die sich im Kampf im Sekundentakt
        // aendern, hat dieses Geraet angefasst? Nur die gehen mit. Alles
        // andere waere ein Echo: ein Stand von vor ein paar Sekunden, der
        // die Zahl eines anderen ueberschreibt.
        const vitalNeu = VITAL_FELDER.filter(f =>
          JSON.stringify(c[f]) !== JSON.stringify(prevC ? prevC[f] : undefined));
        const alt = pendingChars.current[charId];
        pendingChars.current[charId] = {
          c: cNoInv,
          // Was schon wartete, bleibt gemerkt: sonst ginge eine Aenderung
          // verloren, die vor dieser eingereiht wurde.
          vitals: [...new Set([...((alt && alt.vitals) || []), ...vitalNeu])],
        };
        pendingDeletes.current.delete(charId);
      }
    }
    for (const [id, alt] of prevMap) {
      if (!newMap.has(id)) {
        if (!darfSchreiben(alt)) continue;
        pendingDeletes.current.add(id);
        delete pendingChars.current[id];
      }
    }

    // Ein Bogen, den der Server nicht annehmen wuerde, wird nicht
    // eingereiht — aber stillschweigend faellt er nur beim Aufraeumen
    // weg. Steht ein Klick dahinter, gehoert es gesagt: sonst sieht man
    // "Gespeichert ✓" und die Aenderung ist trotzdem gleich wieder da.
    if (verweigert && vomNutzer) {
      setSyncStatus('err');
      setSyncMsg(verweigert === 1 ? 'Nicht erlaubt — fremder Bogen'
                                  : verweigert + ' Änderungen nicht erlaubt');
      return;
    }
    pendingRef.current = true;
    spiegleChars(JSON.stringify(u));
    merkeWarteschlange();
    setSyncStatus('busy'); setSyncMsg('Speichert...');
  };

  // Aendert den ausgewaehlten Helden. fn bekommt ihn und liefert die Felder,
  // die sich aendern sollen. Ersetzt 35 gleichlautende Aufrufe, in denen
  // charsRef und selRef jedes Mal von Hand ausgeschrieben waren — und damit
  // 35 Gelegenheiten, versehentlich den veralteten Zustand statt der Referenz
  // zu lesen. Genau daran hing der Datenverlust-Fehler.
  const patchCurrent = fn => save(charsRef.current.map(c =>
    c.id === selRef.current ? {...c, ...fn(c)} : c), true);
  // Wie patchCurrent, aber fuer einen bestimmten Bogen: der Kampf sagt
  // an, wer handelt, und das muss nicht der offene Bogen sein.
  const patchCharById = (id, fn) => save(charsRef.current.map(c =>
    c.id === id ? {...c, ...fn(c)} : c), true);

  // Logging helper — fire-and-forget, never blocks UI
  const addLog = (charId, charName, tab, action, details) => {
    const {url, code, pass, token} = serverCreds();
    if (!verbunden({url, code, pass, token})) return;
    const entry = { char_id: charId, char_name: charName, tab, action, details,
                    adv_id: advIdRef.current || undefined };
    apiSaveLog(url, code, pass, entry).catch(()=>{});
  };

  // Anmelden mit einem Konto. Der Gruppencode kommt aus dem Konto selbst
  // — es weiss, zu welchen Gruppen es gehoert. Angeben muss man ihn nur,
  // wenn es mehrere sind oder wenn man die Verwaltung ist und in eine
  // Gruppe will, in der man nicht Mitglied ist.
  // Das allererste Konto. Der Server laesst es ohne Anmeldung anlegen,
  // aber nur solange es ueberhaupt keines gibt und nur unter dem Namen aus
  // der config.php — sonst machte sich der erste Besucher zum Admin.
  // Danach legt die Verwaltung die Konten an.
  //
  // Ohne diesen Knopf war der Server in der Lage dazu und die Anwendung
  // bot es nirgends an: anmelden konnte sich niemand, weil es nichts gab,
  // womit man sich anmelden koennte.
  // Wo schon Konten stehen, hat „Erstes Konto anlegen" nichts mehr zu
  // suchen: der Knopf kann dort nur noch eine Fehlermeldung erzeugen.
  // Gefragt wird beim Oeffnen der Maske, einmal.
  useEffect(() => {
    if (!showSetup || setupLeer !== null) return;
    let weg = false;
    apiSetupNoetig(serverCreds().url)
      .then(d => { if (!weg) setSetupLeer(!!(d && d.leer)); })
      // Antwortet der Server nicht, wird nichts angeboten. Ein Knopf, der
      // vielleicht geht, ist schlechter als keiner.
      .catch(() => { if (!weg) setSetupLeer(false); });
    return () => { weg = true; };
  }, [showSetup]);

  const erstesKontoAnlegen = async () => {
    const url  = serverCreds().url;
    const name = (setupForm.name || '').trim();
    const pw   = setupForm.pass || '';
    if (!name || !pw) { setSetupErr('Bitte Name und Passwort angeben.'); return; }
    if (pw.length < 6) { setSetupErr('Das Passwort braucht mindestens sechs Zeichen.'); return; }
    setSetupBusy(true); setSetupErr('');
    try {
      await apiKontoNeu(url, name, pw, true);
    } catch(e) {
      setSetupBusy(false);
      setSetupErr(e.status === 401
        ? 'Es gibt schon Konten — dann legt sie die Verwaltung an, nicht diese Maske.'
        : e.message);
      return;
    }
    setSetupBusy(false);
    // Angelegt ist angemeldet: derselbe Weg wie sonst auch.
    await applyKontoSetup();
  };

  const applyKontoSetup = async () => {
    const url  = serverCreds().url;
    const name = (setupForm.name || '').trim();
    const pw   = setupForm.pass || '';
    if (!url) { setSetupErr('Die Adresse des Servers lässt sich hier nicht ermitteln.'); return; }
    if (!name || !pw) { setSetupErr('Bitte Name und Passwort angeben.'); return; }
    // Der Wechsel holt den Stand vom Server und ersetzt damit die oertliche
    // Kopie. Was noch nicht oben ist, waere weg.
    if (pendingRef.current) {
      const n = zaehleOffen();
      setSetupErr((n === 1 ? 'Eine Änderung wartet' : n + ' Änderungen warten')
        + ' noch auf den Server. Warte, bis oben „Gespeichert ✓“ steht.');
      return;
    }
    setSetupBusy(true); setSetupErr('');
    try {
      const an = await apiLogin(url, name, pw);
      localStorage.setItem('sv_token', an.token || '');
      const k = an.user || null;
      // Welche Gruppe. Sie steht am Konto und wird nicht mehr abgefragt:
      // die zuletzt benutzte, wenn sie noch dazugehoert, sonst die erste.
      // Die Verwaltung gehoert zu keiner und darf in jede — fuer sie
      // zaehlt die Liste aller Gruppen, die der Server mitschickt.
      const meine = ((k && k.gruppen) || []).map(g => g.session_code);
      const offen = (k && k.ist_admin) ? (k.alle_gruppen || []) : [];
      const moeglich = meine.length ? meine : offen;
      const zuletzt = (localStorage.getItem('sv_code') || '').toUpperCase();
      const gcode = (zuletzt && moeglich.includes(zuletzt)) ? zuletzt : (moeglich[0] || '');
      if (!gcode) {
        localStorage.removeItem('sv_token');
        throw new Error(k && k.ist_admin
          ? 'Es gibt noch keine Gruppe. Leg unter 🛠 Verwaltung eine an.'
          : 'Dein Konto gehört zu keiner Gruppe. Die Verwaltung muss dich aufnehmen.');
      }
      // Das Gruppenpasswort gibt es hier nicht — die Kennung ersetzt es.
      const data = await apiLoadChars(url, gcode, '');
      pollToken.current = data.poll_token || null;
      revRef.current    = data.rev != null ? data.rev : null;
      ladeZeitRef.current = data.zeit || 0;
      localStorage.setItem('sv_code', gcode);
      localStorage.removeItem('sv_pass');
      setKonto(k);
      setSvUrl(url); setSvCode(gcode); setSvPass('');
      applyChars(data.chars || []);
      pendingRef.current = false;
      spiegleChars(JSON.stringify(data.chars || []));
      if (data.library) { setUserLibrary(data.library); setLibGeladen(true); safeSetItem('hb_library', JSON.stringify(data.library)); }
      setBesitzer(data.owners || {});
      setAdvDms(data.adv_dms || {});
      if (data.log_tage) setLogTage(data.log_tage);
      setSyncStatus('ok'); setSyncMsg('Angemeldet ✓');
      setShowSetup(false);
      // Ein Einmalpasswort gilt genau bis hierher.
      if (k && k.muss_wechseln) setPasswortDlg({alt: pw, neu: '', neu2: '', err: '', pflicht: true});
    } catch(e) {
      localStorage.removeItem('sv_token');
      setSetupErr(e.message);
    }
    setSetupBusy(false);
  };

  // Was ueber mich gespeichert ist — und die Moeglichkeit, es
  // mitzunehmen. Das Unangenehme an einem Protokoll ist selten das
  // Protokoll; es ist, ueberrascht davon zu erfahren.
  const kontoOeffnen = async () => {
    setKontoDlg({daten: null, laedt: true, err: ''});
    try {
      const d = await apiMeineDaten(serverCreds().url);
      setKontoDlg({daten: d, laedt: false, err: ''});
    } catch(e) { setKontoDlg({daten: null, laedt: false, err: e.message}); }
  };
  const meineDatenSichern = () => {
    if (!kontoDlg || !kontoDlg.daten) return;
    try {
      const blob = new Blob([JSON.stringify(kontoDlg.daten, null, 2)], {type: 'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'heldenbuch-meine-daten.json';
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch(e) { appAlert('Das Speichern ging nicht: ' + (e.message || '')); }
  };
  // Die Bilddateien der Gruppe — zaehlen oder aufraeumen (api.php,
  // bilderAufraeumen). Einmal am Tag laeuft das ohnehin von selbst.
  const [bilderStand, setBilderStand] = useState(null);   // {laeuft} | Antwort des Servers
  const bilderPruefen = async (loeschen) => {
    const {url, code} = serverCreds();
    setBilderStand(s => ({...(s || {}), laeuft: true}));
    try {
      const a = await apiBilderAufraeumen(url, code, loeschen);
      setBilderStand({...(a.bilder || {}), gerade: loeschen ? 'aufgeraeumt' : 'geprueft'});
    } catch (e) {
      setBilderStand(null);
      appAlert('Das ging nicht: ' + (e.message || ''));
    }
  };

  const logFristSetzen = async (tage) => {
    const {url, code} = serverCreds();
    try {
      const a = await apiLogFrist(url, code, tage);
      setLogTage(a.tage || 180);
    } catch(e) { appAlert('Das ging nicht: ' + (e.message || '')); }
  };

  // ── Verwaltung ──────────────────────────────────────────────────
  // Einmalpasswoerter werden hier erzeugt und einmal angezeigt. Der
  // Server speichert nur ihren Hash; wer es nicht weitergibt, muss neu
  // zuruecksetzen. Ohne mehrdeutige Zeichen — das Ding wird abgetippt
  // oder vorgelesen.
  const einmalPasswort = () => {
    const zeichen = 'abcdefghijkmnpqrstuvwxyz23456789';
    const roh = new Uint32Array(12);
    (window.crypto || window.msCrypto).getRandomValues(roh);
    return [...roh].map(n => zeichen[n % zeichen.length]).join('');
  };

  const verwaltungLaden = async () => {
    setVerwaltung(v => ({...(v || {}), laedt: true, err: ''}));
    try {
      const d = await apiKontoListe(serverCreds().url);
      setVerwaltung(v => ({...(v || {}), laedt: false, err: '',
        users: d.users || [], mitglied: d.mitglied || [], adminUser: d.admin_user || ''}));
    } catch(e) { setVerwaltung(v => ({...(v || {}), laedt: false, err: e.message})); }
  };
  const verwaltungOeffnen = () => {
    setKontoDlg(null);
    setVerwaltung({laedt: true, users: [], mitglied: [], err: '', neuName: '', gezeigt: null});
    verwaltungLaden();
  };
  const gruppeAnlegen = async () => {
    const name = ((verwaltung && verwaltung.neueGruppe) || '').trim().toUpperCase();
    if (!/^[A-Za-z0-9_\-]{3,20}$/.test(name)) {
      setVerwaltung(v => ({...v, err: 'Der Code braucht 3 bis 20 Zeichen: Buchstaben, Zahlen, - und _.'}));
      return;
    }
    try {
      // Das Gruppenpasswort ist kein Zugang mehr. Es ankert nur die
      // Kennung des Hintergrundabgleichs — also wuerfeln und vergessen.
      await apiGruppeNeu(serverCreds().url, name, einmalPasswort() + einmalPasswort());
      setVerwaltung(v => ({...v, neueGruppe: '', err: '',
                           gezeigt: {name, pw: '—', was: 'als Gruppe angelegt'}}));
      const m = await apiMe(serverCreds().url);
      setKonto(m.user || null);
    } catch(e) { setVerwaltung(v => ({...v, err: e.message})); }
  };

  const kontoAnlegen = async () => {
    const name = ((verwaltung && verwaltung.neuName) || '').trim();
    if (name.length < 3) { setVerwaltung(v => ({...v, err: 'Der Name braucht mindestens drei Zeichen.'})); return; }
    const pw = einmalPasswort();
    try {
      await apiKontoNeu(serverCreds().url, name, pw, false);
      setVerwaltung(v => ({...v, neuName: '', err: '', gezeigt: {name, pw, was: 'angelegt'}}));
      verwaltungLaden();
    } catch(e) { setVerwaltung(v => ({...v, err: e.message})); }
  };
  const kontoZuruecksetzen = (u) => appConfirm(
    'Für „' + u.name + '“ ein neues Einmalpasswort erzeugen? Das bisherige gilt dann nicht mehr, '
    + 'und alle offenen Anmeldungen dieses Kontos enden.',
    async () => {
      const pw = einmalPasswort();
      try {
        await apiKontoReset(serverCreds().url, u.id, pw);
        setVerwaltung(v => ({...v, err: '', gezeigt: {name: u.name, pw, was: 'zurückgesetzt'}}));
        verwaltungLaden();
      } catch(e) { setVerwaltung(v => ({...v, err: e.message})); }
    }, 'Zurücksetzen');
  const kontoEntfernen = (u) => appConfirm(
    '„' + u.name + '“ endgültig löschen? Die Bögen dieses Kontos bleiben und gehören danach '
    + 'niemandem; die Zeilen im Abenteuerlog bleiben stehen und verlieren nur die Kennung.',
    async () => {
      try { await apiKontoLoeschen(serverCreds().url, u.id); verwaltungLaden(); }
      catch(e) { setVerwaltung(v => ({...v, err: e.message})); }
    }, 'Löschen');
  const rolleSetzen = async (u, rolle) => {
    try {
      await apiRolleSetzen(serverCreds().url, u.id, svCode, rolle);
      verwaltungLaden();
      // Die eigene Rolle kann sich mitgeaendert haben.
      try { const m = await apiMe(serverCreds().url); setKonto(m.user || null); } catch {}
    } catch(e) { setVerwaltung(v => ({...v, err: e.message})); }
  };

  const passwortAendern = async () => {
    const d = passwortDlg;
    if (!d) return;
    if ((d.neu || '').length < 6) { setPasswortDlg({...d, err: 'Mindestens 6 Zeichen.'}); return; }
    if (d.neu !== d.neu2)         { setPasswortDlg({...d, err: 'Die beiden Eingaben sind nicht gleich.'}); return; }
    try {
      await apiPassAendern(serverCreds().url, d.alt, d.neu);
      setKonto(k => k && ({...k, muss_wechseln: false}));
      setPasswortDlg(null);
    } catch(e) { setPasswortDlg({...d, err: e.message}); }
  };

  const signOut = () => {
    // Abmelden mit offenen Aenderungen hiesse, sie wegzuwerfen: die
    // Zugangsdaten waeren weg, und ohne sie kommt die Warteschlange
    // nirgends mehr an.
    if (pendingRef.current) {
      const n = zaehleOffen();
      appAlert('Es ' + (n===1 ? 'wartet noch eine Änderung' : 'warten noch ' + n + ' Änderungen')
        + ' auf den Server. Warte, bis oben „Gespeichert ✓“ steht, sonst '
        + (n===1 ? 'geht sie' : 'gehen sie') + ' verloren.');
      return;
    }
    appConfirm('Von der Gruppe abmelden? Die Charaktere bleiben auf dem Server.', () => {
      // Die Anmeldung endet auch auf dem Server: eine Kennung, die nur im
      // Browser geloescht wird, bleibt dort gueltig liegen.
      const alt = serverCreds();
      if (alt.token) apiLogout(alt.url, alt.token).catch(()=>{});
      setKonto(null);
      // Alles der Spielleitung geht mit. Vorher blieb der DM-Modus samt
      // Bibliothek, Gegnern und Chronik im Speicher stehen — wer sich
      // danach als jemand anders anmeldete, sass in fremden Unterlagen.
      doDmLogout();
      ['sv_url','sv_code','sv_pass','sv_token'].forEach(k=>localStorage.removeItem(k));
      // Die lokale Kopie geht mit: sonst bliebe ein Stand liegen, der zu
      // keiner Gruppe mehr gehoert.
      localStorage.removeItem('dnd_chars');
      localStorage.removeItem(WARTESCHLANGE);
      localStorage.removeItem(ANSICHT);
      applyChars([]);
      setSvUrl(''); setSvCode(''); setSvPass('');
      setSyncStatus('idle'); setSyncMsg(''); setOffeneAenderungen(0);
      setSetupForm({code:'',pass:''});
      setShowSetup(true);
    }, 'Abmelden');
  };

  const cur = chars.find(c=>c.id===sel);
  // ── Abenteuer ───────────────────────────────────────────────────
  // Steht vor allem, was Farben, Klassen oder Trefferpunkte braucht: die
  // Einstellungen des offenen Abenteuers gehen in beides ein.
  const abenteuer = advListe(userLibrary);
  const advId = abenteuer.some(a => a.id === advAktiv) ? advAktiv : (abenteuer[0] ? abenteuer[0].id : '');
  // Jedes Abenteuer hat seinen eigenen Kampf im Geraet. Wechselt das
  // Abenteuer, steht im Tracker dessen Kampf — oder keiner.
  useEffect(() => {
    if (kampfAdv.current === advId && kampf && kampf.advId === advId) return;
    kampfAdv.current = advId;
    setKampfRoh(kampfLesen(advId, libGeladen));
  }, [advId, libGeladen]);

  // Die Chronik gehoert der ganzen Gruppe, und eine andere Spielleitung
  // schreibt darin ihr Abenteuer fort. Wer hierher wechselt, holt sie
  // deshalb frisch — sonst stuende von diesem Abenteuer der Stand vom
  // Hereinkommen da, und das naechste Speichern schriebe ihn zurueck.
  const chronikAdv = useRef(null);
  useEffect(() => {
    if (!isDmMode || !advId) return;
    if (chronikAdv.current === null || chronikAdv.current === advId) { chronikAdv.current = advId; return; }
    chronikAdv.current = advId;
    const {url, code, pass} = serverCreds();
    if (!verbunden(serverCreds()) || !dmBereit()) return;
    apiDmLoadChronik(url, code, pass, dmPassRef.current).then(d => {
      if (d && d.chronik && typeof d.chronik === 'object')
        setChronik({zeit: d.chronik.zeit || {}, ereignisse: d.chronik.ereignisse || []});
    }).catch(() => {});
  }, [isDmMode, advId]);
  // Nach dem Neuladen wieder hinein, wenn dieser Tab im DM-Modus war und
  // das Konto das Abenteuer leitet. Einmal je Laden; geht es nicht, ist
  // der Merker weg und die Seite bleibt still im Spielermodus.
  const dmZurueck = useRef(false);
  useEffect(() => {
    if (dmZurueck.current || isDmMode || !konto || !svCode || !advId) return;
    let gemerkt = false;
    try { gemerkt = sessionStorage.getItem(DM_MERKER) === '1'; } catch (e) {}
    if (!gemerkt) { dmZurueck.current = true; return; }
    if (!leitetAbenteuer(konto, advDms, svCode, advId)) return;
    dmZurueck.current = true;
    dmLaden('').catch(() => { try { sessionStorage.removeItem(DM_MERKER); } catch (e) {} });
  }, [konto, advDms, svCode, advId, isDmMode]);
  const advName = (abenteuer.find(a => a.id === advId) || {}).name || 'Abenteuer';
  const advObj  = abenteuer.find(a => a.id === advId) || null;
  advIdRef.current = advId;

  // ── Der Kampf geht mit auf den Server ──────────────────────────
  // Bis v4.4 lag er allein hier im Geraet. Damit die Runde mitsehen kann,
  // schreibt die Spielleitung ihn mit — aber nur, solange er laeuft:
  // die Aufstellung davor verriete, was gleich um die Ecke kommt, und
  // nach dem Ende gibt es nichts mehr zu sehen.
  //
  // Gespiegelt wird ohne Bilder. Der Kampf wird waehrend eines Gefechts
  // im Sekundentakt geschrieben, und ein Gegnerbild ist ein halbes
  // Megabyte — das gehoert in die Gegnersammlung, nicht in jede Anfrage.
  //
  // Der Server ist dabei Zuhoerer, nicht Quelle: was hier steht, gilt.
  // Zwei Spielleitungen an zwei Geraeten waeren ein eigener Schritt, und
  // der faengt nicht mit dem Schreiben an, sondern mit dem Zusammenfuehren.
  const kampfGespiegelt = useRef(null);
  const gespiegeltKurz = useRef(null);
  useEffect(() => {
    const creds = serverCreds();
    if (!verbunden(creds)) return;
    // Ein Kampf aus einem anderen Abenteuer wird nirgends hingespiegelt —
    // auch nicht als „vorbei“. Er steht nur noch nicht ausgetauscht da.
    if (kampf && (kampf.advId || '') !== (advId || '')) return;
    const darf = isDmMode && konto && leitetAbenteuer(konto, advDms, svCode, advId);
    const laeuft = !!kampf && kampf.aktiv !== false && kampf.phase !== 'vorbereitung';
    const schlank = (darf && laeuft) ? {
      name: kampf.name, phase: kampf.phase || 'kampf', aktiv: true,
      runde: kampf.runde, zug: kampf.zug, gezeigt: !!kampf.gezeigt,
      // Die Karte geht schon hier durch den Filter: was verborgen ist,
      // verlaesst dieses Geraet gar nicht erst. Der Server prueft es
      // noch einmal — aber eine Marke, die nie gesendet wurde, kann
      // auch keine spaetere Nachlaessigkeit verraten.
      karte: karteFuerSpieler(kampf.karte),
      teilnehmer: (kampf.teilnehmer || []).map(t => {
        const {bild, ...rest} = t;
        // Die Erschöpfung eines Helden steht im Bogen; der Spiegel nimmt
        // sie von dort, damit auch der Server die richtige hat.
        if (t.art === 'held') {
          const h = chars.find(x => x.id === t.charId);
          if (h) rest.erschoepfung = +h.erschoepfung || 0;
          // Ein NSC hat bei den Spielern keinen Bogen — sie bekaemen sonst
          // eine Kennung ohne Namen. Deshalb reist von ihm dasselbe mit wie
          // von einem Gegner: der Name und der Stand, aus dem der Server
          // einen groben macht. Die Kennung des Bogens bleibt hier.
          if (t.lager && h) {
            const w = charWerte(h, setDefs);
            rest.name = h.name;
            rest.hp = w.hp;
            rest.hpMax = Math.max(1, w.maxHp || 1);
            delete rest.charId;
          }
        }
        return rest;
      }),
      log: kampf.log || [],
      laufend: kampf.laufend || [],
    } : null;
    // Nichts zu spiegeln und nichts gespiegelt: dann auch keine Anfrage.
    const text = JSON.stringify(schlank);
    if (text === kampfGespiegelt.current) return;
    if (schlank === null && kampfGespiegelt.current === null) return;
    if (!darf) return;                    // wer nicht leitet, raeumt auch nicht ab
    const uhr = setTimeout(() => {
      kampfGespiegelt.current = text;
      apiKampfSetzen(creds.url, creds.code, advId, schlank)
        // Was dieses Geraet zuletzt auf den Server gebracht hat. Steht dort
        // genau das, ist es kein fremder Kampf — auch nicht in der Sekunde,
        // in der ein beendeter Kampf beim Server noch nicht abgeraeumt ist.
        // Und was der Server jetzt hat, ist dieser Spiegel: ein beendeter
        // Kampf steht damit sofort nicht mehr als „laeuft beim Server“ da
        // — sonst holte der leere Tracker ihn bis zur naechsten Abfrage
        // zurueck.
        .then(() => {
          gespiegeltKurz.current = schlank
            ? {adv: advId, name: schlank.name || '', zahl: (schlank.teilnehmer || []).length} : null;
          setServerKampf(schlank ? {name: schlank.name || '', runde: schlank.runde || 1,
                                    phase: schlank.phase || 'kampf', zahl: (schlank.teilnehmer || []).length} : null);
        })
        .catch(() => { kampfGespiegelt.current = null; });   // beim naechsten Mal erneut
    }, 1200);
    return () => clearTimeout(uhr);
  // setDefs steht weiter unten und darf hier nicht in der Liste stehen —
  // sie wird beim Rendern gelesen. Der Spiegel haengt ohnehin an chars:
  // was ein NSC aushaelt, steht in seinem Bogen.
  }, [kampf, chars, isDmMode, konto, advId, svCode, advDms]);

  // Beim Wechsel des Abenteuers faengt das Spiegeln von vorn an — sonst
  // hielte der Merker den Stand des vorigen Abenteuers fuer den eigenen.
  useEffect(() => { kampfGespiegelt.current = null; }, [advId]);

  // ── Der Kampf, wie ihn die Runde sieht ─────────────────────────
  // Die Gegenseite des Spiegels: wer nicht leitet, fragt alle paar
  // Sekunden nach, ob ein Kampf laeuft. Die Antwort ist winzig — eine
  // Zahl, und der Rest nur, wenn sie sich bewegt hat.
  //
  // Was zurueckkommt, hat der Server schon zurechtgeschnitten: keine
  // Zahlen der Gegner, keine Notizen, kein Protokoll. Ob ueberhaupt
  // etwas kommt, entscheidet er auch — nach der Einstellung des
  // Abenteuers und danach, ob die Spielleitung freigegeben hat.
  const [kampfSichtDaten, setKampfSichtDaten] = useState(null);
  // ── Wie schnell sich das Spiel anfuehlt ────────────────────
  // Gemessen, nicht geraten: eine Anfrage an den Server dauert etwa
  // zwanzig Millisekunden. Der Verzug beim Spielen kam also nirgends aus
  // der Leitung — er kam aus dem Takt, in dem gefragt wird, und daraus,
  // dass die eigene Handlung erst mit der naechsten Antwort sichtbar
  // wurde. Wer wuerfelt, sah seinen eigenen Wurf bis zu drei Sekunden
  // spaeter.
  //
  // Zwei Griffe dagegen. Erstens: die eigene Handlung steht sofort da —
  // der Server schickt sie in seiner Antwort ohnehin zurueck, sie muss
  // nur benutzt werden. Zweitens: nach einer eigenen Handlung wird
  // sofort neu gefragt, statt den Takt abzuwarten.
  //
  // Und der Takt selbst ist kuerzer, solange etwas offen steht. Teuer
  // ist das nicht: eine Anfrage, deren Stand sich nicht bewegt hat,
  // bekommt eine Zeile zurueck und sonst nichts.
  const TAKT_KAMPF   = 1200;      // solange ein Kampf laeuft (war 2000)
  const TAKT_PROBE   = 1200;      // solange eine Probe offen steht (war 3000)
  const TAKT_BEUTE   = 2500;      // solange ein Fund daliegt (war 5000)

  // Jede Schleife legt hier ihr „frag jetzt sofort" ab. Wer etwas
  // abgeschickt hat, ruft es auf — dann steht der neue Stand nach einem
  // Hin und Her da und nicht nach dem naechsten Takt.
  const jetztFragen = useRef({});
  const gleichFragen = (was) => {
    const f = jetztFragen.current[was];
    if (f) f();
  };

  const [showKampfSicht, setShowKampfSicht]   = useState(false);
  const kampfStandRef = useRef(-1);
  const kampfSichtRef = useRef(null);

  useEffect(() => {
    const creds = serverCreds();
    // Neu anfangen, bevor zum ersten Mal gefragt wird. Das Zuruecksetzen
    // beim Wechsel des Abenteuers (weiter unten) kam fuer diese Schleife
    // zu spaet: sie fragte mit dem Stand des vorigen Abenteuers — und
    // hatte der neue Kampf zufaellig dieselbe Nummer, blieb der alte
    // stehen.
    kampfStandRef.current = -1;
    kampfSichtRef.current = null;
    // Die Spielleitung hat den Tracker; sie braucht die Zuschauerbank nicht.
    if (isDmMode || !advId || !verbunden(creds)) { setKampfSichtDaten(null); return; }
    let lebt = true, uhr = null;
    const frage = async () => {
      if (!document.hidden) {
        try {
          // Die Abkuerzung nur, wenn wir wirklich noch etwas haben, das
          // stehenbleiben koennte — sonst bekaeme man nach einer
          // Freigabe nichts mehr, weil sich der Stand nicht bewegt hat.
          const seit = kampfSichtRef.current ? kampfStandRef.current : -1;
          const d = await apiKampfStand(creds.url, creds.code, advId, seit);
          if (!lebt) return;
          kampfStandRef.current = +d.stand || 0;
          // Fehlt "kampf" ganz, hat sich seit dem letzten Blick nichts
          // getan — dann bleibt stehen, was schon da ist.
          if (Object.prototype.hasOwnProperty.call(d, 'kampf')) {
            const neu = d.kampf || null;
            // Ein Kampf, der eben noch nicht da war, geht von allein auf.
            if (neu && !kampfSichtRef.current) setShowKampfSicht(true);
            if (!neu) setShowKampfSicht(false);
            kampfSichtRef.current = neu;
            setKampfSichtDaten(neu);
          }
        } catch { /* der naechste Versuch kommt gleich */ }
      }
      // Waehrend eines Kampfes alle zwei Sekunden. Das ist der Takt,
      // in dem „du bist dran“ ankommen muss: bei vier Sekunden sass die
      // Spielleitung schon wieder am naechsten Zug, wenn es beim Spieler
      // aufleuchtete. Teuer ist es nicht — die Anfrage traegt einen
      // Stand mit und bekommt nichts zurueck, wenn er sich nicht
      // bewegt hat.
      //
      // Wer nicht hinsieht, bekommt auch nichts: ein verstecktes
      // Fenster fragt gar nicht erst, und dann muss die Uhr auch nicht
      // schnell schlagen.
      const takt = document.hidden ? 12000
        : nebenPuls(kampfSichtRef.current ? TAKT_KAMPF : 12000);
      uhr = setTimeout(frage, takt);
    };
    frage();
    // Wer gerade etwas abgeschickt hat, wartet nicht auf den Takt.
    jetztFragen.current.kampf = () => {
      if (!lebt || document.hidden) return;
      clearTimeout(uhr);
      frage();
    };
    // Und wer zurueckkommt, sieht sofort den Stand von jetzt und nicht
    // den von vor zwoelf Sekunden.
    const wach = () => {
      if (document.hidden || !lebt) return;
      clearTimeout(uhr);
      frage();
    };
    document.addEventListener('visibilitychange', wach);
    return () => {
      lebt = false; clearTimeout(uhr);
      document.removeEventListener('visibilitychange', wach);
    };
  }, [isDmMode, advId, svCode, konto]);

  // ── Die Fensterleiste nach dem Neuladen ────────────────────────
  // Was beim letzten Mal offen war, geht wieder auf — sobald es das, was
  // darin stehen soll, wieder gibt: der Laden, die Beute, die Rast kommen
  // erst nach ein paar Sekunden vom Server. Wer bis dahin nicht da ist,
  // bleibt zu. Minimiert war, bleibt minimiert (das weiß die Leiste selbst).
  const flWartet = useRef(new Set(leiste.gemerkt.offen));
  const flStart = useRef(Date.now());
  const flOeffnen = (id, geht, oeffnen) => {
    if (!flWartet.current.has(id)) return;
    if (Date.now() - flStart.current > 20000) { flWartet.current.delete(id); return; }
    if (geht) { flWartet.current.delete(id); oeffnen(); }
  };

    // ── Die Rast ───────────────────────────────────────────────────
  // Eine je Abenteuer. Gefragt wird wie bei der Beute: öfter, solange
  // eine angesagt ist, sonst selten. Kommt eine neue, geht das Fenster
  // bei jedem auf, der noch einen Helden darin hat.
  const [rast, setRast] = useState(null);
  const [rastOffen, setRastOffen] = useState(false);
  const [rastAnsage, setRastAnsage] = useState(false);
  const rastRef = useRef(null);
  const rastStandRef = useRef(-1);
  const rastGesehen = useRef(null);
  useEffect(() => { rastRef.current = rast; }, [rast]);
  useEffect(() => {
    const creds = serverCreds();
    setRast(null); rastRef.current = null; rastStandRef.current = -1;
    if (!advId || !verbunden(creds)) return;
    let lebt = true, uhr = null;
    const frage = async () => {
      if (!document.hidden) {
        try {
          const d = await apiRastStand(creds.url, creds.code, advId, rastStandRef.current);
          if (!lebt) return;
          if (Object.prototype.hasOwnProperty.call(d, 'rast')) { rastRef.current = d.rast || null; setRast(d.rast || null); }
          rastStandRef.current = +d.stand || 0;
        } catch {}
      }
      if (lebt) uhr = setTimeout(frage, document.hidden ? 20000 : nebenPuls(rastRef.current ? 4000 : 12000));
    };
    frage();
    jetztFragen.current.rast = () => { if (lebt) { clearTimeout(uhr); frage(); } };
    return () => { lebt = false; clearTimeout(uhr); };
  }, [advId, svCode, konto]);
  const rastRegel = ((abenteuer || []).find(a => a.id === advId) || {}).rastRegel === 'grr' ? 'grr' : 'standard';
  // Eine Rast braucht Zeit: die kurze eine Stunde, die lange acht. Die
  // Chronik rückt beim Ansagen um so viel vor — auf demselben Weg wie
  // „Zeit vergeht". Wird dabei ein Ereignis fällig, das ein Merkmal an- oder
  // abschaltet, geht dieses Fenster vorbelegt auf: das entscheidet die
  // Spielleitung dort, nicht die Rast.
  const RAST_STUNDEN = {kurz: 1, lang: 8};
  const rastUhr = (art) => {
    const delta = RAST_STUNDEN[art] || 0;
    if (!delta) return;
    const jetzt = chronikJetzt(), nachher = jetzt + delta;
    const feuert = (chronik.ereignisse || [])
      .filter(e => !e.erledigt && e.faellig != null && e.faellig > jetzt && e.faellig <= nachher);
    if (feuert.some(e => e.bindung)) { setZeitOffen({tage: 0, std: delta}); return; }
    zeitAnwenden(delta, feuert, []);
  };
  const rastSetzen = async (r) => {
    const creds = serverCreds();
    try {
      const d = await apiRastSetzen(creds.url, creds.code, advId, r);
      setRastAnsage(false);
      if (r && r.uhr) rastUhr(r.art);
      if (d && d.rast) { rastRef.current = d.rast; setRast(d.rast); rastGesehen.current = d.rast.id; setRastOffen(true); }
      rastStandRef.current = -1;
      if (!r) { setRast(null); rastRef.current = null; setRastOffen(false); }
    } catch (e) { appAlert('Das kam nicht durch: ' + (e.message || 'unbekannter Fehler')); }
  };
  useEffect(() => { flOeffnen('rast', !!rast, () => setRastOffen(true)); }, [rast]);

  // Übernehmen: erst in den Bogen, dann die Zeile an die Spielleitung.
  // Der Bogen geht seinen gewohnten Weg — gespeichert, abgeglichen, im
  // Log des Helden vermerkt.
  const rastUebernehmen = async (held, wahl) => {
    const r = rastRef.current;
    const c = charsRef.current.find(x => x.id === held.id);
    if (!r || !c) return;
    const {patch, saetze} = rastAnwenden(c, charWerte(c, setDefs), r, wahl);
    save(charsRef.current.map(x => x.id === c.id ? {...x, ...patch} : x));
    addLog(c.id, c.name, 'attribute', (r.art === 'kurz' ? 'Kurze Rast' : 'Lange Rast')
      + (r.regel === 'grr' && r.art === 'lang' ? ' (' + rastStufe(r.stufe).name + ')' : ''),
      {ergebnis: saetze.join(' · ')});
    const text = saetze.join(' · ');
    setRast(x => {
      if (!x) return x;
      const neu = {...x, antworten: [...(x.antworten || []).filter(a => a.charId !== c.id),
                                     {charId: c.id, name: c.name, text, zeit: Math.floor(Date.now() / 1000)}]};
      rastRef.current = neu;
      return neu;
    });
    const creds = serverCreds();
    try { await apiRastAntwort(creds.url, creds.code, advId, r.id, c.id, c.name, text); rastStandRef.current = -1; }
    catch (e) { appAlert('Im Bogen steht es — bei der Spielleitung kam es nicht an: ' + (e.message || '')); }
  };

  // ── Post zwischen Runde und Spielleitung ───────────────────────
  // Beide Seiten fragen alle zwanzig Sekunden (schneller, wenn der Puls
  // etwas meldet), ob etwas gekommen ist — ein Zettel ist nicht eilig wie
  // ein Zug, aber er soll auch nicht erst nach der Sitzung auffallen.
  // Seit die Spielleitung zurückschreiben kann, wartet auch der Spieler
  // auf Post und nicht nur auf sein Häkchen.
  const [post, setPost] = useState([]);
  const [postOffen, setPostOffen] = useState(false);
  // Die hoechste Kennung eingegangener Post beim letzten Blick — null
  // heisst: noch nicht geschaut. Kommt eine hoehere, fliegt ein Brief
  // (2q-ankuendigung.jsx). Was schon da war, als die Seite aufging, nicht.
  const postGrund = useRef(null);
  const postLaden = async () => {
    const creds = serverCreds();
    if (!verbunden(creds) || !advId) return;
    try {
      const d = await apiPostListe(creds.url, creds.code, advId);
      const liste = (d && d.post) || [];
      const ein = liste.filter(p => p.eingang);
      const hoechste = ein.reduce((m, p) => Math.max(m, +p.id || 0), 0);
      if (postGrund.current !== null && hoechste > postGrund.current) {
        const neu = ein.find(p => +p.id === hoechste);
        ankuendigen('post', 'Neue Post', neu && neu.von && neu.von.name ? 'von ' + neu.von.name : '');
      }
      postGrund.current = Math.max(postGrund.current || 0, hoechste);
      setPost(liste);
    } catch {}
  };
  useEffect(() => {
    setPost([]);
    postGrund.current = null;
    if (!advId || !konto) return;
    let lebt = true, uhr = null;
    const takt = async () => {
      if (!document.hidden) await postLaden();
      if (lebt) uhr = setTimeout(takt, nebenPuls(20000));
    };
    takt();
    jetztFragen.current.post = () => { if (lebt && !document.hidden) { clearTimeout(uhr); takt(); } };
    return () => { lebt = false; clearTimeout(uhr); };
  }, [isDmMode, advId, svCode, konto]);
  useEffect(() => { if (postOffen) postLaden(); }, [postOffen]);
  const postUngelesen = postUngelesenFuer(post);
  // Ein Zettel: {char_id (wer schreibt, leer = Spielleitung), an: [Bögen],
  // an_sl, text}. Wer keinem Konto gehört, kann nichts empfangen — das
  // sagt der Server, und es steht dann in der Meldung.
  const postSchreiben = async (teil) => {
    const creds = serverCreds();
    if (!verbunden(creds)) return 'Ohne Verbindung zum Server geht keine Post.';
    try {
      const d = await apiPostSchreiben(creds.url, creds.code, advId, teil);
      await postLaden();
      return d && d.ohne && d.ohne.length ? 'Gesendet — aber ' + d.ohne.join(', ') + ' gehört keinem Konto.' : null;
    } catch (e) { return e.message || 'Das ging nicht.'; }
  };
  const postGelesen = async (id, gelesen) => {
    setPost(l => l.map(p => p.id === id ? {...p, gelesen} : p));
    const creds = serverCreds();
    try { await apiPostGelesen(creds.url, creds.code, advId, id, gelesen); } catch { postLaden(); }
  };
  const postLoeschen = async (id) => {
    setPost(l => l.filter(p => p.id !== id));
    const creds = serverCreds();
    try { await apiPostLoeschen(creds.url, creds.code, advId, id); } catch { postLaden(); }
  };

  // ── Der Laden ──────────────────────────────────────────────────
  // Die Auslage steht in der Bibliothek der Gruppe, je Abenteuer eine.
  // Sie braucht keinen eigenen Abgleich: die Bibliothek kommt ohnehin
  // mit jedem Ladevorgang, und eine Warenliste ändert sich selten.
  const [ladenOffen, setLadenOffen] = useState(false);
  const [ladenBearbeiten, setLadenBearbeiten] = useState(false);
  const laden = ((userLibrary || {})._laeden || {})[advId] || null;
  const ladenSpeichern = (l) => {
    saveLibrary(alt => ({...alt, _laeden: {...((alt || {})._laeden || {}), [advId]: l}}));
    setLadenBearbeiten(false);
  };
  // Abraeumen: der Ort ist weg, und zwar fuer alle. Fuer die Runde
  // verschwindet damit auch der Knopf in der Leiste — sie steht sonst
  // drei Doerfer spaeter noch vor dem Kraemer aus dem ersten.
  //
  // Mit Rueckfrage, weil die Auslage danach wirklich fort ist: eine
  // Liste von zwanzig Waren ist eine Viertelstunde Arbeit, und der
  // Knopf steht neben „Schliessen".
  const ladenAbraeumen = () => appConfirm(
    laden
      ? '„' + (laden.name || 'Der Laden') + '" abräumen? Die Auslage ist danach weg, '
        + 'und die Runde sieht den Ort nicht mehr.'
      : 'Den Laden abräumen?',
    () => { ladenSpeichern(null); setLadenOffen(false); },
    'Abräumen');

  // Gekauft wird aus dem Beutel des Helden und in sein Inventar. Beides
  // in einem Zug, damit nicht das eine ohne das andere passiert.
  const ladenKaufen = (held, ware) => {
    const c = charsRef.current.find(x => x.id === held.id);
    if (!c) return;
    const beutel = muenzenZahlen(c.currency, ware.preis);
    if (!beutel) { appAlert('Dafür reicht der Beutel nicht.'); return; }
    // Was es schon gibt, wird mehr statt doppelt.
    const inv = [...(c.inventory || [])];
    const i = inv.findIndex(x => (x.name || '').toLowerCase() === ware.name.toLowerCase());
    if (i >= 0) inv[i] = {...inv[i], qty: (+inv[i].qty || 1) + 1};
    else inv.push(dbAlsGegenstand(dbGegenstand((userLibrary || {}).item, ware.name),
                                  ware.name, 1, ware.notiz, ware.preis));
    save(charsRef.current.map(x => x.id === c.id ? {...x, currency: beutel, inventory: inv} : x));
    addLog(c.id, c.name, 'inventar', 'Gekauft: ' + ware.name,
      {preis: preisText(ware.preis), laden: (laden && laden.name) || undefined});
  };

  const ladenVerkaufen = (held, stueck, kupfer) => {
    const c = charsRef.current.find(x => x.id === held.id);
    if (!c) return;
    const inv = (c.inventory || []).map(x => x.id === stueck.id
      ? {...x, qty: (+x.qty || 1) - 1} : x).filter(x => (+x.qty || 0) > 0);
    save(charsRef.current.map(x => x.id === c.id
      ? {...x, currency: muenzenDazu(c.currency, kupfer), inventory: inv} : x));
    addLog(c.id, c.name, 'inventar', 'Verkauft: ' + stueck.name,
      {erloes: preisText(kupfer), laden: (laden && laden.name) || undefined});
  };

  // ── Die Beute ──────────────────────────────────────────────────
  // Ein Fund je Abenteuer. Er ist nicht eilig wie „du bist dran“,
  // deshalb wird seltener gefragt: alle fünf Sekunden, solange einer
  // liegt, sonst alle zwölf.
  const [beute, setBeute] = useState(null);
  const [beuteOffen, setBeuteOffen] = useState(false);
  const [beuteAnlegen, setBeuteAnlegen] = useState(false);
  const beuteRef = useRef(null);
  const beuteStandRef = useRef(-1);
  useEffect(() => { beuteRef.current = beute; }, [beute]);
  // Die übrigen Fenster der Leiste nach dem Neuladen (siehe flOeffnen).
  useEffect(() => {
    flOeffnen('taverne', true, () => setShowAutomat(true));
    flOeffnen('datenbank', true, () => setShowDB(true));
    flOeffnen('abenteuerlog', true, () => setShowAdventLog(true));
    flOeffnen('patchnotes', true, () => setPatchnotesOffen(true));
    flOeffnen('kampf', isDmMode && !!kampf && kampf.aktiv, () => setShowKampf(true));
    flOeffnen('laden', !!laden, () => setLadenOffen(true));
    flOeffnen('beute', !!beute, () => setBeuteOffen(true));
    flOeffnen('post', !!(advId && konto), () => setPostOffen(true));
  }, [isDmMode, kampf && kampf.aktiv, laden, beute, advId, konto]);

  useEffect(() => {
    const creds = serverCreds();
    // Wie beim Kampf: der Stand des vorigen Abenteuers gilt hier nicht.
    beuteStandRef.current = -1;
    if (!advId || !verbunden(creds)) { setBeute(null); return; }
    let lebt = true, uhr = null;
    const frage = async () => {
      if (!document.hidden) {
        try {
          const d = await apiBeuteStand(creds.url, creds.code, creds.pass, advId, beuteStandRef.current);
          if (!lebt) return;
          if (Object.prototype.hasOwnProperty.call(d, 'beute')) {
            beuteRef.current = d.beute || null;
            setBeute(d.beute || null);
          }
          beuteStandRef.current = +d.stand || 0;
        } catch { /* der naechste Versuch kommt gleich */ }
      }
      uhr = setTimeout(frage, document.hidden ? 20000 : nebenPuls(beuteRef.current ? TAKT_BEUTE : 12000));
    };
    frage();
    jetztFragen.current.beute = () => {
      if (!lebt || document.hidden) return;
      clearTimeout(uhr);
      frage();
    };
    const wach = () => { if (!document.hidden && lebt) { clearTimeout(uhr); frage(); } };
    document.addEventListener('visibilitychange', wach);
    return () => {
      lebt = false; clearTimeout(uhr);
      document.removeEventListener('visibilitychange', wach);
    };
  }, [advId, svCode, konto]);

  const beuteHinlegen = async (b) => {
    const {url, code, pass} = serverCreds();
    try {
      await apiBeuteSetzen(url, code, pass, advId, b);
      beuteStandRef.current = -1;
      gleichFragen('beute');
      setBeuteAnlegen(false); setBeuteOffen(true);
    } catch (e) { appAlert('Der Fund kam nicht durch: ' + (e.message || 'unbekannter Fehler')); }
  };
  const beuteNehmen = async (stueck, held) => {
    const {url, code, pass} = serverCreds();
    try {
      await apiBeuteNehmen(url, code, pass, advId, stueck.id,
        held ? held.id : '', held ? held.name : '');
      beuteStandRef.current = -1;
      gleichFragen('beute');
    } catch (e) { appAlert('Das ging nicht: ' + (e.message || 'unbekannter Fehler')); }
  };
  // Ein Stück, das schon daliegt, nachträglich ändern (Spielleitung).
  const beuteStueckAendern = async (stueckId, felder) => {
    const {url, code, pass} = serverCreds();
    try {
      await apiBeuteStueck(url, code, pass, advId, stueckId, felder);
      beuteStandRef.current = -1;
      gleichFragen('beute');
      return true;
    } catch (e) { appAlert('Das ging nicht: ' + (e.message || 'unbekannter Fehler')); return false; }
  };
  const beuteWegraeumen = async () => {
    const {url, code, pass} = serverCreds();
    try { await apiBeuteSetzen(url, code, pass, advId, null); setBeute(null); setBeuteOffen(false); beuteStandRef.current = -1; gleichFragen('beute'); }
    catch {}
  };

  // Wer im Abenteuer steht und etwas abbekommt.
  const beuteHelden = chars.filter(c => !c.archived && !c.dmOnly
    && (c.adventure || advId) === advId);

  // Abschliessen: alles wandert in die Boegen. Erst hier — solange der
  // Fund liegt, hat niemand etwas bekommen, und ein halb verteilter
  // Fund laesst sich noch umverteilen.
  // `hand` ist die Verteilung, die die Spielleitung von Hand gesetzt hat:
  // je Held ein Satz Muenzen. Nichts uebergeben heisst gleichmaessig, wie
  // bisher.
  const beuteAbschliessen = async (hand) => {
    if (!beute) return;
    const teile = beuteTeilen(beute.muenzen, beuteHelden.length);
    const nach = {};
    beuteHelden.forEach((h, i) => {
      nach[h.id] = {stuecke: [], muenzen: (hand && hand[h.id]) || teile[i] || null};
    });
    (beute.stuecke || []).forEach(st => {
      if (st.an && nach[st.an]) nach[st.an].stuecke.push(st);
      else if (st.an) nach[st.an] = {stuecke: [st], muenzen: null};
    });
    const neu = charsRef.current.map(c => {
      const t = nach[c.id];
      if (!t) return c;
      // Steht das Stueck in der Datenbank, kommt es mit allem, was dort
      // haengt — Seltenheit, Gewicht, Ausruestungsplatz, Effekte. Die
      // Notiz vom Fund sticht die Beschreibung: sie gilt fuer dieses
      // eine Stueck.
      const inv = [...(c.inventory || []), ...t.stuecke.map(st =>
        dbAlsGegenstand(dbGegenstand((userLibrary || {}).item, st.name),
                        st.name, st.anzahl, st.notiz, st.wert, st))];
      const w = {...(c.currency || {pp:0,gp:0,ep:0,sp:0,cp:0})};
      if (t.muenzen) for (const m of ['pp','gp','ep','sp','cp']) w[m] = (+w[m] || 0) + (t.muenzen[m] || 0);
      return {...c, inventory: inv, currency: w};
    });
    save(neu);
    // Je Held eine Zeile — mit dem, der sie genommen hat, denn das
    // schreibt das Log seit v4.8.1 von selbst dazu.
    beuteHelden.forEach(h => {
      const t = nach[h.id];
      if (!t) return;
      const stueckText = t.stuecke.map(s => s.name + (s.anzahl > 1 ? ' ×' + s.anzahl : '')).join(', ');
      const geld = beuteMuenzText(t.muenzen);
      if (!stueckText && !geld) return;
      addLog(h.id, h.name, 'inventar', 'Aus der Beute' + (beute.titel ? ': ' + beute.titel : ''),
        {stuecke: stueckText || undefined, muenzen: geld || undefined});
    });
    await beuteWegraeumen();
  };

  // ── Proben auf Ansage ──────────────────────────────────────────
  // Eine je Abenteuer, und alle sehen dieselbe. Gefragt wird alle drei
  // Sekunden, solange eine offen steht, sonst alle neun — und gar
  // nicht, solange niemand hinsieht.
  const [probe, setProbe] = useState(null);
  const [probeAnsagen, setProbeAnsagen] = useState(false);
  const probeRef = useRef(null);
  const probeStandRef = useRef(-1);
  useEffect(() => { probeRef.current = probe; }, [probe]);

  useEffect(() => {
    const creds = serverCreds();
    probeStandRef.current = -1;
    if (!advId || !verbunden(creds)) { setProbe(null); return; }
    let lebt = true, uhr = null;
    const frage = async () => {
      if (!document.hidden) {
        try {
          const d = await apiProbeStand(creds.url, creds.code, creds.pass, advId, probeStandRef.current);
          if (!lebt) return;
          if (Object.prototype.hasOwnProperty.call(d, 'probe')) {
            probeRef.current = d.probe || null;
            setProbe(d.probe || null);
          }
          probeStandRef.current = +d.stand || 0;
        } catch { /* der naechste Versuch kommt gleich */ }
      }
      uhr = setTimeout(frage, document.hidden ? 15000 : nebenPuls(probeRef.current ? TAKT_PROBE : 9000));
    };
    frage();
    jetztFragen.current.probe = () => {
      if (!lebt || document.hidden) return;
      clearTimeout(uhr);
      frage();
    };
    const wach = () => { if (!document.hidden && lebt) { clearTimeout(uhr); frage(); } };
    document.addEventListener('visibilitychange', wach);
    return () => {
      lebt = false; clearTimeout(uhr);
      document.removeEventListener('visibilitychange', wach);
    };
  }, [advId, svCode, konto]);

  const probeSetzen = async (p) => {
    const {url, code, pass} = serverCreds();
    try {
      // Der Server schickt die fertige Ansage zurueck. Sie sofort zu
      // nehmen spart der Spielleitung den Takt: die eigene Ansage steht
      // da, sobald sie durch ist, und nicht erst beim naechsten Blick.
      const d = await apiProbeSetzen(url, code, pass, advId, p);
      if (d && d.probe) { probeRef.current = d.probe; setProbe(d.probe); }
      probeStandRef.current = -1;
      setProbeAnsagen(false);
      gleichFragen('probe');
    } catch (e) { appAlert('Die Ansage kam nicht durch: ' + (e.message || 'unbekannter Fehler')); }
  };
  const probeAbraeumen = async () => {
    const {url, code, pass} = serverCreds();
    try {
      await apiProbeSetzen(url, code, pass, advId, null);
      probeRef.current = null; setProbe(null); probeStandRef.current = -1;
      gleichFragen('probe');
    } catch {}
  };
  // Die Post an einzelne. Wer sie bekommt, entscheidet der Server —
  // hier steht nur, an wen sie gehen soll.
  const probeNachricht = async (an, text, bild) => {
    const {url, code, pass} = serverCreds();
    try {
      await apiProbeNachricht(url, code, pass, advId, an, text, bild);
      probeStandRef.current = -1;
      gleichFragen('probe');
      return true;
    } catch (e) {
      appAlert('Das kam nicht durch: ' + (e.message || 'unbekannter Fehler'));
      return false;
    }
  };
  const probeAntworten = async (c, wurf, bonus) => {
    const {url, code, pass} = serverCreds();
    // Der eigene Wurf steht sofort da. Er ist schon geworfen — auf die
    // Antwort des Servers zu warten hiesse, dem Spieler drei Sekunden
    // lang eine leere Zeile zu zeigen, in der laengst eine Zahl steht.
    const sofort = {charId: c.id, name: c.name, wurf, bonus, zeit: Math.floor(Date.now()/1000)};
    setProbe(p => {
      if (!p) return p;
      const rest = (p.antworten || []).filter(a => a.charId !== c.id);
      const neu = {...p, antworten: [...rest, sofort]};
      probeRef.current = neu;
      return neu;
    });
    try {
      await apiProbeAntwort(url, code, pass, advId, c.id, probe.id, c.name, wurf, bonus);
      probeStandRef.current = -1;
      gleichFragen('probe');
    } catch (e) {
      // Kam er nicht durch, hat der naechste Blick recht und nicht die
      // Anzeige. Also den Stand vergessen und neu holen.
      probeStandRef.current = -1;
      gleichFragen('probe');
      appAlert('Der Wurf kam nicht durch: ' + (e.message || 'unbekannter Fehler'));
    }
  };

  // Beim Wechsel des Abenteuers faengt das Zusehen von vorn an.
  useEffect(() => {
    kampfStandRef.current = -1;
    kampfSichtRef.current = null;
    setKampfSichtDaten(null);
    setShowKampfSicht(false);
    probeStandRef.current = -1;
    probeRef.current = null;
    setProbe(null);
    beuteStandRef.current = -1;
    beuteRef.current = null;
    setBeute(null); setBeuteOffen(false);
  }, [advId]);

  // Die eigenen Helden werden in der Liste hervorgehoben.
  const eigeneHeldenIds = konto
    ? chars.filter(c => +(besitzer || {})[c.id] === +konto.id).map(c => c.id)
    : [];

  // ── Echtes Gold in der Taverne ──────────────────────────
  // Steht das Abenteuer auf Gold, liest und schreibt die Taverne die
  // Goldmünzen im Bogen statt der Marken im Gerät. Die Tische merken
  // davon nichts — sie kennen nur lesen und schreiben.
  //
  // Ein Höchstverlust je Tag gehört dazu: sonst verspielt jemand die
  // Ausrüstung der Gruppe an einem Tisch, den es zum Zeitvertreib gibt.
  // Was heute schon verloren ist, steht im Gerät — es geht die Gruppe
  // nichts an, nur den Tisch.
  const tavernenGold = !!(advObj && advObj.automat && advObj.automat.gold);
  const tavernenMax = Math.max(0, +((advObj && advObj.automat && advObj.automat.maxVerlust) || 0));
  // Gemerkt wird nicht, wie viel verloren wurde, sondern womit der Tag
  // angefangen hat. Dann stimmt die Grenze auch für den, der erst
  // verliert und dann zurückgewinnt — sonst schrumpfte sein Spielraum,
  // obwohl er nichts mehr verloren hat.
  const tagStart = (charId, habe) => {
    const heute = new Date().toISOString().slice(0, 10);
    try {
      const d = JSON.parse(localStorage.getItem('hb_taverne_verlust') || '{}') || {};
      const e = d[charId];
      if (e && e.tag === heute) return +e.start || 0;
      d[charId] = {tag: heute, start: habe};
      localStorage.setItem('hb_taverne_verlust', JSON.stringify(d));
    } catch {}
    return habe;
  };
  // Was heute noch verloren werden darf.
  const nochFrei = (charId, habe) => {
    if (!tavernenMax) return habe;
    const verloren = Math.max(0, tagStart(charId, habe) - habe);
    return Math.max(0, Math.min(habe, tavernenMax - verloren));
  };
  // ── Der Beutel liegt im Bogen ─────────────────────────────
  // Bis v4.7 lagen die Spielmarken im Gerät. „Am Helden“ hieß damit nur
  // „je Held in diesem Browser“ — wer denselben Charakter mit einem
  // anderen Konto oder an einem anderen Gerät öffnete, fand einen
  // anderen Beutel. Sie stehen jetzt im Bogen und gehen denselben Weg
  // wie alles andere daran: über den Server, für alle gleich.
  //
  // Was im Gerät lag, zieht beim ersten Blick in den Bogen mit um.
  const markenBeutel = {
    name: 'Spielmarken', kurz: '⛃',
    zuletzt: () => { try {
      return (JSON.parse(localStorage.getItem('hb_automat') || '{}') || {}).zuletzt || null;
    } catch { return null; } },
    lesen: (charId) => {
      const c = charsRef.current.find(x => x.id === charId);
      if (!c) return WAEHRUNGEN.marken.lesen(charId);      // ohne Bogen: das Gerät
      if (Number.isFinite(+c.marken)) return Math.max(0, Math.round(+c.marken));
      // Der Umzug. Steht im Bogen noch nichts, gilt der Stand dieses
      // Geräts — aber er wird auch gleich hineingeschrieben. Ihn nur zu
      // lesen hieße: solange niemand spielt, zeigt jedes Gerät weiter
      // seine eigene Zahl. Genau daran hingen die zwei Beutel auf
      // demselben Helden. Wer zuerst hineinsieht, setzt den Stand.
      const n = WAEHRUNGEN.marken.lesen(charId);
      if (!umgezogen.current.has(charId)) {
        umgezogen.current.add(charId);
        setTimeout(() => markenBeutel.schreiben(charId, n), 0);
      }
      return n;
    },
    schreiben: (charId, wert) => {
      const c = charsRef.current.find(x => x.id === charId);
      if (!c) { WAEHRUNGEN.marken.schreiben(charId, wert); return; }
      const n = Math.max(0, Math.round(wert));
      if (+c.marken === n) return;
      heldImKampfAendern(charId, {marken: n}, c.name);
    },
  };

  // Welche Boegen ihren Stand schon aus dem Geraet bekommen haben. Ohne
  // das Merkzeichen versuchte es jeder Lesevorgang erneut — auch dort,
  // wo das Schreiben verweigert wird.
  const umgezogen = useRef(new Set());

  const goldBeutel = tavernenGold ? {
    name: 'Goldmünzen', kurz: '◉', gold: true, leiter: [1, 2, 5, 10],
    zuletzt: () => null,
    // Auf dem Tisch liegt nicht alles Gold des Helden, sondern nur, was
    // heute noch verspielt werden darf. Der Rest bleibt im Bogen und
    // taucht am Tisch gar nicht erst auf.
    lesen: (charId) => {
      const c = charsRef.current.find(x => x.id === charId);
      const habe = Math.max(0, Math.round(+((c && c.currency && c.currency.gp) || 0)));
      return nochFrei(charId, habe);
    },
    schreiben: (charId, wert) => {
      const c = charsRef.current.find(x => x.id === charId);
      if (!c) return;
      const alt = Math.max(0, Math.round(+((c.currency && c.currency.gp) || 0)));
      const neu = Math.max(0, alt - nochFrei(charId, alt) + Math.round(wert));
      if (neu === alt) return;
      heldImKampfAendern(charId, {currency: {...(c.currency || {}), gp: neu}}, c.name);
    },
  } : null;

  // Eine Zeile im Abenteuerlog, wenn jemand die Taverne wieder verlässt.
  // Nicht jeder Dreh — das wären dreissig Zeilen je Abend.
  const tavernenAbend = (charId, gesetzt, zurueck) => {
    const c = charsRef.current.find(x => x.id === charId);
    const rest = zurueck - gesetzt;
    addLog(charId, (c || {}).name, 'taverne',
      'In der Taverne: ' + gesetzt + ' gesetzt, ' + zurueck + ' zurück — '
      + (rest >= 0 ? '+' + rest : '−' + Math.abs(rest)) + ' '
      + (tavernenGold ? 'Goldmünzen' : 'Marken'),
      {gesetzt, zurueck, waehrung: tavernenGold ? 'gold' : 'marken'});
  };

  // Wer in der Taverne einen Beutel hat: die eigenen Bögen. Wer keine
  // besitzt — eine Gruppe ohne eingetragenen Besitz, die Spielleitung mit
  // ihren Nichtspielerfiguren — spielt mit denen, die er sieht. Zwei
  // gleichzeitig gespielte Charaktere haben damit zwei Beutel.
  const tavernenHelden = (() => {
    const sichtbar = chars.filter(c => !c.archived && !istNsc(c) && (!c.dmOnly || isDmMode));
    const eigene = sichtbar.filter(c => eigeneHeldenIds.includes(c.id));
    return (eigene.length ? eigene : sichtbar).map(c => ({id: c.id, name: c.name}));
  })();

  // Die Ansagen der Runde. Die Spielleitung fragt sie getrennt ab — sie
  // schreibt den Kampf ja selbst und braucht ihn nicht zurueck, nur das,
  // was die Spieler hineingerufen haben.
  const [ansagen, setAnsagen] = useState([]);
  // Das Kampffenster der Spieler: Vollbild (Reihe links, Ansage und Bogen
  // rechts) oder das kleine, schiebbare Fenster. Das Geraet merkt es sich.
  const [ksVoll, setKsVoll] = useEingeklappt('hb_kampfsicht_voll', true);
  // Zaehlt jedes Verwerfen: im Vollbild bleibt die Ansage stehen, und
  // erst ein neuer Schluessel faengt sie von vorn an.
  const [ansageNeu, setAnsageNeu] = useState(0);
  // Was beim Server zu diesem Abenteuer als Kampf steht (Name, Runde,
  // Phase, Zahl) — fuer die Spielleitung, deren Geraet ihn nicht hat.
  const [serverKampf, setServerKampf] = useState(null);
  const [ansageFuer, setAnsageFuer] = useState(null);   // charId, waehrend das Fenster offen ist
  // Vorbereitete Ansagen, je Held, auf diesem Geraet (2g-kampfsicht.jsx).
  // Und welcher Entwurf gerade im Fenster steht.
  const [ansageVorrat, setAnsageVorrat] = useState(() => ansageVorratLesen());
  const [ansageEntwurf, setAnsageEntwurf] = useState(null);
  const vorratAendern = (charId, f) => setAnsageVorrat(v => {
    const neu = {...v, [charId]: f(v[charId] || [])};
    if (!neu[charId].length) delete neu[charId];
    ansageVorratSchreiben(neu);
    return neu;
  });

  useEffect(() => {
    const creds = serverCreds();
    setServerKampf(null);
    if (!isDmMode || !advId || !verbunden(creds)) { setAnsagen([]); return; }
    let lebt = true, uhr = null;
    const frage = async () => {
      if (!document.hidden) {
        try {
          const d = await apiKampfAnsagen(creds.url, creds.code, advId);
          if (lebt) setAnsagen(Array.isArray(d.ansagen) ? d.ansagen : []);
          if (lebt) setServerKampf(d.kampf_kurz && d.kampf_kurz.zahl > 0 ? d.kampf_kurz : null);
        } catch { /* der naechste Versuch kommt gleich */ }
      }
      if (lebt) uhr = setTimeout(frage, nebenPuls(5000));
    };
    frage();
    jetztFragen.current.ansagen = () => { if (lebt && !document.hidden) { clearTimeout(uhr); frage(); } };
    return () => { lebt = false; clearTimeout(uhr); };
  }, [isDmMode, advId, svCode, konto]);

  // ── Der Puls ───────────────────────────────────────────────────
  // Eine Anfrage, die beim Server wartet, bis sich etwas tut: an den
  // Boegen, an den Trefferpunkten, am Kampf, an Probe, Beute, Rast oder
  // Post. Dann kehrt sie sofort zurueck, und hier wird genau das geholt,
  // was sich bewegt hat — ueber dieselben Wege wie bisher. Danach geht
  // sofort die naechste Anfrage los. Eine Aenderung ist damit in
  // Bruchteilen einer Sekunde bei allen, statt mit dem naechsten Takt.
  //
  // Die einzelnen Abfragen bleiben als Netz darunter: faellt der Puls aus
  // (Server weg, Netz weg), schlagen sie wieder in ihrem alten Takt.
  // Ein verstecktes Fenster pulst nicht; wer zurueckkommt, fragt sofort.
  const PULS_WARTEN = 20;
  useEffect(() => {
    let beendet = false, uhr = null, fehler = 0;
    let bekannt = {};
    const nachste = (ms) => { if (!beendet) { clearTimeout(uhr); uhr = setTimeout(lauf, ms); } };
    const lauf = async () => {
      if (beendet) return;
      const creds = serverCreds();
      if (!verbunden(creds) || document.hidden) { nachste(3000); return; }
      const start = Date.now();
      try {
        const d = await apiPuls(creds.url, creds.code, advId || '', bekannt, PULS_WARTEN);
        if (beendet) return;
        const neu = (d && d.staende) || {};
        const erster = !Object.keys(bekannt).length;
        const anders = (k) => !erster && String(bekannt[k]) !== String(neu[k]);
        const etwas = Object.keys(neu).some(anders);
        if (anders('rev') || anders('vit')) { if (boegenJetzt.current) boegenJetzt.current(); }
        if (anders('kampf')) { gleichFragen('kampf'); gleichFragen('ansagen'); }
        if (anders('probe')) gleichFragen('probe');
        if (anders('beute')) gleichFragen('beute');
        if (anders('rast'))  gleichFragen('rast');
        if (anders('post'))  gleichFragen('post');
        bekannt = neu;
        fehler = 0;
        pulsZeit.current = Date.now();
        // Kam die Antwort schnell und ohne Neues, hat der Server nicht
        // gewartet (die Werkbank, die Vorfuehrung) — dann nicht im Kreis
        // fragen, sondern eine Sekunde Luft lassen.
        nachste(etwas || Date.now() - start > 1500 ? 30 : 1000);
      } catch (e) {
        if (beendet) return;
        fehler++;
        // Zurueck auf die alten Takte: der Puls gilt als tot, bis er
        // wieder antwortet.
        pulsZeit.current = 0;
        nachste(Math.min(30000, 1000 * Math.pow(2, Math.min(fehler, 5))));
      }
    };
    const wach = () => { if (!document.hidden && !beendet) nachste(0); };
    document.addEventListener('visibilitychange', wach);
    nachste(0);
    return () => {
      beendet = true; clearTimeout(uhr);
      document.removeEventListener('visibilitychange', wach);
    };
  }, [isDmMode, advId, svCode, konto]);

  // ── Der Kampf beim Server, den das Geraet nicht hat ─────────────
  // Bei den Spielern laeuft ein Kampf, im Tracker steht aber keiner oder
  // nur die leere Vorbereitung: ein anderes Geraet hat ihn gefuehrt, oder
  // dieses hat ihn verloren. Dann holt die Spielleitung ihn hierher —
  // oder beendet ihn bei den Spielern.
  const eigenerSpiegel = !!(serverKampf && gespiegeltKurz.current && gespiegeltKurz.current.adv === advId
    && gespiegeltKurz.current.name === (serverKampf.name || '') && gespiegeltKurz.current.zahl === serverKampf.zahl);
  const serverKampfLaeuft = !!(isDmMode && serverKampf && serverKampf.phase !== 'vorbereitung' && !eigenerSpiegel
    && (!kampf || (kampf.advId || '') !== (advId || '') || kampf.phase === 'vorbereitung'));
  const serverKampfHolen = async () => {
    const creds = serverCreds();
    if (!verbunden(creds) || !advId) return false;
    try {
      const d = await apiKampfStand(creds.url, creds.code, advId, -1);
      const k = kampfVomServer(d && d.kampf, advId, enemies, nscListe);
      if (!k) return false;
      kampfGespiegelt.current = null;
      // Genau diesen Kampf hat der Server — er gilt ab jetzt als unser
      // Spiegel, auch bevor er zum ersten Mal von hier geschrieben ist.
      gespiegeltKurz.current = {adv: advId, name: k.name || '', zahl: (k.teilnehmer || []).length};
      setKampf(k);
      return true;
    } catch (e) {
      appAlert('Der Kampf ließ sich nicht holen: ' + (e.message || 'unbekannter Fehler'));
      return false;
    }
  };
  const serverKampfUebernehmen = () => {
    if (kampf && kampf.phase === 'vorbereitung' && !leereVorbereitung(kampf)) {
      appConfirm('Die Vorbereitung hier wird durch den laufenden Kampf ersetzt. Weiter?', serverKampfHolen);
    } else serverKampfHolen();
  };
  const serverKampfBeenden = () => {
    appConfirm('Den Kampf „' + (serverKampf && serverKampf.name || 'Kampf') + '“ bei den Spielern beenden? '
      + 'Im Tracker hier ändert sich nichts.', async () => {
      const creds = serverCreds();
      try { await apiKampfSetzen(creds.url, creds.code, advId, null); setServerKampf(null); kampfGespiegelt.current = null; }
      catch (e) { appAlert('Das ging nicht: ' + (e.message || '')); }
    });
  };
  // Geht der Tracker leer auf, legt er eine Vorbereitung an. Laeuft beim
  // Server ein Kampf, wird sie ohne Frage durch ihn ersetzt — da ist ja
  // noch nichts getan.
  const holtSchon = useRef(false);
  useEffect(() => {
    if (!showKampf || !serverKampfLaeuft || holtSchon.current) return;
    if (kampf && (kampf.advId || '') === (advId || '') && !leereVorbereitung(kampf)) return;
    holtSchon.current = true;
    serverKampfHolen().finally(() => { holtSchon.current = false; });
  }, [showKampf, serverKampfLaeuft, kampf, advId]);

  // Abgearbeitet ist abgearbeitet: die Spielleitung nimmt die Ansage aus
  // der Liste — beim Server einzeln (ansagen_weg). Bis v6.7 schickte sie
  // die Liste, die sie zuletzt kannte, und eine Ansage, die in der Sekunde
  // dazwischen kam, war damit weg.
  const ansageWeg = (id) => {
    setAnsagen(a => a.filter(x => x.id !== id));
    const creds = serverCreds();
    if (!verbunden(creds) || !kampf || (kampf.advId || '') !== (advId || '')) return;
    apiKampfSetzen(creds.url, creds.code, advId, {
      name: kampf.name, phase: kampf.phase || 'kampf', aktiv: true,
      runde: kampf.runde, zug: kampf.zug, gezeigt: !!kampf.gezeigt,
      karte: karteFuerSpieler(kampf.karte),
      teilnehmer: (kampf.teilnehmer || []).map(t => { const {bild, ...r} = t; return r; }),
      log: kampf.log || [],
    }, {ansagen_weg: [id]}).catch(() => {});
  };

  // Und die andere Seite: der Spieler schickt seine Ansage ab.
  const ansageSenden = async (ansage, fuer) => {
    const creds = serverCreds();
    const wer = fuer || ansageFuer;
    if (!verbunden(creds) || !wer) return;
    try {
      const d = await apiKampfAnsage(creds.url, creds.code, advId, wer, ansage);
      // Das Fenster bleibt offen — wer eine Bonusaktion hat, sagt sie
      // gleich hinterher an. Zugemacht wird mit „Fertig“.
      kampfStandRef.current = -1;        // beim naechsten Blick alles neu holen
      // Und die eigene Ansage steht sofort in der Liste. Sie hat den
      // Server erreicht; sie erst beim naechsten Takt zu zeigen waere
      // nur Warten auf eine Zahl, die schon feststeht.
      if (d && d.ansage) {
        setKampfSichtDaten(k => {
          if (!k) return k;
          const drin = (k.ansagen || []).some(a => a.id === d.ansage.id);
          const neu = drin ? k : {...k, ansagen: [...(k.ansagen || []), d.ansage]};
          kampfSichtRef.current = neu;
          return neu;
        });
      }
      gleichFragen('kampf');
      return (d && d.ansage) || null;
    } catch (e) {
      appAlert('Die Ansage kam nicht an: ' + (e.message || 'unbekannter Fehler'));
    }
  };

  // Ein angesagter Zauber mit Grad kostet einen Platz. Bis v5.1 musste
  // man ihn von Hand streichen, und wer das im Kampf vergisst, zaubert
  // den Abend zu Ende aus einem Vorrat, den es nicht mehr gibt.
  //
  // Gestrichen wird nur, wenn auch einer da ist. Angesagt wird trotzdem:
  // es gibt Wege zu zaubern, die keinen Platz kosten — Rituale,
  // Zaubereipunkte, ein Merkmal einmal am Tag —, und der Tisch
  // entscheidet das, nicht der Bogen.
  // hoeher: bei einer Reaktion darf der naechsthoehere Platz einspringen.
  // Sonst bleibt es bei dem, was gewaehlt wurde — wer den dritten Grad
  // ansagt, soll nicht heimlich den vierten verlieren.
  const zauberplatzStreichen = (charId, grad, hoeher) => {
    const g = Math.round(+grad || 0);
    if (!charId || g < 1 || g > 9) return null;
    const c = charsRef.current.find(x => x.id === charId);
    if (!c) return null;
    const nimmt = zauberplatzWahl(c.spellSlots, g, hoeher);
    if (!nimmt) {
      const platz = ((c.spellSlots || {})[g]) || {max: 0, used: 0};
      return {grad: g, frei: 0, gestrichen: false, hat: (+platz.max || 0) > 0, statt: 0};
    }
    const platz = ((c.spellSlots || {})[nimmt]) || {max: 0, used: 0};
    const frei = Math.max(0, (+platz.max || 0) - (+platz.used || 0));
    patchCharById(charId, (ch) => ({
      spellSlots: {...(ch.spellSlots || {}),
                   [nimmt]: {...platz, used: (+platz.used || 0) + 1}},
    }));
    return {grad: nimmt, frei: frei - 1, gestrichen: true, hat: true, statt: nimmt === g ? 0 : g};
  };

  // Der schnelle Weg fuer eine Reaktion: ein Griff statt vier. Es ist
  // dieselbe Ansage wie aus dem Fenster, nur ohne Fenster — und der
  // Zauberplatz geht denselben Weg ab.
  const reaktionSenden = async (spruch) => {
    if (!spruch || !ansageHeldId) return;
    const grad = +spruch.level || 0;
    // Erst nachsehen, aus welchem Platz gezaubert wird — die Spielleitung
    // soll in der Ansage lesen, dass es der hoehere war, und nicht erst
    // im Bogen darauf stossen.
    const c = charsRef.current.find(x => x.id === ansageHeldId);
    const nimmt = grad > 0 ? zauberplatzWahl(c && c.spellSlots, grad, true) : 0;
    const raus = await ansageSenden({
      typ: 'reaktion', art: 'zauber', was: spruch.name || '',
      grad: nimmt > grad ? nimmt : 0, stufe: grad, ziele: [], zielIds: [], text: '',
      bezahlt: nimmt || 0,
    }, ansageHeldId);
    if (raus && nimmt > 0) zauberplatzStreichen(ansageHeldId, nimmt);
  };

  // Aus dem Vorrat abschicken: dieselbe Ansage, die das Fenster gebaut
  // haette, mit demselben Zauberplatz. Ist der Entwurf nicht fertig oder
  // passt nicht mehr zum Bogen, geht stattdessen das Fenster auf.
  const vorratSenden = async (e) => {
    const charId = ansageHeldId;
    const held = charsRef.current.find(c => c.id === charId);
    const k = kampfSichtRef.current || kampfSichtDaten;
    if (!held || !k) return;
    const liste = k.teilnehmer || [];
    const st = entwurfStand(held, e, liste);
    if (!st.fertig) { setAnsageEntwurf(e); setAnsageFuer(charId); return; }
    const a = ansageBauen(held, {typ: e.typ, wahl: st.wahl, zielIds: e.zielIds,
                                 text: e.text, geheim: e.geheim}, liste, advChars);
    const raus = await ansageSenden(a, charId);
    if (!raus) return;
    vorratAendern(charId, l => l.filter(x => x.id !== e.id));
    const platz = (a.art === 'zauber' && a.stufe > 0)
      ? zauberplatzStreichen(charId, a.stufe, a.typ === 'reaktion') : null;
    setBenutztHinweis({t: Date.now(), text: '📣 Angesagt' + (a.was ? ': ' + a.was : '')
      + (a.waffe ? ' mit ' + a.waffe : '')
      + (platz && platz.gestrichen ? ' · Platz ' + platz.grad + '. Grad gestrichen'
         : platz ? ' · kein Platz vom ' + platz.grad + '. Grad mehr frei' : '')});
  };

  // Welcher eigene Held steht im Kampf? Wer dran ist, hat Vorrang.
  const ansageHeldId = (() => {
    if (!kampfSichtDaten) return null;
    const drin = (kampfSichtDaten.teilnehmer || [])
      .filter(t => t.art === 'held' && eigeneHeldenIds.includes(t.charId));
    if (!drin.length) return null;
    const dran = (kampfSichtDaten.teilnehmer || [])[kampfSichtDaten.zug || 0];
    if (dran && drin.some(t => t.charId === dran.charId)) return dran.charId;
    return drin[0].charId;
  })();

  // ── Ankündigungen ──────────────────────────────────────────────
  // Je Art ein Schlüssel für das, was gerade gilt (die laufende Probe,
  // die Rast, der Kampf …). Wechselt er zu etwas Neuem, läuft eine kurze
  // Animation (2q-ankuendigung.jsx). Der erste Stand nach dem Laden ist
  // der Grundstand — was schon lief, als die Seite aufging, wird nicht
  // angekündigt. Gezählt wird erst, wenn der Server einmal geantwortet
  // hat (die Stand-Zähler stehen vorher auf −1).
  const ankStand = useRef({});
  // Was angekündigt wurde und noch nicht angesehen ist: der Knopf im Menü
  // glimmt golden, bis man ihn antippt.
  const [neuDa, setNeuDa] = useState({});
  const gesehen = (art) => setNeuDa(n => (n[art] ? {...n, [art]: false} : n));
  const ankMelden = (art, schluessel, text, unter) => {
    const k = art + '|' + advId + '|' + (isDmMode ? 'dm' : 'sp');
    const st = ankStand.current;
    if (!(k in st)) { st[k] = schluessel; return; }
    if (st[k] === schluessel) return;
    st[k] = schluessel;
    if (schluessel) { ankuendigen(art, text, unter); setNeuDa(n => ({...n, [art]: true})); }
  };
  // Kampfbeginn: die Vorbereitung zählt noch nicht, erst die erste Runde.
  const ankKampf = isDmMode
    ? (kampf && kampf.aktiv && kampf.phase !== 'vorbereitung' ? 'k:' + (kampf.name || '') : null)
    : (kampfSichtDaten && kampfSichtDaten.phase !== 'vorbereitung' ? 'k:' + (kampfSichtDaten.name || '') : null);
  useEffect(() => {
    if (!isDmMode && kampfStandRef.current < 0) return;
    ankMelden('kampf', ankKampf, 'Kampf!',
      (isDmMode ? kampf && kampf.name : kampfSichtDaten && kampfSichtDaten.name) || 'Würfelt Initiative');
  }, [ankKampf]);
  // Am Zug: ein eigener Held ist dran.
  const ankDran = (() => {
    if (isDmMode || !kampfSichtDaten || kampfSichtDaten.phase === 'vorbereitung') return null;
    const dran = (kampfSichtDaten.teilnehmer || [])[kampfSichtDaten.zug || 0];
    return dran && dran.art === 'held' && eigeneHeldenIds.includes(dran.charId) ? dran : null;
  })();
  const ankZug = ankDran ? (kampfSichtDaten.runde || 1) + ':' + (kampfSichtDaten.zug || 0) + ':' + ankDran.charId : null;
  useEffect(() => {
    if (kampfStandRef.current < 0) return;
    ankMelden('zug', ankZug, 'Du bist am Zug', ankDran && ankDran.name);
  }, [ankZug]);
  // Eine Probe, nach der gefragt wird — die Spielleitung hat sie selbst angesagt.
  const ankProbe = probe && !isDmMode
    && (!(probe.fuer || []).length || probe.fuer.some(id => eigeneHeldenIds.includes(id))) ? probe.id : null;
  useEffect(() => {
    if (probeStandRef.current < 0) return;
    ankMelden('probe', ankProbe, 'Probe', probe ? probeWort(probe) + (probe.verdeckt ? '' : ' · SG ' + probe.sg) : '');
  }, [ankProbe]);
  const ankRast = rast && !isDmMode ? rast.id : null;
  useEffect(() => {
    if (rastStandRef.current < 0) return;
    ankMelden('rast', ankRast, rast && rast.art === 'kurz' ? 'Kurze Rast' : 'Lange Rast', rast && rast.text);
  }, [ankRast]);
  const ankBeute = beute && !isDmMode ? (beute.id || beute.titel || 'beute') : null;
  useEffect(() => {
    if (beuteStandRef.current < 0) return;
    ankMelden('beute', ankBeute, 'Beute liegt bereit', beute && beute.titel);
  }, [ankBeute]);
  const ankLaden = laden && !isDmMode ? 'laden' : null;
  useEffect(() => {
    if (!libGeladen) return;
    ankMelden('laden', ankLaden, 'Der Laden hat geöffnet', laden && laden.name);
  }, [ankLaden, libGeladen]);




  const einstellungFuer = advEinstellung ? advEinstellung.id : null;
  useEffect(() => {
    if (!einstellungFuer) return;
    if (!kontoRef.current && !dmPassRef.current) return;
    mitgliederLaden();
  }, [einstellungFuer]);

  // Wechselt die Spielleitung in ein Abenteuer, das sie nicht leitet, ist
  // sie dort ein Spieler — also raus aus dem DM-Modus. Das ist kein
  // Schoenheitsfehler: an isDmMode haengt auch, ob verdeckte
  // Trefferpunkte als Zahl dastehen. Wer Eberron leitet, soll die von
  // Strahd nicht sehen.
  useEffect(() => {
    if (!isDmMode || !konto) return;
    if (leitetAbenteuer(konto, advDms, svCode, advId)) return;
    doDmLogout();
  }, [advId, advDms, konto, isDmMode]);

  // Welche Klassen dieses Abenteuer kennt — ohne eigene Liste die zwoelf
  // des Regelwerks.
  const klassen = advKlassen(advObj);
  // Ob dieser Bogen seine Trefferpunkte als Zahl zeigen darf.
  const tpOffen = tpSichtbar(advObj, isDmMode, libGeladen);
  // Beim Rendern zaehlt der Zustand: sonst stuenden die Knoepfe einen
  // Durchlauf zu lange da.
  const darfBearbeiten = darfBogen(cur, konto, advDms, besitzer, svCode);
  // Steht am Chronik-Knopf, damit die Leiste zugeklappt bleiben darf, ohne
  // dass eine abgelaufene Frist unbemerkt liegen bleibt.
  const chronikFaellig = !isDmMode ? 0 : ereignisseDerUhr(chronik, advId)
    .filter(e => !e.erledigt && e.faellig != null && e.faellig <= zeitDerUhr(chronik, advId)).length;

  // Eine Auswahlliste, die den bereits eingetragenen Wert immer enthaelt.
  const klassenWahl = (aktuell) => {
    const namen = klassen.map(k => k.name);
    return aktuell && !namen.includes(aktuell) ? [aktuell, ...namen] : namen;
  };
  const cc  = klassenStil((cur && cur.charClass) || 'Kämpfer', klassen);

  // ── Effekte angelegter Gegenstaende ──────────────────────────────
  // itemFx sind die gerade wirkenden Effekte, effCur ist der Held mit
  // bereits verrechneten Grundwerten. Alles, was angezeigt oder
  // weitergerechnet wird, liest ab hier effCur; Eingabefelder bleiben
  // bei cur, sonst wuerde man den veraenderten statt den eigenen Wert
  // bearbeiten.
  // Setbeschreibungen kommen aus der geteilten Datenbank. Gleiche Namen
  // gewinnt der Eintrag der Gruppe — der DM ergaenzt, ueberschreibt aber
  // nicht still, was alle sehen.
  const setDefs = (() => {
    const aus = [], gesehen = new Set();
    [...(userLibrary.set||[]), ...(isDmMode ? (dmLibrary.set||[]) : [])].forEach(s => {
      if (s && s.name && !gesehen.has(s.name)) { gesehen.add(s.name); aus.push(s); }
    });
    return aus;
  })();
  const itemFx = collectEffects(cur, setDefs);
  const gearSetList = gearSets(cur, setDefs);
  const fxOn   = t => itemFx.some(e => e.target === t);
  const fx     = (t, base) => applyEffect(itemFx, t, base);
  const fxTitle = (t) => {
    const rel = effectsFor(itemFx, t);
    if (!rel.length) return undefined;
    return rel.map(e => `${e.source}: ${EFFECT_LABELS[e.target]} ${effectText(e)}`).join('\n');
  };
  const effCur = cur ? {
    ...cur,
    str: fx('str', cur.str), dex: fx('dex', cur.dex), con: fx('con', cur.con),
    int: fx('int', cur.int), wis: fx('wis', cur.wis), cha: fx('cha', cur.cha),
    maxHp:     fx('maxHp',     cur.maxHp) + (+cur.tempMaxHp || 0),
    speed:     fx('speed',     cur.speed),
    profBonus: fx('profBonus', cur.profBonus),
  } : null;
  // Initiative ist der Geschicklichkeitsmodifikator plus ein Bonus aus
  // dem Feld `initiative` (meist 0) — so rechnen auch charWerte() und der
  // Kampf. Ein Initiative-Effekt wirkt auf die fertige Summe.
  //
  // Bis v5.31 las der Bogen das Feld als Attributswert (mod(initiative ||
  // dex)), der Kampf als Bonus, und der Charakterassistent schrieb den
  // fertigen Modifikator hinein. Aus Geschicklichkeit 17 wurde so im
  // Assistenten +3, im Feld 3, im Bogen mod(3) = −4 und im Kampf +6.
  const initTotal = cur ? fx('initiative', mod(effCur.dex) + (+cur.initiative || 0)) : 0;

  // Trefferbonus und Schaden einer Waffe. Stand wortgleich zweimal im Code —
  // einmal fuer die Waffenkarte, einmal fuer die Detailansicht; eine Regel
  // haette man dort kuenftig zweimal aendern muessen. "fin" waehlt das
  // guenstigere der beiden Attribute (Finesse).
  // Die Rechnung steht in js/util.js — das Zugfenster zeigt dieselben Zahlen.
  const weaponStats = (w) => waffeWerte(w, {eff: effCur || {}, effekte: itemFx});

  // Dieselbe Auswahl wie die Liste "Aktiv" in der Seitenleiste, damit der
  // Wechsel im Kopf keine Helden anbietet, die dort ausgeblendet sind.
  const advWechseln = (id) => {
    setAdvAktiv(id);
    try { localStorage.setItem('hb_adventure', id); } catch {}
    // Der offene Held gehoert zum alten Abenteuer und wuerde sonst
    // weiterhin rechts stehen, waehrend links seine Gruppe fehlt.
    selectChar(null); setMv('list'); setAdvMenuOffen(false);
  };

  // ── Aufträge aus dem Abenteuerplaner ─────────────────────────────
  // Der Planer schreibt nie selbst in Bögen oder in die Chronik. Er legt
  // einen Auftrag in den gemeinsamen Speicher — Zeit weiterdrehen, Lager
  // aufschlagen, Gewaltmarsch —, und hier geht der gewohnte Dialog auf,
  // schon ausgefüllt. Was an Bögen hängt, läuft dann den bekannten Weg,
  // und die Spielleitung sieht es vorher. Genommen wird er nur im
  // DM-Modus; sonst wartet er, bis jemand leitet.
  useEffect(() => {
    const pruefen = () => {
      if (!isDmMode) return;
      let a = null;
      try { a = JSON.parse(localStorage.getItem('hb_planer_auftrag') || 'null'); } catch { a = null; }
      if (!a || !a.id || Date.now() - (+a.zeit || 0) > 30 * 60 * 1000) return;
      if (a.advId && a.advId !== advId) {
        if (!abenteuer.some(x => x.id === a.advId)) return;
        advWechseln(a.advId);
      }
      try {
        localStorage.removeItem('hb_planer_auftrag');
        localStorage.setItem('hb_planer_quittung', JSON.stringify({ id: a.id, zeit: Date.now() }));
      } catch {}
      if (a.art === 'zeit') setZeitOffen({ tage: Math.floor((+a.stunden || 0) / 24), std: (+a.stunden || 0) % 24 });
      else if (a.art === 'rast') setRastAnsage({ art: a.rastArt, basis: a.basis, niederschlag: a.niederschlag,
        temperatur: a.temperatur, wind: a.wind, massnahmen: a.massnahmen, text: a.text });
      else if (a.art === 'probe') setProbeAnsagen({ art: a.probeArt, wert: a.wert, sg: a.sg, text: a.text });
      else if (a.art === 'nsc') {
        // Der Planer schickt die Kennung eines Bogens. Ist es ein NSC,
        // steht er in der NSC-Liste — dorthin geht auch der Blick.
        const c = charsRef.current.find(x => x.id === String(a.charId || ''));
        if (c) { if (istNsc(c)) setListeArt('nsc'); goChar(c.id); }
      }
      else if (a.art === 'kampf') {
        setShowKampf(true);
        leiste.zeigen('kampf');
        setPlanerBegegnung({ begegnungId: String(a.begegnungId || ''), name: String(a.name || ''), n: Date.now() });
      }
    };
    pruefen();
    const lauscher = (e) => { if (!e || !e.key || e.key === 'hb_planer_auftrag') pruefen(); };
    window.addEventListener('storage', lauscher);
    window.addEventListener('focus', pruefen);
    return () => { window.removeEventListener('storage', lauscher); window.removeEventListener('focus', pruefen); };
  }, [isDmMode, advId, abenteuer.length]);
  // Alles, was zum offenen Abenteuer gehoert. Ein Held ohne Zuordnung
  // taucht im ersten Abenteuer auf, damit nichts unsichtbar wird.
  const imAbenteuer = (c) => !advId || (c.adventure || (abenteuer[0]||{}).id) === advId;
  const advChars = chars.filter(imAbenteuer);
  const advSpeichern = (liste) => saveLibrary(alt => ({...alt, _adventures: liste}));

  // Die Heldenauswahl — NSC gehoeren nicht hinein, auch nicht im
  // DM-Modus. Sie haben ihre eigene Liste.
  const switchList = advChars.filter(c => !c.archived && !istNsc(c) && (c.dmOnly !== true || isDmMode));
  const nscListe   = advChars.filter(c => !c.archived && istNsc(c));
  const switchIndex = switchList.findIndex(c => c.id === sel);

  // Der Neue gehoert in das Abenteuer, das gerade offen ist — sonst
  // legte man ihn an und faende ihn nicht wieder.
  // Die Vorgabe kommt aus dem Abenteuer: hat es "Kaempfer" gestrichen,
  // soll der neue Held nicht damit anfangen.
  const openAssistent = () => setAssistent(true);
  const openNew  = () => {
    const erste = (klassen[0] || {}).name;
    setEc({...newChar(), adventure: advId, ...(erste ? {charClass: erste} : {})});
    setShowCF(true);
  };
  const openEdit = () => { setEc({...cur}); setShowCF(true); };

  // ── Das Sitzungstagebuch ────────────────────────────────────────
  // Alles geht über den Server: die Abende gehören der Runde, nicht dem
  // Gerät. Nach jeder Änderung wird neu geladen — die Liste ist klein,
  // und so sieht man sofort, was die anderen geschrieben haben.
  const tagebuchLaden = async () => {
    const {url, code} = serverCreds();
    if (!url || !code) { setTbFehler('Dafür braucht es die Verbindung zum Server.'); return; }
    setTbLaedt(true);
    try {
      const d = await apiTagebuchListe(url, code, advId);
      setTbDaten({sitzungen: d.sitzungen || [], ich: +d.ich || 0, dm: !!d.dm});
      setTbFehler('');
    } catch (e) { setTbFehler(e.message || 'Das Tagebuch ließ sich nicht laden.'); }
    setTbLaedt(false);
  };
  const tagebuchTun = async (arbeit) => {
    const {url, code} = serverCreds();
    if (!url || !code) return;
    try { await arbeit(url, code); setTbFehler(''); await tagebuchLaden(); }
    catch (e) { setTbFehler(e.message || 'Das ging nicht.'); }
  };
  const tagebuchOeffnen = () => {
    if (tagebuch) { leiste.zeigen('tagebuch'); return; }
    setTagebuch(true);
    tagebuchLaden();
  };
  // Die Zeilen des Logs für die Vorschläge. Sie kommen erst, wenn jemand
  // sie aufklappt — im Hintergrund lädt niemand 300 Zeilen mit.
  const tagebuchLogs = async () => {
    const {url, code, pass} = serverCreds();
    if (!url || !code || tbLogs.length) return;
    try { const d = await apiLoadLogs(url, code, pass, null, {limit: 300}); setTbLogs(d.logs || []); }
    catch (e) { /* ohne Vorschläge geht es auch */ }
  };
  // Eingelesene Bögen. „Neu" bekommt eine frische Kennung, „ersetzen"
  // behält die des vorhandenen — samt seinem Platz im Abenteuer, damit
  // ein aktualisierter Bogen nicht plötzlich woanders steht.
  const boegenEinspielen = (eintraege) => {
    const alt = charsRef.current;
    let liste = [...alt];
    (eintraege || []).forEach((e, i) => {
      const vorhanden = e.wahl === 'ersetzen' ? alt.find(c => c.id === e.vorhandenId) : null;
      const bogen = {
        ...e.bogen,
        id: vorhanden ? vorhanden.id : (Date.now() + i).toString(),
        adventure: vorhanden ? (vorhanden.adventure || advId) : advId,
        archived: false,
      };
      liste = vorhanden ? liste.map(c => c.id === bogen.id ? bogen : c) : [...liste, bogen];
      addLog(bogen.id, bogen.name, 'charakter',
        vorhanden ? 'Bogen aus Textdatei ersetzt' : 'Bogen aus Textdatei eingelesen',
        {datei: e.datei, art: istNsc(bogen) ? 'NSC (' + nscHaltung(bogen) + ')' : 'Held'});
    });
    save(liste);
    return (eintraege || []).length;
  };
  // Ein NSC entsteht immer von Hand: kein Assistent, keine Vorlage —
  // die Spielleitung weiss selbst, was der Wirt kann.
  const openNewNsc = (haltung) => {
    const erste = (klassen[0] || {}).name;
    setEc(alsNsc({...newChar(), adventure: advId, ...(erste ? {charClass: erste} : {})}, haltung));
    setShowCF(true);
  };
  // Der Bearbeitungsmodus des Bogens. Ein Schalter im Kopf statt eines
  // Bearbeiten-Knopfs je Abschnitt: gelesen wird der Bogen fast immer,
  // geändert selten — und dann meistens an mehreren Stellen zugleich.
  // Er schaltet die vier alten Schalter gemeinsam und fällt beim Wechsel
  // des Helden zurück.
  const [bogenModus, setBogenModusRoh] = useState(false);
  const setBogenModus = (an) => {
    setBogenModusRoh(an); setStatsEdit(an); setResEdit(an); setSlotsEdit(an); setSpEdit(an);
  };
  useEffect(() => { setBogenModus(false); }, [sel]);

  // ── Der Charakterassistent ─────────────────────────
  // Er legt an, was aus den Regeln folgt. Das Formular von Hand bleibt
  // daneben stehen — wer seinen Bogen lieber selbst tippt, merkt von
  // alldem nichts.
  const [assistent, setAssistent] = useState(false);
  const assistentFertig = (plan) => {
    const held = {...newChar(), ...plan.neu, id: Date.now().toString(), adventure: advId};
    save([...charsRef.current, held]);
    addLog(held.id, held.name, 'charakter', 'Charakter angelegt (Assistent)', {
      volk: held.race, klasse: held.charClass, hintergrund: held.background,
      trefferpunkte: held.maxHp,
    });
    setAssistent(false);
    selectChar(held.id);
  };

  // ── Der Stufenaufstieg ────────────────────────────
  // Das Fenster rechnet nichts selbst — es zeigt, was `aufstiegPlan`
  // ergibt, und hier wird genau dasselbe geschrieben. Die Vorschau kann
  // deshalb nicht von dem abweichen, was danach im Bogen steht, und die
  // Zeile im Log ist dieselbe Liste noch einmal.
  const [aufstieg, setAufstieg] = useState(null);
  const openAufstieg = () => { if (cur) setAufstieg({...cur}); };
  const aufstiegUebernehmen = (plan) => {
    const c = charsRef.current.find(x => x.id === (aufstieg || {}).id);
    if (!c) { setAufstieg(null); return; }
    save(charsRef.current.map(x => x.id === c.id ? {...x, ...plan.neu} : x));
    // Die Stufe steht schon in der Zeile selbst; darunter das übrige.
    const einzeln = {};
    plan.zeilen.filter(z => z.was !== 'Stufe')
      .forEach(z => { einzeln[z.was] = z.alt + '→' + z.neu; });
    addLog(c.id, c.name, 'charakter',
      'Stufenaufstieg: ' + (+c.level || 1) + ' → ' + plan.neu.level, einzeln);
    setAufstieg(null);
  };

  const saveChar = () => {
    if (!ec.name.trim()) return;
    const exists = charsRef.current.find(c=>c.id===ec.id);
    save(exists ? charsRef.current.map(c=>c.id===ec.id?ec:c) : [...charsRef.current,ec]);
    if (exists) {
      const prev = charsRef.current.find(c=>c.id===ec.id);
      // Verglichen wird, was dieses Formular ändern kann — nicht mehr
      // und nicht weniger. Vorher standen hier TP, Rüstungsklasse und
      // Bewegung, die es gar nicht anfasst: die Zeilen kamen nie.
      const nebenklassen = (c) => ((c && c.multiclasses) || [])
        .map(m => (m.name || '') + ' ' + (m.level || 1)).join(', ');
      const charChanges = prev ? logDiff(prev, ec, [
        ['Name',        (c) => c.name],
        ['Volk',        (c) => c.race],
        ['Hintergrund', (c) => c.background],
        ['Klasse',      (c) => c.charClass],
        ['Stufe',       (c) => c.level],
        ['Nebenklassen',nebenklassen],
        ['Nur Spielleitung', (c) => c.dmOnly ? 'ja' : 'nein'],
        ['NSC',          (c) => istNsc(c) ? nscHaltung(c) : 'nein'],
      ]) : {};
      addLog(ec.id, ec.name, 'charakter', 'Charakter bearbeitet',
        Object.keys(charChanges).length > 0 ? charChanges : {klasse:ec.charClass,stufe:ec.level});
    } else {
      addLog(ec.id, ec.name, 'charakter', 'Charakter erstellt',
        {klasse:ec.charClass, stufe:ec.level, rasse:ec.race});
    }
    selectChar(ec.id); setShowCF(false);
  };
  const deleteChar = () => {
    if (!confirm(cur.name+" wirklich löschen?")) return;
    save(charsRef.current.filter(c=>c.id!==selRef.current)); selectChar(null); setMv("list");
  };
  const addWeapon = () => {
    if (!wf.name.trim()) return;
    const cur2 = charsRef.current.find(c=>c.id===selRef.current);
    if (wfEditId) {
      // Was an der Waffe jetzt anders ist — "bearbeitet" allein war die
      // Zeile nicht wert, die sie kostet.
      const alt = ((cur2 && cur2.weapons) || []).find(w => w.id === wfEditId);
      const anders = logDiff(alt, wf, [
        ['Name',       (w) => w.name],
        ['Schaden',    (w) => w.damage],
        ['Art',        (w) => w.damageType],
        ['Reichweite', (w) => w.range],
        ['Bonus',      (w) => w.attackBonus],
        ['Geübt',      (w) => w.proficient ? 'ja' : 'nein'],
      ]);
      patchCurrent(c=>({weapons:c.weapons.map(w=>w.id===wfEditId?{...wf,id:wfEditId}:w)}));
      addLog(selRef.current, cur2?.name, 'waffen', `Waffe bearbeitet: ${wf.name}`,
        Object.keys(anders).length ? anders : {schaden:wf.damage});
    } else {
      patchCurrent(c=>({weapons:[...c.weapons,{...wf,id:Date.now().toString()}]}));
      addLog(selRef.current, cur2?.name, 'waffen', `Waffe hinzugefügt: ${wf.name}`, {schaden:wf.damage});
    }
    setWf(newWeapon()); setWfEditId(null); setShowWF(false);
  };
  const delWeapon = id => appConfirm("Waffe wirklich löschen?", () => patchCurrent(c=>({weapons:c.weapons.filter(w=>w.id!==id)})));
  const toggleEquipped = id => patchCurrent(c=>({weapons:c.weapons.map(w=>w.id===id?{...w,equipped:!w.equipped}:w)}));
  const addSpell = () => {
    if (!sf.name.trim()) return;
    const curSel = selRef.current;
    const curChars = charsRef.current;
    const altZauber = ((curChars.find(c=>c.id===curSel) || {}).spells || [])
      .find(x => x.id === sfEditId);
    if (sfEditId) {
      save(curChars.map(c=>c.id===curSel?{...c,spells:c.spells.map(s=>s.id===sfEditId?{...sf,id:sfEditId}:s)}:c));
    } else {
      save(curChars.map(c=>c.id===curSel?{...c,spells:[...c.spells,{...sf,id:Date.now().toString()}]}:c));
    }
    const cur2 = charsRef.current.find(c=>c.id===selRef.current);
    if (sfEditId) {
      const anders = logDiff(altZauber, sf, [
        ['Name',        (z) => z.name],
        ['Grad',        (z) => z.level],
        ['Schule',      (z) => z.school],
        ['Zeitaufwand', (z) => z.castingTime],
        ['Reichweite',  (z) => z.range],
        ['Dauer',       (z) => z.duration],
        ['Wirkung',     (z) => (z.wirkung || {}).wuerfel],
        ['Vorbereitet', (z) => z.prepared === false ? 'nein' : 'ja'],
      ]);
      addLog(selRef.current, cur2?.name, 'zauber', `Zauber bearbeitet: ${sf.name}`,
        Object.keys(anders).length ? anders : {grad:sf.level,schule:sf.school});
    }
    else addLog(selRef.current, cur2?.name, 'zauber', `Zauber hinzugefügt: ${sf.name}`, {grad:sf.level,schule:sf.school});
    setSf(newSpell()); setSfEditId(null); setShowSF(false);
  };
  const delSpell = id => appConfirm("Zauber wirklich löschen?", () => {
    const cur2 = charsRef.current.find(c=>c.id===selRef.current);
    const spell = cur2?.spells?.find(s=>s.id===id);
    patchCurrent(c=>({spells:c.spells.filter(s=>s.id!==id)}));
    if (spell) addLog(selRef.current, cur2?.name, 'zauber', `Zauber gelöscht: ${spell.name}`, {grad:spell.level});
  });
  const toggleSpellPrepared = id => patchCurrent(c=>({spells:c.spells.map(s=>s.id===id?{...s,prepared:s.prepared===false?true:false}:s)}));
  const saveFeature = () => {
    if (!ff.name.trim()) return;
    const features = cur.features || [];
    let updated;
    if (ffEditId) {
      updated = features.map(f=>f.id===ffEditId?{...ff,id:ffEditId}:f);
    } else {
      updated = [...features, {...ff, id:Date.now().toString()}];
    }
    const cur2 = charsRef.current.find(c=>c.id===selRef.current);
    patchCurrent(c=>({features:updated}));
    addLog(selRef.current, cur2?.name, 'attribute', ffEditId?`Merkmal bearbeitet: ${ff.name}`:`Merkmal hinzugefügt: ${ff.name}`, {quelle:ff.source||undefined});
    setFf({name:'',source:'',description:'',effects:[],effectsActive:true}); setFfEditId(null); setShowFF(false);
  };
  const delFeature = id => appConfirm("Merkmal wirklich löschen?", () => patchCurrent(c=>({features:(c.features||[]).filter(f=>f.id!==id)})));
  // Ein Kampfstil wirkt nicht immer — ohne Rüstung greift der defensive
  // nicht. Umschalten ohne Umweg über den Bearbeiten-Dialog.
  const toggleFeatureFx = id => patchCurrent(c=>({features:(c.features||[]).map(f=>
    f.id===id ? {...f, effectsActive: f.effectsActive===false} : f)}));
  const addItem = () => {
    if (!itf.name.trim()) return;
    const cur2 = charsRef.current.find(c=>c.id===selRef.current);
    if (itfEditId) {
      // Beim Inventar ist die Menge die Frage: wer hat den letzten Trank
      // genommen? Bisher stand da nur, wie viele es hinterher waren.
      const alt = ((cur2 && cur2.inventory) || []).find(i => i.id === itfEditId);
      const anders = logDiff(alt, itf, [
        ['Name',       (i) => i.name],
        ['Menge',      (i) => i.qty],
        ['Seltenheit', (i) => i.rarity],
        ['Gewicht',    (i) => i.weight],
        ['Im Kampf',   (i) => i.kampf ? 'ja' : 'nein'],
        ['Wirkung',    (i) => (i.wirkung || {}).wuerfel],
      ]);
      patchCurrent(c=>({inventory:(c.inventory||[]).map(i=>i.id===itfEditId?{...itf,id:itfEditId}:i)}));
      addLog(selRef.current, cur2?.name, 'inventar', `Gegenstand bearbeitet: ${itf.name}`,
        Object.keys(anders).length ? anders : {seltenheit:itf.rarity,menge:itf.qty});
    } else {
      patchCurrent(c=>({inventory:[...(c.inventory||[]),{...itf,id:Date.now().toString()}]}));
      addLog(selRef.current, cur2?.name, 'inventar', `Gegenstand hinzugefügt: ${itf.name}`, {seltenheit:itf.rarity,menge:itf.qty});
    }
    setItf(newItem()); setItfEditId(null); setShowIF(false);
  };
  // Einzelne Felder eines Gegenstands aendern, ohne den Bearbeiten-Dialog —
  // gebraucht fuer den Effekt-Schalter in der Detailansicht.
  const updItem = (id, patch) => patchCurrent(c=>({inventory:(c.inventory||[]).map(i=>i.id===id?{...i,...patch}:i)}));
  const delItem = id => appConfirm("Gegenstand wirklich löschen?", () => {
    const cur2 = charsRef.current.find(c=>c.id===selRef.current);
    const item = (cur2?.inventory||[]).find(i=>i.id===id);
    patchCurrent(c=>({inventory:(c.inventory||[]).filter(i=>i.id!==id)}));
    if (item) addLog(selRef.current, cur2?.name, 'inventar', `Gegenstand gelöscht: ${item.name}`, {seltenheit:item.rarity});
  });
  const doTransfer = async (targetId, ids) => {
    const vonId = selRef.current;
    const items = (cur.inventory||[]).filter(i=>ids.has(i.id));
    const target = charsRef.current.find(c=>c.id===targetId);
    if (!items.length || !target) return;
    const creds = serverCreds();
    if (verbunden(creds) && kontoRef.current) {
      // Mit Server: er verschiebt in einem Schritt — aus dem eigenen Bogen
      // in den anderen, auch wenn der jemand anderem gehört. Erst wenn er
      // ja sagt, ändert sich hier etwas; geht es schief, bleibt alles.
      // Stehen für diese Gegenstände noch Schreibvorgänge an, gehen sie
      // vorher hinaus — sonst verschöbe der Server einen alten Stand.
      const offen = () => [...ids].some(id => pendingItems.current[vonId+'__'+id] || pendingItemDel.current.has(vonId+'__'+id));
      for (let i = 0; i < 30 && offen(); i++) await new Promise(r => setTimeout(r, 300));
      if (offen()) { appAlert('Die Gegenstände werden gerade noch gespeichert — versuch es gleich noch einmal.'); return; }
      let d;
      try {
        d = await apiItemUebergeben(creds.url, creds.code, vonId, targetId, [...ids]);
      } catch (e) {
        appAlert('Die Übergabe ging nicht: ' + (e.message || 'unbekannter Fehler') + ' — es ist nichts verschoben worden.');
        return;
      }
      const neu = (d && d.ids) || {};
      const weg = new Set(Object.keys(neu));
      const angekommen = items.filter(i => neu[i.id]).map(i => ({...i, id: neu[i.id]}));
      const naechste = charsRef.current.map(c => {
        if (c.id === vonId) return {...c, inventory:(c.inventory||[]).filter(i=>!weg.has(i.id))};
        if (c.id === targetId) return {...c, inventory:[...(c.inventory||[]), ...angekommen]};
        return c;
      });
      weg.forEach(id => { delete pendingItems.current[vonId+'__'+id]; pendingItemDel.current.delete(vonId+'__'+id); });
      applyChars(naechste);
      spiegleChars(JSON.stringify(naechste));
    } else {
      // Ohne Server (Vorführung, Werkbank, altes Gruppenpasswort): wie bisher.
      const updated = charsRef.current.map(c => {
        if (c.id === vonId) return {...c, inventory:(c.inventory||[]).filter(i=>!ids.has(i.id))};
        if (c.id === targetId) return {...c, inventory:[...(c.inventory||[]),...items.map(i=>({...i,id:Date.now().toString()+Math.random().toString(36).slice(2)}))]};
        return c;
      });
      save(updated, true);
    }
    // Log transfer — only if neither char is DM-only
    if (!cur?.dmOnly && !target?.dmOnly) {
      const itemDetails = items.reduce((acc, i) => {
        const label = i.qty > 1 ? `${i.name} ×${i.qty}` : i.name;
        acc[label] = i.rarity || 'gewöhnlich';
        return acc;
      }, {});
      addLog(sel, cur?.name, 'inventar',
        `${items.length} Gegenstand${items.length!==1?'e':''} an ${target?.name||'?'} übergeben`,
        itemDetails
      );
      addLog(targetId, target?.name, 'inventar',
        `${items.length} Gegenstand${items.length!==1?'e':''} von ${cur?.name||'?'} erhalten`,
        itemDetails
      );
    }
    setTransferSel(new Set());
    setShowTransfer(false);
  };

  // Notes helpers — migrate legacy cur.notes on the fly
  const notesList = (() => {
    const list = cur && cur.notesList || [];
    if (list.length === 0 && cur && cur.notes) return [{id:'legacy',title:'Notizen',content:cur.notes}];
    return list;
  })();
  const saveNote = () => {
    if (!nf.title.trim() && !nf.content.trim()) return;
    const title = nf.title.trim() || 'Notiz';
    const entry = {...nf, title};
    let updated;
    if (nfEditId) {
      updated = notesList.map(n=>n.id===nfEditId?{...entry,id:nfEditId}:n);
    } else {
      updated = [...notesList,{...entry,id:Date.now().toString()}];
    }
    patchCurrent(c=>({notesList:updated,notes:''}));
    setNf({title:'',content:'',tags:[]}); setNfEditId(null); setShowNF(false);
  };
  const delNote = id => {
    appConfirm("Notiz wirklich löschen?", () => {
      const updated = notesList.filter(n=>n.id!==id);
      patchCurrent(c=>({notesList:updated,notes:''}));
    });
  };
  const toggleSkill = key => {
    const profs = cur.skillProfs||[];
    const exp   = cur.expertiseProfs||[];
    const isP   = profs.includes(key);
    const isE   = exp.includes(key);
    // Cycle: none → prof → expertise → none
    if (!isP && !isE) {
      patchCurrent(c=>({skillProfs:[...profs,key]}));
    } else if (isP && !isE) {
      patchCurrent(c=>({expertiseProfs:[...exp,key]}));
    } else {
      patchCurrent(c=>({skillProfs:profs.filter(x=>x!==key),expertiseProfs:exp.filter(x=>x!==key)}));
    }
  };
  const toggleJoAT = () => patchCurrent(c=>({jackOfAllTrades:!c.jackOfAllTrades}));
  const toggleSave = attr => {
    const p = cur.savingThrowProfs||[];
    patchCurrent(c=>({savingThrowProfs:p.includes(attr)?p.filter(x=>x!==attr):[...p,attr]}));
  };

  const slots    = cur && cur.spellSlots || {1:{max:0,used:0},2:{max:0,used:0},3:{max:0,used:0},4:{max:0,used:0},5:{max:0,used:0},6:{max:0,used:0},7:{max:0,used:0},8:{max:0,used:0},9:{max:0,used:0}};
  const updSlots = s => patchCurrent(c=>({spellSlots:s}));
  const togSlot  = (l,i) => { const s=slots[l]; const avail=s.max-s.used; updSlots({...slots,[l]:{...s,used:i<avail?s.max-i:s.max-(i+1)}}); };
  const chgMax   = (l,d) => { const s=slots[l]; const m=Math.max(0,Math.min(9,s.max+d)); updSlots({...slots,[l]:{max:m,used:Math.min(s.used,m)}}); };
  const resetAll = () => { const r={}; for(let i=1;i<=9;i++) r[i]={...slots[i],used:0}; updSlots(r); };

  const sp = cur && cur.sorceryPoints || {max:0, used:0};
  const updSP = s => patchCurrent(c=>({sorceryPoints:s}));
  const togSP = i => { const avail=sp.max-sp.used; updSP({...sp, used: i < avail ? sp.max-i : sp.max-(i+1) }); };
  const spChgMax = d => { const m=Math.max(0,Math.min(20,sp.max+d)); updSP({max:m,used:Math.min(sp.used,m)}); };

  // Local input buffers – prevent focus loss on direct-save inputs
  const [localInputs, setLocalInputs] = useState({});
  const localVal = (key, fallback) => key in localInputs ? localInputs[key] : fallback;
  const setLocal  = (key, val)       => setLocalInputs(prev => ({...prev, [key]: val}));
  const clearLocal= (key)            => setLocalInputs(prev => { const n={...prev}; delete n[key]; return n; });

  const resources = cur && cur.resources || [];
  const updResources = r => patchCurrent(c=>({resources:r}));

  // ── Inspiration ──────────────────────────────────────────────────
  // Anders als die frei angelegten Ressourcen hat sie jeder Held, deshalb
  // steht sie fest im Bogen. Aeltere Charaktere haben die Felder noch nicht,
  // daher die Ersatzwerte. Sie wird beim Rasten ausdruecklich nicht
  // zurueckgesetzt — sie bleibt, bis man sie einsetzt.
  const inspMax = Math.max(1, Math.min(10, +(cur && cur.inspirationMax) || 1));
  const insp    = Math.max(0, Math.min(inspMax, +(cur && cur.inspiration) || 0));
  const setInsp = (n) => {
    const v = Math.max(0, Math.min(inspMax, n));
    if (v === insp) return;
    patchCurrent(() => ({inspiration: v}));
    addLog(selRef.current, cur && cur.name, 'charakter',
      v > insp ? 'Inspiration erhalten' : 'Inspiration eingesetzt',
      {stand: v + '/' + inspMax});
  };
  const setInspMax = (n) => {
    const m = Math.max(1, Math.min(10, n));
    patchCurrent(c => ({inspirationMax: m, inspiration: Math.min(+c.inspiration || 0, m)}));
  };
  const patchChar = patch => patchCurrent(c=>({...patch}));
  const addResource = () => updResources([...resources,{id:Date.now().toString(),name:"Neue Ressource",max:3,used:0,color:"#c9a84c",restType:"lang"}]);

  // ── Ausruestungsplaetze ─────────────────────────────────────────
  const gearWornList = gearWorn(cur);
  const nhGesperrt   = nebenhandGesperrt(cur);
  // Legt einen Gegenstand oder eine Waffe in einen Platz — oder raeumt ihn
  // mit obj=null. Alles in einem Zug, damit die Regeln nicht in einem
  // Zwischenzustand verletzt sind: dasselbe Stueck liegt nie in zwei
  // Plaetzen, und ein Zweihaender raeumt die Nebenhand.
  const setGearSlot = (slotKey, k, id) => patchCurrent(c => {
    const gear = {...(c.gear||{})};
    if (!id) delete gear[slotKey];
    else {
      Object.keys(gear).forEach(s => { const g=gear[s]; if (g && g.k===k && g.id===id) delete gear[s]; });
      gear[slotKey] = {k, id};
    }
    if (slotKey === 'haupthand') {
      const w = id && k==='w' ? (c.weapons||[]).find(x=>x.id===id) : null;
      if (isZweihand(w)) delete gear.nebenhand;
    }
    // equipped der Waffen aus den Haenden ableiten: die Waffenkarten im
    // Aktionen-Reiter lesen dieses Kennzeichen und sollen dasselbe sagen.
    const inHand = new Set(Object.values(gear).filter(g=>g.k==='w').map(g=>g.id));
    const weapons = (c.weapons||[]).map(w => !!w.equipped === inHand.has(w.id) ? w : {...w, equipped: inHand.has(w.id)});
    return {gear, weapons};
  });

  // Legt ein Stueck aus einer Vorlage an und steckt es sofort in seinen
  // Platz. Ohne das waeren es fuer ein Kettenhemd sechs Schritte: Gegenstand
  // anlegen, benennen, Platz waehlen, Art waehlen, speichern, anlegen.
  const gearAusVorlage = (slotKey, tpl) => patchCurrent(c => {
    const id = 'tpl_' + Date.now().toString(36) + Math.random().toString(36).slice(2,5);
    const item = {...newItem(), id, name: tpl.name, gearKind: tpl.art,
      armorType: tpl.armorType, baseAC: tpl.baseAC, icon: tpl.icon || '🛡️'};
    return {inventory: [...(c.inventory||[]), item], gear: {...(c.gear||{}), [slotKey]: {k:'i', id}}};
  });

  // Nur echte Ruestung zaehlt als Grundwert: ein Stueck ohne Ruestungsart
  // oder ohne Basiswert im Ruestungsplatz wuerde sonst die 10 der
  // unbewaffneten RK durch 0 ersetzen.
  const gearArmor = (() => {
    const r = cur && cur.gearMigrated ? gearAt(cur,'ruestung') : null;
    return (r && r.armorType && r.armorType!=='shield' && +r.baseAC > 0) ? r : null;
  })();
  const gearShield = (() => {
    if (!cur || !cur.gearMigrated || nhGesperrt) return null;
    const nh = gearAt(cur,'nebenhand');
    return (nh && nh.armorType === 'shield') ? nh : null;
  })();
  const computedAC = (() => {
    if (!cur) return null;
    const dex = mod(effCur.dex);
    // Seit die Talent-Boni Merkmale sind, kommen sie ueber fx('ac') herein.
    // Bis ein Held dort angekommen ist, zaehlt weiter die alte Liste.
    const activeAbBonuses = (cur.gearMigrated||0) >= 3 ? 0
      : (cur.acBonuses||[]).filter(b=>b.active).reduce((s,b)=>s+(+b.bonus||0), 0);
    if (cur.gearMigrated) {
      const itemBonuses = gearWornList.reduce((s,{obj})=>s+(+obj.acBonus||0), 0);
      const shBonus = gearShield ? (+gearShield.baseAC || 2) : 0;
      if (!gearArmor) {
        if (shBonus===0 && activeAbBonuses===0 && itemBonuses===0 && !fxOn('ac')) return null;
        return fx('ac', 10 + dex + shBonus + activeAbBonuses + itemBonuses);
      }
      const t = gearArmor.armorType;
      const basis = +gearArmor.baseAC || 0;
      const ac = t==='heavy' ? basis : t==='medium' ? basis + Math.min(2, dex) : basis + dex;
      return fx('ac', ac + shBonus + activeAbBonuses + itemBonuses);
    }
    // Vor der Umstellung unveraendert aus der alten Ausruestungsliste. Der
    // Zweig lebt nur noch fuer die Augenblicke zwischen Laden und
    // Umstellung — die Oberflaeche dazu ist weg, die Daten sind es nicht.
    const equipment = cur.equipment || [];
    const equippedArmors  = equipment.filter(e=>e.equipped && e.type!=="shield" && e.type!=="other");
    const equippedShields = equipment.filter(e=>e.equipped && e.type==="shield");
    const itemBonuses = equipment.filter(e=>e.equipped && (e.acBonus||0)!==0).reduce((s,e)=>s+(+e.acBonus||0), 0);
    if (equippedArmors.length === 0) {
      // Ohne Rüstung nur rechnen, wenn ueberhaupt etwas beitraegt — ein
      // RK-Effekt zaehlt dabei mit.
      const shBonus = equippedShields.reduce((s,sh)=>s+(sh.baseAC||2), 0);
      if (shBonus===0 && activeAbBonuses===0 && itemBonuses===0 && !fxOn('ac')) return null;
      return fx('ac', 10 + dex + shBonus + activeAbBonuses + itemBonuses);
    }
    const a = equippedArmors[0];
    let ac = a.type==="heavy" ? a.baseAC
           : a.type==="medium" ? a.baseAC + Math.min(2, dex)
           : a.baseAC + dex; // light or other
    ac += equippedShields.reduce((s,sh)=>s+(sh.baseAC||2), 0);
    ac += activeAbBonuses + itemBonuses;
    return fx('ac', ac);
  })();
  const displayAC = computedAC !== null ? computedAC : (cur ? cur.ac : 10);

    const languages  = cur && cur.languages  || [];
  const toolProfs  = cur && cur.toolProfs  || [];
  const weaponProfs = cur && cur.weaponProfs || [];
  const addLanguage  = (val) => { if(!val.trim()) return; patchCurrent(c=>({languages:[...(c.languages||[]),val.trim()]})); };
  const delLanguage  = (i)   => patchCurrent(c=>({languages:(c.languages||[]).filter((_,j)=>j!==i)}));
  const addToolProf  = (val) => { if(!val.trim()) return; patchCurrent(c=>({toolProfs:[...(c.toolProfs||[]),val.trim()]})); };
  const delToolProf  = (i)   => patchCurrent(c=>({toolProfs:(c.toolProfs||[]).filter((_,j)=>j!==i)}));
  const addWeaponProf = (val) => { if(!val.trim()) return; patchCurrent(c=>({weaponProfs:[...(c.weaponProfs||[]),val.trim()]})); };
  const delWeaponProf = (i)   => patchCurrent(c=>({weaponProfs:(c.weaponProfs||[]).filter((_,j)=>j!==i)}));
  const armorProfs  = cur && cur.armorProfs  || [];
  const addArmorProf  = (val) => { if(!val.trim()) return; patchCurrent(c=>({armorProfs:[...(c.armorProfs||[]),val.trim()]})); };
  const delArmorProf  = (i)   => patchCurrent(c=>({armorProfs:(c.armorProfs||[]).filter((_,j)=>j!==i)}));
  const delResource = id => appConfirm("Ressource wirklich löschen?", () => updResources(resources.filter(r=>r.id!==id)));
  const updResource = (id,patch) => updResources(resources.map(r=>r.id===id?{...r,...patch}:r));
  const togResourcePip = (id,i) => {
    const r = resources.find(x=>x.id===id);
    const avail = r.max - r.used;
    updResource(id, {used: i < avail ? r.max-i : r.max-(i+1) });
  };

  // ── Benutzen ──
  // Ein Knopf statt dreier Handgriffe: was der Zauber, der Trank, das
  // Merkmal kostet, geht vom Bogen ab, und das Log hält fest, was
  // benutzt wurde. Gerechnet wird am frischen Stand (charsRef), nicht an
  // dem, der beim letzten Zeichnen galt.
  const benutzt = (rechnung, tab) => {
    const c = charsRef.current.find(x => x.id === selRef.current);
    if (!c) return null;
    const res = rechnung(c);
    if (!res || res.fehler) { appAlert((res && res.fehler) || 'Das ging nicht.'); return null; }
    patchCurrent(() => res.patch);
    addLog(c.id, c.name, tab, res.text, res.details);
    setBenutztHinweis({text: res.text, t: Date.now()});
    return res;
  };
  const zauberBenutzen = (spellId) => {
    const z = ((cur && cur.spells) || []).find(s => s.id === spellId);
    if (!z) return;
    if (!(+z.level)) benutzt(c => zauberWirken(c, z), 'zauber');
    else setWirkenDlg(spellId);
  };
  const gegenstandEinsetzen = (itemId) => {
    const res = benutzt(c => gegenstandBenutzen(c, itemId), 'inventar');
    // Die Ansicht haelt eine Kopie — sie soll die neue Zahl zeigen.
    if (res && itemViewer && itemViewer.id === itemId) {
      const neu = (res.patch.inventory || []).find(i => i.id === itemId);
      if (neu) setItemViewer(neu);
    }
  };
  const merkmalNutzen   = (featId) => benutzt(c => merkmalEinsetzen(c, featId), 'attribute');
  const ressourceNutzen = (resId)  => benutzt(c => ressourceEinsetzen(c, resId), 'attribute');

  // Die Vorlagen lagen bis hierher in einer data.json von 448 KB, die beim
  // Oeffnen jeder Vorlagenauswahl komplett geladen wurde — wer eine Waffe
  // suchte (3 KB), holte sich alle 484 Zauber (409 KB) mit. Jetzt liegt jede
  // Art in einer eigenen Datei und wird einzeln und nur einmal geladen.
  const TPL_QUELLEN = {
    spell:     ['spells',     'data-spells.json'],
    weapon:    ['weapons',    'data-weapons.json'],
    wildshape: ['wildshapes', 'data-wildshapes.json'],
  };
  const ladeVorlagen = async (type) => {
    const eintrag = TPL_QUELLEN[type];
    if (!eintrag) return true;
    const [key, datei] = eintrag;
    if (tplData && tplData[key]) return true;      // schon geladen
    try {
      // Mit der Nummer der Auslieferung, wie Patchnotes und Merkmale.
      const s = document.querySelector('script[src*="app.js"]');
      const v = s ? ((s.getAttribute('src') || '').split('?')[1] || '') : '';
      const r = await fetch(datei + (v ? '?' + v : ''));
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      setTplData(prev => ({...(prev || {}), [key]: d[key] || []}));
      return true;
    } catch (e) {
      appAlert(datei + ' konnte nicht geladen werden. Liegt die Datei im selben Ordner wie index.html?');
      return false;
    }
  };
  const openTpl = async (type) => {
    setTplSearch(''); setTplFilter('all'); setWsFilter({cr:'all',tag:'all'}); setWsExpand(null); setTplClassFilter([]); setTplDmgFilter([]);
    if (!(await ladeVorlagen(type))) return;
    setShowTpl(type);
  };
  // Lieblingstiere brauchen die Tierdaten auch dann, wenn die Vorlagenauswahl
  // nie geoeffnet wurde. Vorher kamen sie mit der gemeinsamen data.json
  // zufaellig mit — jetzt werden sie gezielt nachgeladen.
  useEffect(() => {
    if (!cur || !(cur.wsFavorites || []).length) return;
    if (tplData && tplData.wildshapes) return;
    ladeVorlagen('wildshape');
  }, [sel, (cur && (cur.wsFavorites || []).length) || 0, !!(tplData && tplData.wildshapes)]);
  const pickSpell = s => {
    setSf({...newSpell(), name:s.name, level:s.level, school:s.school, castingTime:s.castingTime, range:s.range, duration:s.duration, components:s.components||'V, S', description:s.description, classes:s.classes||[], damageTags:s.damageTags||[]});
    setShowTpl(null); setShowSF(true);
  };
  const pickWeapon = w => {
    // Bibliothekseintraege koennen ein Bild mitbringen — das uebernehmen wir.
    setWf({...newWeapon(), name:w.name, damage:w.damage, damageType:w.damageType, range:w.range||"1,5m", description:w.description||"", properties:w.properties||[], imageData:w.imageData||""}); setWfEditId(null);
    setShowTpl(null); setShowWF(true);
  };
  const goChar = id => { selectChar(id); setTab("stats"); setMv("sheet"); setTransferMode(false); setTransferSel(new Set()); };
  const archiveChar   = () => {
    patchCurrent(c=>({archived:true}));
    selectChar(null); setMv("list");
  };
  const unarchiveChar = id => save(charsRef.current.map(c=>c.id===id?{...c,archived:false}:c));

  // ── AdventureLog component (extracted to avoid hooks-in-IIFE error) ─────
  // ── Das Konto ───────────────────────────────────────────────────
  // Anmeldung, DM-Modus, Neu laden, Abmelden. Wie die Werkzeuge steht
  // die Reihe am breiten Schirm in der Seitenleiste und am schmalen auf
  // der Heldenliste — und wie die Werkzeuge ist sie deshalb nur einmal
  // gebaut. Als Abschrift liefen die beiden schon auseinander.
  const kontoLeiste = (stil) => (
    <div className="sync-actions" style={stil}>
      {konto ? (
        <button className="btn-konto" onClick={kontoOeffnen}
          title={'Angemeldet als ' + konto.name
                 + (rolleIn(konto, svCode) ? ' · ' + rolleIn(konto, svCode) : '')
                 + ' — Passwort ändern, und was über dich gespeichert ist'}>
          <span className="btn-konto-name">👤 {konto.name}</span>
          {konto.ist_admin && <i className="btn-konto-rolle">Verwaltung</i>}
          {!konto.ist_admin && isDmMode && <i className="btn-konto-rolle">Spielleitung</i>}
        </button>
      ) : <span className="btn-konto leer">Ohne Konto verbunden</span>}
      {/* Wer als Spielleitung angemeldet ist, kommt ohne zweites
          Passwort hinein — die Rolle steht am Konto. */}
      {konto && leitetAbenteuer(konto, advDms, svCode, advId) && !isDmMode && (
        <button className="btn-sync dm" title="In den DM-Modus wechseln"
          onClick={dmMitKonto}>🔮 DM</button>
      )}
      {isDmMode && (
        <button className="btn-sync dm active" title="DM-Modus verlassen"
          onClick={doDmLogout}>🔮 aus</button>
      )}
      <button className="btn-sync schmal" title="Daten neu vom Server laden"
        aria-label="Neu laden" onClick={()=>doSyncLoad(svUrl,svCode,svPass)}>↺</button>
      <button className="btn-sync schmal" title="Abmelden"
        aria-label="Abmelden" onClick={signOut}>⎋</button>
    </div>
  );

  // ── Die Werkzeuge ───────────────────────────────────────────────
  // Dieselbe Leiste steht an zwei Stellen: in der Seitenleiste am
  // breiten Schirm und auf der Heldenliste am Telefon. Sie wird
  // deshalb einmal gebaut und zweimal gezeigt — als Abschrift hinkte
  // die schmale Fassung zuletzt acht Knoepfe hinterher (Boegen,
  // Tagebuch, Planer, Rast, Post, Laden, Beute, Probe).
  const werkzeuge = (stil) => (
            <div className="sidebar-tools" style={stil}>
              <button className="btn-tool lz-violett" onClick={()=>{ if (showDB) { leiste.zeigen('datenbank'); return; } setShowDB(true);setDbForm(null);setDbFormId(null);}}>📚 Datenbank</button>
              <button className="btn-tool lz-gruen" onClick={()=>{ if (austausch) { leiste.zeigen('boegen'); return; } setAustausch(true); }}>📥 Bögen</button>
              <button className="btn-tool lz-petrol" onClick={tagebuchOeffnen}>📔 Tagebuch</button>
              <button className="btn-tool lz-braun" onClick={()=>{
                // Schon offen, nur in der Leiste: zurückholen, mit der
                // Suche, die darin steht.
                if (showAdventLog) { leiste.zeigen('abenteuerlog'); return; }
                setAdventSearch(''); setAdventTabFilter([]);
                setShowAdventLog(true);
                const {url, code, pass} = serverCreds();
                // Dasselbe hier: pass ist seit Stufe 7 immer leer.
                if(url&&code) apiLoadLogs(url,code,pass,null,500).then(d=>setAdventEntries(d.logs||[])).catch(()=>{});
              }}>📖 Abenteuerlog</button>
              {/* Der Abenteuerplaner ist eine eigene Seite, im eigenen
                  Tab: er braucht die ganze Fläche. Dieselbe Anmeldung,
                  das Abenteuer geht in der Adresse mit. */}
              {svCode && advId && (
                <a className="btn-tool lz-oliv" href={'planer/?adv=' + encodeURIComponent(advId)}
                  target="_blank" rel="noopener" title="Karten, Orte und Reisen dieses Abenteuers">🗺 Planer</a>
              )}
              {/* Die Rast: die Spielleitung sagt an, alle anderen sehen
                  sie, solange eine läuft. */}
              {svCode && advId && (isDmMode || rast) && (
                <button className={'btn-tool lz-blau' + (rast ? ' post-neu' : '') + (rast && neuDa.rast ? ' blinkt' : '')}
                  onClick={()=> { gesehen('rast'); rast ? (setRastOffen(true), leiste.zeigen('rast')) : setRastAnsage(true); }}
                  title={rast ? 'Die laufende Rast' : 'Kurze oder lange Rast ansagen'}>
                  ☾ {rast ? (rast.art === 'kurz' ? 'Kurze Rast' : 'Lange Rast')
                           + (isDmMode ? ' · ' + (rast.antworten || []).length + '/' + (rast.fuer || []).length : '')
                         : 'Rast'}
                </button>
              )}
              {/* Post: jeder schreibt jedem, in Unterhaltungen wie in
                  einem Messenger (2l-post.jsx). */}
              {svCode && konto && advId && (
                <button className={'btn-tool lz-weinrot' + (postUngelesen ? ' post-neu blinkt' : '')}
                  onClick={()=>{ setPostOffen(true); leiste.zeigen('post'); }}
                  title="Zettel an die Spielleitung oder an einzelne Helden — die anderen sehen sie nicht">
                  ✉ Post{postUngelesen ? ' · ' + postUngelesen : ''}
                </button>
              )}
              {/* Der Laden steht da, sobald die Spielleitung eine Auslage
                  hingelegt hat — vorher sieht ihn nur sie. */}
              {(laden || isDmMode) && (
                <button className={'btn-tool lz-kupfer' + (laden && neuDa.laden ? ' blinkt' : '')}
                  onClick={()=>{ gesehen('laden'); setLadenOffen(true); leiste.zeigen('laden'); }}
                  title="Kaufen und verkaufen">🏪 {buchAn ? <Passend className="lz-wort" min={10}>{(laden && laden.name) || 'Laden'}</Passend>
                    : (laden && laden.name) || 'Laden'}</button>
              )}
              {/* Liegt ein Fund, sieht ihn jeder — sonst legt nur die
                  Spielleitung einen hin. */}
              {beute ? (
                <button className={'btn-tool lz-gold beute-knopf' + ((neuDa.beute || (!isDmMode && (beute.stuecke || []).some(s => !s.an))) ? ' blinkt' : '')}
                  onClick={()=>{ gesehen('beute'); setBeuteOffen(true); leiste.zeigen('beute'); }}>
                  💰 Beute<span>{(beute.stuecke || []).filter(s => !s.an).length || ''}</span>
                </button>
              ) : isDmMode ? (
                <button className="btn-tool lz-gold" onClick={()=>setBeuteAnlegen(true)}
                  title="Was die Gruppe gefunden hat">💰 Beute</button>
              ) : null}
              {/* Eine Probe geht auch ohne Kampf — die meisten sogar. */}
              {isDmMode && (
                <button className="btn-tool lz-petrol" onClick={()=>setProbeAnsagen(true)}
                  title="Alle würfeln auf dieselbe Fertigkeit">🎲 Probe</button>
              )}
              {isDmMode && (
                <button className="btn-tool lz-rot" onClick={()=>{ setShowKampf(true); leiste.zeigen('kampf'); }}>
                  ⚔ Kampf{!kampf || !kampf.aktiv ? ''
                    : kampf.phase === 'vorbereitung' ? ' · Vorbereitung' : ' · Runde ' + kampf.runde}
                </button>
              )}
              {isDmMode && (
                <button className={"btn-tool lz-blau"+(showChronik?" an":"")+(chronikFaellig > 0 && !showChronik ? " blinkt" : "")} onClick={chronikUmschalten}>
                  🕰 Chronik{chronikFaellig > 0 ? ' · ' + chronikFaellig + ' fällig' : ''}
                </button>
              )}
              {/* Fuer alle, die nicht leiten: der Kampf zum Zusehen. Er
                  steht nur da, wenn gerade einer laeuft und das Abenteuer
                  ihn zeigt. */}
              {!isDmMode && kampfSichtDaten && (
                <button className={'btn-tool lz-rot' + (ankDran || neuDa.kampf ? ' blinkt' : '')}
                  onClick={()=>{ gesehen('kampf'); setShowKampfSicht(true); leiste.zeigen('kampfsicht'); }}>
                  ⚔ Kampf · Runde {kampfSichtDaten.runde || 1}
                </button>
              )}
              <button className={"btn-tool lz-violett"+(showAutomat?" an":"")}
                onClick={()=>{ if (showAutomat && leiste.versteckt.taverne) leiste.zeigen('taverne'); else setShowAutomat(o=>!o); }}>🎰 Taverne</button>
            </div>
  );

  const CharList = () => {
    const active   = advChars.filter(c=>!c.archived && !istNsc(c) && (c.dmOnly !== true || isDmMode));
    const archived = advChars.filter(c=> c.archived && (c.dmOnly !== true || isDmMode));
    const nscs     = advChars.filter(c=>!c.archived && istNsc(c));
    const q = charSearch.toLowerCase();
    const filterSearch = list => q ? list.filter(c=>(c.name||'').toLowerCase().includes(q) || (c.charClass||'').toLowerCase().includes(q) || (c.race||'').toLowerCase().includes(q)) : list;
    const list = filterSearch(listeArt === 'nsc' ? nscs : listeArt === 'archiv' ? archived : active);
    return (
      <>
        {/* Aktiv, Archiv — und fuer die Spielleitung die NSC */}
        <div style={{display:"flex",gap:4,padding:"4px 8px 0",marginBottom:8}}>
          {[['aktiv','⚔ Aktiv',active.length,true],
            ['archiv','📦 Archiv',archived.length,true],
            ['nsc','🎭 NSC',nscs.length,isDmMode]].filter(x=>x[3]).map(([k,wort,zahl],i,alle)=>(
            <button key={k}
              onClick={()=>setListeArt(k)}
              style={{flex:1,padding:"9px 0",minHeight:36,fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,letterSpacing:"0.08em",textTransform:"uppercase",
                background:listeArt===k?"var(--bg-panel)":"none",border:"1px solid",
                borderColor:listeArt===k?(k==='nsc'?"#c060a0":"var(--gold-dim)"):"var(--border)",
                color:listeArt===k?(k==='nsc'?tinte("#c060a0"):"var(--gold)"):"var(--text-muted)",
                borderRadius:i===0?"3px 0 0 3px":i===alle.length-1?"0 3px 3px 0":0,
                cursor:"pointer",marginLeft:i===0?0:-1}}>
              {wort} {zahl>0 && <span style={{opacity:window.HB_BUCH?1:0.7}}>({zahl})</span>}
            </button>
          ))}
        </div>
        {listeArt === 'nsc' && (
          <div style={{display:"flex",gap:4,padding:"0 8px 8px"}}>
            {NSC_HALTUNGEN.map(h => (
              <button key={h.k} onClick={()=>openNewNsc(h.k)}
                style={{flex:1,padding:"7px 0",fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,letterSpacing:"0.06em",textTransform:"uppercase",
                  background:"none",border:"1px dashed "+h.farbe+"66",borderRadius:3,color:tinte(h.farbe),cursor:"pointer"}}
                title={'Einen NSC von Hand anlegen — ' + h.wort + ' gegenüber der Gruppe'}>
                + {h.zeichen} {h.wort}
              </button>
            ))}
          </div>
        )}

        {list.length === 0 && (
          <div style={{padding:"40px 20px",textAlign:"center",color:"var(--text-muted)"}}>
            <div style={{fontSize:36,marginBottom:12,opacity:0.3}}>{listeArt==='archiv'?"📦":listeArt==='nsc'?"🎭":"⚔"}</div>
            <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:14}}>
              {listeArt==='archiv' ? "Archiv ist leer" : listeArt==='nsc' ? "Noch kein NSC" : "Noch keine Helden"}
            </div>
            <div style={{fontSize:12,marginTop:6,opacity:window.HB_BUCH?1:0.6}}>
              {listeArt==='archiv' ? "Archivierte Charaktere erscheinen hier"
                : listeArt==='nsc' ? "Wirte, Begleiter, Widersacher — alles von Hand eingetragen"
                : "Erstelle deinen ersten Charakter"}
            </div>
          </div>
        )}

        {list.map(c => (
          <div key={c.id}
            className={"char-item"+(sel===c.id?" active":"")}
            onClick={()=>goChar(c.id)}
            style={{cursor:"pointer",opacity:showArchive?0.8:1,
              borderStyle:showArchive?"dashed":c.dmOnly?"dashed":"solid",
              borderColor:c.dmOnly?(sel===c.id?(istNsc(c)?nscArt(c).farbe:'#c060a0'):'#c060a040'):undefined,
              display:"flex",alignItems:"center",gap:6,paddingRight:8}}>
            <div style={{flex:1,minWidth:0}}>
              <div className="char-item-name" style={{display:"flex",alignItems:"center",gap:6}}>
                {showArchive && <span style={{fontSize:10,opacity:0.5}}>📦</span>}
                {istNsc(c)
                  ? <span title={'NSC — ' + nscArt(c).wort + ' gegenüber der Gruppe'} style={{fontSize:10,color:tinte(nscArt(c).farbe)}}>{nscArt(c).zeichen}</span>
                  : c.dmOnly && <span title="Nur Spielleitung" style={{fontSize:10,color:'var(--f-c060a0, #c060a0)'}}>🔮</span>}
                {/* Der eigene Bogen. Nur, wenn ueberhaupt jemandem etwas
                    gehoert — sonst waere es eine Marke ohne Gegenteil. */}
                {konto && besitzer[c.id] === konto.id && (
                  <span className="char-eigen" title="Dein Held">👤</span>
                )}
                {c.name}
              </div>
              <div className="char-item-sub">{c.race} · {c.charClass}{(c.multiclasses||[]).length>0 ? ' / '+(c.multiclasses.map(m=>m.charClass).join(' / ')) : ''}</div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
              <div style={{background:"var(--bg-void)",border:"1px solid var(--border)",borderRadius:3,padding:"1px 6px",fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:"var(--gold-dim)",whiteSpace:"nowrap"}}>Lv {(c.level||1)+(c.multiclasses||[]).reduce((s,m)=>s+(m.level||0),0)}</div>
              {showArchive && (
                <button
                  onClick={e=>{e.stopPropagation();unarchiveChar(c.id);}}
                  style={{padding:"3px 7px",fontSize:10,fontFamily:"'Roboto Condensed',sans-serif",
                    background:"none",border:"1px solid var(--gold-dim)",borderRadius:3,
                    color:"var(--gold-dim)",cursor:"pointer",whiteSpace:"nowrap"}}
                  title="Charakter reaktivieren">
                  ↩ aktiv
                </button>
              )}
            </div>
          </div>
        ))}
      </>
    );
  };

  // ── Das Wahlblatt im Buch ───────────────────────────────────────
  // Was im dunklen Gewand die Seitenleiste trägt — Helden, Archiv, NSC,
  // neuer Held, Abenteuer —, steht im Buch hinter dem Namen des Helden.
  // schliessen ist null, wenn das Blatt ohne Held offen auf der Seite steht.
  const buchWahl = (schliessen) => (
    <div className="buch-wahl">
      <div className="buch-wahl-spalte">
        <div className="buch-wahl-kopf">Helden</div>
        <input className="form-input buch-wahl-suche" placeholder="🔍 Held suchen..."
          value={charSearch} onChange={e=>setCharSearch(e.target.value)} />
        <div className="buch-wahl-liste" onClick={e => {
          if (schliessen && e.target.closest && e.target.closest('.char-item')) schliessen(); }}>
          <CharList />
        </div>
        <button className="btn-new" onClick={()=>{ if (schliessen) schliessen(); openAssistent(); }}>✦ Neuer Charakter</button>
      </div>
      {abenteuer.length > 0 && (
        <div className="buch-wahl-spalte">
          <div className="buch-wahl-kopf">Abenteuer</div>
          {abenteuer.map(a => {
            const n = chars.filter(c => (c.adventure||abenteuer[0].id) === a.id && !c.archived).length;
            return (
              <button key={a.id} className={"adv-menu-eintrag"+(a.id===advId?" aktiv":"")}
                onClick={()=>{ if (a.id !== advId) advWechseln(a.id); }}>
                <span className="adv-menu-name">{a.name}</span>
                <span className="adv-menu-zahl">{n}</span>
              </button>
            );
          })}
          {(isDmMode || (konto && konto.ist_admin)) && (
            <button className="adv-menu-verwalten"
              onClick={()=>{ if (schliessen) schliessen();
                const a = abenteuer.find(x=>x.id===advId);
                if (a) setAdvEinstellung({...a}); }}>⚙ Einstellungen · {advName}</button>
          )}
          <button className="adv-menu-verwalten"
            onClick={()=>{ if (schliessen) schliessen(); setShowAdvVerwaltung(true); }}>⚙ Abenteuer verwalten</button>
        </div>
      )}
    </div>
  );

  // Was in der Seitenleiste unter den Helden steht — Werkzeuge, Konto,
  // Stand des Abgleichs —, hängt im Buch rechts unten am Rand, unter den
  // Lesezeichen.
  const buchWerkzeuge = () => (
    <div className="buch-werkzeuge">
      {werkzeuge()}
      {svCode && (offeneAenderungen > 0 || syncStatus === "busy" || syncStatus === "err") && (
        <div className="sync-line">
          <div className={"sync-dot "+(offeneAenderungen>0?"err":syncStatus==="busy"?"busy":"err")}/>
          <span className={"sync-line-msg"+(offeneAenderungen>0?" offen":"")}>
            {offeneAenderungen>0 ? offeneAenderungen+" nicht gesichert" : (syncMsg||"…")}
          </span>
        </div>
      )}
      {svCode ? kontoLeiste() : (
        <button className="btn-sync" onClick={()=>{setSetupErr('');
          setSetupForm(f=>({...f, pass:''})); setShowSetup(true);}}>👤 Anmelden</button>
      )}
      <button className="app-version" onClick={()=>{ setPatchnotesOffen(true); leiste.zeigen('patchnotes'); }}
        title="Was sich geändert hat">Heldenbuch {HB_VERSION}</button>
    </div>
  );

  // Wird bei jedem Rendern neu gebaut — genau wie zuvor die
  // Closure-Variablen von Sheet.
  const sheetCtx = {
    addArmorProf, addLanguage, addLog, addResource, addToolProf,
    addWeaponProf, appAlert, appConfirm, archiveChar, armorProfs, cc,
    charMenuOpen, chars, chgMax, collapsedLevels, computedAC, cur,
    delArmorProf, deleteChar, delFeature, delItem, delLanguage, delNote,
    delResource, delSpell, delToolProf, delWeaponProf, displayAC,
    effCur, exFeature, exItem, exNote, exSpell, fx, fxOn, fxTitle,
    gearArmor, gearAusVorlage, gearPick, gearSetList, gearShield,
    gearWornList, initTotal, insp, inspMax, invRarity, invTagFilter,
    isDmMode, itemFx, klassen, languages, nhGesperrt, notesList, noteTagFilter,
    darfBearbeiten, bogenModus, setBogenModus,
    openAssistent, openAufstieg, openEdit, openNew, openTpl, openUnprepared, patchChar, patchCurrent, resEdit,
    traglastAn: !!(advObj && advObj.traglast),
    resetAll, resources, save, sel, selectChar, setCharMenuOpen,
    setCollapsedLevels, setExFeature,
    setExNote, setExSpell, setFf, setFfEditId, setGearPick, setGearSlot,
    setImgViewer, setPdfLeser, setInsp, setInspMax, setInvRarity, setInvTagFilter,
    setItemViewer, setItf, setItfEditId, setNf, setNfEditId,
    setNoteTagFilter, setOpenUnprepared, setResEdit, setSf, setSfEditId,
    setShowFF, setShowIF, setShowNF, setShowSF, setShowTransfer,
    setShowWF, setSlotsEdit, setSpEdit, setSpellTagFilter, setStatsEdit,
    setDefs,
    textOffen, setTextOffen,
    setTab, setTransferMode, setTransferSel, setWeaponViewer, setWf,
    setWfEditId, setWsExpand, slots, slotsEdit, sp, spChgMax, spEdit,
    spellTagFilter, statsEdit, switchList, tab, tpOffen,
    toggleEquipped, toggleFeatureFx, toggleJoAT, toggleSave,
    toggleSkill, toggleSpellPrepared, toggleWsFav, togResourcePip,
    togSlot, togSP, toolProfs, tplData, transferMode, transferSel,
    unarchiveChar, updResource, updSP, weaponProfs, weaponStats,
    wsExpand,
    zauberBenutzen, gegenstandEinsetzen, merkmalNutzen, ressourceNutzen,
    buchAn: buchBreit, buchHoch, buchWahl, buchWerkzeuge, advName
  };

  // Die Ansage der Spieler: im Vollbild des Kampfes rechts im Fenster,
  // sonst als Dialog darueber. Dieselbe Ansage, zwei Orte.
  const ansageImVollbild = ksVoll && showKampfSicht && !isDmMode;
  // Im Vollbild steht sie immer offen — fuer den eigenen Helden, der
  // gerade dran ist oder als erster im Kampf steht (ansageHeldId).
  const ansageFensterBau = (eingebettet, fuer) => (
        <AnsageFenster key={fuer + ':' + ((ansageEntwurf && ansageEntwurf.id) || 'neu' + ansageNeu)}
          eingebettet={eingebettet}
          held={chars.find(c => c.id === fuer)} kampf={kampfSichtDaten}
          helden={advChars} runde={kampfSichtDaten.runde || 1} setDefs={setDefs}
          entwurf={ansageEntwurf} vorrat={ansageVorrat[fuer] || []}
          onParken={(e)=>vorratAendern(fuer, l => [...l.filter(x => x.id !== e.id), e])}
          onLaden={(e)=>setAnsageEntwurf(e)}
          onEntwurfWeg={(id)=>vorratAendern(fuer, l => l.filter(x => x.id !== id))}
          onVorratSenden={eingebettet ? vorratSenden : undefined}
          onAbbrechen={()=>{ setAnsageFuer(null); setAnsageEntwurf(null); setAnsageNeu(n => n + 1); }}
          onSenden={ansageSenden}
          onPlatz={(grad, hoeher)=>zauberplatzStreichen(fuer, grad, hoeher)} />
  );

  return (
    <FensterLeisteCtx.Provider value={leiste}>
    <SheetCtx.Provider value={sheetCtx}>
      <div className={"app"+((sidebarCollapsed || buchBreit)?" sb-collapsed":"")+(buchBreit?" buch-app":"")}>

        {/* Steht ausserhalb der Leiste, damit er im eingeklappten Zustand
            erreichbar bleibt. Eingeklappt traegt er eine Beschriftung: ein
            blosser Pfeil sah nach Zierrat aus und wurde uebersehen. */}
        {!buchBreit && <button
          className={"sidebar-toggle"+(sidebarCollapsed?" open":"")}
          onClick={()=>setSidebarCollapsed(c=>!c)}
          title={sidebarCollapsed?"Heldenübersicht einblenden":"Heldenübersicht ausblenden"}
          aria-expanded={!sidebarCollapsed}
          style={{left: sidebarCollapsed ? 0 : 260}}
        >
          {sidebarCollapsed ? <><span className="sidebar-toggle-pfeil">▶</span><span className="sidebar-toggle-text">Helden</span></> : '◀'}
        </button>}

        {!buchBreit && <div className={"sidebar"+(sidebarCollapsed?" collapsed":"")}>
          <div className="sidebar-header">
            {/* Nur der Name und die Ausgabe — das Wappen stand hier bis
                v5.38 und nahm der Heldenliste ein Drittel der Höhe. */}
            <div className="sidebar-wort">Heldenbuch
              <button className="app-version" onClick={()=>{ setPatchnotesOffen(true); leiste.zeigen('patchnotes'); }}
                title="Was sich geändert hat">{HB_VERSION}</button></div>
          </div>
          <div className="char-list">
            <div style={{padding:'6px 8px 0'}}>
              <input
                className="form-input"
                style={{width:'100%',padding:'5px 10px',fontSize:12,boxSizing:'border-box',background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:4,color:'var(--text-primary)'}}
                placeholder="🔍 Held suchen..."
                value={charSearch}
                onChange={e=>setCharSearch(e.target.value)}
              />
            </div>
            <CharList />
          </div>
          {/* Abenteuer stehen unter der Heldenliste, nicht darueber: man
              wechselt sie selten, sucht aber staendig einen Helden. */}
          {abenteuer.length > 0 && (
            <div className="adv-leiste">
              <button className="adv-knopf" onClick={()=>setAdvMenuOffen(o=>!o)}
                title="Abenteuer wechseln" aria-expanded={advMenuOffen}>
                <span className="adv-knopf-label">Abenteuer</span>
                <span className="adv-knopf-name">{advName}</span>
                <span className="adv-knopf-caret">{advMenuOffen ? '▾' : '▸'}</span>
              </button>
              {advMenuOffen && (
                <>
                  <div style={{position:'fixed',inset:0,zIndex:29}} onClick={()=>setAdvMenuOffen(false)} />
                  <div className="adv-menu">
                    {abenteuer.map(a => {
                      const n = chars.filter(c => (c.adventure||abenteuer[0].id) === a.id && !c.archived).length;
                      return (
                        <button key={a.id} className={"adv-menu-eintrag"+(a.id===advId?" aktiv":"")}
                          onClick={()=>advWechseln(a.id)}>
                          <span className="adv-menu-name">{a.name}</span>
                          <span className="adv-menu-zahl">{n}</span>
                        </button>
                      );
                    })}
                    {/* Was hier steht, gilt fuer die ganze Gruppe — verdeckte
                        Trefferpunkte waeren keine, wenn jeder sie wieder
                        aufdecken koennte. Deshalb nur im DM-Modus. */}
                    {(isDmMode || (konto && konto.ist_admin)) && (
                      <button className="adv-menu-verwalten"
                        onClick={()=>{setAdvMenuOffen(false);
                          const a = abenteuer.find(x=>x.id===advId);
                          if (a) setAdvEinstellung({...a});}}>⚙ Einstellungen · {advName}</button>
                    )}
                    <button className="adv-menu-verwalten"
                      onClick={()=>{setAdvMenuOffen(false);setShowAdvVerwaltung(true);}}>⚙ Abenteuer verwalten</button>
                  </div>
                </>
              )}
            </div>
          )}
          <div className="sidebar-footer">
            {/* Ein Weg hinein. Der zweite — das blosse Formular — steht
                im Assistenten selbst: dort weiss man, wovon man sich
                verabschiedet. */}
            <button className="btn-new" onClick={openAssistent}>✦ Neuer Charakter</button>
            {werkzeuge()}
            {svCode ? (
              <>
                {/* Eine Zeile fuer den Zustand, eine fuer die Handgriffe.
                    Vorher standen hier drei gleich breite Knoepfe, von
                    denen einer selten und folgenreich ist (Abmelden) und
                    einer der haeufigste Weg zum eigenen Konto — jetzt hat
                    jeder das Gewicht, das er verdient. */}
                {/* Nur noch, wenn es etwas zu sagen gibt. Dass man verbunden
                    ist, ist seit den Konten selbstverstaendlich — wer nicht
                    angemeldet ist, sieht ohnehin die Anmeldemaske. Was bleibt,
                    ist die Warnung: nicht gesichert, oder der Server schweigt. */}
                {(offeneAenderungen > 0 || syncStatus === "busy" || syncStatus === "err") && (
                  <div className="sync-line">
                    <div className={"sync-dot "+(offeneAenderungen>0?"err":syncStatus==="busy"?"busy":"err")}/>
                    <span className={"sync-line-msg"+(offeneAenderungen>0?" offen":"")}>
                      {offeneAenderungen>0 ? offeneAenderungen+" nicht gesichert" : (syncMsg||"…")}
                    </span>
                  </div>
                )}
                {kontoLeiste()}
              </>
            ) : (
              <button className="btn-sync" onClick={()=>{setSetupErr('');
                setSetupForm(f=>({...f, pass:''})); setShowSetup(true);}}>👤 Anmelden</button>
            )}
          </div>
        </div>}

        <div className="main">
          {isTouchLayout && mv==="list" && (
            <div className="mobile-list-screen">
              <div style={{padding:"12px 12px 10px",borderBottom:"1px solid var(--border)",textAlign:"center"}}>
                <div className="sidebar-wort">Heldenbuch
                  <button className="app-version" onClick={()=>{ setPatchnotesOffen(true); leiste.zeigen('patchnotes'); }}
                title="Was sich geändert hat">{HB_VERSION}</button></div>
                {/* Sync status on mobile list */}
                {svCode && (offeneAenderungen > 0 || syncStatus === "busy" || syncStatus === "err") && (
                  <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:6,marginTop:6}}>
                    <div className={"sync-dot "+(offeneAenderungen>0?"err":syncStatus==="busy"?"busy":"err")}/>
                    <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--text-muted)',letterSpacing:'0.08em'}}>
                      {offeneAenderungen>0 ? offeneAenderungen+' nicht gesichert' : (syncMsg||'…')}
                    </span>
                  </div>
                )}
                {werkzeuge({marginTop: 10})}

                {/* Konto, Spielleitung und Abmelden standen nur in der
                    breiten Leiste — auf dem Telefon kam man damit weder in
                    den DM-Modus noch wieder heraus. Dieselbe Reihe, dieselbe
                    Bedienung. */}
                {svCode && kontoLeiste({marginTop: 10})}
              </div>
              <div style={{padding:8}}>
                <div style={{padding:'6px 0 4px'}}>
                  <input
                    className="form-input"
                    style={{width:'100%',padding:'5px 10px',fontSize:12,boxSizing:'border-box',background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:4,color:'var(--text-primary)'}}
                    placeholder="🔍 Held suchen..."
                    value={charSearch}
                    onChange={e=>setCharSearch(e.target.value)}
                  />
                </div>
                <CharList />
              </div>
            </div>
          )}
          {isTouchLayout && mv==="sheet" && (
            <div className="mobile-sheet">
              <div className="mobile-topbar">
                <button className="mobile-back" onClick={()=>setMv("list")}>← Helden</button>
                <div className="mobile-topbar-title">{cur && cur.name||"—"}</div>
                <div className="mobile-topbar-actions">
                  {/* Aufstieg, Als Text und Textbogen standen nur in der
                      Kopfzeile des breiten Bogens — die ist am Telefon
                      ausgeblendet. Damit liess sich dort keine Stufe
                      steigern. Sie stehen jetzt unter „⋯". */}
                  {cur && (
                    <>
                      <button className="btn-icon" style={{padding:"5px 8px",fontSize:11}}
                        aria-label="Mehr" title="Mehr" onClick={()=>setMobilMehr(v=>!v)}>⋯</button>
                      {mobilMehr && (
                        <>
                          <div className="mobil-mehr-schleier" onClick={()=>setMobilMehr(false)} />
                          <div className="mobil-mehr">
                            {darfBearbeiten && (
                              <button onClick={()=>{ setMobilMehr(false); openAufstieg(); }}>⇧ Stufenaufstieg</button>
                            )}
                            {isDmMode && (
                              <button onClick={()=>{ setMobilMehr(false); setTextOffen(true); leiste.zeigen('heldtext'); }}>
                                📋 Als Text
                              </button>
                            )}
                            {isDmMode && (
                              <button onClick={()=>{ setMobilMehr(false); bogenHerunterladen(bogenDateiname(cur), bogenAlsText(cur)); }}>
                                ⬇ Textbogen
                              </button>
                            )}
                            {darfBearbeiten && (
                              <button onClick={()=>{ setMobilMehr(false); openEdit(); }}>✎ Stammdaten</button>
                            )}
                          </div>
                        </>
                      )}
                    </>
                  )}
                  {cur && (darfBearbeiten ? <>
                    <button className={"btn-icon" + (bogenModus ? " aktiv" : "")} style={{padding:"5px 8px",fontSize:11}}
                      title={bogenModus ? "Bearbeiten beenden" : "Bearbeiten"}
                      onClick={()=>setBogenModus(!bogenModus)}>{bogenModus ? "✓" : "✎"}</button>
                    {cur.archived
                      ? <button className="btn-icon" style={{padding:"5px 8px",fontSize:11,borderColor:"var(--gold-dim)",color:"var(--gold-dim)"}} onClick={()=>unarchiveChar(cur.id)}>↩</button>
                      : <button className="btn-icon" style={{padding:"5px 8px",fontSize:11,color:"var(--text-muted)"}} onClick={()=>appConfirm("Charakter archivieren?", archiveChar, "Archivieren")}>📦</button>
                    }
                    <button className="btn-icon btn-delete" style={{padding:"5px 8px",fontSize:11}} onClick={deleteChar}>✕</button>
                  </> : (
                    <span className="fremder-bogen" title="Dieser Bogen gehört jemand anderem">🔒</span>
                  ))}
                </div>
              </div>
              <Sheet />
            </div>
          )}
          {!isTouchLayout && <div className="desktop-sheet"><Sheet /></div>}
        </div>

        {isDmMode && showChronik && (
          <ChronikLeiste
            chronik={chronik} advId={advId} advName={advName} chars={chars}
            ueberlagert={isTouchLayout || buchHoch}
            onZeit={()=>setZeitOffen(true)}
            onNeu={()=>setEreignisForm({e: newEreignis(advId, chronikJetzt()), neu:true})}
            onBearbeiten={(e)=>setEreignisForm({e, neu:false})}
            onLoeschen={ereignisLoeschen}
            onAbhaken={ereignisAbhaken}
            onWiederOeffnen={ereignisWiederOeffnen}
            onSchliessen={chronikUmschalten} />
        )}

        {/* Die Leiste steht rechts daneben, nicht darueber: sonst laege der
            Knopf "+ Ereignis" unter der Reiterleiste. */}
        <nav className="mobile-bottom-nav" style={{left: (isTouchLayout || sidebarCollapsed || buchBreit) ? 0 : 260,
          right: (!isTouchLayout && isDmMode && showChronik) ? 300 : 0}}>
          <div className="mobile-bottom-nav-inner-wrap">
            {mv==="list" ? (
              <button className="mobile-nav-btn active">
                <span className="mobile-nav-icon">⚔</span>
                <span className="mobile-nav-label">Helden</span>
              </button>
            ) : (
              [["stats","🎯","Attribute"],["aktionen","⚔️","Aktionen"],["zauber","✨","Zauber"],["merkmale","⭐","Merkmale"],["inventar","🎒","Inventar"],["notizen","📜","Notizen"],["log","📋","Log"]].map(([k,ic,lb]) => (
                <button key={k} className={"mobile-nav-btn"+(tab===k?" active":"")} onClick={()=>{setTab(k);if(k!=="inventar"){setTransferMode(false);setTransferSel(new Set());}}}>
                  <span className="mobile-nav-icon">{ic}</span>
                  <span className="mobile-nav-label">{lb}</span>
                </button>
              ))
            )}
          </div>
        </nav>

        <button className="mobile-fab" onClick={mv==="list"?openNew:()=>setMv("list")}>
          {mv==="list" ? "+" : "☰"}
        </button>

      </div>

      {showCF && ec && (
        <Fenster>
          <div className="form-modal" style={{maxWidth:420}}>
            <div className="form-title">{chars.find(c=>c.id===ec.id)
              ? (istNsc(ec) ? "✎ NSC bearbeiten" : "✎ Charakter bearbeiten")
              : (istNsc(ec) ? "✶ Neuer NSC" : "✶ Neuer Charakter")}</div>

            <div className="form-group" style={{marginBottom:14}}>
              <div className="form-label">Name</div>
              <input className="form-input" style={{width:"100%",boxSizing:"border-box"}} placeholder="z.B. Aragorn" value={ec.name} onChange={e=>setEc({...ec,name:e.target.value})} autoFocus/>
            </div>

            <div style={{display:"flex",gap:10,marginBottom:14}}>
              <div className="form-group" style={{flex:1}}>
                <div className="form-label">Rasse</div>
                <select className="form-select" style={{width:"100%"}} value={ec.race} onChange={e=>setEc({...ec,race:e.target.value})}>
                  {RACES.map(r=><option key={r}>{r}</option>)}
                </select>
              </div>
              <div className="form-group" style={{flex:1}}>
                <div className="form-label">Hintergrund</div>
                <input className="form-input" style={{width:"100%",boxSizing:"border-box"}} placeholder="z.B. Soldat" value={ec.background} onChange={e=>setEc({...ec,background:e.target.value})} />
              </div>
            </div>

            <div className="section-title" style={{margin:"4px 0 10px"}}>Klassen &amp; Stufen</div>
            <div className="multiclass-row" style={{marginBottom:8}}>
              <select className="form-select" style={{flex:1}} value={ec.charClass} onChange={e=>setEc({...ec,charClass:e.target.value})}>
                {/* Eine Klasse, die im Bogen steht und nicht mehr in der Liste
                    ist, bleibt waehlbar — sonst spraenge der Held beim
                    Oeffnen still auf eine andere Klasse. */}
                {klassenWahl(ec.charClass).map(c=><option key={c}>{c}</option>)}
              </select>
              <ZahlFeld className="form-input" min="1" max="20" wert={ec.level}
                onWert={v =>setEc({...ec,level:v})}
                style={{maxWidth:64,textAlign:"center"}} placeholder="Stufe"/>
              <div style={{fontSize:10,color:"var(--text-muted)",fontFamily:"'Roboto Condensed',sans-serif",whiteSpace:"nowrap",alignSelf:"center"}}>Hauptklasse</div>
            </div>
            {/* Die Unterklasse waehlt sonst der Aufstieg, und er ueberschreibt
                keine, die schon dasteht. Hier ist die Stelle, an der man sie
                gerade rueckt. */}
            <div className="multiclass-row" style={{marginBottom:8}}>
              <input className="form-input" style={{flex:1}} value={ec.subclass||''}
                maxLength={60} placeholder="Unterklasse (optional)"
                onChange={e=>setEc({...ec,subclass:e.target.value})}/>
            </div>
            {(ec.multiclasses||[]).map((mc,i)=>(
              <div className="multiclass-row" key={i} style={{marginBottom:8}}>
                <select className="form-select" style={{flex:1}} value={mc.charClass}
                  onChange={e=>setEc({...ec,multiclasses:ec.multiclasses.map((m,j)=>j===i?{...m,charClass:e.target.value}:m)})}>
                  {klassenWahl(mc.charClass).map(c=><option key={c}>{c}</option>)}
                </select>
                <ZahlFeld className="form-input" min="1" max="20" wert={mc.level}
                  onWert={v =>setEc({...ec,multiclasses:ec.multiclasses.map((m,j)=>j===i?{...m,level:v}:m)})}
                  style={{maxWidth:64,textAlign:"center"}} placeholder="Stufe"/>
                <input className="form-input" style={{flex:1}} value={mc.subclass||''}
                  maxLength={60} placeholder="Unterklasse"
                  onChange={e=>setEc({...ec,multiclasses:ec.multiclasses.map((m,j)=>j===i?{...m,subclass:e.target.value}:m)})}/>
                <button className="btn-sm-del"
                  onClick={()=>setEc({...ec,multiclasses:ec.multiclasses.filter((_,j)=>j!==i)})}>&#x2715;</button>
              </div>
            ))}
            <button className="btn-sm-add"
              onClick={()=>setEc({...ec,multiclasses:[...(ec.multiclasses||[]),{charClass:"Kämpfer",level:1}]})}>
              + Multiclass hinzufügen
            </button>

            <div className="form-actions" style={{marginTop:20}}>
              {isDmMode && (
                <label style={{display:"flex",alignItems:"center",gap:8,marginRight:"auto"}}
                  title="Ein NSC steht nie in der Heldenauswahl und wird von Hand geführt.">
                  <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:"var(--text-muted)"}}>Art</span>
                  <select className="form-input" style={{padding:"4px 8px",fontSize:12}}
                    value={istNsc(ec) ? 'nsc-'+nscHaltung(ec) : (ec.dmOnly ? 'dm' : 'held')}
                    onChange={e=>{
                      const w = e.target.value;
                      if (w === 'held') setEc(alsHeld(ec));
                      else if (w === 'dm') setEc({...alsHeld(ec), dmOnly:true});
                      else setEc(alsNsc(ec, w.slice(4)));
                    }}>
                    <option value="held">🛡 Held</option>
                    <option value="dm">🔮 Held, nur im DM-Modus</option>
                    {NSC_HALTUNGEN.map(h => <option key={h.k} value={'nsc-'+h.k}>{h.zeichen} NSC · {h.wort}</option>)}
                  </select>
                </label>
              )}
              <button className="btn-cancel" onClick={()=>setShowCF(false)}>Abbrechen</button>
              <button className="btn-save" onClick={saveChar}>✶ Speichern</button>
            </div>
          </div>
        </Fenster>
      )}
      {showWF && (
        <Fenster>
          <div className="form-modal breit mit-reitern" style={{maxWidth:820}}>
            <div className="form-title mit-reitern">
              <span className="reiter-titel">{wfEditId ? "✎ Waffe bearbeiten" : "⚔ Neue Waffe"}</span>
              <ReiterLeiste aktiv={reiterVon('waffe', 'allgemein')} onWahl={reiterSetzen('waffe')} reiter={[
                {k:'allgemein', icon:'⚔', titel:'Werte'},
                {k:'text', icon:'📜', titel:'Beschreibung & Bild', punkt: !!(wf.description || wf.imageData)},
                {k:'effekte', icon:'✦', titel:'Effekte', zahl:(wf.effects||[]).length},
              ]} />
            </div>
            <ReiterSeite k="allgemein" aktiv={reiterVon('waffe', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-full">
                  <div className="form-label">Name</div>
                  <input className="form-input" placeholder="z.B. Langschwert +1" value={wf.name} onChange={e=>setWf({...wf,name:e.target.value})} autoFocus/>
                </div>
                <div className="form-group">
                  <div className="form-label">Schaden</div>
                  <input className="form-input" placeholder="1W6" value={wf.damage} onChange={e=>setWf({...wf,damage:e.target.value})} />
                </div>
                <div className="form-group">
                  <div className="form-label">Schadensart</div>
                  <select className="form-select" value={wf.damageType} onChange={e=>setWf({...wf,damageType:e.target.value})}>
                    {DTYPES.map(t=><option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <div className="form-label">Attribut</div>
                  <select className="form-select" value={wf.attrKey||"str"} onChange={e=>setWf({...wf,attrKey:e.target.value})}>
                    {WATTRS.map(a=><option key={a.key} value={a.key}>{a.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <div className="form-label">Reichweite</div>
                  <input className="form-input" placeholder="1,5m" value={wf.range||""} onChange={e=>setWf({...wf,range:e.target.value})} />
                </div>
                <div className="form-group">
                  <div className="form-label">Angriffsbonus (+/−)</div>
                  <ZahlFeld className="form-input" placeholder="0" wert={wf.attackBonus||0} onWert={v =>setWf({...wf,attackBonus:v})} />
                </div>
                <div className="form-group" style={{justifyContent:"flex-end"}}>
                  <div className="form-label">Optionen</div>
                  <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer",fontFamily:"'Roboto Condensed',sans-serif",fontSize:12,color:"var(--text-secondary)",padding:"8px 0"}}>
                    <input type="checkbox" style={{accentColor:"var(--gold)",width:15,height:15}}
                      checked={wf.proficient!==false}
                      onChange={e=>setWf({...wf,proficient:e.target.checked})} />
                    Übung (Proficiency)
                  </label>
                </div>
                <div className="form-group form-full">
                  <div className="form-label">Eigenschaften</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:2}}>
                    {WPROPS.map(p => {
                      const on=(wf.properties||[]).includes(p);
                      return <button key={p} onClick={()=>setWf({...wf,properties:on?(wf.properties||[]).filter(x=>x!==p):[...(wf.properties||[]),p]})}
                        style={{padding:"4px 12px",borderRadius:12,border:"1px solid",fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,cursor:"pointer",
                          borderColor:on?"var(--gold)":"var(--border)",background:on?"var(--bg-panel)":"var(--bg-card)",color:on?"var(--gold)":"var(--text-muted)"}}>{p}</button>;
                    })}
                  </div>
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="text" aktiv={reiterVon('waffe', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-halb">
                  <div className="form-label">Beschreibung (optional)</div>
                  <RichEditor value={wf.description||''} onChange={v=>setWf({...wf,description:v})}
                    placeholder="z.B. Reichweite geworfen: 9/36m, magisch..." rows={2} />
                </div>
                <div className="form-group form-halb">
                  <div className="form-label">Bild (optional)</div>
                  {/* 600 Punkte: das Bild fuellt die Karte formatfuellend aus und
                      wird dabei beschnitten, dafuer braucht es mehr Reserve als
                      die reine Anzeigebreite. Transparenz bleibt erhalten. */}
                  <BildAblage bild={wf.imageData} maxPx={600} hoehe={110}
                    aufschrift={wf.imageData ? '🖼 Bild ändern' : '📷 Bild auswählen'}
                    onBild={(d)=>setWf(prev=>({...prev,imageData:d}))}
                    onWeg={()=>setWf(prev=>({...prev,imageData:''}))} />
                                  <div style={{fontSize:10,color:'var(--text-muted)',marginTop:5,fontStyle:'italic'}}>Füllt die Karte im Format 5:7 aus, hochkant wird also am wenigsten beschnitten. Transparente PNGs bleiben transparent.</div>
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="effekte" aktiv={reiterVon('waffe', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-full">
                  <div className="form-label">✦ Effekte</div>
                  <EffectEditor effects={wf.effects} onChange={v=>setWf({...wf,effects:v})}
                    hint="Wirken, solange die Waffe angelegt ist." />
                </div>
              </div>
            </ReiterSeite>
            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>{setShowWF(false);setWfEditId(null);}}>Abbrechen</button>
              <button className="btn-save" onClick={addWeapon}>{wfEditId ? "Speichern" : "+ Hinzufügen"}</button>
            </div>
          </div>
        </Fenster>
      )}


      {showFF && (
        <Fenster>
          <div className="form-modal breit mit-reitern" style={{maxWidth:700}}>
            <div className="form-title mit-reitern">
              <span className="reiter-titel">{ffEditId ? '✏️ Fähigkeit bearbeiten' : '⭐ Neue Fähigkeit'}</span>
              <ReiterLeiste aktiv={reiterVon('merkmal', 'allgemein')} onWahl={reiterSetzen('merkmal')} reiter={[
                {k:'allgemein', icon:'📜', titel:'Allgemein'},
                {k:'benutzen', icon:'⚔', titel:'Benutzen & Kampf', punkt: !!(ff.ressource || ff.zauber || hatWirkung(ff.wirkung))},
                {k:'effekte', icon:'✦', titel:'Effekte', zahl:(ff.effects||[]).length},
              ]} />
            </div>
            <ReiterSeite k="allgemein" aktiv={reiterVon('merkmal', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-halb">
                  <div className="form-label">Name</div>
                  <input className="form-input" placeholder="z.B. Bardische Inspiration, Wildform..." value={ff.name} onChange={e=>setFf({...ff,name:e.target.value})} />
                </div>
                <div className="form-group form-halb">
                  <div className="form-label">Quelle (optional)</div>
                  <input className="form-input" placeholder="z.B. Barde Stufe 1, Kampfstil..." value={ff.source} onChange={e=>setFf({...ff,source:e.target.value})} />
                </div>
                <div className="form-group form-full">
                  <div className="form-label">Beschreibung</div>
                  <RichEditor value={ff.description} onChange={v=>setFf({...ff,description:v})}
                    placeholder="Beschreibung der Fähigkeit, Nutzungsbedingungen..." rows={8} />
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="effekte" aktiv={reiterVon('merkmal', 'allgemein')}>
              <div className="form-grid">
                {/* Hier sind die RK-Boni aus Talenten gelandet. Ein Kampfstil
                    gehoert zu den Merkmalen und kann jetzt mehr als nur die
                    Ruestungsklasse anheben. */}
                <div className="form-group form-full">
                  <div className="form-label">✦ Effekte</div>
                  <EffectEditor effects={ff.effects||[]} onChange={v=>setFf({...ff,effects:v})}
                    hint="Wirken, solange das Merkmal eingeschaltet ist — z.B. Defensiver Kampfstil +1 RK." />
                  {(ff.effects||[]).length>0 && (
                    <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',marginTop:8}}>
                      <input type="checkbox" checked={ff.effectsActive!==false}
                        onChange={e=>setFf({...ff,effectsActive:e.target.checked})}
                        style={{width:16,height:16,cursor:'pointer',accentColor:'var(--arcane-bright)'}} />
                      <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:12,color:'var(--text-secondary)'}}>Wirkt gerade</span>
                    </label>
                  )}
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="benutzen" aktiv={reiterVon('merkmal', 'allgemein')}>
              <div className="form-grid">
                {/* Was das Merkmal im Kampf tut. Alles freiwillig — ohne diese
                    Angaben steht es im Zugfenster zur Wahl und kommt ins
                    Protokoll, mehr nicht. */}
                <div className="form-group form-full">
                  <div className="form-label">Benutzen — im Bogen und im Kampf</div>
                  <div className="reiter-hinweis" style={{marginBottom:8}}>Mit einer Ressource steht am Merkmal ein Knopf „Einsetzen“: er zieht sie ab und schreibt es ins Log.</div>
                  <div className="zauber-wirkung">
                    <label className="zw-feld">
                      <span>Verbraucht</span>
                      <select className="form-select" value={ff.ressource || ''}
                        onChange={e=>setFf({...ff, ressource: e.target.value})}>
                        <option value="">— nichts —</option>
                        {resources.map(r => <option key={r.id} value={r.id}>{r.name} ({r.max - r.used}/{r.max})</option>)}
                      </select>
                    </label>
                    {ff.ressource && (
                      <label className="zw-feld">
                        <span>Wie viel</span>
                        <ZahlFeld className="form-input" min={1} wert={ff.ressourceKosten || 1} leerWert={1}
                          onWert={v=>setFf({...ff, ressourceKosten: Math.max(1, v || 1)})} />
                      </label>
                    )}
                    {!ff.zauber && (
                      <label className="zw-feld">
                        <span>Dauer</span>
                        <input className="form-input" placeholder="1 Minute" value={ff.dauer || ''}
                          title="Wie lange es im Kampf weiterwirkt — „1 Minute“ sind 10 Runden. Leer: sofort vorbei."
                          onChange={e=>setFf({...ff, dauer: e.target.value})} />
                      </label>
                    )}
                    {/* Göttliches Niederstrecken, Hinterhältiger Angriff:
                        es haengt an einem Angriff und zaehlt bei Treffer. */}
                    <label className="zw-schalter">
                      <input type="checkbox" checked={!!ff.beiTreffer}
                        onChange={e=>setFf({...ff, beiTreffer: e.target.checked})} />
                      <span>💥 Kommt bei einem Treffer dazu — wie Göttliches Niederstrecken</span>
                    </label>
                    <label className="zw-schalter">
                      <input type="checkbox" checked={!!ff.platz}
                        onChange={e=>setFf({...ff, platz: e.target.checked})} />
                      <span>◈ Verbraucht einen Zauberplatz — der Grad wird beim Ansagen gewählt</span>
                    </label>
                    {ff.platz && (
                      <>
                        <label className="zw-feld">
                          <span>+ je Grad über 1</span>
                          <input className="form-input" placeholder="1W8" value={(ff.wirkung||{}).proGrad || ''}
                            onChange={e=>setFf(f=>({...f, wirkung:{...(f.wirkung||{}), proGrad:e.target.value}}))} />
                        </label>
                        <label className="zw-feld">
                          <span>Höchstens</span>
                          <input className="form-input" placeholder="5W8" value={(ff.wirkung||{}).hoechstens || ''}
                            onChange={e=>setFf(f=>({...f, wirkung:{...(f.wirkung||{}), hoechstens:e.target.value}}))} />
                        </label>
                      </>
                    )}
                    <label className="zw-feld">
                      <span>Löst einen Zauber aus</span>
                      <select className="form-select" value={ff.zauber || ''}
                        onChange={e=>setFf({...ff, zauber: e.target.value})}>
                        <option value="">— keinen —</option>
                        {(cur.spells || []).map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                      </select>
                    </label>
                  </div>
                  {resources.length === 0 && (
                    <div className="zw-probe">Was sich verbraucht — Kanalisieren, Ki, Kampfrausch — steht unter
                      Ressourcen im Reiter Attribute. Erst dort anlegen, dann hier verknüpfen.</div>
                  )}
                  {ff.zauber ? (
                    <div className="zw-probe">Im Zugfenster wirkt das Merkmal wie <b>{ff.zauber}</b> —
                      mit dessen Würfeln, Rettungswurf und Zuständen, aber ohne Zauberplatz.</div>
                  ) : (
                    <details className="zug-beschreibung" open={hatWirkung(ff.wirkung)}>
                      <summary>Eigene Wirkung — Würfel, Rettungswurf, Zustand</summary>
                      <div style={{padding:'4px 10px 10px'}}>
                        <WirkungFelder wirkung={ff.wirkung} onWirkung={w=>setFf(f=>({...f, wirkung: w}))} />
                      </div>
                    </details>
                  )}
                </div>
              </div>
            </ReiterSeite>
            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>{setShowFF(false);setFfEditId(null);}}>Abbrechen</button>
              <button className="btn-save" onClick={saveFeature}>{ffEditId ? '✓ Speichern' : '+ Hinzufügen'}</button>
            </div>
          </div>
        </Fenster>
      )}

      {showSF && (
        <Fenster>
          <div className="form-modal breit mit-reitern" style={{maxWidth:880}}>
            <div className="form-title mit-reitern">
              <span className="reiter-titel">{sfEditId ? '✏️ Zauber bearbeiten' : '✨ Neuer Zauber'}</span>
              <ReiterLeiste aktiv={reiterVon('zauber', 'allgemein')} onWahl={reiterSetzen('zauber')} reiter={[
                {k:'allgemein', icon:'📜', titel:'Allgemein'},
                {k:'text', icon:'📖', titel:'Beschreibung', punkt: !!sf.description},
                {k:'wirkung', icon:'⚔', titel:'Wirkung im Kampf', punkt: hatWirkung(sf.wirkung)},
              ]} />
            </div>
            <ReiterSeite k="allgemein" aktiv={reiterVon('zauber', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-full">
                  <div className="form-label">Name</div>
                  <input className="form-input" placeholder="z.B. Feuerball" value={sf.name} onChange={e=>setSf({...sf,name:e.target.value})} autoFocus/>
                </div>
                <div className="form-group">
                  <div className="form-label">Grad</div>
                  <select className="form-select" value={sf.level} onChange={e=>setSf({...sf,level:+e.target.value})}>
                    <option value={0}>∞ Zaubertrick</option>
                    {[1,2,3,4,5,6,7,8,9].map(l=><option key={l} value={l}>Grad {l}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <div className="form-label">Schule</div>
                  <select className="form-select" value={sf.school} onChange={e=>setSf({...sf,school:e.target.value})}>
                    {SCHOOLS.map(s=><option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <div className="form-label">Wirkzeit</div>
                  <input className="form-input" placeholder="1 Aktion" value={sf.castingTime} onChange={e=>setSf({...sf,castingTime:e.target.value})} />
                </div>
                <div className="form-group">
                  <div className="form-label">Reichweite</div>
                  <input className="form-input" placeholder="9 m" value={sf.range} onChange={e=>setSf({...sf,range:e.target.value})} />
                </div>
                <div className="form-group">
                  <div className="form-label">Dauer</div>
                  <input className="form-input" placeholder="Sofort" value={sf.duration} onChange={e=>setSf({...sf,duration:e.target.value})} />
                </div>
                <div className="form-group">
                  <div className="form-label">Komponenten</div>
                  <input className="form-input" placeholder="V, S, M (...)" value={sf.components||''} onChange={e=>setSf({...sf,components:e.target.value})} />
                </div>
                {/* Ein Ritual laesst sich ohne Zauberplatz wirken — das
                    Wirken-Fenster bietet es dann an (2r-benutzen.jsx). */}
                <div className="form-group" style={{justifyContent:'flex-end'}}>
                  <label className="zw-schalter" style={{padding:'8px 0'}}>
                    <input type="checkbox" checked={!!sf.ritual}
                      onChange={e=>setSf({...sf, ritual:e.target.checked})} />
                    <span>Ritual</span>
                  </label>
                </div>
                <div className="form-group form-full">
                  <div className="form-label">Klassen</div>
                  <div className="marken-reihe" style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:4}}>
                    {['Artifizient', 'Barbar', 'Barde', 'Druide', 'Hexenmeister', 'Kleriker', 'Kämpfer', 'Magier', 'Mönch', 'Paladin', 'Schurke', 'Waldläufer', 'Zauberer'].map(c=>{
                      const cc={'Artifizient':'#70b8c8','Barbar':'#c84040','Barde':'#4090c0','Druide':'#52b788','Hexenmeister':'#9060c0','Kämpfer':'#c08040','Kleriker':'#e0c040','Magier':'#6080d0','Mönch':'#d09040','Paladin':'#e0a030','Schurke':'#808080','Waldläufer':'#70a050','Zauberer':'#c060a0'};const col=cc[c]||'#c9a84c';const on=(sf.classes||[]).includes(c);
                      return <button key={c} type="button" onClick={()=>setSf(f=>({...f,classes:on?(f.classes||[]).filter(x=>x!==c):[...(f.classes||[]),c]}))}
                        style={{padding:'2px 9px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',border:'1px solid '+(on?col:col+'40'),background:on?col+'22':'var(--bg-card)',color:on?tinte(col):'var(--text-muted)'}}>{c}</button>;
                    })}
                  </div>
                </div>
                <div className="form-group form-full">
                  <div className="form-label">Schadenstypen</div>
                  <div className="marken-reihe" style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:4}}>
                    {['Feuer', 'Kälte', 'Blitz', 'Säure', 'Gift', 'Nekrotisch', 'Gleißend', 'Psychisch', 'Energie', 'Schall', 'Hieb', 'Stich', 'Wucht'].map(d=>{
                      const on=(sf.damageTags||[]).includes(d);
                      const dc={Feuer:'#e07030',Kälte:'#70b8d8',Blitz:'#c0d850',Säure:'#90c040',Gift:'#80b030',Nekrose:'#9060c0',Strahlend:'#f0e060',Psychisch:'#c070d0',Kraft:'#80a0f0',Hieb:'#a07050',Stich:'#b08060',Wucht:'#c09070'}[d]||'#aaa';
                      return <button key={d} type="button" onClick={()=>setSf(f=>({...f,damageTags:on?(f.damageTags||[]).filter(x=>x!==d):[...(f.damageTags||[]),d]}))}
                        style={{padding:'2px 9px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',border:`1px solid ${on?dc:dc+'40'}`,background:on?dc+'22':'var(--bg-card)',color:on?tinte(dc):'var(--text-muted)'}}>⚔️ {d}</button>;
                    })}
                  </div>
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="text" aktiv={reiterVon('zauber', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-full">
                  <div className="form-label">Beschreibung</div>
                  <RichEditor value={sf.description} onChange={v=>setSf({...sf,description:v})} placeholder="Wirkung des Zaubers..." rows={12} />
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="wirkung" aktiv={reiterVon('zauber', 'allgemein')}>
              <div className="form-grid">
                {/* Dröhnende Klinge, Grünflammenklinge: der Zauber gehoert zu
                    einem Angriff mit der Waffe. Dann fragt die Ansage (und
                    das Zugfenster) nach der Waffe dazu. */}
                <div className="form-group form-full">
                  <label className="zw-schalter">
                    <input type="checkbox" checked={!!sf.waffenangriff}
                      onChange={e=>setSf({...sf, waffenangriff:e.target.checked})} />
                    <span>⚔ Wird mit einem Waffenangriff gewirkt — wie Dröhnende Klinge</span>
                  </label>
                  <div className="reiter-hinweis">Beim Ansagen wählt man dann zum Zauber die Waffe; Angriff und Schaden der Waffe stehen daneben, der Würfel des Zaubers kommt dazu.</div>
                </div>
                {/* Was der Zauber im Kampf tut. Alles freiwillig — ohne diese
                    Angaben bleibt der Zauber, was er war, und im Zugfenster
                    wird die Zahl getippt. Mit ihnen steht dort der Wurf, der
                    Gradwähler rechnet ihn hoch und der Rettungswurf halbiert. */}
                <div className="form-group form-full">
                  <div className="form-label zauber-wirkung-kopf">
                    Wirkung im Kampf
                    <button type="button" className="btn-icon"
                      title="Würfel, Rettungswurf und Steigerung aus der Beschreibung übernehmen"
                      onClick={()=>setSf(f=>({...f, wirkung: {...(f.wirkung||{}),
                        ...wirkungAusText(f.description, f.damageTags)}}))}>
                      ↧ Aus der Beschreibung lesen
                    </button>
                  </div>
                  <div className="zauber-wirkung">
                    <label className="zw-feld">
                      <span>Art</span>
                      <select className="form-select" value={(sf.wirkung||{}).art || ''}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), art:e.target.value}}))}>
                        <option value="">— keine —</option>
                        <option value="schaden">Schaden</option>
                        <option value="heilung">Heilung</option>
                        <option value="temp">Temporäre TP</option>
                      </select>
                    </label>
                    <label className="zw-feld">
                      <span>Würfel</span>
                      <input className="form-input" placeholder="8W6" value={(sf.wirkung||{}).wuerfel || ''}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), wuerfel:e.target.value}}))} />
                    </label>
                    <label className="zw-feld">
                      <span>Je Grad darüber</span>
                      <input className="form-input" placeholder="1W6" value={(sf.wirkung||{}).proGrad || ''}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), proGrad:e.target.value}}))} />
                    </label>
                    <label className="zw-feld">
                      <span>Rettungswurf</span>
                      <select className="form-select" value={(sf.wirkung||{}).rettung || ''}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), rettung:e.target.value}}))}>
                        <option value="">— keiner, Angriffswurf —</option>
                        {RETTUNGEN.map(r => <option key={r.k} value={r.k}>{r.l}</option>)}
                      </select>
                    </label>
                    <label className="zw-schalter">
                      <input type="checkbox" checked={!!(sf.wirkung||{}).halb}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), halb:e.target.checked}}))} />
                      <span>Bestanden = halber Schaden</span>
                    </label>
                    <label className="zw-schalter">
                      <input type="checkbox" checked={!!(sf.wirkung||{}).attribut}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), attribut:e.target.checked}}))} />
                      <span>+ Zauberattribut</span>
                    </label>
                    <label className="zw-schalter">
                      <input type="checkbox" checked={!!(sf.wirkung||{}).flaeche}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), flaeche:e.target.checked}}))} />
                      <span>Fläche — eine Zahl für alle</span>
                    </label>
                    <label className="zw-schalter">
                      <input type="checkbox" checked={((sf.wirkung||{}).zieleProGrad || 0) > 0}
                        onChange={e=>setSf(f=>({...f, wirkung:{...(f.wirkung||{}), zieleProGrad: e.target.checked ? 1 : 0}}))} />
                      <span>Ein Ziel mehr je Grad</span>
                    </label>
                  </div>
                  <WirkungZustaende wirkung={sf.wirkung}
                    onWirkung={w=>setSf(f=>({...f, wirkung: w}))} />
                  {hatWirkung(sf.wirkung) && (
                    <div className="zw-probe">
                      Auf Grad {Math.max(1, sf.level || 1)}: <b>{wuerfelAufGrad(sf.wirkung, sf.level, sf.level) || '—'}</b>
                      {(sf.wirkung||{}).proGrad && (sf.level || 0) < 9 && <>
                        {' · '}auf Grad {Math.min(9, (sf.level||1) + 1)}:{' '}
                        <b>{wuerfelAufGrad(sf.wirkung, sf.level, Math.min(9, (sf.level||1) + 1))}</b>
                      </>}
                      {(sf.wirkung||{}).rettung && <> · {RETTUNG_KURZ[(sf.wirkung||{}).rettung]}
                        {(sf.wirkung||{}).halb ? ', bestanden halbiert' : ', bestanden ohne Wirkung'}</>}
                      {(sf.wirkung||{}).flaeche && <> · <b>Fläche</b>: eine Zahl für alle Ziele</>}
                    </div>
                  )}
                </div>
              </div>
            </ReiterSeite>
            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>{setShowSF(false);setSfEditId(null);}}>Abbrechen</button>
              <button className="btn-save" onClick={addSpell}>{sfEditId ? '✓ Speichern' : '+ Hinzufügen'}</button>
            </div>
          </div>
        </Fenster>
      )}

      {showNF && (
        <Fenster>
          <div className="form-modal breit" style={{maxWidth:780}}>
            <div className="form-title">{nfEditId ? '✏️ Notiz bearbeiten' : '📄 Neue Notiz'}</div>
            <div className="form-grid">
              <div className="form-group form-full">
                <div className="form-label">Titel</div>
                <input className="form-input" placeholder="z.B. Hintergrundgeschichte" value={nf.title} onChange={e=>setNf({...nf,title:e.target.value})} />
              </div>
              <div className="form-group form-full">
                <div className="form-label">Tags</div>
                <div style={{background:'var(--bg-card)',border:'1px solid var(--border)',borderRadius:4,padding:'6px 8px',display:'flex',flexWrap:'wrap',gap:6,alignItems:'center',minHeight:38}}>
                  {(nf.tags||[]).map((t,i)=>(
                    <span key={i} style={{display:'inline-flex',alignItems:'center',gap:4,background:'var(--bg-panel)',border:'1px solid var(--border-bright)',borderRadius:12,padding:'2px 8px',fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,color:'var(--gold)',letterSpacing:'0.06em'}}>
                      {t}
                      <button onClick={()=>setNf({...nf,tags:(nf.tags||[]).filter((_,j)=>j!==i)})} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:11,padding:0,lineHeight:1}}>✕</button>
                    </span>
                  ))}
                  <input
                    style={{flex:1,minWidth:80,background:'transparent',border:'none',outline:'none',fontFamily:"'Roboto',sans-serif",fontSize:14,color:'var(--text-primary)'}}
                    placeholder={(nf.tags||[]).length===0?"z.B. Kampagne":"+ Tag..."}
                    onKeyDown={e=>{
                      if((e.key==='Enter'||e.key===','||e.key===';')&&e.target.value.trim()){
                        e.preventDefault();
                        setNf({...nf,tags:[...(nf.tags||[]),e.target.value.trim()]});
                        e.target.value='';
                      } else if(e.key==='Backspace'&&!e.target.value&&(nf.tags||[]).length>0){
                        setNf({...nf,tags:(nf.tags||[]).slice(0,-1)});
                      }
                    }}
                    onBlur={e=>{if(e.target.value.trim()){setNf({...nf,tags:[...(nf.tags||[]),e.target.value.trim()]});e.target.value='';}}}
                  />
                </div>
                <div style={{fontSize:10,color:'var(--text-muted)',marginTop:3}}>Enter oder Komma zum Hinzufügen · Backspace zum Entfernen</div>
              </div>
              <div className="form-group form-full">
                <div className="form-label">Inhalt</div>
                <RichEditor value={nf.content} onChange={v=>setNf({...nf,content:v})}
                  placeholder="Schreibe hier deine Notiz..." rows={10} />
              </div>
            </div>
            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>{setShowNF(false);setNfEditId(null);}}>Abbrechen</button>
              <button className="btn-save" onClick={saveNote}>{nfEditId ? '✓ Speichern' : '+ Hinzufügen'}</button>
            </div>
          </div>
        </Fenster>
      )}

      {wirkenDlg && cur && (() => {
        const z = (cur.spells || []).find(s => s.id === wirkenDlg);
        if (!z) return null;
        return (
          <WirkenFenster held={cur} zauber={z} onAbbrechen={() => setWirkenDlg(null)}
            onWirken={(wie) => { if (benutzt(c => zauberWirken(c, z, wie), 'zauber')) setWirkenDlg(null); }} />
        );
      })()}
      <BenutztHinweis hinweis={benutztHinweis} onWeg={() => setBenutztHinweis(null)} />
      {showIF && (
        <Fenster>
          <div className="form-modal breit mit-reitern" style={{maxWidth:840}}>
            <div className="form-title mit-reitern">
              <span className="reiter-titel">{itfEditId ? '✏️ Gegenstand bearbeiten' : '🎒 Neuer Gegenstand'}</span>
              <ReiterLeiste aktiv={reiterVon('item', 'allgemein')} onWahl={reiterSetzen('item')} reiter={[
                {k:'allgemein', icon:'📜', titel:'Allgemein'},
                {k:'ausruestung', icon:'🛡', titel:'Ausrüstung', punkt: !!itf.gearKind},
                {k:'benutzen', icon:'⚔', titel:'Benutzen', punkt: !!itf.kampf || !!gegenstandNutzung(itf)},
                {k:'effekte', icon:'✦', titel:'Effekte', zahl:(itf.effects||[]).length},
                {k:'bild', icon:'📎', titel:'Bild & PDF', zahl:(itf.anhaenge||[]).length + (itf.imageData ? 1 : 0)},
              ]} />
            </div>

            {/* Icon picker */}
            {showIconPicker && (() => {
              // Die Icons kommen aus js/icons.js: jedes einmal, im selben Strich.
              // Gespeichert wird weiter ein Zeichen — alte Gegenstände mit
              // einem Emoji bekommen so das nächstpassende Icon.
              const ICON_CATS = (window.HB_IKONEN || {}).bildWahl || (window.HB_IKONEN || {}).wahl || [];
              const gleich = (a, b) => a === b || (!!window.HB_IKONEN && !!window.HB_IKONEN.gleichesBild && window.HB_IKONEN.gleichesBild(a, b));
              return (
                <div className="form-overlay" onClick={()=>setShowIconPicker(false)}>
                  <div className="form-modal" style={{maxWidth:380}} onClick={e=>e.stopPropagation()}>
                    <div className="form-title" style={{marginBottom:12}}>Icon wählen</div>
                    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:14,padding:'8px 12px',background:'var(--bg-void)',borderRadius:6,border:'1px solid var(--border)'}}>
                      <span className="icon-picker-vorschau"><GegenstandBild g={itf} /></span>
                      <div>
                        <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:'var(--gold)'}}>Ausgewählt</div>
                        <div style={{fontSize:12,color:'var(--text-muted)'}}>Klicke ein Icon um es auszuwählen</div>
                      </div>
                    </div>
                    {ICON_CATS.map(cat=>(
                      <div key={cat.label} style={{marginBottom:10}}>
                        <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.1em',marginBottom:5}}>{cat.label}</div>
                        <div className="icon-picker-grid">
                          {cat.icons.map(ic=>(
                            <button key={ic} className={"icon-picker-btn"+(gleich(itf.icon, ic)?" selected":"")}
                              title={(window.HB_IKONEN && window.HB_IKONEN.bildLabel && window.HB_IKONEN.bildLabel(ic)) || ''}
                              onClick={()=>{setItf(p=>({...p,icon:ic}));setShowIconPicker(false);}}>
                              <GegenstandBild zeichen={ic} />
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="form-actions" style={{marginTop:12}}>
                      <button className="btn-cancel" onClick={()=>setShowIconPicker(false)}>Schließen</button>
                    </div>
                  </div>
                </div>
              );
            })()}
            <ReiterSeite k="allgemein" aktiv={reiterVon('item', 'allgemein')}>
              {/* DB item templates — only shown when creating new */}
              {!itfEditId && (() => {
                const activeItems = isDmMode
                  ? [...(dmLibrary.item||[]), ...(userLibrary.item||[])]
                  : (userLibrary.item||[]);
                if (activeItems.length === 0) return null;
                return (
                  <div style={{marginBottom:12,paddingBottom:12,borderBottom:'1px solid var(--border)'}}>
                    <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                      <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:isDmMode?'var(--f-c060a0, #c060a0)':'var(--gold)',letterSpacing:'0.15em',textTransform:'uppercase'}}>
                        {isDmMode?'🔮 DM-Datenbank':'📚 Aus Datenbank'}
                      </div>
                      <div style={{fontSize:10,color:'var(--text-muted)',fontStyle:'italic'}}>{activeItems.length} Einträge</div>
                    </div>
                    <input className="form-input" style={{marginBottom:6,padding:'5px 10px',fontSize:12}} placeholder="Suchen..."
                      onChange={e=>{
                        const q=e.target.value.toLowerCase();
                        const wrap=e.target.closest('.form-modal').querySelector('.db-item-list');
                        if(wrap)[...wrap.children].forEach(c=>{c.style.display=c.dataset.name.includes(q)?'':'none';});
                      }}
                    />
                    {/* Kopie statt Verweis: der uebernommene Gegenstand bleibt
                        eigenstaendig, auch wenn ihn jemand im Spiel veraendert.
                        libRef haelt fest, woraus er entstanden ist — damit
                        bleibt spaeter ein "aus der Datenbank auffrischen"
                        moeglich, ohne dass die Datenbank heute schon stabile
                        Kennungen braeuchte. */}
                    <div className="db-item-list" style={{display:'flex',flexWrap:'wrap',gap:5,maxHeight:110,overflowY:'auto'}}>
                      {activeItems.map((item,i)=>{
                        const r=RARITIES.find(x=>x.key===item.rarity)||RARITIES[0];
                        const isDmItem = isDmMode && (dmLibrary.item||[]).some(d=>d.name===item.name);
                        return (
                          <button key={i} data-name={(item.name||'').toLowerCase()}
                            onClick={()=>setItf({...newItem(),...item,id:Date.now().toString(),libRef:item.name})}
                            title={item.description||item.source||''}
                            style={{padding:'3px 10px',borderRadius:12,fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,cursor:'pointer',
                              border:'1px solid '+(isDmItem?'#c060a060':r.color+'60'),
                              background:isDmItem?'rgba(192,96,160,0.12)':r.color+'15',
                              color:tinte(isDmItem?'#c060a0':r.color),letterSpacing:'0.05em'}}>
                            {item.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="form-grid">
                <div className="form-group form-full">
                  <div className="form-label">Name</div>
                  <div style={{display:'flex',gap:8,alignItems:'center'}}>
                    <button onClick={()=>setShowIconPicker(true)}
                      style={{fontSize:24,width:42,height:42,borderRadius:6,border:'1px solid var(--border)',background:'var(--bg-card)',cursor:'pointer',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}
                      title="Icon wählen">
                      <GegenstandBild g={itf} />
                    </button>
                    <input className="form-input" style={{flex:1}} placeholder="z.B. Trank der Heilung" value={itf.name} onChange={e=>setItf({...itf,name:e.target.value})} autoFocus/>
                  </div>
                </div>
                <div className="form-group">
                  <div className="form-label">Seltenheit</div>
                  <select className="form-select" value={itf.rarity} onChange={e=>setItf({...itf,rarity:e.target.value})}>
                    {RARITIES.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <div className="form-label">Menge</div>
                  <ZahlFeld className="form-input" min="1" wert={itf.qty} onWert={v =>setItf({...itf,qty:v})} />
                </div>
                <div className="form-group">
                  <div className="form-label">Gewicht (kg, optional)</div>
                  <input className="form-input" type="number" min="0" step="0.1" placeholder="z.B. 1.5" value={itf.weight} onChange={e=>setItf({...itf,weight:e.target.value})} />
                </div>
                {/* Was ein Stück wert ist — daran rechnet der Laden, was er
                    beim Verkaufen bietet. */}
                <div className="form-group">
                  <div className="form-label">Wert je Stück (GM, optional)</div>
                  <GoldFeld className="form-input" placeholder="z.B. 50" kupfer={itf.wert}
                    onKupfer={k=>setItf(f=>({...f, wert: k}))} />
                </div>
                <div className="form-group form-gross">
                  <div className="form-label">Erhalten durch (optional)</div>
                  <input className="form-input" placeholder="z.B. Gefunden in Dungeon, Kauf beim Händler..." value={itf.source||''} onChange={e=>setItf({...itf,source:e.target.value})} />
                </div>
                <div className="form-group form-full">
                  <div className="form-label">Beschreibung (optional)</div>
                  <RichEditor value={itf.description} onChange={v=>setItf({...itf,description:v})} placeholder="Wirkung, Eigenschaften..." rows={3} />
                </div>
                <div className="form-group form-full">
                  <div className="form-label">Tags (Enter oder Komma zum Hinzufügen)</div>
                  <div className="tag-input-wrap" onClick={e=>e.currentTarget.querySelector('input').focus()}>
                    {(itf.tags||[]).map(t=>(
                      <span key={t} className="tag-chip">{t}<button className="tag-chip-del" onClick={()=>setItf({...itf,tags:(itf.tags||[]).filter(x=>x!==t)})}>×</button></span>
                    ))}
                    <input className="tag-text-input" placeholder={(itf.tags||[]).length===0?"z.B. Waffe, Ruestung, Quest...":""}
                      onKeyDown={e=>{
                        const v=e.target.value.trim();
                        if((e.key==="Enter"||e.key===",")&&v){e.preventDefault();const t=v.replace(/,/g,"").trim();if(t&&!(itf.tags||[]).includes(t))setItf({...itf,tags:[...(itf.tags||[]),t]});e.target.value="";}
                        if(e.key==="Backspace"&&!e.target.value&&(itf.tags||[]).length>0)setItf({...itf,tags:(itf.tags||[]).slice(0,-1)});
                      }}
                      onBlur={e=>{
                        const v=e.target.value.trim().replace(/,/g,"");
                        if(v&&!(itf.tags||[]).includes(v)){setItf({...itf,tags:[...(itf.tags||[]),v]});e.target.value="";}
                      }} />
                  </div>
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="ausruestung" aktiv={reiterVon('item', 'allgemein')}>
              <div className="form-grid">
                {/* Ausruestungsplatz: erst damit taucht das Stueck in der
                    Auswahl eines Platzes auf. Ohne Angabe bleibt es ein reiner
                    Inventargegenstand, so wie bisher. */}
                <div className="form-group">
                  <div className="form-label">Ausrüstungsplatz</div>
                  <select className="form-select" value={itf.gearKind||''} onChange={e=>{
                    const k = e.target.value;
                    const art = k==='ruestung' ? (itf.armorType && itf.armorType!=='shield' ? itf.armorType : 'light')
                              : k==='schild'   ? 'shield' : '';
                    const basis = (ARMOR_KINDS.find(a=>a.key===art)||{}).basis || 0;
                    setItf({...itf, gearKind:k, armorType:art, baseAC: art ? (+itf.baseAC || basis) : 0});
                  }}>
                    {GEAR_KINDS.map(g=><option key={g.key} value={g.key}>{g.label}</option>)}
                  </select>
                </div>
                {itf.gearKind==='ruestung' && (
                  <div className="form-group">
                    <div className="form-label">Rüstungsart</div>
                    <select className="form-select" value={itf.armorType||'light'} onChange={e=>{
                      const art = e.target.value;
                      setItf({...itf, armorType:art, baseAC:(ARMOR_KINDS.find(a=>a.key===art)||{}).basis||0});
                    }}>
                      {ARMOR_KINDS.filter(a=>a.key&&a.key!=='shield').map(a=><option key={a.key} value={a.key}>{a.label}</option>)}
                    </select>
                  </div>
                )}
                {(itf.gearKind==='ruestung'||itf.gearKind==='schild') && (
                  <div className="form-group">
                    <div className="form-label">{itf.gearKind==='schild'?'Bonus zur RK':'Basis-RK'}</div>
                    <ZahlFeld className="form-input" min="0" max="25" wert={itf.baseAC||0}
                      onWert={v =>setItf({...itf,baseAC:v})} />
                  </div>
                )}
                {itf.gearKind && (
                  <div className="form-group">
                    <div className="form-label">Magischer RK-Bonus</div>
                    <ZahlFeld className="form-input" min="-5" max="10" wert={itf.acBonus||0}
                      placeholder="z.B. +1" onWert={v =>setItf({...itf,acBonus:v})} />
                  </div>
                )}
                {itf.gearKind && (
                  <div className="form-group form-full">
                    <div className="form-label">Gehört zu einem Set (optional)</div>
                    <input className="form-input" list="hb-set-namen-inv" value={itf.setName||''}
                      onChange={e=>setItf({...itf,setName:e.target.value})}
                      placeholder="z.B. Hain des Ersten Lichts" />
                    <datalist id="hb-set-namen-inv">
                      {[...new Set([
                        ...((userLibrary.item||[]).map(e=>e.setName)),
                        ...((isDmMode ? (dmLibrary.item||[]) : []).map(e=>e.setName)),
                        ...((cur && cur.inventory || []).map(i=>i.setName)),
                      ].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de')).map(n=><option key={n} value={n}/>)}
                    </datalist>
                  </div>
                )}
                {itf.gearKind && (
                  <div className="form-group form-full">
                    <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic',fontFamily:"'Roboto Condensed',sans-serif"}}>
                      {itf.gearKind==='ruestung' && ((ARMOR_KINDS.find(a=>a.key===itf.armorType)||{}).hinweis||'')+' — RK '+(itf.baseAC||0)+(itf.acBonus?' + '+itf.acBonus+' (magisch)':'')}
                      {itf.gearKind==='schild'   && 'Gibt +'+((+itf.baseAC||0)+(+itf.acBonus||0))+' auf die RK, wenn es in der Nebenhand steckt'}
                      {itf.gearKind!=='ruestung' && itf.gearKind!=='schild' && (itf.acBonus?'+'+itf.acBonus+' zur RK, solange getragen':'Wirkt über seine Effekte, solange getragen')}
                    </div>
                  </div>
                )}
              </div>
            </ReiterSeite>
            <ReiterSeite k="benutzen" aktiv={reiterVon('item', 'allgemein')}>
              <div className="form-grid">
              <div className="reiter-abschnitt">Verbrauch</div>
              {/* Was „Benutzen“ am Bogen abzieht — ein Stück (Trank, Pfeil)
                  oder eine Ladung (Zauberstab). Ohne Angabe gibt es den
                  Knopf nicht. Alte Gegenstände mit dem Kampf-Haken galten
                  schon immer als Verbrauchsgut (gegenstandNutzung). */}
              <div className="form-group form-halb">
                <div className="form-label">Beim Benutzen</div>
                <select className="form-select" value={gegenstandNutzung(itf)}
                  onChange={e=>{
                    const n = e.target.value;
                    setItf(f=>({...f, nutzung:n,
                      ladungen: n==='ladung' ? {max:3, used:0, auffuellen:'lang', ...(f.ladungen||{})} : f.ladungen}));
                  }}>
                  <option value="">Nichts — kein Benutzen-Knopf</option>
                  <option value="stueck">Ein Stück verbrauchen (Trank, Schriftrolle, Munition)</option>
                  <option value="ladung">Eine Ladung verbrauchen (Zauberstab, Stecken)</option>
                </select>
              </div>
              {gegenstandNutzung(itf)==='ladung' ? (() => {
                const l = ladungenStand(itf);
                const setL = (teil) => setItf(f=>({...f, ladungen:{...(f.ladungen||{}), ...teil}}));
                return (<>
                  <div className="form-group">
                    <div className="form-label">Ladungen höchstens</div>
                    <ZahlFeld className="form-input" min="1" max="99" wert={l.max||1}
                      onWert={v=>setL({max:Math.max(1, v||1), used:Math.min(l.used, Math.max(1, v||1))})} />
                  </div>
                  <div className="form-group">
                    <div className="form-label">Davon übrig</div>
                    <ZahlFeld className="form-input" min="0" max={l.max} wert={l.frei}
                      onWert={v=>setL({used:Math.max(0, l.max - Math.max(0, Math.min(l.max, v||0)))})} />
                  </div>
                  <div className="form-group">
                    <div className="form-label">Lädt sich auf</div>
                    <select className="form-select" value={(itf.ladungen||{}).auffuellen || ''}
                      onChange={e=>setL({auffuellen:e.target.value})}>
                      <option value="lang">bei langer Rast / Morgengrauen</option>
                      <option value="kurz">bei kurzer und langer Rast</option>
                      <option value="">nie — nur von Hand</option>
                    </select>
                  </div>
                  {(itf.ladungen||{}).auffuellen ? (
                    <div className="form-group">
                      <div className="form-label">Um (Würfel, leer = alle)</div>
                      <input className="form-input" placeholder="z.B. 1W6+1" value={(itf.ladungen||{}).wurf || ''}
                        onChange={e=>setL({wurf:e.target.value})} />
                    </div>
                  ) : null}
                </>);
              })() : (
                <div className="form-group form-halb" style={{justifyContent:'flex-end'}}>
                  <div className="reiter-hinweis">
                    {gegenstandNutzung(itf)==='stueck'
                      ? 'Benutzen zieht ein Stück von der Menge ab und schreibt es ins Log.'
                      : 'Für Dinge, die man nicht aufbraucht — Seil, Laterne, Rüstung.'}
                  </div>
                </div>
              )}
              <div className="reiter-abschnitt">Im Kampf</div>
                {/* Nur was hier angehakt ist, steht im Kampftracker zur Wahl —
                    Tränke, Schriftrollen, Öle. Sonst stünden dort auch das
                    Seil und die Winterdecke. */}
                <div className="form-group form-full">
                  <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>
                    <input type="checkbox" checked={!!itf.kampf}
                      onChange={e=>setItf({...itf,kampf:e.target.checked})}
                      style={{width:16,height:16,cursor:'pointer',accentColor:'var(--gold)'}} />
                    <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:12,color:'var(--text-secondary)'}}>
                      Steht im Zugfenster des Kampftrackers zur Wahl
                    </span>
                  </label>
                </div>
                {/* Was das Stück im Kampf tut — dieselben Felder wie am
                    Zauber, ohne den Grad: ein Trank hat keinen. Alles
                    freiwillig. Ohne diese Angaben bleibt der Gegenstand,
                    was er war, und im Zugfenster wird die Zahl getippt wie
                    bisher. Mit ihnen steht dort der Wurf, der Schalter
                    steht schon auf Heilung, und ein Rettungswurf
                    halbiert. */}
                {itf.kampf && (
                  <div className="form-group form-full">
                    <div className="form-label zauber-wirkung-kopf">
                      Wirkung im Kampf
                      <button type="button" className="btn-icon"
                        title="Würfel und Rettungswurf aus der Beschreibung übernehmen"
                        onClick={()=>setItf(f=>({...f, wirkung: {...(f.wirkung||{}),
                          ...wirkungAusText(f.description, f.tags)}}))}>
                        ↧ Aus der Beschreibung lesen
                      </button>
                    </div>
                    {/* Die Liste des Zugfensters steht dort und nicht hier. */}
                    <datalist id="hb-arten-item">
                      {SCHADENSARTEN.map(a => <option key={a} value={a} />)}
                    </datalist>
                    <div className="zauber-wirkung">
                      <label className="zw-feld">
                        <span>Art</span>
                        <select className="form-select" value={(itf.wirkung||{}).art || ''}
                          onChange={e=>setItf(f=>({...f, wirkung:{...(f.wirkung||{}), art:e.target.value}}))}>
                          <option value="">— keine —</option>
                          <option value="schaden">Schaden</option>
                          <option value="heilung">Heilung</option>
                          <option value="temp">Temporäre TP</option>
                        </select>
                      </label>
                      <label className="zw-feld">
                        <span>Würfel</span>
                        <input className="form-input" placeholder="2W4+2" value={(itf.wirkung||{}).wuerfel || ''}
                          onChange={e=>setItf(f=>({...f, wirkung:{...(f.wirkung||{}), wuerfel:e.target.value}}))} />
                      </label>
                      <label className="zw-feld">
                        <span>Schadensart</span>
                        <input className="form-input" list="hb-arten-item" placeholder="Feuer"
                          value={(itf.wirkung||{}).schadensart || ''}
                          onChange={e=>setItf(f=>({...f, wirkung:{...(f.wirkung||{}), schadensart:e.target.value}}))} />
                      </label>
                      <label className="zw-feld">
                        <span>Rettungswurf</span>
                        <select className="form-select" value={(itf.wirkung||{}).rettung || ''}
                          onChange={e=>setItf(f=>({...f, wirkung:{...(f.wirkung||{}), rettung:e.target.value}}))}>
                          <option value="">— keiner —</option>
                          {RETTUNGEN.map(r => <option key={r.k} value={r.k}>{r.l}</option>)}
                        </select>
                      </label>
                      <label className="zw-schalter">
                        <input type="checkbox" checked={!!(itf.wirkung||{}).halb}
                          onChange={e=>setItf(f=>({...f, wirkung:{...(f.wirkung||{}), halb:e.target.checked}}))} />
                        <span>Bestanden = halber Schaden</span>
                      </label>
                      <label className="zw-schalter">
                        <input type="checkbox" checked={!!(itf.wirkung||{}).flaeche}
                          onChange={e=>setItf(f=>({...f, wirkung:{...(f.wirkung||{}), flaeche:e.target.checked}}))} />
                        <span>Fläche — eine Zahl für alle</span>
                      </label>
                    </div>
                    <WirkungZustaende wirkung={itf.wirkung}
                      onWirkung={w=>setItf(f=>({...f, wirkung: w}))} />
                    {hatWirkung(itf.wirkung) && (
                      <div className="zw-probe">
                        Im Zugfenster steht dann: <b>{(itf.wirkung||{}).wuerfel || '—'}</b>
                        {(itf.wirkung||{}).art === 'heilung' ? ' als Heilung'
                          : (itf.wirkung||{}).art === 'temp' ? ' als temporäre TP' : ''}
                        {(itf.wirkung||{}).rettung
                          ? ' · Rettungswurf ' + (RETTUNG_KURZ[(itf.wirkung||{}).rettung] || '') : ''}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </ReiterSeite>
            <ReiterSeite k="effekte" aktiv={reiterVon('item', 'allgemein')}>
              <div className="form-grid">
                <div className="form-group form-full">
                  <div className="form-label">✦ Effekte</div>
                  <EffectEditor effects={itf.effects} onChange={v=>setItf({...itf,effects:v})}
                    hint="Wirken, solange der Gegenstand eingeschaltet ist." />
                  {(itf.effects||[]).length>0 && (
                    <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',marginTop:8}}>
                      <input type="checkbox" checked={!!itf.effectsActive}
                        onChange={e=>setItf({...itf,effectsActive:e.target.checked})}
                        style={{width:16,height:16,cursor:'pointer',accentColor:'var(--arcane-bright)'}} />
                      <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:12,color:'var(--text-secondary)'}}>Effekte wirken gerade (getragen / eingeschaltet)</span>
                    </label>
                  )}
                </div>
              </div>
            </ReiterSeite>
            <ReiterSeite k="bild" aktiv={reiterVon('item', 'allgemein')}>
              <div className="form-grid">
                {/* Image upload */}
                <div className="form-group form-full">
                  <div className="form-label">Bild (optional)</div>
                  {/* Verkleinert wird in der Ablage, und die haelt anders als
                      der Handbau davor auch die Transparenz eines PNG. */}
                  <BildAblage bild={itf.imageData} maxPx={1000} hoehe={110}
                    aufschrift={itf.imageData ? '🖼 Bild ändern' : '📷 Bild auswählen'}
                    onBild={(d)=>setItf(prev=>({...prev,imageData:d}))}
                    onWeg={()=>setItf(prev=>({...prev,imageData:''}))} />
                </div>
                {/* PDFs: ein Buch, ein Brief. Die Datei liegt auf dem Server,
                    der Gegenstand traegt nur den Verweis (2p-anhang.jsx). */}
                <div className="form-group form-full">
                  <div className="form-label">📎 Anhänge (PDF)</div>
                  <AnhangFeld anhaenge={itf.anhaenge} onLesen={setPdfLeser}
                    onAendern={(l)=>setItf(prev=>({...prev,anhaenge:l}))} />
                </div>
              </div>
            </ReiterSeite>
            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>{setShowIF(false);setItfEditId(null);}}>Abbrechen</button>
              <button className="btn-save" onClick={addItem}>{itfEditId ? '✓ Speichern' : '+ Hinzufügen'}</button>
            </div>
          </div>
        </Fenster>
      )}
      {/* Transfer Modal */}
      {showTransfer && cur && (() => {
        const transferItems = (cur.inventory||[]).filter(i=>transferSel.has(i.id));
        // DM heroes can transfer to anyone; normal heroes can only transfer to DM heroes if in DM mode
        const others = chars.filter(c => {
          if (c.id === sel || c.archived) return false;
          if (c.dmOnly) return isDmMode;  // DM heroes only visible when in DM mode
          return true;
        });
        return (
          <Fenster>
            <div className="form-modal" style={{maxWidth:420}}>
              <div className="form-title">➤ Gegenstände übergeben</div>
              <div style={{marginBottom:16}}>
                <div style={{fontSize:12,color:"var(--text-muted)",fontFamily:"'Roboto Condensed',sans-serif",marginBottom:8,letterSpacing:"0.1em",textTransform:"uppercase"}}>Ausgewählte Gegenstände</div>
                <div style={{background:"var(--bg-void)",borderRadius:4,padding:"8px 10px",maxHeight:140,overflowY:"auto"}}>
                  {transferItems.map(item=>{
                    const r = RARITIES.find(x=>x.key===item.rarity)||RARITIES[0];
                    return (
                      <div key={item.id} style={{display:"flex",alignItems:"center",gap:8,padding:"4px 0",borderBottom:"1px solid var(--border)"}}>
                        <span style={{flex:1,fontSize:13,color:"var(--text-primary)"}}>{item.name}</span>
                        <span style={{fontSize:11,color:tinte(r.color)}}>{r.label}</span>
                        <span style={{fontSize:12,color:"var(--text-muted)"}}>x{item.qty}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div style={{fontSize:12,color:"var(--text-muted)",fontFamily:"'Roboto Condensed',sans-serif",marginBottom:8,letterSpacing:"0.1em",textTransform:"uppercase"}}>An wen übergeben?</div>
              {!isDmMode && cur.dmOnly && (
                <div style={{fontSize:12,color:"var(--f-c060a0, #c060a0)",fontStyle:"italic",marginBottom:8,padding:"6px 10px",background:"rgba(192,96,160,0.08)",borderRadius:4,border:"1px solid rgba(192,96,160,0.2)"}}>
                  🔮 DM-Held kann nur im DM-Modus Gegenstände an normale Helden übergeben.
                </div>
              )}
              {others.length === 0 ? (
                <div style={{color:"var(--text-muted)",fontStyle:"italic",fontSize:13,marginBottom:16}}>Keine verfügbaren Charaktere in der Gruppe.</div>
              ) : (
                <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
                  {others.map(c=>{
                    const cc = klassenStil(c.charClass || 'Kämpfer', klassen);
                    return (
                      <button key={c.id}
                        onClick={()=>doTransfer(c.id, transferSel)}
                        style={{display:"flex",alignItems:"center",gap:10,padding:"10px 14px",
                          background:"var(--bg-card)",
                          border:"1px solid "+(c.dmOnly?"rgba(192,96,160,0.4)":"var(--border)"),
                          borderRadius:4,cursor:"pointer",textAlign:"left",transition:"border-color 0.15s"}}
                        onMouseEnter={e=>e.currentTarget.style.borderColor=c.dmOnly?"#c060a0":"#7ab8f5"}
                        onMouseLeave={e=>e.currentTarget.style.borderColor=c.dmOnly?"rgba(192,96,160,0.4)":"var(--border)"}>
                        <div style={{width:8,height:8,borderRadius:"50%",background:c.dmOnly?"#c060a0":cc.bg,border:"1px solid "+(c.dmOnly?"#c060a0":cc.border),flexShrink:0}}/>
                        <div style={{flex:1}}>
                          <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:13,color:c.dmOnly?"var(--f-c060a0, #c060a0)":"var(--text-primary)",display:"flex",alignItems:"center",gap:5}}>
                            {c.dmOnly && <span style={{fontSize:10}}>🔮</span>}
                            {c.name||"Unbenannt"}
                          </div>
                          <div style={{fontSize:11,color:"var(--text-muted)",marginTop:2}}>{c.charClass} · Stufe {c.level} · {(c.inventory||[]).length} Gegenst. im Inventar</div>
                        </div>
                        <div style={{color:c.dmOnly?"var(--f-c060a0, #c060a0)":"#7ab8f5",fontSize:16}}>➤</div>
                      </button>
                    );
                  })}
                </div>
              )}
              <button className="btn-icon" style={{width:"100%",justifyContent:"center"}} onClick={()=>setShowTransfer(false)}>Abbrechen</button>
            </div>
          </Fenster>
        );
      })()}

      {/* Coin Popover */}

      {/* Item Detail Modal */}
      {itemViewer && (() => {
        const item = itemViewer;
        const r = RARITIES.find(x=>x.key===item.rarity)||RARITIES[0];
        const icon = gegenstandZeichen(item);
        return (
          <Fenster onClick={()=>setItemViewer(null)} leiste={{id: 'gegenstand', titel: item.name || 'Gegenstand', symbol: icon}}>
            <div className="form-modal" style={{maxWidth:460,padding:0,overflow:'hidden',maxHeight:'85vh',display:'flex',flexDirection:'column'}} onClick={e=>e.stopPropagation()}>
              {/* Header */}
              <div style={{background:`linear-gradient(180deg, ${r.color}30 0%, ${r.color}14 100%), var(--bg-card)`,borderBottom:`1px solid ${r.color}55`,padding:'16px 18px 14px',display:'flex',gap:14,alignItems:'flex-start'}}>
                <div className="gegenstand-bild-gross"><GegenstandBild zeichen={icon} /></div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:15,fontWeight:700,color:'var(--text-primary)',textTransform:'uppercase',letterSpacing:'0.06em',lineHeight:1.3}}>{item.name}</div>
                  <div style={{fontFamily:"'Roboto',sans-serif",fontSize:12,color:'var(--parchment-dim)',marginTop:4,fontStyle:'italic'}}>
                    {r.label}
                    {item.qty>1?` · ×${item.qty}`:''}
                    {gegenstandNutzung(item)==='ladung' ? ` · ${ladungenStand(item).frei}/${ladungenStand(item).max} Ladungen` : ''}
                    {item.weight?` · ${item.weight} kg`:''}
                  </div>
                </div>
                {/* Minimieren und Schließen setzt der Fensterrahmen daneben —
                    ein eigenes Kreuz hier stand doppelt. */}
              </div>
              {/* Body */}
              <div style={{padding:'14px 18px',background:'var(--bg-panel)',display:'flex',gap:14,overflowY:'auto',flex:1}}>
                {item.imageData && (
                  <div style={{flexShrink:0,width:110,height:110,borderRadius:6,overflow:'hidden',border:`2px solid ${r.color}60`,cursor:'zoom-in',background:'var(--bg-void)',display:'flex',alignItems:'center',justifyContent:'center'}}
                    onClick={()=>setImgViewer({name:item.name,imageData:item.imageData})}>
                    <img src={item.imageData} alt={item.name}
                      style={{maxWidth:'100%',maxHeight:'100%',objectFit:'contain',display:'block'}} />
                  </div>
                )}
                <div style={{flex:1,minWidth:0}}>
                  {item.description && (
                    <div style={{fontFamily:"'Roboto',sans-serif",fontSize:13,color:'var(--text-secondary)',lineHeight:1.6,marginBottom:8}}
                      dangerouslySetInnerHTML={{__html:sanitizeHtml(item.description)}} />
                  )}
                  {/* Angehaengte PDFs — ein Buch, ein Brief: hier schlaegt man sie auf. */}
                  {(item.anhaenge||[]).length>0 && (
                    <div className="inv-anhaenge" style={{marginBottom:8}}>
                      {item.anhaenge.map((a,ai)=>(
                        <button key={a.id||ai} type="button" className="inv-anhang"
                          onClick={e=>{e.stopPropagation();setPdfLeser(a);}}>📖 {a.name}</button>
                      ))}
                    </div>
                  )}
                  {item.source && (
                    <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:6}}>📦 {item.source}</div>
                  )}
                  {(item.tags||[]).length>0 && (
                    <div style={{display:'flex',flexWrap:'wrap',gap:4}}>
                      {(item.tags||[]).map(t=><span key={t} className="inv-tag">{t}</span>)}
                    </div>
                  )}
                  {(item.gearKind || item.setName) && (
                    <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:'var(--text-muted)',marginBottom:6,lineHeight:1.6}}>
                      {item.gearKind && <div>🛡 Platz: <span style={{color:'var(--text-secondary)'}}>{(GEAR_KINDS.find(g=>g.key===item.gearKind)||{}).label}</span>
                        {item.armorType==='shield' && ' · +'+(+item.baseAC||2)+' RK'}
                        {item.armorType && item.armorType!=='shield' && ' · Basis '+(+item.baseAC||0)}
                        {(+item.acBonus||0)!==0 && ' · '+((+item.acBonus)>=0?'+':'')+(+item.acBonus)+' RK magisch'}
                      </div>}
                      {item.setName && <div>✦ Set: <span style={{color:'var(--text-secondary)'}}>{item.setName}</span></div>}
                    </div>
                  )}
                  {(item.effects||[]).length>0 && (() => {
                    // Ein Stueck in einem Platz wirkt, ohne dass jemand es
                    // zusaetzlich einschalten muesste — sonst stuende hier
                    // "Ruht" an einer angelegten Ruestung.
                    const imPlatz = gearWornList.some(x => x.k==='i' && x.obj.id===item.id);
                    const wirkt = imPlatz || !!item.effectsActive;
                    return (
                      <div style={{marginTop:10}}>
                        <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,fontWeight:700,letterSpacing:'0.1em',textTransform:'uppercase',color:'var(--arcane-bright)',marginBottom:5}}>✦ Effekte</div>
                        <div style={{display:'flex',flexWrap:'wrap',gap:4,opacity:wirkt?1:0.5,marginBottom:7}}>
                          {(item.effects||[]).map(e=><span key={e.id} className="fx-chip">{EFFECT_LABELS[e.target]||e.target} {effectText(e)}</span>)}
                        </div>
                        {imPlatz ? (
                          <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:'var(--gold)'}}>✦ Wirkt, weil angelegt</div>
                        ) : (
                          /* Ein- und ausschalten ohne Umweg über den Bearbeiten-Dialog:
                             ein Amulett legt man im Spiel oft ab und wieder an. */
                          <button className="btn-icon" style={{fontSize:11,padding:'5px 10px'}}
                            onClick={()=>{
                              const next = !item.effectsActive;
                              updItem(item.id,{effectsActive:next});
                              setItemViewer({...item, effectsActive:next});
                            }}>
                            {item.effectsActive ? '✦ Wirkt — ausschalten' : '◇ Ruht — einschalten'}
                          </button>
                        )}
                      </div>
                    );
                  })()}
                  {!item.description && !item.source && (item.tags||[]).length===0 && (item.effects||[]).length===0 && (
                    <div style={{fontFamily:"'Roboto',sans-serif",fontSize:13,color:'var(--text-muted)',fontStyle:'italic'}}>Keine weiteren Infos.</div>
                  )}
                </div>
              </div>
              {/* Footer */}
              <div style={{display:'flex',gap:8,padding:'10px 18px',background:'var(--bg-deep)',borderTop:'1px solid var(--border)'}}>
                {gegenstandNutzung(item) && darfBearbeiten && (
                  <button className="btn-benutzen" disabled={gegenstandVorrat(item) <= 0}
                    title={gegenstandVorrat(item) <= 0 ? 'Nichts mehr übrig' : 'Benutzen — zieht ' + (gegenstandNutzung(item)==='ladung' ? 'eine Ladung' : 'ein Stück') + ' ab und schreibt es ins Log'}
                    onClick={()=>gegenstandEinsetzen(item.id)}>▶ Benutzen</button>
                )}
                <button className="btn-icon" style={{flex:1}} onClick={()=>{setItemViewer(null);setItf({...item});setItfEditId(item.id);setShowIF(true);}}>✎ Bearbeiten</button>
                <button style={{padding:'8px 14px',background:'rgba(180,60,60,0.15)',border:'1px solid rgba(180,60,60,0.4)',borderRadius:3,color:'var(--f-e07070, #e07070)',cursor:'pointer',fontFamily:"'Roboto Condensed',sans-serif",fontSize:11}}
                  onClick={()=>{setItemViewer(null);delItem(item.id);}}>✕ Löschen</button>
                <button className="btn-cancel" onClick={()=>setItemViewer(null)}>Schließen</button>
              </div>
            </div>
          </Fenster>
        );
      })()}

      {/* Waffen-Detailansicht — oeffnet sich beim Antippen einer Waffenkarte */}
      {weaponViewer && cur && (() => {
        const w = (cur.weapons||[]).find(x=>x.id===weaponViewer);
        if (!w) return null;
        const { bonus, dmgStr } = weaponStats(w);
        const attrLabel = (WATTRS.find(a=>a.key===(w.attrKey||"str")) || WATTRS[0]).label;
        const dc = DTYPE_COLORS[w.damageType] || "#a07050";
        const stats = [
          {l:"Angriff",   v:(bonus>=0?"+"+bonus:""+bonus), c:"var(--gold)"},
          {l:"Schaden",   v:dmgStr,                        c:"var(--text-primary)"},
          {l:"Schadensart",v:w.damageType||"—",            c:"var(--text-primary)"},
          {l:"Reichweite",v:w.range||"—",                  c:"var(--text-primary)"},
          {l:"Attribut",  v:attrLabel,                     c:"var(--text-primary)"},
          {l:"Übung",     v:w.proficient?"Ja":"Nein",      c:w.proficient?"var(--gold)":"var(--text-muted)"},
        ];
        return (
          <Fenster onClick={()=>setWeaponViewer(null)} leiste={{id: 'waffe', titel: w.name || 'Waffe', symbol: '⚔'}}>
            <div className="form-modal" style={{maxWidth:460,padding:0,overflow:'hidden',maxHeight:'85vh',display:'flex',flexDirection:'column'}} onClick={e=>e.stopPropagation()}>
              {/* Kopf: nach Schadensart getoenter Balken, wie bei den Gegenständen */}
              <div style={{background:`linear-gradient(180deg, ${dc}30 0%, ${dc}14 100%), var(--bg-card)`,borderBottom:`1px solid ${dc}55`,padding:'14px 18px 12px',display:'flex',gap:12,alignItems:'flex-start'}}>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:15,fontWeight:700,color:'var(--text-primary)',textTransform:'uppercase',letterSpacing:'0.06em',lineHeight:1.3}}>{w.name||"Waffe"}</div>
                  <div style={{fontFamily:"'Roboto',sans-serif",fontSize:12,color:'var(--parchment-dim)',marginTop:4,fontStyle:'italic'}}>
                    {w.equipped ? "Ausgerüstet" : "Abgelegt"}{w.damageType?` · ${w.damageType}`:''}
                  </div>
                </div>
                {/* Das Kreuz setzt der Fensterrahmen — siehe Gegenstand. */}
              </div>
              {/* Körper */}
              <div style={{padding:'14px 18px',background:'var(--bg-panel)',overflowY:'auto',flex:1}}>
                <div style={{display:'flex',gap:14,alignItems:'flex-start'}}>
                  {w.imageData && (
                    <div style={{flexShrink:0,width:120,height:120,borderRadius:6,overflow:'hidden',border:'1px solid var(--border)',cursor:'zoom-in',background:'radial-gradient(circle at 50% 45%, var(--bg-hover) 0%, var(--bg-void) 100%)',display:'flex',alignItems:'center',justifyContent:'center'}}
                      onClick={()=>setImgViewer({name:w.name,imageData:w.imageData})}>
                      <img src={w.imageData} alt={w.name}
                        style={{maxWidth:'88%',maxHeight:'88%',objectFit:'contain',display:'block',filter:'drop-shadow(0 3px 7px rgba(0,0,0,0.65))'}} />
                    </div>
                  )}
                  <div style={{flex:1,minWidth:0,display:'grid',gridTemplateColumns:'1fr 1fr',gap:'8px 10px'}}>
                    {stats.map(s => (
                      <div key={s.l}>
                        <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,fontWeight:700,letterSpacing:'0.1em',textTransform:'uppercase',color:'var(--text-muted)'}}>{s.l}</div>
                        <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:15,color:s.c,lineHeight:1.3}}>{s.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
                {(w.effects||[]).length>0 && (
                  <div style={{marginTop:14}}>
                    <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,fontWeight:700,letterSpacing:'0.1em',textTransform:'uppercase',color:'var(--arcane-bright)',marginBottom:5}}>
                      ✦ Effekte {w.equipped ? '· wirken' : '· ruhen (nicht angelegt)'}
                    </div>
                    <div style={{display:'flex',flexWrap:'wrap',gap:4,opacity:w.equipped?1:0.5}}>
                      {(w.effects||[]).map(e=><span key={e.id} className="fx-chip">{EFFECT_LABELS[e.target]||e.target} {effectText(e)}</span>)}
                    </div>
                  </div>
                )}
                {(w.properties||[]).length>0 && (
                  <div style={{marginTop:14}}>
                    <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,fontWeight:700,letterSpacing:'0.1em',textTransform:'uppercase',color:'var(--text-muted)',marginBottom:5}}>Eigenschaften</div>
                    <div style={{display:'flex',flexWrap:'wrap',gap:4}}>
                      {(w.properties||[]).map(p=><span key={p} className="prop-tag">{p}</span>)}
                    </div>
                  </div>
                )}
                {w.description && w.description.trim() && (
                  <div style={{marginTop:14,fontFamily:"'Roboto',sans-serif",fontSize:13,color:'var(--text-secondary)',lineHeight:1.6}}
                    dangerouslySetInnerHTML={{__html:sanitizeHtml(w.description)}} />
                )}
              </div>
              {/* Fuß */}
              <div style={{display:'flex',gap:8,padding:'10px 18px',background:'var(--bg-deep)',borderTop:'1px solid var(--border)',flexWrap:'wrap'}}>
                <button className="btn-icon" style={{flex:1}} onClick={()=>toggleEquipped(w.id)}>⚔ {w.equipped?"Ablegen":"Anlegen"}</button>
                {bogenModus && darfBearbeiten && <>
                <button className="btn-icon" style={{flex:1}} onClick={()=>{setWeaponViewer(null);setWf({...w,properties:w.properties||[]});setWfEditId(w.id);setShowWF(true);}}>✎ Bearbeiten</button>
                <button style={{padding:'8px 14px',background:'rgba(180,60,60,0.15)',border:'1px solid rgba(180,60,60,0.4)',borderRadius:3,color:'var(--f-e07070, #e07070)',cursor:'pointer',fontFamily:"'Roboto Condensed',sans-serif",fontSize:11}}
                  onClick={()=>{setWeaponViewer(null);delWeapon(w.id);}}>✕ Löschen</button>
                </>}
              </div>
            </div>
          </Fenster>
        );
      })()}

      {/* Image Viewer Modal */}
      {/* Die Bühne der Ankündigungen: über allem, nimmt keinen Klick an. */}
      <AnkuendigungsBuehne />
      {pdfLeser && (
        <PdfLeser anhang={pdfLeser} server={serverCreds().url} onZu={()=>setPdfLeser(null)} />
      )}
      {imgViewer && (
        <div className="form-overlay" style={{background:'rgba(0,0,0,0.85)'}} onClick={()=>setImgViewer(null)}>
          <div style={{maxWidth:'90vw',maxHeight:'90vh',display:'flex',flexDirection:'column',alignItems:'center',gap:12}} onClick={e=>e.stopPropagation()}>
            <img src={imgViewer.imageData} alt={imgViewer.name}
              style={{maxWidth:'85vw',maxHeight:'80vh',objectFit:'contain',borderRadius:8,boxShadow:'0 8px 40px rgba(0,0,0,0.8)',border:'2px solid rgba(232,213,163,0.18)'}} />
            <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:14,color:'var(--parchment)',letterSpacing:'0.1em',textTransform:'uppercase'}}>{imgViewer.name}</div>
            <button onClick={()=>setImgViewer(null)}
              style={{padding:'6px 20px',fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,background:'rgba(232,213,163,0.10)',border:'1px solid rgba(232,213,163,0.28)',color:'var(--text-secondary)',borderRadius:4,cursor:'pointer',letterSpacing:'0.08em'}}>
              ✕ Schließen
            </button>
          </div>
        </div>
      )}

      {/* Adventure Log Modal */}
      {showAdventLog && <AdventureLog onClose={()=>setShowAdventLog(false)} isDmMode={isDmMode} abenteuer={abenteuer} />}

      {rastAnsage && (
        <RastAnsage regel={rastRegel} vorlage={rastAnsage === true ? null : rastAnsage}
          onRegel={(r)=>advSpeichern(abenteuer.map(a => a.id === advId ? {...a, rastRegel: r} : a))}
          onAbbrechen={()=>setRastAnsage(false)} onAnsagen={rastSetzen} mitChronik={isDmMode}
          helden={advChars.filter(c => !c.archived && c.dmOnly !== true)} />
      )}
      {rast && (rastOffen || (rastGesehen.current !== rast.id
          && chars.some(c => (rast.fuer || []).includes(c.id) && darfSchreiben(c) && !isDmMode
                             && !(rast.antworten || []).some(a => a.charId === c.id)))) && (
        <RastFenster rast={rast} isDmMode={isDmMode} setDefs={setDefs}
          helden={advChars}
          meine={chars.filter(c => !c.archived && (rast.fuer || []).includes(c.id)
            && (isDmMode ? true : eigeneHeldenIds.includes(c.id)) && darfSchreiben(c))}
          onUebernehmen={rastUebernehmen}
          onAbraeumen={()=>appConfirm('Die Rast beenden? Wer noch nicht übernommen hat, kann es danach nicht mehr.',
            ()=>rastSetzen(null), 'Beenden')}
          onSchliessen={()=>{ rastGesehen.current = rast.id; setRastOffen(false); }} />
      )}

      {/* Post: wer hier sitzt, schreibt jedem — die Spielleitung als
          Spielleitung, ein Spieler als einer seiner Helden. Empfangen kann
          ein Held, der einem Konto gehört. */}
      {postOffen && (
        <PostFenster post={post} dm={isDmMode}
          meine={advChars.filter(c => eigeneHeldenIds.includes(c.id) && !c.archived && !istNsc(c))}
          partner={[
            ...(isDmMode ? [] : [{charId: '', name: 'Spielleitung'}]),
            ...advChars.filter(c => !c.archived && !istNsc(c) && (besitzer || {})[c.id]
                                    && (isDmMode || !eigeneHeldenIds.includes(c.id)))
                       .map(c => ({charId: c.id, name: c.name || 'Held'})),
          ]}
          onSchreiben={postSchreiben} onGelesen={postGelesen}
          onLoeschen={(id)=>appConfirm('Diesen Zettel löschen?', ()=>postLoeschen(id), 'Löschen')}
          onSchliessen={()=>setPostOffen(false)} />
      )}

      {ladenOffen && (
        <LadenFenster laden={laden} isDmMode={isDmMode}
          helden={chars.filter(c => !c.archived && (c.adventure || advId) === advId
            && darfSchreiben(c))}
          onKaufen={ladenKaufen} onVerkaufen={ladenVerkaufen}
          onBearbeiten={()=>setLadenBearbeiten(true)}
          onAbraeumen={ladenAbraeumen}
          onSchliessen={()=>setLadenOffen(false)} />
      )}
      {ladenBearbeiten && (
        <LadenBearbeiten laden={laden} gegenstaende={(userLibrary || {}).item || []}
          onAbbrechen={()=>setLadenBearbeiten(false)} onSpeichern={ladenSpeichern} />
      )}

      {beuteAnlegen && (
        <BeuteAnlegen gegenstaende={(userLibrary || {}).item || []}
          onAbbrechen={()=>setBeuteAnlegen(false)} onHinlegen={beuteHinlegen} />
      )}
      {beute && beuteOffen && (
        <BeuteFenster beute={beute} helden={beuteHelden} isDmMode={isDmMode}
          darfNehmen={darfSchreiben} onNehmen={beuteNehmen}
          onSchliessen={()=>setBeuteOffen(false)}
          onAbschliessen={beuteAbschliessen} onAbraeumen={beuteWegraeumen}
          onAendern={isDmMode ? beuteStueckAendern : null} />
      )}

      {probe && (
        <ProbenBalken probe={probe} isDmMode={isDmMode} setDefs={setDefs}
          meine={chars.filter(c => !c.archived && (c.adventure || advId) === advId
            && (isDmMode ? c.id === sel : darfSchreiben(c)))}
          onAntwort={probeAntworten} onAbraeumen={probeAbraeumen}
          onNachricht={isDmMode ? probeNachricht : null} />
      )}
      {probeAnsagen && (
        <ProbenAnsage vorlage={probeAnsagen === true ? null : probeAnsagen}
          onAbbrechen={()=>setProbeAnsagen(false)} onAnsagen={probeSetzen}
          helden={advChars.filter(c => !c.archived && c.dmOnly !== true)} />
      )}

      {austausch && (
        <BogenAustausch chars={advChars} advName={advName} istNscListe={listeArt === 'nsc'}
          onEinspielen={boegenEinspielen} onSchliessen={()=>setAustausch(false)} />
      )}

      {tagebuch && (
        <TagebuchFenster sitzungen={tbDaten.sitzungen} ich={tbDaten.ich} dm={tbDaten.dm}
          server={serverCreds().url} laedt={tbLaedt} fehler={tbFehler} logs={tbLogs}
          chars={advChars.filter(c => !c.archived && !istNsc(c))}
          chronikZeit={zeitDerUhr(chronik, advId)}
          onLogs={tagebuchLogs}
          onNeu={(spielzeit) => tagebuchTun((url, code) => apiTagebuchSitzung(url, code, advId,
            {datum: tbHeute(), titel: '', spielzeit: spielzeit || ''}))}
          onSitzung={(s) => tagebuchTun((url, code) => apiTagebuchSitzung(url, code, advId, s))}
          onSitzungWeg={(s) => appConfirm('„' + tbSitzungTitel(s) + '“ wird mit allen Einträgen und Bildern gelöscht. Das lässt sich nicht rückgängig machen.',
            () => tagebuchTun((url, code) => apiTagebuchAbendWeg(url, code, advId, s.id)), 'Löschen')}
          onEintrag={(id, text, nurDm, charId, charName) => tagebuchTun((url, code) =>
            apiTagebuchEintrag(url, code, advId, id, {text, nurDm, charId, charName}))}
          onStueck={(id, teil) => { const {url, code} = serverCreds(); return apiTagebuchStueck(url, code, advId, id, teil); }}
          onFertig={tagebuchLaden}
          onBildWeg={(b) => tagebuchTun((url, code) => apiTagebuchBildWeg(url, code, advId, b.id))}
          onZu={()=>setTagebuch(null)} />
      )}
      {assistent && (
        <CharakterAssistent klassen={klassen} talente={(userLibrary || {}).talent || []}
          onAbbrechen={()=>setAssistent(false)}
          onVonHand={()=>{ setAssistent(false); openNew(); }}
          onFertig={assistentFertig} />
      )}

      {aufstieg && (
        <StufenAufstieg char={aufstieg} talente={(userLibrary || {}).talent || []}
          eigeneMerkmale={(userLibrary || {}).merkmal || []}
          onAbbrechen={()=>setAufstieg(null)}
          onUebernehmen={aufstiegUebernehmen} />
      )}



      {/* Server Setup Modal */}
      {/* Die Ausgabe-Nummer in der Heldenleiste führt hierher. */}
      {patchnotesOffen && <PatchnotesFenster onSchliessen={()=>setPatchnotesOffen(false)} />}

      {showDB && (() => {
        // Gegner nur im DM-Modus: sie liegen in einer eigenen Tabelle
        // hinter dem DM-Passwort, damit Spieler die Werte nicht abrufen.
        const types = [{k:'spell',label:'Zauber',icon:'📖'},{k:'weapon',label:'Waffen',icon:'⚔'},{k:'wildshape',label:'Tiere',icon:'🐺'},{k:'item',label:'Gegenstände',icon:'🎒'},{k:'set',label:'Sets',icon:'✦'},{k:'talent',label:'Talente',icon:'⭐'},{k:'merkmal',label:'Merkmale',icon:'📜'},
          ...(isDmMode ? [{k:'enemy',label:'Gegner',icon:'💀'},{k:'encounter',label:'Begegnungen',icon:'⚔'}] : [])];
        // Reset search when tab changes
        const wkCurrent = '_dbSearch_'+dbTab;
        const wktCurrent = '_dbTagFilter_'+dbTab;
        const activeLib = isDmMode ? dmLibrary : userLibrary;
        const setActiveLib = isDmMode ? saveDmLibrary : saveLibrary;
        const entries = activeLib[dbTab]||[];
        const SCHOOLS = ['Verzauberung','Beschwörung','Verwandlung','Nekromantie','Hervorrufung','Illusion','Erkenntnis','Bann'];
        const DMG_TYPES = ['Hieb','Stich','Wucht','Feuer','Kälte','Blitz','Säure','Gift','Nekro','Psycho','Energie','Kraft'];
        const WPN_PROPS = ['Finesse','Weit','Leicht','Schwer','Werfbar','Zweihändig','Vielseitig','Ladezeit','Besondere'];
        return (
          <Fenster onZu={()=>setShowDB(false)} leiste={{id: 'datenbank', titel: 'Datenbank', symbol: '📚'}}>
            <div className="form-modal" style={{maxWidth:600,height:'85vh',display:'flex',flexDirection:'column'}}>
              <div className="form-title">📚 Datenbank verwalten {isDmMode && <span style={{fontSize:11,color:'var(--f-c060a0, #c060a0)',fontFamily:"'Roboto Condensed',sans-serif",marginLeft:8}}>🔮 DM-Modus</span>}</div>

              {/* Tabs */}
              {/* Mit sieben Reitern reicht die Breite nicht mehr fuer alle
                  Woerter nebeneinander: statt sie umbrechen zu lassen,
                  darf die Zeile seitlich scrollen. */}
              <div className="db-reiter">
                {types.map(t=>(
                  <button key={t.k} onClick={()=>{setDbTab(t.k);setDbForm(null);setDbFormId(null);setDbGradeFilter('');setDbExpandedEntry(null);}}
                    className="db-reiter"
                    style={{flex:'1 0 auto',whiteSpace:'nowrap',padding:'7px 9px',fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,cursor:'pointer',border:'1px solid',borderRadius:4,
                      borderColor:dbTab===t.k?'var(--gold)':'var(--border)',
                      background:dbTab===t.k?'var(--bg-panel)':'var(--bg-card)',
                      color:dbTab===t.k?'var(--gold)':'var(--text-muted)'}}>
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>

              {/* Gegner haben eine eigene Ablage und deshalb eine eigene
                  Liste — die generische darunter arbeitet auf der
                  Bibliothek, in der Gegner bewusst nicht liegen. */}
              {dbTab==='encounter' ? (
                <BegegnungListe
                  encounters={encounters} enemies={enemies}
                  abenteuer={abenteuer} advId={advId}
                  nurAktives={encNurAktives} setNurAktives={setEncNurAktives}
                  onBearbeiten={b=>setEncForm({...b})}
                  onLoeschen={deleteEncounter}
                  onNeu={()=>setEncForm(newEncounter(advId))} />
              ) : dbTab==='enemy' ? (
                <GegnerListe
                  enemies={enemies} geladen={enemiesGeladen}
                  suche={enemySuche} setSuche={setEnemySuche}
                  crFilter={enemyCr} setCrFilter={setEnemyCr}
                  tagFilter={enemyTag} setTagFilter={setEnemyTag}
                  onAnsehen={g=>setEnemyView(g)}
                  onNeu={()=>setEnemyForm(newEnemy())}
                  onImport={importEnemies} importBusy={enemyImportBusy} />
              ) : dbForm ? (
                <div style={{flex:1,overflowY:'auto'}}>
                  <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:12,color:'var(--gold)',marginBottom:12}}>{dbFormId?'Eintrag bearbeiten':'Neuer Eintrag'}</div>

                  {/* SPELL FORM */}
                  {dbTab==='spell' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <div className="form-label">Name</div>
                        <input className="form-input" value={dbForm.name} onChange={e=>setDbForm(f=>({...f,name:e.target.value}))} placeholder="Zaubername" autoFocus/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Grad</div>
                        <select className="form-select" value={dbForm.level} onChange={e=>setDbForm(f=>({...f,level:+e.target.value}))}>
                          <option value={0}>Zaubertrick</option>
                          {[1,2,3,4,5,6,7,8,9].map(l=><option key={l} value={l}>Grad {l}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Schule</div>
                        <select className="form-select" value={dbForm.school} onChange={e=>setDbForm(f=>({...f,school:e.target.value}))}>
                          {SCHOOLS.map(s=><option key={s}>{s}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Wirkzeit</div>
                        <input className="form-input" value={dbForm.castingTime} onChange={e=>setDbForm(f=>({...f,castingTime:e.target.value}))} placeholder="1 Aktion"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Reichweite</div>
                        <input className="form-input" value={dbForm.range} onChange={e=>setDbForm(f=>({...f,range:e.target.value}))} placeholder="9 m"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Dauer</div>
                        <input className="form-input" value={dbForm.duration} onChange={e=>setDbForm(f=>({...f,duration:e.target.value}))} placeholder="Sofort"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Komponenten</div>
                        <input className="form-input" value={dbForm.components} onChange={e=>setDbForm(f=>({...f,components:e.target.value}))} placeholder="V, S, M (...)"/>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Beschreibung</div>
                        <textarea className="form-textarea" rows={5} style={{resize:'vertical'}} value={dbForm.description} onChange={e=>setDbForm(f=>({...f,description:e.target.value}))}/>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Klassen</div>
                        <div className="marken-reihe" style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:4}}>
                          {['Artifizient', 'Barbar', 'Barde', 'Druide', 'Hexenmeister', 'Kleriker', 'Kämpfer', 'Magier', 'Mönch', 'Paladin', 'Schurke', 'Waldläufer', 'Zauberer'].map(c=>{
                            const cc={'Artifizient':'#70b8c8','Barbar':'#c84040','Barde':'#4090c0','Druide':'#52b788','Hexenmeister':'#9060c0','Kämpfer':'#c08040','Kleriker':'#e0c040','Magier':'#6080d0','Mönch':'#d09040','Paladin':'#e0a030','Schurke':'#808080','Waldläufer':'#70a050','Zauberer':'#c060a0'};const col=cc[c]||'#c9a84c';const on=(dbForm.classes||[]).includes(c);
                            return <button key={c} type="button" onClick={()=>setDbForm(f=>({...f,classes:on?(f.classes||[]).filter(x=>x!==c):[...(f.classes||[]),c]}))}
                              style={{padding:'2px 9px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',border:'1px solid '+(on?col:col+'40'),background:on?col+'22':'var(--bg-card)',color:on?tinte(col):'var(--text-muted)'}}>{c}</button>;
                          })}
                        </div>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Schadenstypen</div>
                        <div className="marken-reihe" style={{display:'flex',flexWrap:'wrap',gap:5,marginTop:4}}>
                          {['Feuer', 'Kälte', 'Blitz', 'Säure', 'Gift', 'Nekrotisch', 'Gleißend', 'Psychisch', 'Energie', 'Schall', 'Hieb', 'Stich', 'Wucht'].map(d=>{
                            const on=(dbForm.damageTags||[]).includes(d);
                            const dc={Feuer:'#e07030',Kälte:'#70b8d8',Blitz:'#c0d850',Säure:'#90c040',Gift:'#80b030',Nekrose:'#9060c0',Strahlend:'#f0e060',Psychisch:'#c070d0',Kraft:'#80a0f0',Hieb:'#a07050',Stich:'#b08060',Wucht:'#c09070'}[d]||'#aaa';
                            return <button key={d} type="button" onClick={()=>setDbForm(f=>({...f,damageTags:on?(f.damageTags||[]).filter(x=>x!==d):[...(f.damageTags||[]),d]}))}
                              style={{padding:'2px 9px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',border:`1px solid ${on?dc:dc+'40'}`,background:on?dc+'22':'var(--bg-card)',color:on?tinte(dc):'var(--text-muted)'}}>⚔️ {d}</button>;
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* WEAPON FORM */}
                  {dbTab==='weapon' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <div className="form-label">Name</div>
                        <input className="form-input" value={dbForm.name} onChange={e=>setDbForm(f=>({...f,name:e.target.value}))} placeholder="Waffenname" autoFocus/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Schaden</div>
                        <input className="form-input" value={dbForm.damage} onChange={e=>setDbForm(f=>({...f,damage:e.target.value}))} placeholder="1W8"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Schadensart</div>
                        <select className="form-select" value={dbForm.damageType} onChange={e=>setDbForm(f=>({...f,damageType:e.target.value}))}>
                          {DMG_TYPES.map(d=><option key={d}>{d}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Reichweite</div>
                        <input className="form-input" value={dbForm.range||''} onChange={e=>setDbForm(f=>({...f,range:e.target.value}))} placeholder="1,5 m"/>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Eigenschaften</div>
                        <div style={{display:'flex',flexWrap:'wrap',gap:6,marginTop:4}}>
                          {WPN_PROPS.map(p=>{
                            const on=(dbForm.properties||[]).includes(p);
                            return <button key={p} onClick={()=>setDbForm(f=>({...f,properties:on?(f.properties||[]).filter(x=>x!==p):[...(f.properties||[]),p]}))}
                              style={{padding:'4px 12px',borderRadius:12,border:'1px solid',fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,cursor:'pointer',
                                borderColor:on?'var(--gold)':'var(--border)',background:on?'var(--bg-panel)':'var(--bg-card)',color:on?'var(--gold)':'var(--text-muted)'}}>{p}</button>;
                          })}
                        </div>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Beschreibung (optional)</div>
                        <textarea className="form-textarea" rows={3} style={{resize:'vertical'}} value={dbForm.description||''} onChange={e=>setDbForm(f=>({...f,description:e.target.value}))}/>
                      </div>
                    </div>
                  )}

                  {/* SET FORM */}
                  {/* Ein eigenes Merkmal. Das SRD liefert, was es liefern
                      darf — alles andere kommt von hier, und der Aufstieg
                      bietet es auf der Stufe an, die hier steht. */}
                  {dbTab==='merkmal' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <label className="form-label">Name</label>
                        <input className="form-input" value={dbForm.name} autoFocus
                          placeholder="z.B. Taktischer Verstand"
                          onChange={e=>setDbForm(f=>({...f,name:e.target.value}))}/>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Klasse</label>
                        <select className="form-select" value={dbForm.klasse||''}
                          onChange={e=>setDbForm(f=>({...f,klasse:e.target.value}))}>
                          <option value="">Alle Klassen</option>
                          {klassenWahl(dbForm.klasse).map(c=><option key={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Ab Stufe</label>
                        <ZahlFeld className="form-input" min={1} max={20} wert={dbForm.stufe||1}
                          onWert={v=>setDbForm(f=>({...f,stufe:v}))}
                          style={{textAlign:'center'}}/>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Nur bei dieser Unterklasse (optional)</label>
                        <input className="form-input" value={dbForm.unterklasse||''} maxLength={60}
                          placeholder="z.B. Champion — leer heißt: bei jeder"
                          onChange={e=>setDbForm(f=>({...f,unterklasse:e.target.value}))}/>
                        <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic',marginTop:5}}>
                          Steht hier ein Name, taucht das Merkmal nur auf, wenn genau diese
                          Unterklasse im Bogen steht. Es ersetzt dann die Erinnerung
                          „Merkmal der Unterklasse" auf seiner Stufe.
                        </div>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Beschreibung</label>
                        <textarea className="form-input" rows={4} style={{resize:'vertical'}}
                          value={dbForm.description||''} placeholder="Was das Merkmal kann — in deinen Worten."
                          onChange={e=>setDbForm(f=>({...f,description:e.target.value}))}/>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Effekte</label>
                        <EffectEditor effects={dbForm.effects||[]}
                          onChange={v=>setDbForm(f=>({...f,effects:v}))}
                          hint="Wirken, sobald das Merkmal im Bogen steht." />
                      </div>
                    </div>
                  )}

                  {/* Ein Talent. Das Regelwerk der Gruppe steht nicht im
                      Programm — hier steht, was ihr davon braucht: der
                      Name, die Voraussetzung, ein Satz dazu, und die
                      Haken, die das Heldenbuch selbst rechnen kann. */}
                  {dbTab==='talent' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <label className="form-label">Name</label>
                        <input className="form-input" value={dbForm.name} autoFocus
                          placeholder="z.B. Aufmerksam" onChange={e=>setDbForm(f=>({...f,name:e.target.value}))}/>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Voraussetzung (optional)</label>
                        <input className="form-input" value={dbForm.voraussetzung||''}
                          placeholder="z.B. Stärke 13 · nur Zwerge"
                          onChange={e=>setDbForm(f=>({...f,voraussetzung:e.target.value}))}/>
                        <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic',marginTop:5}}>
                          Wird beim Aufstieg angezeigt, aber nicht geprüft — was am Tisch gilt,
                          entscheidet der Tisch.
                        </div>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Beschreibung</label>
                        <textarea className="form-input" rows={4} style={{resize:'vertical'}}
                          value={dbForm.description||''} placeholder="Was das Talent kann — in deinen Worten."
                          onChange={e=>setDbForm(f=>({...f,description:e.target.value}))}/>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Halbes Talent: +1 auf eines dieser Attribute</label>
                        <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic',marginBottom:8}}>
                          Manche Talente steigern nebenbei ein Attribut um 1. Häkchen setzen, welche
                          zur Wahl stehen — der Aufstieg fragt dann danach und rechnet es mit.
                          Nichts angehakt heißt: ein ganzes Talent.
                        </div>
                        <div className="tal-attr">
                          {ATTR_WAHL.map(a => {
                            const an = (dbForm.halb||[]).includes(a.k);
                            return (
                              <label className={'tal-attr-feld' + (an ? ' an' : '')} key={a.k}>
                                <input type="checkbox" checked={an}
                                  onChange={()=>setDbForm(f=>({...f, halb: an
                                    ? (f.halb||[]).filter(x=>x!==a.k)
                                    : [...(f.halb||[]), a.k]}))} />
                                {a.l}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Effekte</label>
                        <EffectEditor effects={dbForm.effects||[]}
                          onChange={v=>setDbForm(f=>({...f,effects:v}))}
                          hint="Wirken, sobald das Talent im Bogen steht." />
                      </div>
                    </div>
                  )}

                  {dbTab==='set' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <label className="form-label">Name des Sets</label>
                        <input className="form-input" value={dbForm.name} onChange={e=>setDbForm(f=>({...f,name:e.target.value}))}
                          placeholder="z.B. Hain des Ersten Lichts" autoFocus/>
                        <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic',marginTop:5}}>
                          Genau so muss der Name bei den Gegenständen eingetragen sein, die dazugehören.
                        </div>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Beschreibung (optional)</label>
                        <textarea className="form-input" rows={2} style={{resize:'vertical'}} value={dbForm.description||''}
                          onChange={e=>setDbForm(f=>({...f,description:e.target.value}))}/>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Stufen</label>
                        <div style={{fontSize:11,color:'var(--text-muted)',fontStyle:'italic',marginBottom:8}}>
                          Ab wie vielen getragenen Teilen welche Effekte dazukommen. Erreichte Stufen wirken alle
                          zugleich — wer bei 2 und 4 Teilen etwas hinterlegt, bekommt mit 4 Teilen beides.
                        </div>
                        {(dbForm.stufen||[]).map((st, i) => (
                          <div key={i} style={{border:'1px solid var(--border)',borderRadius:6,padding:'10px 12px',marginBottom:8,background:'var(--bg-card)'}}>
                            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                              <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:'var(--text-muted)',letterSpacing:'0.08em',textTransform:'uppercase'}}>Ab</span>
                              <ZahlFeld className="form-input" min={1} max={15} style={{width:64,padding:'5px 8px',textAlign:'center'}}
                                wert={st.teile} aria-label="Anzahl Teile"
                                onWert={v =>setDbForm(f=>({...f,stufen:(f.stufen||[]).map((x,j)=>j===i?{...x,teile:v}:x)}))}/>
                              <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:'var(--text-muted)'}}>Teilen</span>
                              <button style={{marginLeft:'auto',background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:14,padding:'2px 6px'}}
                                title="Stufe entfernen" aria-label={'Stufe ab '+st.teile+' Teilen entfernen'}
                                onClick={()=>setDbForm(f=>({...f,stufen:(f.stufen||[]).filter((_,j)=>j!==i)}))}>✕</button>
                            </div>
                            <EffectEditor effects={st.effects||[]}
                              onChange={v=>setDbForm(f=>({...f,stufen:(f.stufen||[]).map((x,j)=>j===i?{...x,effects:v}:x)}))}
                              hint={'Wirken ab '+st.teile+' getragenen Teilen.'} />
                          </div>
                        ))}
                        <button className="btn-add" style={{width:'100%'}}
                          onClick={()=>setDbForm(f=>{
                            const vorhanden=(f.stufen||[]).map(s=>+s.teile||0);
                            const naechste=Math.min(15,(vorhanden.length?Math.max(...vorhanden):0)+2);
                            return {...f, stufen:[...(f.stufen||[]), {teile:naechste, effects:[]}]};
                          })}>+ Stufe hinzufügen</button>
                      </div>
                    </div>
                  )}

                  {/* WILDSHAPE FORM */}
                  {dbTab==='wildshape' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <div className="form-label">Name</div>
                        <input className="form-input" value={dbForm.name} onChange={e=>setDbForm(f=>({...f,name:e.target.value}))} placeholder="Tiername" autoFocus/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">CR</div>
                        <input className="form-input" value={dbForm.cr} onChange={e=>setDbForm(f=>({...f,cr:e.target.value}))} placeholder="1/4"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Typ</div>
                        <input className="form-input" value={dbForm.type} onChange={e=>setDbForm(f=>({...f,type:e.target.value}))} placeholder="Tier"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Größe</div>
                        <select className="form-select" value={dbForm.size} onChange={e=>setDbForm(f=>({...f,size:e.target.value}))}>
                          {['Winzig','Klein','Mittel','Groß','Riesig','Gigantisch'].map(s=><option key={s}>{s}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <div className="form-label">RK</div>
                        <ZahlFeld className="form-input" wert={dbForm.ac} onWert={v =>setDbForm(f=>({...f,ac:v}))}/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">TP</div>
                        <ZahlFeld className="form-input" wert={dbForm.hp} onWert={v =>setDbForm(f=>({...f,hp:v}))}/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Bewegung</div>
                        <input className="form-input" value={dbForm.speed} onChange={e=>setDbForm(f=>({...f,speed:e.target.value}))} placeholder="9 m"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Tags (kommagetrennt)</div>
                        <input className="form-input" value={dbForm.tagsStr||''} onChange={e=>setDbForm(f=>({...f,tagsStr:e.target.value}))} placeholder="Schwimmen, Fliegen"/>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Attribute</div>
                        <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:6,marginTop:4}}>
                          {[['str','STR'],['dex','GES'],['con','KON'],['int','INT'],['wis','WEI'],['cha','CHA']].map(([k,l])=>(
                            <div key={k}>
                              <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--text-muted)',textAlign:'center',marginBottom:3,letterSpacing:'0.1em'}}>{l}</div>
                              <ZahlFeld className="form-input" min={1} max={30} style={{textAlign:'center',padding:'6px 4px'}} wert={dbForm[k]} onWert={v =>setDbForm(f=>({...f,[k]:v}))}/>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Sinne</div>
                        <input className="form-input" value={dbForm.senses||''} onChange={e=>setDbForm(f=>({...f,senses:e.target.value}))} placeholder="Dunkelsicht 18 m"/>
                      </div>
                      <div className="form-group">
                        <div className="form-label">Fertigkeiten</div>
                        <input className="form-input" value={dbForm.skills||''} onChange={e=>setDbForm(f=>({...f,skills:e.target.value}))} placeholder="Wahrnehmung +3"/>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Besondere Fähigkeiten (eine pro Zeile)</div>
                        <textarea className="form-textarea" rows={3} style={{resize:'vertical'}} value={dbForm.abilitiesStr||''} onChange={e=>setDbForm(f=>({...f,abilitiesStr:e.target.value}))} placeholder="Amphibisch. Das Tier kann sowohl..."/>
                      </div>
                      <div className="form-group form-full">
                        <div className="form-label">Aktionen</div>
                        {(dbForm.actions||[{name:'',desc:''}]).map((a,i)=>(
                          <div key={i} style={{display:'grid',gridTemplateColumns:'140px 1fr auto',gap:6,marginBottom:6,alignItems:'center'}}>
                            <input className="form-input" placeholder="Name" value={a.name} onChange={e=>setDbForm(f=>({...f,actions:f.actions.map((x,j)=>j===i?{...x,name:e.target.value}:x)}))}/>
                            <input className="form-input" placeholder="Beschreibung" value={a.desc} onChange={e=>setDbForm(f=>({...f,actions:f.actions.map((x,j)=>j===i?{...x,desc:e.target.value}:x)}))}/>
                            <button onClick={()=>setDbForm(f=>({...f,actions:f.actions.filter((_,j)=>j!==i)}))} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:16,padding:'4px 6px'}}>x</button>
                          </div>
                        ))}
                        <button className="btn-add" style={{fontSize:11,padding:'5px 12px'}} onClick={()=>setDbForm(f=>({...f,actions:[...(f.actions||[]),{name:'',desc:''}]}))}>+ Aktion</button>
                      </div>
                    </div>
                  )}

                                    {/* ITEM FORM */}
                  {dbTab==='item' && (
                    <div className="form-grid">
                      <div className="form-group form-full">
                        <label className="form-label">Name</label>
                        <div style={{display:'flex',gap:8,alignItems:'center'}}>
                          <button type="button" onClick={()=>setShowIconPicker(true)}
                            style={{fontSize:22,width:38,height:38,borderRadius:6,border:'1px solid var(--border)',background:'var(--bg-card)',cursor:'pointer',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center'}}
                            title="Icon wählen"><GegenstandBild g={dbForm} /></button>
                          <input className="form-input" style={{flex:1}} value={dbForm.name} onChange={e=>setDbForm(f=>({...f,name:e.target.value}))} placeholder="z.B. Heiltrank" autoFocus/>
                        </div>
                        {showIconPicker && (() => {
                          const ICON_CATS2 = (window.HB_IKONEN || {}).bildWahl || (window.HB_IKONEN || {}).wahl || [];
                          const gleich2 = (a, b) => a === b || (!!window.HB_IKONEN && !!window.HB_IKONEN.gleichesBild && window.HB_IKONEN.gleichesBild(a, b));
                          return (
                            <div className="form-overlay" style={{zIndex:300}} onClick={()=>setShowIconPicker(false)}>
                              <div className="form-modal" style={{maxWidth:340}} onClick={e=>e.stopPropagation()}>
                                <div className="form-title" style={{marginBottom:10}}>Icon wählen</div>
                                {ICON_CATS2.map(cat=>(
                                  <div key={cat.label} style={{marginBottom:8}}>
                                    <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.1em',marginBottom:4}}>{cat.label}</div>
                                    <div className="icon-picker-grid">
                                      {cat.icons.map(ic=>(
                                        <button key={ic} className={"icon-picker-btn"+(gleich2(dbForm.icon||'🎒', ic)?" selected":"")}
                                          onClick={()=>{setDbForm(f=>({...f,icon:ic}));setShowIconPicker(false);}}>
                                          <GegenstandBild zeichen={ic} />
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                                <div className="form-actions" style={{marginTop:8}}><button className="btn-cancel" onClick={()=>setShowIconPicker(false)}>Schließen</button></div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                      <div><label className="form-label">Seltenheit</label>
                        <select className="form-input" value={dbForm.rarity||'gewöhnlich'} onChange={e=>setDbForm(f=>({...f,rarity:e.target.value}))}>
                          {RARITIES.map(r=><option key={r.key} value={r.key}>{r.label}</option>)}
                        </select>
                      </div>
                      <div><label className="form-label">Gewicht (kg)</label><input className="form-input" value={dbForm.weight||''} onChange={e=>setDbForm(f=>({...f,weight:e.target.value}))} placeholder="0.5"/></div>
                      <div><label className="form-label">Wert (GM)</label><GoldFeld className="form-input" placeholder="50" kupfer={dbForm.wert} onKupfer={k=>setDbForm(f=>({...f,wert:k}))}/></div>
                      <div><label className="form-label">Menge (Standard)</label><ZahlFeld className="form-input" min={1} wert={dbForm.qty||1} onWert={v =>setDbForm(f=>({...f,qty:v}))}/></div>
                      <div className="form-group form-full"><label className="form-label">Tags <span style={{fontSize:10,color:'var(--text-muted)',fontStyle:'italic'}}>(kommagetrennt)</span></label>
                        <input className="form-input" value={(dbForm.tags||[]).join(', ')} onChange={e=>setDbForm(f=>({...f,tags:e.target.value.split(',').map(t=>t.trim()).filter(Boolean)}))} placeholder="z.B. Verbrauchsgut, Magie"/>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">Bild (optional)</label>
                        <BildAblage bild={dbForm.imageData} maxPx={1000} hoehe={110}
                          aufschrift={dbForm.imageData ? '🖼 Bild ändern' : '📷 Bild hochladen'}
                          onBild={(d)=>setDbForm(f=>({...f,imageData:d}))}
                          onWeg={()=>setDbForm(f=>({...f,imageData:''}))} />
                      </div>
                      <div className="form-group form-full"><label className="form-label">Beschreibung</label><textarea className="form-input" rows={3} style={{resize:'vertical'}} value={dbForm.description||''} onChange={e=>setDbForm(f=>({...f,description:e.target.value}))}/></div>
                      <div className="form-group form-full"><label className="form-label">Erhalten durch (optional)</label><input className="form-input" value={dbForm.source||''} onChange={e=>setDbForm(f=>({...f,source:e.target.value}))} placeholder="z.B. Händler, Quest-Belohnung..."/></div>

                      {/* Ab hier das, was den Eintrag zu Ausruestung macht:
                          Platz, Werte und Effekte. Wer den Gegenstand spaeter
                          in sein Inventar uebernimmt, bekommt eine Kopie mit
                          allem davon. */}
                      <div className="form-group">
                        <label className="form-label">Ausrüstungsplatz</label>
                        <select className="form-input" value={dbForm.gearKind||''} onChange={e=>{
                          const k = e.target.value;
                          const art = k==='ruestung' ? (dbForm.armorType && dbForm.armorType!=='shield' ? dbForm.armorType : 'light')
                                    : k==='schild'   ? 'shield' : '';
                          const basis = (ARMOR_KINDS.find(a=>a.key===art)||{}).basis || 0;
                          setDbForm(f=>({...f, gearKind:k, armorType:art, baseAC: art ? (+f.baseAC || basis) : 0}));
                        }}>
                          {GEAR_KINDS.map(g=><option key={g.key} value={g.key}>{g.label}</option>)}
                        </select>
                      </div>
                      {dbForm.gearKind==='ruestung' && (
                        <div className="form-group">
                          <label className="form-label">Rüstungsart</label>
                          <select className="form-input" value={dbForm.armorType||'light'} onChange={e=>{
                            const art=e.target.value;
                            setDbForm(f=>({...f, armorType:art, baseAC:(ARMOR_KINDS.find(a=>a.key===art)||{}).basis||0}));
                          }}>
                            {ARMOR_KINDS.filter(a=>a.key&&a.key!=='shield').map(a=><option key={a.key} value={a.key}>{a.label}</option>)}
                          </select>
                        </div>
                      )}
                      {(dbForm.gearKind==='ruestung'||dbForm.gearKind==='schild') && (
                        <div className="form-group">
                          <label className="form-label">{dbForm.gearKind==='schild'?'Bonus zur RK':'Basis-RK'}</label>
                          <ZahlFeld className="form-input" min={0} max={25} wert={dbForm.baseAC||0}
                            onWert={v =>setDbForm(f=>({...f,baseAC:v}))}/>
                        </div>
                      )}
                      {dbForm.gearKind && (
                        <div className="form-group">
                          <label className="form-label">Magischer RK-Bonus</label>
                          <ZahlFeld className="form-input" min={-5} max={10} wert={dbForm.acBonus||0}
                            onWert={v =>setDbForm(f=>({...f,acBonus:v}))} placeholder="z.B. +1"/>
                        </div>
                      )}
                      {/* Set-Zugehoerigkeit: hier steht nur, wozu das Stueck
                          gehoert. Was ein Set ab wie vielen Teilen gibt, wird
                          im Set-Register hinterlegt. */}
                      <div className="form-group form-full">
                        <label className="form-label">Gehört zu einem Set (optional)</label>
                        <input className="form-input" list="hb-set-namen" value={dbForm.setName||''}
                          onChange={e=>setDbForm(f=>({...f,setName:e.target.value}))}
                          placeholder="z.B. Hain des Ersten Lichts"/>
                        <datalist id="hb-set-namen">
                          {[...new Set((activeLib.item||[]).map(e=>e.setName).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'))
                            .map(n=><option key={n} value={n}/>)}
                        </datalist>
                      </div>
                      <div className="form-group form-full">
                        <label className="form-label">✦ Effekte</label>
                        <EffectEditor effects={dbForm.effects||[]} onChange={v=>setDbForm(f=>({...f,effects:v}))}
                          hint="Wirken, solange das Stück getragen wird." />
                      </div>
                    </div>
                  )}

                  <div className="form-actions" style={{marginTop:16}}>
                    <button className="btn-cancel" onClick={()=>{setDbForm(null);setDbFormId(null);}}>Abbrechen</button>
                    <button className="btn-save" onClick={saveDbEntry}>💾 Speichern</button>
                  </div>
                </div>
              ) : (
                <div style={{flex:1,overflowY:'auto',display:'flex',flexDirection:'column'}}>
                  {(() => {
                    // Build search/filter state via a local component trick using refs on window
                    const wk = '_dbSearch_'+dbTab;
                    const wkt = '_dbTagFilter_'+dbTab;
                    if (window[wk] === undefined) window[wk] = '';
                    if (window[wkt] === undefined) window[wkt] = [];
                    const q = window[wk];
                    const activeTags = window[wkt];

                    // Collect all tags from entries
                    const allTags = [...new Set(entries.flatMap(e => {
                      if (dbTab==='spell') return [...(e.classes||[]), ...(e.damageTags||[])];
                      if (dbTab==='item') return e.tags||[];
                      if (dbTab==='wildshape') return e.tags||[];
                      if (dbTab==='weapon') return e.properties||[];
                      return [];
                    }))].filter(Boolean).sort();

                            const RARITY_ORDER = {gewöhnlich:0,ungewöhnlich:1,selten:2,sehr_selten:3,legendär:4,artefakt:5};
                            const dbItemSort = window['_dbItemSort_'] || 'name';
                            const sorted = [...entries].sort((a,b)=>{
                              if (dbTab==='item' && dbItemSort==='rarity') {
                                const ra = RARITY_ORDER[a.rarity]??0, rb = RARITY_ORDER[b.rarity]??0;
                                return ra!==rb ? ra-rb : a.name.localeCompare(b.name,'de');
                              }
                              return a.name.localeCompare(b.name,'de');
                            });
                    const filtered = sorted.filter(e => {
                      const matchQ = !q || e.name.toLowerCase().includes(q);
                      if (!matchQ) return false;
                      if (dbTab==='spell' && dbGradeFilter !== '' && String(e.level) !== String(dbGradeFilter)) return false;
                      if (activeTags.length === 0) return true;
                      const eTags = dbTab==='spell' ? [...(e.classes||[]),...(e.damageTags||[])]
                        : dbTab==='item' ? (e.tags||[])
                        : dbTab==='wildshape' ? (e.tags||[])
                        : (e.properties||[]);
                      return activeTags.every(t => eTags.includes(t));
                    });

                    return (
                      <>
                        {/* Search + Tag filter */}
                        <div style={{marginBottom:10,flexShrink:0}}>
                          {/* Row 1: search + grade/rarity filter */}
                          <div style={{display:'flex',gap:6,marginBottom:6,alignItems:'center'}}>
                            <input
                              className="form-input"
                              style={{flex:1,padding:'6px 10px',fontSize:13,boxSizing:'border-box',minWidth:0}}
                              placeholder={`${entries.length} Einträge durchsuchen...`}
                              defaultValue={q}
                              onInput={e=>{window[wk]=e.target.value.toLowerCase();setDbListTick(n=>n+1);}}
                            />
                            {dbTab==='spell' && (
                              <select className="tpl-filter-select" style={{flexShrink:0,minWidth:110}}
                                value={dbGradeFilter}
                                onChange={e=>{setDbGradeFilter(e.target.value);setDbListTick(n=>n+1);}}>
                                <option value="">Alle Grade</option>
                                <option value="0">Zaubertrick</option>
                                {[1,2,3,4,5,6,7,8,9].map(l=><option key={l} value={l}>Grad {l}</option>)}
                              </select>
                            )}
                            {dbTab==='item' && (
                              <select className="tpl-filter-select" style={{flexShrink:0,minWidth:120}}
                                defaultValue="name"
                                onChange={e=>{window['_dbItemSort_']=e.target.value;setDbListTick(n=>n+1);}}>
                                <option value="name">A–Z Name</option>
                                <option value="rarity">Seltenheit</option>
                              </select>
                            )}
                          </div>
                          {/* Row 2: full-width add button */}
                          <button className="btn-add" style={{width:'100%',marginBottom:6}}
                            onClick={()=>openDbForm(dbTab,null)}>
                            + Neu
                          </button>
                          {allTags.length>0 && (
                            <div style={{display:'flex',flexWrap:'wrap',gap:4}}>
                              {allTags.map(t=>{
                                const on = activeTags.includes(t);
                                const col = dbTab==='spell'
                                  ? ({Feuer:'#e07030',Kälte:'#70b8d8',Blitz:'#c0d850',Säure:'#90c040',Gift:'#80b030',Nekrose:'#9060c0',Strahlend:'#f0e060',Psychisch:'#c070d0',Kraft:'#80a0f0',Barde:'#4090c0',Druide:'#52b788',Hexenmeister:'#9060c0',Kleriker:'#e0c040',Magier:'#6080d0',Paladin:'#e0a030',Waldläufer:'#70a050',Zauberer:'#c060a0',Kämpfer:'#c08040',Mönch:'#d09040',Schurke:'#808080',Barbar:'#c84040',Artifizient:'#70b8c8'}[t]||'#c9a84c')
                                  : 'var(--gold)';
                                return (
                                  <button key={t}
                                    onClick={()=>{
                                      window[wkt]=on?activeTags.filter(x=>x!==t):[...activeTags,t];
                                      setDbListTick(n=>n+1);
                                    }}
                                    style={{padding:'2px 8px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',
                                      border:`1px solid ${on?col:col+'50'}`,background:on?col+'20':'transparent',
                                      color:on?tinte(col):'var(--text-muted)'}}>
                                    {t}
                                  </button>
                                );
                              })}
                              {activeTags.length>0 && (
                                <button onClick={()=>{window[wkt]=[];setDbListTick(n=>n+1);}}
                                  style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:10,padding:'2px 4px'}}>
                                  ✕ zurücksetzen
                                </button>
                              )}
                            </div>
                          )}
                          {(q||activeTags.length>0) && (
                            <div style={{fontSize:10,color:'var(--text-muted)',fontFamily:"'Roboto Condensed',sans-serif",marginTop:4}}>
                              {filtered.length} / {entries.length} Einträge
                            </div>
                          )}
                        </div>

                        {/* List */}
                        <div style={{overflowY:'auto',flex:1}}>
                          {entries.length===0
                            ? <div style={{color:'var(--text-muted)',fontStyle:'italic',fontSize:13,marginBottom:12}}>Noch keine eigenen Einträge.</div>
                            : filtered.length===0
                              ? <div style={{color:'var(--text-muted)',fontStyle:'italic',fontSize:13}}>Keine Einträge gefunden.</div>
                              : filtered.map((e,i)=>{
                                const expKey = dbTab+':'+e.name;
                                const isExp = dbExpandedEntry === expKey;
                                return (
                                  <div key={i} style={{background:'var(--bg-card)',border:'1px solid '+(isExp?'var(--border-bright)':'var(--border)'),borderRadius:4,marginBottom:6,overflow:'hidden'}}>
                                    <div style={{display:'flex',alignItems:'center',gap:8,padding:'8px 10px',cursor:'pointer'}}
                                      onClick={()=>setDbExpandedEntry(isExp?null:expKey)}>
                                      <div style={{fontSize:10,color:'var(--text-muted)',transition:'transform 0.15s',transform:isExp?'rotate(90deg)':'rotate(0deg)'}}>▶</div>
                                      <div style={{flex:1,minWidth:0}}>
                                        <div style={{display:'flex',alignItems:'center',gap:6}}>
                                          {dbTab==='item' && <span style={{fontSize:16}}>{e.icon||'🎒'}</span>}
                                          <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:13,color:'var(--text-primary)'}}>{e.name}</div>
                                        </div>
                                        <div style={{fontSize:11,color:'var(--text-muted)',marginTop:2}}>
                                          {dbTab==='spell' && `Grad ${e.level} · ${e.school} · ${e.castingTime}`}
                                          {dbTab==='weapon' && `${e.damage} ${e.damageType}schaden · ${(e.properties||[]).join(', ')||'—'}`}
                                          {dbTab==='wildshape' && `CR ${e.cr} · ${e.size} · RK ${e.ac} · TP ${e.hp}`}
                                          {dbTab==='item' && `${(RARITIES.find(r=>r.key===e.rarity)||RARITIES[0]).label}${e.weight?' · '+e.weight+' kg':''}${e.gearKind?' · '+((GEAR_KINDS.find(g=>g.key===e.gearKind)||{}).label||''):''}`}
                                          {dbTab==='merkmal' && ((e.klasse || 'Alle Klassen')
                                            + ' · ab Stufe ' + (e.stufe || 1)
                                            + (e.unterklasse ? ' · ' + e.unterklasse : '')
                                            + ((e.effects||[]).length ? ' · ' + e.effects.length + ' Effekt'
                                               + (e.effects.length===1?'':'e') : ''))}
                                          {dbTab==='talent' && ((e.voraussetzung||'Ohne Voraussetzung')
                                            + ((e.halb||[]).length ? ' · +1 auf ' + (e.halb||[])
                                                .map(k=>(ATTR_WAHL.find(x=>x.k===k)||{}).l||k).join(' oder ') : '')
                                            + ((e.effects||[]).length ? ' · ' + e.effects.length + ' Effekt'
                                               + (e.effects.length===1?'':'e') : ''))}
                                          {dbTab==='set' && (() => {
                                            const st = (e.stufen||[]).map(s=>+s.teile||0).sort((a,b)=>a-b);
                                            const teile = (activeLib.item||[]).filter(i=>i.setName===e.name).length;
                                            return (st.length ? 'Stufen bei '+st.join(', ')+' Teilen' : 'Noch keine Stufen')
                                                 + ' · ' + teile + ' Gegenstand' + (teile===1?'':'e') + ' in der Datenbank';
                                          })()}
                                        </div>
                                      </div>
                                      <button onClick={ev=>{ev.stopPropagation();openDbForm(dbTab,e);}} style={{background:'none',border:'1px solid var(--border)',borderRadius:3,color:'var(--text-muted)',cursor:'pointer',padding:'4px 9px',fontSize:11}}>✎</button>
                                      <button onClick={ev=>{ev.stopPropagation();deleteDbEntry(dbTab,e.name);}} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'4px 6px',fontSize:14}}>✕</button>
                                    </div>
                                    {isExp && (
                                      <div style={{padding:'8px 12px 10px',borderTop:'1px solid var(--border)',fontSize:12,color:'var(--text-muted)',lineHeight:1.6}}>
                                        {dbTab==='spell' && (<>
                                          <div><strong>Reichw.</strong> {e.range||'—'} · <strong>Dauer</strong> {e.duration||'—'} · <strong>Komp.</strong> {e.components||'—'}</div>
                                          {(e.classes||[]).length>0 && <div style={{marginTop:4}}><strong>Klassen:</strong> {e.classes.join(', ')}</div>}
                                          {e.description && <div style={{marginTop:6,fontFamily:"'Roboto',sans-serif",fontSize:13,color:'var(--text-secondary)',whiteSpace:'pre-wrap'}}
                                            dangerouslySetInnerHTML={{__html:sanitizeHtml(e.description.slice(0,300) + (e.description.length>300?'…':''))}} />}
                                        </>)}
                                        {dbTab==='weapon' && (<>
                                          <div><strong>Reichw.</strong> {e.range||'—'} · <strong>Eigenschaften:</strong> {(e.properties||[]).join(', ')||'—'}</div>
                                          {e.description && <div style={{marginTop:6,whiteSpace:'pre-wrap'}} dangerouslySetInnerHTML={{__html:sanitizeHtml(e.description)}} />}
                                        </>)}
                                        {dbTab==='wildshape' && (<>
                                          <div><strong>Bewegung:</strong> {e.speed||'—'} · <strong>Sinne:</strong> {e.senses||'—'}</div>
                                          {e.skills && <div><strong>Fertigk.:</strong> {e.skills}</div>}
                                        </>)}
                                        {dbTab==='merkmal' && e.description && (
                                          <div style={{whiteSpace:'pre-wrap'}} dangerouslySetInnerHTML={{__html:sanitizeHtml(e.description)}} />
                                        )}
                                        {dbTab==='talent' && (<>
                                          {e.voraussetzung && <div><strong>Voraussetzung:</strong> {e.voraussetzung}</div>}
                                          {e.description && <div style={{marginTop:4,whiteSpace:'pre-wrap'}} dangerouslySetInnerHTML={{__html:sanitizeHtml(e.description)}} />}
                                        </>)}
                                        {dbTab==='set' && (<>
                                          {e.description && <div style={{marginBottom:6}} dangerouslySetInnerHTML={{__html:sanitizeHtml(e.description)}} />}
                                          {(e.stufen||[]).slice().sort((a,b)=>(+a.teile||0)-(+b.teile||0)).map((st,si)=>(
                                            <div key={si} style={{marginBottom:5}}>
                                              <strong>{st.teile} Teile:</strong>{' '}
                                              {(st.effects||[]).length===0
                                                ? <span style={{fontStyle:'italic'}}>noch nichts hinterlegt</span>
                                                : (st.effects||[]).map((fxE,fi)=><span key={fi} className="fx-chip">{EFFECT_LABELS[fxE.target]||fxE.target} {effectText(fxE)}</span>)}
                                            </div>
                                          ))}
                                          {(() => {
                                            const teile = (activeLib.item||[]).filter(i=>i.setName===e.name);
                                            return teile.length>0 && (
                                              <div style={{marginTop:6}}>
                                                <strong>Teile:</strong> {teile.map(i=>i.name).join(', ')}
                                              </div>
                                            );
                                          })()}
                                        </>)}
                                        {dbTab==='item' && (<>
                                          <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                                            {e.imageData && (
                                              <img src={e.imageData} style={{width:64,height:64,objectFit:'contain',borderRadius:4,border:'1px solid var(--border)',flexShrink:0,cursor:'zoom-in'}}
                                                onClick={ev=>{ev.stopPropagation();setImgViewer({name:e.name,imageData:e.imageData});}}/>
                                            )}
                                            <div style={{flex:1}}>
                                              {(e.tags||[]).length>0 && <div style={{marginBottom:4}}>{(e.tags||[]).map(t=><span key={t} className="inv-tag">{t}</span>)}</div>}
                                              {e.setName && <div><strong>Set:</strong> {e.setName}</div>}
                                              {e.gearKind && (
                                                <div><strong>Platz:</strong> {(GEAR_KINDS.find(g=>g.key===e.gearKind)||{}).label}
                                                  {e.armorType==='shield' && ' · +'+(+e.baseAC||2)+' RK'}
                                                  {e.armorType && e.armorType!=='shield' && ' · '+((ARMOR_KINDS.find(a=>a.key===e.armorType)||{}).label||'')+', Basis '+(+e.baseAC||0)}
                                                  {(+e.acBonus||0)!==0 && ' · '+((+e.acBonus)>=0?'+':'')+(+e.acBonus)+' RK magisch'}
                                                </div>
                                              )}
                                              {(e.effects||[]).length>0 && (
                                                <div style={{marginTop:4,display:'flex',flexWrap:'wrap',gap:4}}>
                                                  {(e.effects||[]).map((fxE,fi)=><span key={fi} className="fx-chip">{EFFECT_LABELS[fxE.target]||fxE.target} {effectText(fxE)}</span>)}
                                                </div>
                                              )}
                                              {e.source && <div><strong>Erhalten durch:</strong> {e.source}</div>}
                                              {e.description && <div style={{marginTop:4}}>{e.description}</div>}
                                            </div>
                                          </div>
                                        </>)}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                          }
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {!dbForm && <div className="form-actions" style={{marginTop:12,flexShrink:0}}>
                {/* Eine Datenbank, die über Jahre wächst und an einer
                    einzigen Stelle liegt, braucht einen Weg heraus. */}
                {!isDmMode && (
                  <button className="btn-cancel" style={{marginRight:'auto'}}
                    onClick={dbSichern} title="Alles als Datei herunterladen">
                    ⬇ Sicherung
                  </button>
                )}
                {!isDmMode && (
                  <label className="btn-cancel" style={{cursor:'pointer'}}
                    title="Eine Sicherung dazunehmen — vorhandene Einträge bleiben">
                    ⬆ Einspielen
                    <input type="file" accept="application/json,.json" style={{display:'none'}}
                      onChange={e => { const f = e.target.files && e.target.files[0];
                                       e.target.value = ''; dbEinspielen(f); }} />
                  </label>
                )}
                <button className="btn-cancel" onClick={()=>setShowDB(false)}>Schließen</button>
              </div>}
            </div>
          </Fenster>
        );
      })()}

      {confirmDlg && (
        <div className="form-overlay" style={{zIndex:200}}>
          <div className="confirm-box">
            <div className="confirm-icon">⚠️</div>
            <div className="confirm-msg">{confirmDlg.msg}</div>
            <div className="confirm-actions">
              {confirmDlg.onOk && <button className="confirm-cancel" onClick={()=>setConfirmDlg(null)}>Abbrechen</button>}
              <button className="confirm-ok" onClick={()=>{if(confirmDlg.onOk)confirmDlg.onOk();setConfirmDlg(null);}}>{confirmDlg.okLabel||'Bestätigen'}</button>
            </div>
          </div>
        </div>
      )}


      {verwaltung && (
        <Fenster onClick={()=>setVerwaltung(null)}>
          <div className="form-modal" style={{maxWidth:620}} onClick={e=>e.stopPropagation()}>
            <div className="form-title">🛠 Verwaltung · {svCode}</div>

            {verwaltung.err && (
              <div style={{background:"var(--warn-grund, #3a1010)",border:"1px solid var(--crimson)",borderRadius:4,
                           padding:"8px 12px",fontSize:13,color:"var(--f-e87070, #e87070)",marginBottom:8}}>
                ⚠️ {verwaltung.err}
              </div>
            )}

            {/* Ein Einmalpasswort steht genau einmal da. Danach kennt es
                nur noch der, dem es gegeben wurde. */}
            {verwaltung.gezeigt && (
              <div className="verw-passwort">
                <div>
                  <b>{verwaltung.gezeigt.name}</b> {verwaltung.gezeigt.was}.
                  {verwaltung.gezeigt.pw !== '—' && <>
                    {' '}Einmalpasswort:
                    <code className="verw-code">{verwaltung.gezeigt.pw}</code>
                  </>}
                </div>
                <i>
                  {verwaltung.gezeigt.pw !== '—'
                    ? 'Gib es weiter — es steht nur hier und nur jetzt. Beim ersten Anmelden muss ein eigenes gewählt werden.'
                    : 'Wer dazugehört, bestimmst du oben über die Rolle. Ohne Mitglied ist eine Gruppe leer.'}
                </i>
                <button className="btn-icon"
                  onClick={()=>setVerwaltung(v=>({...v, gezeigt:null}))}>Verstanden</button>
              </div>
            )}

            <div className="einst-roll">
              <EinstBlock titel="👥 Konten"
                kurz={(verwaltung.users || []).length
                  + ((verwaltung.users || []).length === 1 ? ' Konto' : ' Konten')}>
                <div className="einst-hinweis" style={{marginTop:0,marginBottom:10}}>
                  Diese Rolle gilt für die ganze Gruppe und nur dort, wo für ein Abenteuer
                  niemand eingetragen ist. Wer welches Abenteuer leitet, steht in den
                  Einstellungen des Abenteuers — und dafür kommt jedes Konto in Frage, auch
                  ein Spieler. Wer Eberron leitet, kann in Strahd mitspielen.
                </div>
                {verwaltung.laedt && <div className="einst-hinweis" style={{margin:0}}>Wird geholt…</div>}
                {(verwaltung.users || []).map(u => {
                  const m = (verwaltung.mitglied || []).find(x => +x.user_id === +u.id
                                                                 && x.session_code === svCode);
                  const selbst = konto && +konto.id === +u.id;
                  const ausConfig = verwaltung.adminUser && u.name === verwaltung.adminUser;
                  return (
                    <div className="verw-zeile" key={u.id}>
                      <span className="verw-name">
                        {u.name}
                        {(+u.ist_admin === 1 || ausConfig) && <i className="verw-marke admin">Verwaltung</i>}
                        {+u.muss_wechseln === 1 && <i className="verw-marke">Einmalpasswort</i>}
                        {+u.angemeldet > 0 && <i className="verw-marke an">angemeldet</i>}
                      </span>
                      <select className="form-select verw-rolle" aria-label={'Rolle von ' + u.name}
                        value={(m && m.rolle) || ''}
                        onChange={e=>rolleSetzen(u, e.target.value)}>
                        <option value="">nicht in der Gruppe</option>
                        <option value="spieler">Spieler</option>
                        <option value="dm">Spielleitung</option>
                      </select>
                      <button className="btn-icon" title="Neues Einmalpasswort"
                        onClick={()=>kontoZuruecksetzen(u)}>🔑</button>
                      <button className="fx-del" title={selbst ? 'Das eigene Konto bleibt'
                                                      : ausConfig ? 'Steht in der Konfiguration'
                                                      : 'Konto löschen'}
                        disabled={selbst || ausConfig}
                        onClick={()=>kontoEntfernen(u)}>✕</button>
                    </div>
                  );
                })}
              </EinstBlock>

              <EinstBlock titel="🗺 Neue Gruppe" kurz="anlegen">
                <div className="einst-hinweis" style={{marginTop:0,marginBottom:10}}>
                  Eine Gruppe ist ein eigener Satz Helden, Abenteuer und Gegner. Wer dazu
                  gehört, bestimmst du oben.
                </div>
                <div className="einst-klasse">
                  <input className="form-input" placeholder="Code, z.B. STRAHD" maxLength={20}
                    value={verwaltung.neueGruppe || ''}
                    onChange={e=>setVerwaltung(v=>({...v, neueGruppe:e.target.value.toUpperCase(), err:''}))}
                    onKeyDown={e=>e.key==='Enter'&&gruppeAnlegen()} />
                  <button className="btn-icon" onClick={gruppeAnlegen}>Anlegen</button>
                </div>
              </EinstBlock>

              <EinstBlock titel="✦ Neues Konto" kurz="anlegen">
                <div className="einst-hinweis" style={{marginTop:0,marginBottom:10}}>
                  Das Passwort wird hier erzeugt und einmal angezeigt. Danach steht in der
                  Datenbank nur noch sein Hash — auch die Verwaltung kann es nicht nachsehen.
                </div>
                <div className="einst-klasse">
                  <input className="form-input" placeholder="Name des Kontos" maxLength={40}
                    value={verwaltung.neuName || ''}
                    onChange={e=>setVerwaltung(v=>({...v, neuName:e.target.value, err:''}))}
                    onKeyDown={e=>e.key==='Enter'&&kontoAnlegen()} />
                  <button className="btn-icon" onClick={kontoAnlegen}>Anlegen</button>
                </div>
              </EinstBlock>
            </div>

            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>setVerwaltung(null)}>Schließen</button>
            </div>
          </div>
        </Fenster>
      )}

      {kontoDlg && (
        <Fenster onClick={()=>setKontoDlg(null)}>
          <div className="form-modal" style={{maxWidth:560}} onClick={e=>e.stopPropagation()}>
            <div className="form-title">👤 Mein Konto</div>

            {/* Nur dieses Gerät: ob Neuigkeiten mit einer Animation kommen. */}
            <div className="einst-block">
              <div className="einst-titel">✦ Auf diesem Gerät</div>
              {/* Das Buch-Gewand, vorerst als Vorschau neben dem dunklen. */}
              <label className="zug-lauf-an">
                <input type="checkbox" checked={buchAn} onChange={e=>setBuchAn(e.target.checked)} />
                <span>Buch-Ansicht (Vorschau) — der Bogen als aufgeschlagenes Buch, Held und Abenteuer wechselt man am Namen. Nicht am Telefon.</span>
              </label>
              <label className="zug-lauf-an">
                <input type="checkbox" defaultChecked={ankAn()} onChange={e=>ankSetzen(e.target.checked)} />
                <span>Animation bei Neuigkeiten — Post, Kampfbeginn, am Zug, Probe, Rast, Beute, Laden</span>
              </label>
              <div className="ank-proben">
                {ANK_PROBEN.map(([art, text, unter]) => (
                  <button key={art} type="button" className="bj-taste"
                    onClick={()=>ankuendigen(art, text, unter, true)}>{text}</button>
                ))}
              </div>
            </div>

            {kontoDlg.laedt && <p className="einst-hinweis">Wird geholt…</p>}
            {kontoDlg.err && (
              <div style={{background:"var(--warn-grund, #3a1010)",border:"1px solid var(--crimson)",borderRadius:4,
                           padding:"8px 12px",fontSize:13,color:"var(--f-e87070, #e87070)",marginBottom:8}}>
                ⚠️ {kontoDlg.err}
              </div>
            )}

            {kontoDlg.daten && (() => {
              const d = kontoDlg.daten;
              return (
                <div style={{maxHeight:'62vh',overflowY:'auto',paddingRight:4}}>
                  <div className="einst-block">
                    <div className="einst-titel">🔑 Zugang</div>
                    <div className="konto-zeile"><span>Name</span><b>{d.konto.name}</b></div>
                    <div className="konto-zeile"><span>Rolle</span>
                      <b>{d.konto.ist_admin ? 'Verwaltung'
                          : (rolleIn(konto, svCode) === 'dm' ? 'Spielleitung' : 'Spieler')}</b></div>
                    <div className="konto-zeile"><span>Gruppen</span>
                      <b>{(d.gruppen||[]).map(g => g.session_code + ' (' + g.rolle + ')').join(', ') || '—'}</b></div>
                    <div className="konto-zeile"><span>Offene Anmeldungen</span>
                      <b>{(d.anmeldungen||[]).length}</b></div>
                    <div className="einst-klassen-fuss">
                      <button className="btn-icon"
                        onClick={()=>{setKontoDlg(null);
                                      setPasswortDlg({alt:'', neu:'', neu2:'', err:'', pflicht:false});}}>
                        Passwort ändern
                      </button>
                      {d.konto.ist_admin && (
                        <button className="btn-icon" onClick={verwaltungOeffnen}>🛠 Verwaltung</button>
                      )}
                    </div>
                  </div>

                  <div className="einst-block">
                    <div className="einst-titel">📋 Was über dich gespeichert ist</div>
                    <div className="einst-hinweis" style={{marginTop:0,marginBottom:10}}>
                      Das Abenteuerlog schreibt mit, was an einem Bogen geändert wird — seit es
                      Konten gibt auch, <b>wer</b> es war. Gespeichert wird dafür deine Kennung,
                      nicht dein Name; wird dein Konto einmal gelöscht, bleibt die Zeile stehen
                      und verliert die Kennung. Deine Spielleitung sieht das Log ihres
                      Abenteuers, die Verwaltung alles.
                    </div>
                    <div className="konto-zeile"><span>Dir gehörende Bögen</span>
                      <b>{(d.boegen||[]).length}</b></div>
                    <div className="konto-zeile"><span>Logzeilen von dir</span>
                      <b>{d.log_zeilen}</b></div>
                    <div className="konto-zeile"><span>Aufbewahrung</span>
                      <b>{logTage} Tage</b></div>
                    {(d.log||[]).length > 0 && (
                      <div className="tabellenhuelle" style={{marginTop:10,maxHeight:180,overflowY:'auto'}}>
                        <table className="einst-automat">
                          <tbody>
                            {(d.log||[]).slice(0,25).map(z => (
                              <tr key={z.id}>
                                <td className="name">{(z.created_at||'').slice(0,16).replace('T',' ')}</td>
                                <td className="name">{z.char_name || '—'}</td>
                                <td>{z.action}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <div className="einst-klassen-fuss">
                      <button className="btn-icon" onClick={meineDatenSichern}>
                        ⬇ Alles als Datei
                      </button>
                    </div>
                  </div>

                  {konto && konto.ist_admin && (
                    <div className="einst-block">
                      <div className="einst-titel">🗄 Aufbewahrung des Logs</div>
                      <div className="einst-hinweis" style={{marginTop:0,marginBottom:10}}>
                        Ältere Zeilen werden gelöscht. Gilt für die ganze Gruppe, und nur die
                        Verwaltung stellt es.
                      </div>
                      <label className="einst-max">
                        Aufbewahren
                        <select className="form-select" value={logTage}
                          onChange={e=>logFristSetzen(+e.target.value)}>
                          {[30, 90, 180, 365, 3650].map(t => (
                            <option key={t} value={t}>
                              {t === 365 ? '1 Jahr' : t > 365 ? (t/365) + ' Jahre' : t + ' Tage'}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}

                  {konto && konto.ist_admin && (
                    <div className="einst-block">
                      <div className="einst-titel">🖼 Bilddateien</div>
                      <div className="einst-hinweis" style={{marginTop:0,marginBottom:10}}>
                        Porträts und Bilder liegen als Dateien auf dem Server. Wird ein Bild
                        ersetzt oder gelöscht, bleibt seine Datei liegen. Was eine Woche lang
                        nirgends mehr vorkommt, wird gelöscht — einmal am Tag von selbst,
                        oder hier.
                      </div>
                      {bilderStand && !bilderStand.laeuft && (() => {
                        const b = bilderStand;
                        const mb = (n) => ((+n || 0) >= 1048576
                          ? ((+n) / 1048576).toFixed(1).replace('.', ',') + ' MB'
                          : Math.round((+n || 0) / 1024) + ' kB');
                        const tage = b.naechste ? Math.max(1, Math.ceil((b.naechste * 1000 - Date.now()) / 86400000)) : 0;
                        return (
                          <div className="bilder-stand">
                            {b.fehler && <div className="konto-zeile"><span>⚠ {b.fehler}</span></div>}
                            <div className="konto-zeile"><span>Bilddateien</span>
                              <b>{b.dateien} · {mb(b.bytes)}</b></div>
                            <div className="konto-zeile"><span>In Gebrauch</span><b>{b.in_gebrauch}</b></div>
                            <div className="konto-zeile"><span>Nirgends mehr benutzt</span>
                              <b>{b.waisen}{b.waisen ? ' · ' + mb(b.waisen_bytes) : ''}</b></div>
                            {b.gerade === 'aufgeraeumt' && (
                              <div className="konto-zeile"><span>Gerade gelöscht</span>
                                <b>{b.geloescht}{b.geloescht ? ' · ' + mb(b.geloescht_bytes) : ''}</b></div>
                            )}
                            {b.waisen > 0 && (
                              <div className="einst-hinweis" style={{marginTop:6}}>
                                {tage ? 'Die erste davon wird in ' + tage + (tage === 1 ? ' Tag' : ' Tagen') + ' gelöscht, '
                                        + 'wenn sie bis dahin keiner wieder benutzt.' : ''}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <div className="einst-klassen-fuss">
                        <button className="btn-icon" disabled={!!(bilderStand && bilderStand.laeuft)}
                          onClick={()=>bilderPruefen(false)}>🔍 Prüfen</button>
                        <button className="btn-icon" disabled={!!(bilderStand && bilderStand.laeuft)}
                          title="Löscht, was seit einer Woche nirgends mehr vorkommt"
                          onClick={()=>bilderPruefen(true)}>🧹 Aufräumen</button>
                        {bilderStand && bilderStand.laeuft && <span className="einst-hinweis">Sucht …</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>setKontoDlg(null)}>Schließen</button>
            </div>
          </div>
        </Fenster>
      )}

      {passwortDlg && (
        <Fenster>
          <div className="form-modal" style={{maxWidth:400}}>
            <div className="form-title">🔑 Passwort wählen</div>
            <div style={{fontSize:13,color:'var(--text-muted)',marginBottom:16,lineHeight:1.55}}>
              {passwortDlg.pflicht
                ? 'Du bist mit einem Einmalpasswort angemeldet. Wähle jetzt dein eigenes — das alte gilt danach nicht mehr.'
                : 'Das neue Passwort gilt sofort. Andere Geräte, auf denen du angemeldet bist, werden abgemeldet.'}
            </div>
            {!passwortDlg.pflicht && (
              <div className="form-group">
                <div className="form-label">Bisheriges Passwort</div>
                <input className="form-input" type="password" value={passwortDlg.alt}
                  onChange={e=>setPasswortDlg({...passwortDlg, alt:e.target.value, err:''})} />
              </div>
            )}
            <div className="form-group">
              <div className="form-label">Neues Passwort</div>
              <input className="form-input" type="password" autoFocus placeholder="Mind. 6 Zeichen"
                value={passwortDlg.neu}
                onChange={e=>setPasswortDlg({...passwortDlg, neu:e.target.value, err:''})} />
            </div>
            <div className="form-group">
              <div className="form-label">Noch einmal</div>
              <input className="form-input" type="password" value={passwortDlg.neu2}
                onChange={e=>setPasswortDlg({...passwortDlg, neu2:e.target.value, err:''})}
                onKeyDown={e=>e.key==='Enter'&&passwortAendern()} />
            </div>
            {passwortDlg.err && (
              <div style={{background:"var(--warn-grund, #3a1010)",border:"1px solid var(--crimson)",borderRadius:4,
                           padding:"8px 12px",fontSize:13,color:"var(--f-e87070, #e87070)",marginBottom:8}}>
                ⚠️ {passwortDlg.err}
              </div>
            )}
            <div className="form-actions">
              {!passwortDlg.pflicht && (
                <button className="btn-cancel" onClick={()=>setPasswortDlg(null)}>Abbrechen</button>
              )}
              <button className="btn-save" onClick={passwortAendern}>Übernehmen</button>
            </div>
          </div>
        </Fenster>
      )}


      {showAutomat && (
        <TaverneSchirm cfg={advObj && advObj.automat}
          helden={tavernenHelden} heldStart={sel}
          beutel={tavernenGold ? goldBeutel : markenBeutel} onAbend={tavernenAbend}
          onSchliessen={()=>setShowAutomat(false)} />
      )}

      {advEinstellung && (isDmMode || (konto && konto.ist_admin)) && (
        <AbenteuerEinstellungen
          adv={advEinstellung}
          helden={chars.filter(c => (c.adventure||(abenteuer[0]||{}).id) === advEinstellung.id)}
          besitzer={besitzer} mitglieder={mitglieder} onBesitzer={besitzerSetzen}
          advDms={advDms[advEinstellung.id] || []} istAdmin={!!(konto && konto.ist_admin)}
          onAdvDms={(ids)=>advDmSetzen(advEinstellung.id, ids)}
          onAendern={setAdvEinstellung}
          onAbbrechen={()=>setAdvEinstellung(null)}
          onSpeichern={()=>{
            // Leere Klassennamen fallen weg, sonst stuende eine namenlose
            // Zeile im Auswahlfeld des Bogens.
            const geputzt = {...advEinstellung};
            if (Array.isArray(geputzt.klassen)) {
              geputzt.klassen = geputzt.klassen.filter(k => (k.name||'').trim())
                .map(k => ({name:k.name.trim(), color:k.color||'#8b9198',
                            attr: k.attr !== undefined ? k.attr : (SPELL_ATTR[k.name.trim()] || '')}));
              if (!geputzt.klassen.length) delete geputzt.klassen;
            }
            advSpeichern(abenteuer.map(a => a.id===geputzt.id ? geputzt : a));
            setAdvEinstellung(null);
          }} />
      )}

      {ereignisForm && isDmMode && (
        <EreignisFormular
          ereignis={ereignisForm.e} neu={ereignisForm.neu}
          chronik={chronik} advId={advId} abenteuer={abenteuer} chars={chars}
          onAendern={(e)=>setEreignisForm(f=>({...f, e}))}
          onSpeichern={()=>ereignisSpeichern(ereignisForm.e)}
          onAbbrechen={()=>setEreignisForm(null)} />
      )}

      {zeitOffen && isDmMode && (
        <ZeitDialog vorlage={zeitOffen === true ? null : zeitOffen}
          chronik={chronik} advId={advId} chars={chars}
          onAnwenden={zeitAnwenden}
          onUhrStellen={uhrStellen}
          onAbbrechen={()=>setZeitOffen(false)} />
      )}

      {showKampfSicht && kampfSichtDaten && !isDmMode && (
        <LeistenFenster id="kampfsicht" titel="Kampf" symbol="⚔"
          zaehler={'Runde ' + (kampfSichtDaten.runde || 1)}
          onSchliessen={()=>setShowKampfSicht(false)}>
        <KampfSicht kampf={kampfSichtDaten} helden={advChars} eigeneIds={eigeneHeldenIds}
          setDefs={setDefs} tpOffen={tpOffen}
          onAnsage={ansageHeldId ? ()=>{ setAnsageEntwurf(null); setAnsageFuer(ansageHeldId); } : null}
          eigenerHeld={chars.find(c => c.id === ansageHeldId) || null}
          vorrat={ansageHeldId ? (ansageVorrat[ansageHeldId] || []) : []}
          onVorratSenden={vorratSenden}
          onVorratWeiter={(e)=>{ setAnsageEntwurf(e); setAnsageFuer(ansageHeldId); }}
          onVorratWeg={(id)=>vorratAendern(ansageHeldId, l => l.filter(x => x.id !== id))}
          onReaktion={ansageHeldId ? reaktionSenden : null}
          voll={ksVoll} onVoll={()=>setKsVoll(v => !v)}
          ansageInhalt={ksVoll && kampfSichtDaten && (ansageFuer || ansageHeldId)
            ? ansageFensterBau(true, ansageFuer || ansageHeldId) : null}
          onSchliessen={()=>setShowKampfSicht(false)} />
        </LeistenFenster>
      )}

      {ansageFuer && kampfSichtDaten && !ansageImVollbild && ansageFensterBau(false, ansageFuer)}

      {showKampf && isDmMode && (
        <LeistenFenster id="kampf" titel="Kampftracker" symbol="⚔"
          zaehler={kampf && kampf.aktiv ? (kampf.phase === 'vorbereitung' ? 'Vorbereitung' : 'Runde ' + kampf.runde) : ''}
          onSchliessen={()=>setShowKampf(false)}>
        <KampfAnsicht
          kampf={kampf} setKampf={setKampf}
          enemies={enemies} encounters={encounters}
          helden={advChars.filter(c => !c.archived && !istNsc(c) && (c.dmOnly !== true || isDmMode))}
          nsc={nscListe}
          setDefs={setDefs} abenteuer={abenteuer} advId={advId}
          onSchliessen={()=>setShowKampf(false)}
          onGegnerBlatt={(id)=>{ const g = enemies.find(e=>e.id===id); if (g) setEnemyView(g); }}
          onHeldAendern={heldImKampfAendern}
          tiere={[...(userLibrary.wildshape || []), ...((tplData && tplData.wildshapes) || [])]}
          onTiereLaden={()=>{ if (!(tplData && tplData.wildshapes)) ladeVorlagen('wildshape'); }}
          heldNotizen={dmLibrary.heldNotizen}
          onHeldNotiz={heldNotizSetzen}
          onHeldNotizSichern={heldNotizSichern}
          ansagen={ansagen} onAnsageWeg={ansageWeg}
          serverKampf={serverKampfLaeuft ? serverKampf : null}
          onServerUebernehmen={serverKampfUebernehmen} onServerBeenden={serverKampfBeenden}
          onFrage={appConfirm}
          planerBegegnung={planerBegegnung} />
        </LeistenFenster>
      )}

      {encForm && (
        <BegegnungFormular form={encForm} setForm={setEncForm}
          enemies={enemies} abenteuer={abenteuer}
          neu={!encounters.some(x=>x.id===encForm.id)}
          onAbbrechen={()=>setEncForm(null)}
          onSpeichern={async ()=>{
            if (!encForm.name.trim()) { appAlert('Die Begegnung braucht einen Namen.'); return; }
            if (await saveEncounter(encForm)) setEncForm(null);
          }} />
      )}

      {/* Gegner ansehen und bearbeiten */}
      {enemyView && !enemyForm && (
        <GegnerBlatt gegner={enemyView}
          onSchliessen={()=>setEnemyView(null)}
          onBearbeiten={()=>setEnemyForm({...enemyView})}
          onBild={setImgViewer}
          onLoeschen={()=>{ const id=enemyView.id; setEnemyView(null); deleteEnemy(id); }} />
      )}
      {enemyForm && (
        <GegnerFormular form={enemyForm} setForm={setEnemyForm}
          neu={!enemies.some(x=>x.id===enemyForm.id)}
          onAbbrechen={()=>setEnemyForm(null)}
          onSpeichern={async ()=>{
            if (!enemyForm.name.trim()) { appAlert('Der Gegner braucht einen Namen.'); return; }
            const gespeichert = await saveEnemy(enemyForm);
            if (gespeichert) { setEnemyView(enemyForm); setEnemyForm(null); }
          }} />
      )}

      {/* Abenteuer verwalten */}
      {showAdvVerwaltung && (
        <Fenster onClick={()=>setShowAdvVerwaltung(false)}>
          <div className="form-modal" style={{maxWidth:460}} onClick={e=>e.stopPropagation()}>
            <div className="form-title">🗺 Abenteuer</div>
            <p style={{fontSize:12.5,color:'var(--text-muted)',lineHeight:1.6,marginBottom:14}}>
              Jedes Abenteuer hat eigene Helden. Zauber, Waffen und Gegenstände aus der
              Datenbank gelten weiterhin für alle — ein Heiltrank ist in jeder Kampagne derselbe.
            </p>
            <div className="adv-verwaltung">
              {abenteuer.map((a,i) => {
                const helden = chars.filter(c => (c.adventure||abenteuer[0].id) === a.id);
                return (
                  <div className="adv-zeile" key={a.id}>
                    <input className="adv-zeile-name" defaultValue={a.name} key={'n_'+a.id}
                      aria-label={'Name des Abenteuers '+a.name}
                      onBlur={e=>{
                        const name = e.target.value.trim();
                        if (!name || name === a.name) { e.target.value = a.name; return; }
                        advSpeichern(abenteuer.map(x => x.id===a.id ? {...x, name} : x));
                      }} />
                    <span className="adv-zeile-zahl">{helden.length} {helden.length===1?'Held':'Helden'}</span>
                    {(isDmMode || (konto && konto.ist_admin)) && (
                      <button className="adv-zeile-einst" aria-label={'Einstellungen für '+a.name}
                        title="Einstellungen"
                        onClick={()=>{setShowAdvVerwaltung(false);setAdvEinstellung({...a});}}>⚙</button>
                    )}
                    <button className="adv-zeile-del" aria-label={'Abenteuer '+a.name+' löschen'}
                      title={helden.length ? 'Erst die Helden verschieben oder löschen'
                            : abenteuer.length<2 ? 'Das letzte Abenteuer bleibt' : 'Abenteuer löschen'}
                      disabled={helden.length>0 || abenteuer.length<2}
                      onClick={()=>appConfirm('Abenteuer „'+a.name+'“ löschen?', ()=>{
                        const rest = abenteuer.filter(x=>x.id!==a.id);
                        advSpeichern(rest);
                        if (advId === a.id) advWechseln(rest[0].id);
                      }, 'Löschen')}>✕</button>
                  </div>
                );
              })}
            </div>
            <button className="btn-add" style={{width:'100%',marginTop:10}}
              onClick={()=>{
                const id = 'adv_' + Date.now().toString(36);
                advSpeichern([...abenteuer, {id, name:'Neues Abenteuer'}]);
                advWechseln(id);
                setShowAdvVerwaltung(false);
              }}>+ Neues Abenteuer</button>
            {cur && abenteuer.length > 1 && (
              <div className="adv-verschieben">
                <div className="form-label">„{cur.name}“ verschieben nach</div>
                <select className="form-select" value={cur.adventure||abenteuer[0].id}
                  onChange={e=>{ patchChar({adventure:e.target.value}); advWechseln(e.target.value); setShowAdvVerwaltung(false); }}>
                  {abenteuer.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}
            <div className="form-actions">
              <button className="btn-cancel" onClick={()=>setShowAdvVerwaltung(false)}>Schließen</button>
            </div>
          </div>
        </Fenster>
      )}

      {/* Anmelden. Seit Stufe 7 gibt es nur noch einen Weg hinein, und der
          braucht zwei Angaben: wer du bist und dein Passwort. Die Gruppe
          steht am Konto, die Adresse des Servers in der Adresszeile. */}
      {showSetup && (
        <Fenster>
          <div className="form-modal" style={{maxWidth:420}}>
            <div className="form-title">👤 Anmelden</div>
            <p style={{fontSize:13,color:"var(--text-muted)",lineHeight:1.6,marginBottom:16}}>
              Melde dich mit deinem Konto an. Deine Gruppe, deine Rolle und deine Helden
              hängen daran — mehr musst du nicht wissen.
            </p>
            <div className="form-grid" style={{gridTemplateColumns:"1fr"}}>
              <div className="form-group">
                <div className="form-label">Name</div>
                <input className="form-input" placeholder="Dein Kontoname" maxLength={40}
                  autoFocus value={setupForm.name||''}
                  onChange={e=>setSetupForm({...setupForm,name:e.target.value})}
                  onKeyDown={e=>e.key==='Enter'&&applyKontoSetup()} />
              </div>
              <div className="form-group">
                <div className="form-label">Passwort</div>
                <input className="form-input" type="password" placeholder="Dein Passwort"
                  value={setupForm.pass||''}
                  onChange={e=>setSetupForm({...setupForm,pass:e.target.value})}
                  onKeyDown={e=>e.key==='Enter'&&applyKontoSetup()} />
              </div>
            </div>
            {setupErr && (
              <div style={{background:"var(--warn-grund, #3a1010)",border:"1px solid var(--crimson)",borderRadius:4,padding:"8px 12px",fontSize:13,color:"var(--f-e87070, #e87070)",marginBottom:8}}>
                ⚠️ {setupErr}
              </div>
            )}
            <div className="form-actions">
              {svCode && <button className="btn-cancel" onClick={()=>setShowSetup(false)}>Abbrechen</button>}
              <button className="btn-save" style={{flex:1,opacity:setupBusy?0.6:1}}
                onClick={applyKontoSetup} disabled={setupBusy}>
                {setupBusy ? "Verbinde..." : "👤 Anmelden"}
              </button>
            </div>
            {/* Nur beim allerersten Start eines eigenen Servers, und nur
                solange es noch kein Konto gibt. Der Server sagt es. */}
            {setupLeer === true && (
              <div className="einst-hinweis" style={{marginTop:14,marginBottom:0}}>
                Ganz frischer Server? Das <b>allererste</b> Konto legt sich hier selbst an —
                unter dem Namen, der als <code>ADMIN_USER</code> in der <code>config.php</code>
                steht. Alle weiteren macht danach die Verwaltung.
                <button type="button" className="btn-icon" style={{marginLeft:8}}
                  disabled={setupBusy} onClick={erstesKontoAnlegen}>
                  Erstes Konto anlegen
                </button>
              </div>
            )}
          </div>
        </Fenster>
      )}
      {/* Template Picker Modal */}
      {showTpl && tplData && (
        <Fenster>
          <div className="form-modal" style={{maxWidth:580}}>
            <div className="form-title">
              {showTpl==='spell' ? '📖 Zauber aus SRD wählen' : showTpl==='wildshape' ? '🐺 Tierverwandlung – Bestiar' : '📖 Waffe aus SRD wählen'}
              <span style={{fontSize:11,fontFamily:"'Roboto',sans-serif",color:"var(--text-muted)",marginLeft:10,fontWeight:"normal"}}>SRD 5.1 – Creative Commons</span>
            </div>
            <div className="tpl-search-bar">
              <input className="tpl-search-input" placeholder="Suchen..." autoFocus
                value={tplSearch} onChange={e=>setTplSearch(e.target.value)} />
              {showTpl==='spell' && (
                <select className="tpl-filter-select" value={tplFilter} onChange={e=>setTplFilter(e.target.value)}>
                  <option value="all">Alle Grade</option>
                  <option value="0">Zaubertricks</option>
                  {[1,2,3,4,5,6,7,8,9].map(l=><option key={l} value={l}>Grad {l}</option>)}
                </select>
              )}
            </div>
            {showTpl==='wildshape' && tplData && tplData.wildshapes && (() => {
              const allCRs = ['0','1/8','1/4','1/2','1','2','3','5','6','8'];
              const allTags = [...new Set(tplData.wildshapes.flatMap(w=>w.tags))].sort();
              const filtered = fuzzyFilter(
                tplData.wildshapes.filter(w =>
                  (wsFilter.cr==='all' || w.cr===wsFilter.cr) &&
                  (wsFilter.tag==='all' || w.tags.includes(wsFilter.tag))
                ),
                tplSearch,
                w => [w.name, w.type, ...w.tags, w.size]
              );
              const statMod = v => { const m=Math.floor((v-10)/2); return (m>=0?'+':'')+m; };
              return (
                <>
                  <div className="ws-filters">
                    <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,color:"var(--text-muted)",alignSelf:"center"}}>CR:</span>
                    {['all',...allCRs].map(cr => (
                      <button key={cr} className={"ws-filter-btn"+(wsFilter.cr===cr?" active":"")} onClick={()=>setWsFilter(f=>({...f,cr:cr}))}>{cr==='all'?'Alle':cr}</button>
                    ))}
                  </div>
                  <div className="ws-filters">
                    <span style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,color:"var(--text-muted)",alignSelf:"center"}}>Tag:</span>
                    {['all',...allTags].map(tag => (
                      <button key={tag} className={"ws-filter-btn"+(wsFilter.tag===tag?" active":"")} onClick={()=>setWsFilter(f=>({...f,tag:tag}))}>{tag==='all'?'Alle':tag}</button>
                    ))}
                  </div>
                  <div className="tpl-count">{filtered.length + (userLibrary.wildshape||[]).length} Tiere gefunden</div>
                  <div className="tpl-list">
                    {(userLibrary.wildshape||[]).filter(w=>fuzzyFilter([w],tplSearch,x=>[x.name,x.type,...(x.tags||[])]).length>0).map((w,i) => {
                      const isExp = wsExpand === ('cust_'+w.name);
                      return (
                        <div key={'c'+i} className={"ws-card"+(isExp?" expanded":"")} style={{borderColor:'var(--gold-dim)'}}>
                          <div className="ws-card-header" onClick={()=>setWsExpand(isExp?null:('cust_'+w.name))}>
                            <div className="ws-cr-badge" style={{borderColor:'var(--gold-dim)',color:'var(--gold)'}}>CR {w.cr}</div>
                            <div style={{flex:1}}>
                              <div className="ws-card-name">{w.name} <span style={{fontSize:9,color:'var(--gold)',fontFamily:"'Roboto Condensed',sans-serif"}}>★</span></div>
                              <div className="ws-card-meta">{w.size} · {w.type} · RK {w.ac} · TP {w.hp}</div>
                              <div className="ws-tags">{(w.tags||[]).map(t=><span className="ws-tag" key={t}>{t}</span>)}</div>
                            </div>
                            <div onClick={e=>e.stopPropagation()} style={{display:'flex',gap:4}}>
                              <button style={{background:'none',border:'1px solid var(--border)',borderRadius:3,color:'var(--text-muted)',cursor:'pointer',padding:'3px 7px',fontSize:11}} onClick={()=>{setShowTpl(null);setDbTab('wildshape');openDbForm('wildshape',w);setShowDB(true);}}>✎</button>
                              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'3px 5px',fontSize:13}} onClick={()=>deleteDbEntry('wildshape',w.name)}>✕</button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {filtered.map((w,i) => {
                      const isExp = wsExpand === w.name;
                      return (
                        <div key={i} className={"ws-card"+(isExp?" expanded":"")} onClick={()=>setWsExpand(isExp?null:w.name)}>
                          <div className="ws-card-header">
                            <div className="ws-cr-badge">CR {w.cr}</div>
                            <div style={{flex:1}}>
                              <div className="ws-card-name">{w.name}</div>
                              <div className="ws-card-meta">{w.size} · {w.type} · RK {w.ac} · TP {w.hp} · {w.speed}</div>
                              <div className="ws-tags">{w.tags.map(t=><span className="ws-tag" key={t}>{t}</span>)}</div>
                            </div>
                            <button onClick={e=>{e.stopPropagation();toggleWsFav(w.name);}}
                              style={{background:"none",border:"none",cursor:"pointer",fontSize:18,
                                color:(cur.wsFavorites||[]).includes(w.name)?"#f0c040":"var(--border-bright)",
                                padding:"4px 6px",transition:"color 0.15s",lineHeight:1}}
                              title={(cur.wsFavorites||[]).includes(w.name)?"Aus Favoriten entfernen":"Zu Favoriten hinzufügen"}>
                              {(cur.wsFavorites||[]).includes(w.name)?"★":"☆"}
                            </button>
                            <div style={{color:"var(--text-muted)",fontSize:16}}>{isExp?'▲':'▼'}</div>
                          </div>
                          {isExp && (
                            <div style={{marginTop:10}}>
                              <div className="ws-stats-grid">
                                {[['STR',w.str],['GES',w.dex],['KON',w.con],['INT',w.int],['WEI',w.wis],['CHA',w.cha]].map(([l,v])=>(
                                  <div className="ws-stat" key={l}>
                                    <div className="ws-stat-label">{l}</div>
                                    <div className="ws-stat-val">{v}</div>
                                    <div className="ws-stat-mod">{statMod(v)}</div>
                                  </div>
                                ))}
                              </div>
                              {w.senses && <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:4}}>👁 {w.senses}</div>}
                              {w.skills && <div style={{fontSize:12,color:"var(--text-muted)",marginBottom:6}}>🎯 {w.skills}</div>}
                              {w.abilities.length > 0 && (
                                <div className="ws-abilities">
                                  {w.abilities.map((a,ai)=><div key={ai} style={{marginBottom:2}}>• {a}</div>)}
                                </div>
                              )}
                              {w.actions.length > 0 && (
                                <div className="ws-actions">
                                  {w.actions.map((a,ai)=>(
                                    <div className="ws-action" key={ai}>
                                      <div className="ws-action-name">⚔ {a.name}</div>
                                      <div>{a.desc}</div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
            {showTpl==='spell' && (() => {
              const CLASSES_LIST = ['Artifizient', 'Barbar', 'Barde', 'Druide', 'Hexenmeister', 'Kleriker', 'Kämpfer', 'Magier', 'Mönch', 'Paladin', 'Schurke', 'Waldläufer', 'Zauberer'];
              const CLASS_COLORS_MAP = {'Artifizient':'#70b8c8','Barbar':'#c84040','Barde':'#4090c0','Druide':'#52b788','Hexenmeister':'#9060c0','Kämpfer':'#c08040','Kleriker':'#e0c040','Magier':'#6080d0','Mönch':'#d09040','Paladin':'#e0a030','Schurke':'#808080','Waldläufer':'#70a050','Zauberer':'#c060a0'};
              const DMG_LIST = ['Feuer','Kälte','Blitz','Säure','Gift','Nekrotisch','Gleißend','Psychisch','Energie','Schall'];
              const basePre = tplData.spells.filter(s => tplFilter==='all' || s.level===+tplFilter);
              const baseFiltered = basePre.filter(s => {
                const classOk = tplClassFilter.length===0 || tplClassFilter.some(c=>(s.classes||[]).includes(c));
                const dmgOk = tplDmgFilter.length===0 || tplDmgFilter.some(d=>(s.damageTags||[]).includes(d));
                return classOk && dmgOk;
              });
              const filtered = fuzzyFilter(baseFiltered, tplSearch, s => s.name);
              const customSpells = fuzzyFilter((userLibrary.spell||[]).filter(s=>tplFilter==='all'||s.level===+tplFilter), tplSearch, s=>s.name);
              const hasTagFilter = tplClassFilter.length>0 || tplDmgFilter.length>0;
              return (
                <>
                  {/* Class filter row */}
                  <div style={{display:'flex',flexWrap:'wrap',gap:4,marginBottom:6,paddingBottom:6,borderBottom:'1px solid var(--border)'}}>
                    {CLASSES_LIST.map(c=>{
                      const on=tplClassFilter.includes(c);const col=CLASS_COLORS_MAP[c]||'#c9a84c';
                      return <button key={c} onClick={()=>setTplClassFilter(f=>on?f.filter(x=>x!==c):[...f,c])}
                        style={{padding:'2px 8px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',
                          border:'1px solid '+(on?col:col+'40'),background:on?col+'22':'var(--bg-card)',color:on?tinte(col):'var(--text-muted)'}}>
                        {c}
                      </button>;
                    })}
                    {DMG_LIST.map(d=>{
                      const on=tplDmgFilter.includes(d);
                      const dc={Feuer:'#e07030',Kälte:'#70b8d8',Blitz:'#c0d850',Säure:'#90c040',Gift:'#80b030',Nekrose:'#9060c0',Strahlend:'#f0e060',Psychisch:'#c070d0',Kraft:'#80a0f0','Schall':'#c0a0e0'}[d]||'#aaa';
                      return <button key={d} onClick={()=>setTplDmgFilter(f=>on?f.filter(x=>x!==d):[...f,d])}
                        style={{padding:'2px 8px',borderRadius:10,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',
                          border:`1px solid ${on?dc:dc+'40'}`,background:on?dc+'22':'var(--bg-card)',color:on?tinte(dc):'var(--text-muted)'}}>
                        ⚔️ {d}
                      </button>;
                    })}
                    {hasTagFilter && <button onClick={()=>{setTplClassFilter([]);setTplDmgFilter([]);}}
                      style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:10,fontFamily:"'Roboto Condensed',sans-serif",padding:'2px 6px'}}>
                      ✕ zurücksetzen
                    </button>}
                  </div>
                  <div className="tpl-count">{filtered.length + customSpells.length} Zauber gefunden</div>
                  <div className="tpl-list">
                    {customSpells.length>0 && (<>
                      <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--gold)',letterSpacing:'0.15em',marginBottom:6,paddingBottom:4,borderBottom:'1px solid var(--border)'}}>★ EIGENE EINTRÄGE</div>
                      {customSpells.map((s,i) => {
                        const sc = SC[s.school]||SC["Hervorrufung"];
                        return (
                          <div className="tpl-item" key={'c'+i} style={{borderColor:'var(--gold-dim)'}}>
                            <div className="tpl-item-orb" style={{backgroundColor:sc.bg,borderColor:sc.border,color:sc.text}} onClick={()=>pickSpell(s)}>{s.level===0?"∞":s.level}</div>
                            <div className="tpl-item-body" onClick={()=>pickSpell(s)}>
                              <div className="tpl-item-name">{s.name}</div>
                              <div className="tpl-item-meta">{s.school} · {s.castingTime} · {s.components||'—'}</div>
                            </div>
                            <div onClick={e=>e.stopPropagation()} style={{display:'flex',gap:4,flexShrink:0}}>
                              <button style={{background:'none',border:'1px solid var(--border)',borderRadius:3,color:'var(--text-muted)',cursor:'pointer',padding:'3px 7px',fontSize:11}} onClick={()=>{setShowTpl(null);setDbTab('spell');openDbForm('spell',s);setShowDB(true);}}>✎</button>
                              <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'3px 5px',fontSize:13}} onClick={()=>deleteDbEntry('spell',s.name)}>✕</button>
                            </div>
                          </div>
                        );
                      })}
                      <div style={{height:1,background:'var(--border)',margin:'8px 0'}}/>
                    </>)}
                    {filtered.map((s,i) => {
                      const sc = SC[s.school]||SC["Hervorrufung"];
                      return (
                        <div className="tpl-item" key={i} onClick={()=>pickSpell(s)}>
                          <div className="tpl-item-orb" style={{backgroundColor:sc.bg,borderColor:sc.border,color:sc.text}}>{s.level===0?"∞":s.level}</div>
                          <div className="tpl-item-body">
                            <div className="tpl-item-name">{s.name}</div>
                            <div className="tpl-item-meta">{s.school} · {s.castingTime} · {s.components||'—'}</div>
                            <div className="tpl-item-desc" dangerouslySetInnerHTML={{__html:sanitizeHtml(s.description)}} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
            {showTpl==='weapon' && (() => {
              const filtered = fuzzyFilter(tplData.weapons, tplSearch, w => w.name);
              const customWeapons = fuzzyFilter(userLibrary.weapon||[], tplSearch, w=>w.name);
              return (
                <>
                  <div className="tpl-count">{filtered.length + customWeapons.length} Waffen gefunden</div>
                  <div className="tpl-list">
                    {customWeapons.length>0 && (<>
                      <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--gold)',letterSpacing:'0.15em',marginBottom:6,paddingBottom:4,borderBottom:'1px solid var(--border)'}}>★ EIGENE EINTRÄGE</div>
                      {customWeapons.map((w,i) => (
                        <div className="tpl-item" key={'c'+i} style={{borderColor:'var(--gold-dim)'}}>
                          <div className="tpl-item-orb" style={{backgroundColor:"var(--crimson)",borderColor:"#a02020",color:"#ffd9d0",fontSize:10}} onClick={()=>pickWeapon(w)}>{w.damage}</div>
                          <div className="tpl-item-body" onClick={()=>pickWeapon(w)}>
                            <div className="tpl-item-name">{w.name}</div>
                            <div className="tpl-item-meta">{w.damage} {w.damageType}schaden · {(w.properties||[]).join(', ')||'Keine Eigenschaften'}</div>
                          </div>
                          <div onClick={e=>e.stopPropagation()} style={{display:'flex',gap:4,flexShrink:0}}>
                            <button style={{background:'none',border:'1px solid var(--border)',borderRadius:3,color:'var(--text-muted)',cursor:'pointer',padding:'3px 7px',fontSize:11}} onClick={()=>{setShowTpl(null);setDbTab('weapon');openDbForm('weapon',w);setShowDB(true);}}>✎</button>
                            <button style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',padding:'3px 5px',fontSize:13}} onClick={()=>deleteDbEntry('weapon',w.name)}>✕</button>
                          </div>
                        </div>
                      ))}
                      <div style={{height:1,background:'var(--border)',margin:'8px 0'}}/>
                    </>)}
                    {filtered.map((w,i) => (
                      <div className="tpl-item" key={i} onClick={()=>pickWeapon(w)}>
                        <div className="tpl-item-orb" style={{backgroundColor:"var(--crimson)",borderColor:"#a02020",color:"#ffd9d0",fontSize:10}}>{w.damage}</div>
                        <div className="tpl-item-body">
                          <div className="tpl-item-name">{w.name}</div>
                          <div className="tpl-item-meta">{w.damage} {w.damageType}schaden · {w.properties.join(', ')||'Keine Eigenschaften'}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
            <div className="form-actions" style={{marginTop:12}}>
              <button className="btn-cancel" onClick={()=>setShowTpl(null)}>Schließen</button>
            </div>
          </div>
        </Fenster>
      )}
      <FensterLeiste />
    </SheetCtx.Provider>
    </FensterLeisteCtx.Provider>
  );
}

// ── Das Abenteuerlog ────────────────────────────────────────────
// Stand bis v5.10.2 innerhalb von App. Damit war es bei jedem Neuzeichnen
// der Anwendung eine neue Komponente und fing von vorn an — die Suche,
// die Filter, die geladenen Seiten waren beim nächsten Abgleich weg. Als
// Fenster der Leiste hätte es sich dabei ständig ab- und angemeldet.
const AdventureLog = ({onClose, isDmMode, abenteuer}) => {
  // Bei einer Gruppe mit einem Abenteuer sagt der Name nichts, was
  // man nicht schon weiss — dann bleibt er weg.
  const advName = (id) => {
    if (!id || abenteuer.length < 2) return '';
    const a = abenteuer.find(x => x.id === id);
    return a ? a.name : '';
  };
  const fmt = ts => new Date(ts.replace(' ','T')+'Z').toLocaleString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const tabColor = t => LOG_TAB_FARBEN[t] || 'var(--border-bright)';
  const TAB_ICONS2 = LOG_TAB_ICONS;   // wortgleiche Kopie, jetzt nur noch ein Ort
  const TABS2 = LOG_TABS;             // eine Liste, nicht zwei
  const dmCharIds = new Set(JSON.parse(localStorage.getItem('dnd_chars')||'[]').filter(c=>c.dmOnly===true).map(c=>c.id));

  const [alEntries,     setAlEntries]     = useState([]);
  const [alLoading,     setAlLoading]     = useState(false);
  const [alHasMore,     setAlHasMore]     = useState(true);
  const [alSearchInput, setAlSearchInput] = useState('');
  const [alTabs,        setAlTabs]        = useState([]);    // include filter
  const [alExclude,     setAlExclude]     = useState([]);    // exclude filter
  const scrollRef    = useRef(null);
  const searchTimer  = useRef(null);
  const alTabsRef    = useRef([]);
  const alExcludeRef = useRef([]);
  const alSearchRef  = useRef('');

  const fetchPage = (offset, search, tabs, reset) => {
    const {url, code, pass, token} = serverCreds();
    // Dieselbe Frage wie verbunden() in App — die steht dort, dieses
    // Fenster steht außerhalb.
    if (!(url && code && token)) return;
    setAlLoading(true);
    apiLoadLogs(url,code,pass,null,{limit:50,offset,search,tabFilter:tabs})
      .then(d => {
        const excl = alExcludeRef.current;
        const logs = (d.logs||[]).filter(e =>
          (isDmMode || !dmCharIds.has(e.char_id)) &&
          (excl.length===0 || !excl.includes(e.tab))
        );
        setAlEntries(prev => reset ? logs : [...prev, ...logs]);
        setAlHasMore(!!d.has_more);
        setAlLoading(false);
      })
      .catch(()=>setAlLoading(false));
  };

  useEffect(()=>{ fetchPage(0,'',[], true); }, []);

  const handleSearch = (val) => {
    setAlSearchInput(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(()=>{
      alSearchRef.current = val;
      fetchPage(0, val, alTabsRef.current, true);
    }, 400);
  };

  const handleTabClick = (t) => {
    const inc = alTabsRef.current.includes(t);
    const exc = alExcludeRef.current.includes(t);
    if (!inc && !exc) {
      // off → include
      alTabsRef.current = [...alTabsRef.current, t];
      setAlTabs([...alTabsRef.current]);
      fetchPage(0, alSearchRef.current, alTabsRef.current, true);
    } else if (inc) {
      // include → exclude
      alTabsRef.current = alTabsRef.current.filter(x=>x!==t);
      setAlTabs([...alTabsRef.current]);
      alExcludeRef.current = [...alExcludeRef.current, t];
      setAlExclude([...alExcludeRef.current]);
      fetchPage(0, alSearchRef.current, alTabsRef.current, true);
    } else {
      // exclude → off
      alExcludeRef.current = alExcludeRef.current.filter(x=>x!==t);
      setAlExclude([...alExcludeRef.current]);
      fetchPage(0, alSearchRef.current, alTabsRef.current, true);
    }
  };

  const loadMore = () => {
    if (!alLoading && alHasMore)
      fetchPage(alEntries.length, alSearchRef.current, alTabsRef.current, false);
  };

  // Das Kreuz stellt das Fenster selbst hin — zusammen mit dem Knopf
  // zum Zuklappen. Ein zweites daneben war eines zu viel.
  return (
    <Fenster onClick={onClose} leiste={{id: 'abenteuerlog', titel: 'Abenteuerlog', symbol: '📖'}}>
      <div className="form-modal" style={{maxWidth:640,height:'85vh',display:'flex',flexDirection:'column',padding:0,overflow:'hidden'}}>
        <div style={{padding:'14px 18px 10px',borderBottom:'1px solid var(--border)',flexShrink:0,background:'var(--bg-deep)'}}>
          <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
            <div className="form-title" style={{margin:0,flex:1}}>📖 Abenteuerlog</div>
          </div>
          <input className="form-input" style={{marginBottom:8,padding:'6px 10px',fontSize:12}}
            placeholder="Suchen..." value={alSearchInput} onChange={e=>handleSearch(e.target.value)} />
          <div className="marken-reihe" style={{display:'flex',flexWrap:'wrap',gap:4}}>
            {TABS2.map(t=>{
              const inc = alTabs.includes(t);
              const exc = alExclude.includes(t);
              return (
                <button key={t} onClick={()=>handleTabClick(t)}
                  title={inc?'Klicken zum Ausschließen':exc?'Klicken zum Zurücksetzen':'Klicken zum Einschließen'}
                  style={{padding:'3px 8px',borderRadius:12,fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,cursor:'pointer',
                    textTransform:'uppercase',letterSpacing:'0.05em',border:'1px solid',
                    background:inc?'var(--gold)':exc?'rgba(200,60,60,0.25)':'var(--bg-card)',
                    borderColor:inc?'var(--gold)':exc?'#c83c3c':'var(--border)',
                    color:inc?'var(--bg-deep)':exc?'#e07070':'var(--text-muted)',
                    textDecoration:exc?'line-through':'none'}}>
                  {(TAB_ICONS2[t]||'📌')+' '+t}
                </button>
              );
            })}
          </div>
        </div>
        <div ref={scrollRef} style={{flex:1,overflowY:'auto',padding:'10px 14px'}}
          onScroll={e=>{const el=e.target; if(el.scrollHeight-el.scrollTop-el.clientHeight<120) loadMore();}}>
          {alEntries.length===0 && !alLoading && <div style={{color:'var(--text-muted)',fontStyle:'italic',fontSize:13,marginTop:20,textAlign:'center'}}>Keine Einträge gefunden.</div>}
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {alEntries.map((e,i)=>(
              <div key={e.id||i} style={{display:'flex',gap:8,padding:'7px 10px',background:'var(--bg-card)',borderRadius:4,
                borderLeft:'3px solid '+tabColor(e.tab),alignItems:'flex-start'}}>
                <div style={{fontSize:13,flexShrink:0}}>{TAB_ICONS2[e.tab]||'📌'}</div>
                <div style={{flex:1,minWidth:0}}>
                  {/* Oben: an wem, in welchem Abenteuer. Das Log zeigt
                      alle Abenteuer nebeneinander — ohne den Namen
                      weiss man bei einer Gruppe mit zweien nicht,
                      wohin die Zeile gehört. */}
                  {(e.char_name || advName(e.adv_id)) && (
                    <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--gold-dim)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:2}}>
                      {e.char_name}
                      {e.char_name && advName(e.adv_id) ? ' · ' : ''}
                      {advName(e.adv_id)}
                    </div>
                  )}
                  <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,color:'var(--text-primary)',lineHeight:1.3}}>{e.action}</div>
                  {e.details && Object.keys(e.details).length>0 && (
                    <div style={{fontSize:10,color:'var(--text-muted)',marginTop:2}}>
                      {logEinzelheiten(e.details).join(' · ')}
                    </div>
                  )}
                </div>
                {/* Rechts steht, wann — und darunter, wer. */}
                <div style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:9,color:'var(--text-muted)',whiteSpace:'nowrap',flexShrink:0,textAlign:'right'}}>
                  <div>{fmt(e.created_at)}</div>
                  {e.user_name && <div style={{color:'var(--gold-dim)',marginTop:2}}>{e.user_name}</div>}
                </div>
              </div>
            ))}
          </div>
          {alLoading && <div style={{textAlign:'center',padding:'12px',color:'var(--text-muted)',fontFamily:"'Roboto Condensed',sans-serif",fontSize:11}}>Lade...</div>}
          {!alLoading && alHasMore && (
            <div style={{textAlign:'center',padding:'10px'}}>
              <button onClick={loadMore}
                style={{fontFamily:"'Roboto Condensed',sans-serif",fontSize:11,padding:'6px 16px',background:'var(--bg-card)',border:'1px solid var(--border)',color:'var(--text-muted)',borderRadius:4,cursor:'pointer'}}>
                Mehr laden
              </button>
            </div>
          )}
          {!alHasMore && alEntries.length>0 && <div style={{textAlign:'center',padding:'10px',fontFamily:"'Roboto Condensed',sans-serif",fontSize:10,color:'var(--text-muted)'}}>Alle {alEntries.length} Einträge geladen</div>}
        </div>
      </div>
    </Fenster>
  );
};

    

    const container = document.getElementById('root');
    const rootEl = ReactDOM.createRoot(container);
    rootEl.render(<App />);
    document.getElementById('loading').style.display = 'none';
    container.style.display = 'block';
