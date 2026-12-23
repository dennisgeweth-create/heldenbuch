# Heldenbuch

D&D-5e-Charakterverwaltung. Läuft ohne Framework-Toolchain: React aus
`vendor/`, kein npm, kein `node_modules`.

## Dateien

| Datei | Rolle |
|---|---|
| `index.html` | Gerüst, Kopfdaten, API-Client, Ladebild |
| `js/src/*.jsx` | **Anwendungscode — hier wird bearbeitet** |
| ↳ `0-basis.jsx` | Hooks und Kürzel, gilt für alle folgenden Dateien — auch die Register der Bearbeiten-Fenster (`ReiterLeiste`, `ReiterSeite`; welches offen ist, hält die App in `reiterWahl`). Alle Fenster schieben über `fensterZiehen`: beim Ziehen wandert nur das Element, React erfährt die Stelle erst beim Loslassen |
| ↳ `1-editors.jsx` | Rich-Text- und Effekt-Editor |
| ↳ `2-logtab.jsx` | Abenteuerlog eines Helden |
| ↳ `2b-gegner.jsx` | Gegnersammlung und Begegnungen der Spielleitung |
| ↳ `2c-kampf.jsx` | Kampftracker: Aufstellung, Runden, Todesrettungswürfe |
| ↳ `2c2-karte.jsx` | Kampfkarte — Raster, Gelände, Figuren, Sicht, Textblock und sein Leser |
| ↳ `2c3-ansage.jsx` | **Die Ansage**: der Weg vom Wurf bis zum Eintrag. Phasen `offen` → `schaden` → `bereit` → `fertig`; zwischen `══ Die Rechnung` und `══ Ende der Rechnung` steht reine Rechnung (`zugBauen` — auch für das Zugfenster —, `ansagePruefung`, `urteilVorschlag`, `zugAusAnsage`), darunter `AnsageZeile` (überall dieselbe) und `AnsageKarte` (Spielleitung). Server: `kampf_eintrag` (ansagen, `folge`, `zurueck`), `kampf_urteil` (nur Spielleitung). Rüstungsklasse und Resistenz gehen nie an Spieler |
| ↳ `2d-chronik.jsx` | Kalender und Ereignisse der Spielleitung |
| ↳ `2e-abenteuer.jsx` | Einstellungen eines Abenteuers (nur im DM-Modus) |
| ↳ `2f-automat.jsx` | Taverne: Halle, Fenster, Beutel je Held, Automat |
| ↳ `2f2-blackjack.jsx` | Blackjack — zweiter Tisch der Taverne |
| ↳ `2f3-roulette.jsx` | Französisches Roulette samt Rennbahn |
| ↳ `2f4-craps.jsx` | Craps — Linien, Odds, Come, Place, Feld, Mitte |
| ↳ `2f5-rennen.jsx` | Pferderennen — Simulation, und die Quoten daraus |
| ↳ `2f6-poker.jsx` | Ultimate Texas Hold’em — Blattbewertung, Tafel, Abrechnung |
| ↳ `2f7-walzen.jsx` | Fünfwalzen-Gerüst: zehn Linien, Bänder, Wild, Streuzeichen, Rechnung — und der gemeinsame Tisch (`useWalzenTisch`, `WalzenTisch`), an dem die vier Automaten nur ihre Regel mitbringen |
| ↳ `2f8-buch.jsx` | „Das Verschollene Kapitel“ — gelostes Sonderzeichen, das ganze Walzen füllt |
| ↳ `2f9-arena.jsx` | „Klinge und Hörner“ — klebende Wilds in zehn Freispielen |
| ↳ `2fa-auge.jsx` | „Das Wachsame Auge“ — Wild füllt die Walze und veredelt die Tafel |
| ↳ `2fb-hut.jsx` | „Der Hut des Gauklers“ — kein Freispiel; der Hut auf Walze 3 macht ein oder zwei Bilder zu Wilds |
| ↳ `2g-kampfsicht.jsx` | Der Kampf, wie ihn die Spieler sehen: die Reihe, im Vollbild daneben Ansage und Bogen |
| ↳ `2g2-ansage.jsx` | **Der Spieler sagt an**: Was → Womit → Ziel & Wurf (W20 zum Antippen); danach die Laufkarte mit dem Urteil und den Schadensfeldern (`AnsageLauf`, `SchadenFelder`), der Vorrat (`hb_ansage_vorrat`) und „Noch einmal“ (`hb_ansage_zuletzt`) |
| ↳ `2h-proben.jsx` | Proben auf Ansage — Balken und Ansagefenster |
| ↳ `2i-beute.jsx` | Beute — hinlegen, nehmen, in die Bögen eintragen |
| ↳ `2j-laden.jsx` | Laden — Auslage (auch als Liste einfügbar), kaufen, verkaufen |
| ↳ `2k-heldtext.jsx` | Der ganze Bogen als Text — zum Vorlegen an eine KI, samt Fenster |
| ↳ `2l-post.jsx` | **Post** — jeder schreibt jedem, in Unterhaltungen wie in einem Messenger (`postGespraeche`). Die Spielleitung liest, was an sie ging, nicht was Spieler einander schreiben (Server: `hb_post` mit `richtung`, `von_user`, `von_char`, `von_name`) |
| ↳ `2m-rast.jsx` | Rast auf Ansage — kurz und lang, Standard oder „Gradueller Rauer Realismus“ (nur die Zahlen, nicht der Text des Hefts); Rechner, Fenster, Anwenden auf den Bogen (Server: `hb_rast`) |
| ↳ `2n-bogentext.jsx` | **Der Textbogen**: Bögen als `.txt` schreiben und lesen, einzeln oder als ZIP-Bündel; Schema in `TEXTBOGEN.md` |
| ↳ `2o-tagebuch.jsx` | **Sitzungstagebuch**: ein Abend, ein Eintrag je Person, Bilder und Videos gemeinsam; Anschauen ist die Vorgabe, Bearbeiten ein Knopf (Server: `hb_tagebuch`, `hb_tb_eintrag`, `hb_tb_bild`) |
| ↳ `2p-anhang.jsx` | **PDF-Anhänge** an Gegenständen: stückweise hochladen (Server: `anhang_stueck`, `hb_anhang`, Datei unter `planer-dateien/`), das Feld im Gegenstandsdialog und der Leser: eine Seite oder aufgeschlagen als Buch (`pdfOffen`, `pdfBlaettern`), mit pdf.js 3.11 aus `vendor/pdfjs/` — **immer mit `isEvalSupported: false`** (CVE-2024-4367); scheitert pdf.js, liest der Browser selbst |
| ↳ `2q-ankuendigung.jsx` | **Ankündigungen**: kurze Animation über dem Bildschirm bei Neuigkeiten (Post, Kampfbeginn, am Zug, Probe, Rast, Beute, Laden). `ankuendigen(art, text, unter)` von überall, `AnkuendigungsBuehne` einmal in der App; je Gerät abschaltbar (`hb_animationen`, Mein Konto). Vorschau: `dev/ankuendigung-schau.html` |
| ↳ `2r-benutzen.jsx` | **Benutzen am Bogen** — das Fenster „Wirken“ (Grad, Ritual, ohne Platz) und der kurze Hinweis danach. Die Rechnung (`zauberWirken`, `gegenstandBenutzen`, `merkmalEinsetzen`, `ressourceEinsetzen`, Ladungen und `ladungenAuffuellen` für die Rast) steht in `js/util.js`; eingetragen wird in der App (`benutzt` → Bogen + `addLog`) |
| ↳ `2s-buch.jsx` | **Das Buch-Gewand**: `BuchSeite` füllt den Schirm und rollt innerhalb der Seite, die Taschen für Zauber und Merkmale (`Tasche`, `KarteHeraus`; Herkunft: `merkmalGruppen` in `js/util.js`). Auf den Seiten **kein `transform`, `filter`, `mask` oder `container-type`** — das finge die Dialoge ein, die im Bogen aufgehen (`position: fixed`) |
| ↳ `3-sheet.jsx` | Charakterbogen mit den sieben Reitern |
| ↳ `3a-ausruestung.jsx` | Ausrüstungspuppe mit ihren Plätzen |
| ↳ `3b-aufstieg.jsx` | Stufenaufstieg — Vorschau, dann übernehmen |
| ↳ `3c-assistent.jsx` | Charakterassistent — sechs Schritte |
| ↳ `4-app.jsx` | Zustand, Server-Sync, Seitenleiste, Dialoge |
| `js/app.js` | daraus zusammengesetzt und übersetzt. Nicht von Hand ändern. |
| `js/data.js` | Regeltabellen (Klassen, Zauberschulen, Fertigkeiten, Effektziele) |
| `js/util.js` | reine Hilfsfunktionen ohne React |
| `js/zip.js` | ZIP schreiben und lesen im Browser — von **beiden** Seiten geladen (Heldenbuch und Planer); keine Bibliothek |
| `js/icons.js` | **Das Icon-Set** — eigene SVG-Icons statt Emojis, von **beiden** Seiten geladen (nach React, vor der Anwendung). Hängt sich vor `React.createElement`: Zeichen wie ⚔ 📜 ✎ im Text werden beim Zeichnen zu Icons, das Zeichen bleibt unsichtbar im `<desc>` (für Suche und Prüfungen). Neues Zeichen → in `zu(...)` einem Icon zuordnen; neues Motiv → in `I` zeichnen (24er Raster, Strich). Kontaktbogen: `dev/ikonen-schau.html` |
| `js/gegenstaende.js` | **Die Bilder der Gegenstände** — mehrfarbig, 48er Raster, eine Palette, eine Kontur; dort, wo Gegenstände groß stehen (Inventar, Ansicht, Auswahl, Puppe). Gespeichert als `ib:kettenhemd`, alte Emojis sind zugeordnet, `raten(name)` findet ein Bild nach dem Namen. Klein steht das Strich-Icon aus `linie`. Nach `icons.js` laden; in der App über `GegenstandBild` / `gegenstandZeichen` (0-basis.jsx). Kontaktbogen: `dev/ikonen-schau.html` |
| `js/neu.js` | Erkennt eine neue Auslieferung (`version.json` gegen `window.HB_BAU`) und laedt neu oder zeigt einen Hinweis — von **beiden** Seiten geladen; ohne React |
| `styles.css` | gesamte Oberfläche |
| `bilder/` | Bilder der Automaten (`bilder/hut/`, `bilder/buch/`, `bilder/arena/`, `bilder/auge/` je 160 px JPEG; `bilder/glueck/`: Dreifaches Glück, freigestellt als PNG) — der Deploy kopiert den ganzen Ordner. `bilder/gewand/`: die Materialien des Buchs (Pergament, Bronze, Naht …), **gerechnet** von `dev/gewand-bilder.py` (numpy, Pillow) — dort ändern, nicht im Bild. Das Leder ist glatte Farbe (`--buch-haut`), damit Schrift darauf lesbar bleibt |
| `data-*.json` | SRD-Vorlagen, nach Art getrennt geladen |
| ↳ `data-merkmale.json` | Klassen- **und Unterklassenmerkmale** Stufe 1–20 (SRD 5.1); der Aufstieg lädt sie beim Öffnen |
| `planer/` | **Abenteuerplaner** — eigene Seite mit eigenem Bündel, gleiche Anmeldung und `api.php`. Konzept, Rechte, Paketformat und Stufen: `PLANER.md` |
| ↳ `planer/src/*.jsx` | Quellen des Planers — hier wird bearbeitet. Reine Rechnung: `1-paket.jsx` (ZIP und `.hbplan`), `1b-kacheln.jsx` (Kachelpyramide, Ansicht, Maßstab), `1c-reise.jsx` (Gelände, Reisetage, Gewaltmarsch, Wetter, Aufträge), `1d-begegnung.jsx` (Regionen, Wachen, Begegnungswurf, Reisetagebuch), `1e-sicht.jsx` (Nebel, Spielersicht, Handouts), `1f-welt.jsx` (Figuren und Zeit, Dateiverweise, Quests, Wissen, Fraktionen, Proviant, Navigation, Hexfelder, Offline), `1g-gruppe.jsx` (Heldengruppen: Spur, Sicht, Teilen, Vereinen). Dazu `2-leinwand.jsx` (Kartenansicht), `3-ort.jsx` (Bilder schneiden, Ortstafel), `3b-reise.jsx` (Route- und Reisetafel), `3c-begegnung.jsx` (Regionstafel, Tabelle, Wachen), `3d-sicht.jsx` (Handouts, Tischfenster), `3e-welt.jsx` (Figuren, Zeitleiste, lokale Dateien, Quests, Wissen, Fraktionen, Hex), `3f-gruppe.jsx` (Heldengruppen), `4-app.jsx` (die Seite) |
| ↳ `planer/sw.js` | Service Worker: Kacheln zuerst aus dem Vorrat, die Seite zuerst aus dem Netz |
| ↳ `planer/bruecke/` | **Planer-Brücke** für Windows (`planer-bruecke.ps1`, `installieren.ps1`) — öffnet lokale Dateien aus dem Planer; wird ausgeliefert, damit die Spielleitung sie herunterladen kann, und läuft nur auf ihrem Rechner. Geprüft von `dev/pruefungen/bruecke-test.js` |
| ↳ `planer/planer.js` | daraus gebaut von `node build.js`, wie `js/app.js`. Nicht von Hand ändern. |
| `planer-dateien/` | Die Dateiablage der Anwendung — **nur auf dem Server**, gitignored. Der Planer war der erste Nutzer (Kartenkacheln, Ortsbilder), das Sitzungstagebuch der zweite (Bilder eines Abends). Je Karte, Handout oder Abend ein Ordner mit zufälligem Namen |
| `api.php` | Server-Sync, braucht `config.php` (nicht im Repo) |
| `TAVERNE.md` | Stufenplan der Taverne — alle Stufen gebaut |
| `TAVERNE-WALZEN.md` | Konzept und Stufenplan der drei Fünfwalzenautomaten |
| `KAMPFTRACKER.md` | Was der Tracker führt und ausgibt — zum Vorlegen an eine KI |
| `TEXTBOGEN.md` | Das Schema des Textbogens — zum Vorlegen an eine KI, die einen Bogen schreiben soll |
| `KAMPFKARTE.md` | Konzept und Stufenplan der Rasterkarte im Kampf |
| `PLANER.md` | Konzept, Rechte, `.hbplan`-Format und Stufenplan des Abenteuerplaners |
| `SPIELFLUSS.md` | Stufenplan für alles um den Abend herum — alle Stufen gebaut |
| `PATCHNOTES.md` | wird **ausgeliefert**: die Ausgabe-Nummer in der Heldenleiste öffnet sie |
| `demo.html`, `demo.json` | wird **ausgeliefert**: die Vorführung. Fährt dieselbe `js/app.js` hoch, aber mit eigenem Speicher im Arbeitsspeicher und Hüllen statt Server — nichts wird gespeichert, keine Daten gehen hinaus (nur die Schriften kommen von Google, wie in der `index.html`). `demo.json` wird mit `node dev/demo-daten.js` erzeugt — aus `newChar()`, damit kein Feld fehlt |
| `dev/` | oertliche Serverseite und Werkbankseiten zum Testen — wird nie ausgeliefert |
| ↳ `dev/pruefungen/` | die Rechnungspruefungen, alle auf einmal mit `node dev/pruefen.js` |
| ↳ `dev/echt.html` | **die Oberfläche am lebenden Objekt** — fährt die richtige App hoch und klickt sich durch; prüft sich selbst |
| ↳ `dev/planer-echt.html` | dasselbe für den Abenteuerplaner, gegen einen Server im Arbeitsspeicher |
| `README.md` | was das Heldenbuch ist — die Seite fuer Besucher des Repos |
| `LICENSE`, `NOTICE` | MIT fuer den Code, CC-BY fuer die SRD-Daten |

## Nach jeder Änderung in `js/src/`

```bash
node build.js
```

Und was die Rechnung angeht:

```bash
node dev/pruefen.js
```

Die Dateien laufen nebeneinander (rund sechs Sekunden fuer alle) und die
Ausgabe ist nach Bereichen geordnet: Abenteuerplaner, Kampf und Karte,
Taverne, Der Bogen, Das Geruest. Die vierstellige Zahl am Ende zaehlt
Behauptungen, nicht Dateien — 1300 einzelne „das muss so sein".

Wer nicht alles braucht:

```bash
node dev/pruefen.js --geaendert
```

laeuft nur, was zu den geaenderten Dateien gehoert (`git status`). Woran
eine Pruefung haengt, steht nirgends geschrieben: der Laeufer liest die
Pfade aus der Pruefung selbst. `node dev/pruefen.js --liste` zeigt diese
Zuordnung, `node dev/pruefen.js kampf karte` waehlt nach dem Namen.
`namen-test.js` liest alle Quellen und laeuft deshalb bei jeder Aenderung
am Code mit — es ist das Netz unter den anderen.

**Wer an der Oberfläche war, prüft sie auch.** `node dev/pruefen.js` kann das
nicht: ein Knopf, dessen `onClick` eine gelöschte Funktion ruft, übersetzt
sauber und fällt erst beim Klicken um — so ging „Als Text" von v5.3.1 bis
v5.3.4 gar nicht auf, während alle Rechnungsprüfungen grün waren. Deshalb:

```bash
python devserver.py
```

und dann **http://localhost:8777/dev/echt.html** — und mit
**`?buch`** derselbe Lauf im Buch-Gewand (`hb_buch`, ohne Seitenleiste).
Das Konzept aller Ansichten im Buch steht in `dev/buch-ansichten.html`.
Der Buch-Lauf misst auch die Lesbarkeit (`dev/kontrast.js`, WCAG AA) —
von Hand in jeder Konsole: `kontrastPruefen('.buch-seiten')`. Ebenso den
Platz (`dev/enge.js`): `engePruefen('.buch-seite')` meldet, was abgeschnitten
ist oder unter einem Knopf liegt. Fürs iPad bei 1180×746 und hochkant bei
820×1106 laufen lassen (bis 1100 px hochkant: eine Seite, `buchHoch`, Klasse `hochkant`;
Telefone behalten das dunkle Gewand). Einzeiler, die nie gekürzt werden sollen, durch
`Passend` (`2s-buch.jsx`) schicken. Wer im Buch
eine feste helle Farbe einführt, bekommt sie dort als Fund zurück; feste
Schriftfarben stehen als `var(--f-8fd9ae, #8fd9ae)` da und haben im Buch eine
dunkle Entsprechung, Farben aus Daten gehen durch `tinte()` (`js/util.js`). Die Seite trägt ein
`viewport`-Meta und laeuft deshalb auch schmal: wer am Layout war, prueft
sie einmal breit (1400) und einmal wie ein Telefon (390). Immer im
vordersten Tab: im Hintergrund scheitern zwei Prüfungen des Trackers
(„angefangene Vorbereitung“), ohne dass etwas kaputt ist. Sie fährt die richtige
Anwendung hoch — dieselbe `js/app.js`, derselbe Startweg wie in der
`index.html`, nur ohne Server — und klickt sich hindurch: DM-Modus, Held
wählen, Bogen, „Als Text", kopieren, schließen. Unten steht, was gut war und
was nicht. Ihr Speicher liegt nur im Arbeitsspeicher, sie kann also keine
echten Helden überschreiben.

Sonst schlägt der Deploy fehl — die Action prüft mit `node build.js --check`,
ob `js/app.js` zu den Quellen passt, und lässt danach `node dev/pruefen.js`
laufen. Fällt dort eine Prüfung durch, wird nichts ausgeliefert.

Die Dateien werden in Namensreihenfolge (`0-`, `1-`, …) aneinandergehängt und
teilen sich einen Geltungsbereich — es gibt keine Imports. Reihenfolge zählt:
`Sheet` muss vor `App` stehen.

## Lokal ansehen

```bash
python devserver.py
```

Nicht `python -m http.server`: das sendet keine Cache-Vorgabe, und der Browser
liefert dann alte Stände von `styles.css` und `js/*.js` aus.

## Konten, Rollen, Rechte

Ein Weg hinein: `login` gibt eine Kennung, die jede Anfrage traegt
(`sv_token`, angehaengt in `apiRequest`). Der Gruppencode und das
DM-Passwort sind seit v4.2 abgeschaltet — `zugang()` weist eine Anfrage
ohne Kennung ab. `hb_sessions.password_hash` bleibt trotzdem: aus ihm
leitet sich der `poll_token` des Hintergrundabgleichs ab.

Rollen je Gruppe (`hb_mitglied`): `spieler`, `dm` — sie gelten nur dort,
wo fuer ein Abenteuer niemand eingetragen ist. Wer welches Abenteuer
leitet, steht in `hb_adv_dm`, und dafuer kommt jedes Mitglied in Frage.
Die Verwaltung steht als `ADMIN_USER` in der `config.php` — nicht in der
Datenbank, damit sich niemand selbst dazu macht.

Drei Regeln, alle einseitig — nichts eintragen aendert nichts, jeder
Eintrag grenzt ein:

- **Verborgene Boegen** (`hb_chars.dm_only`): NSC und die alten
  DM-Helden. Sie gehen nur an die Spielleitung — `load` laesst sie sonst
  weg (`dmSichtPruefer`), `poll` traegt ihre Lebenszeichen fuer niemanden,
  und im Kampf wird ein NSC (`lager`) wie ein Gegner ausgeliefert: Name und
  grober Stand, keine Kennung eines Bogens. Im Browser heisst ein
  verborgener Bogen `npc: true` mit `haltung` — siehe `js/util.js`
  (`istNsc`, `alsNsc`, `nscMigration`).
- **Besitz** (`hb_chars.owner`): ein Bogen ohne Besitzer ist fuer jeden
  in der Gruppe aenderbar. Geprueft in `besitzPruefen()` vor `save_char`,
  `delete_char`, `save_item`, `delete_item`.
- **Spielleitung je Abenteuer** (`hb_adv_dm`): ist fuer ein Abenteuer
  niemand eingetragen, leitet es jede Spielleitung der Gruppe. Wer
  eingetragen ist, leitet es — auch ein Spieler der Gruppe.

`darfSchreiben()` im Client haelt sich an dieselben Regeln, bevor etwas
in die Warteschlange geht. Nicht als Sicherung — die steht auf dem
Server — sondern damit das Aufraeumen beim Laden nicht bei jedem Start
an fremden Boegen abprallt.

Was die Anwendung schreibt, entscheidet nie ueber Rechte — deshalb liegen
Besitz und Spielleitung in eigenen Spalten und Tabellen und nicht in
`char_json` oder der Bibliothek.

## Der Abgleich

Jedes Geraet haelt **eine** Anfrage offen: `puls` in `api.php`. Sie
bekommt die Staende, die das Geraet kennt (`rev`, `vit`, `kampf`,
`probe`, `beute`, `rast`, `post` — `pulsStaende()`, eine Abfrage), und
wartet beim Server bis zu 20 Sekunden, bis einer davon nicht mehr
stimmt. Das Geraet holt dann ueber die gewohnten Wege, was sich bewegt
hat (`poll`, `load` mit `seit` — nur geaenderte Boegen —, `kampf_stand`,
…). Die alten Takte der einzelnen Schleifen bleiben als Netz darunter
und schlagen langsam (`nebenPuls`), solange der Puls lebt.

Der eingebaute PHP-Server von `dev/start.ps1` bedient nur eine Anfrage
auf einmal; dort wartet der Puls deshalb hoechstens eine Sekunde.

## Schema, Sperren, mehrere Abenteuer

- **Schema:** Der Tabellenaufbau oben in `api.php` laeuft nur, wenn
  `hb_meta.schema` nicht `SCHEMA_STAND` ist. Wer eine Tabelle oder Spalte
  ergaenzt, **zaehlt `SCHEMA_STAND` hoch** — sonst laeuft die Aenderung
  auf dem Server nie.
- **Lesen-Aendern-Schreiben** an einem JSON-Feld, das mehrere zugleich
  beschreiben (Ansagen, Probe-Antworten, Beute, Rast, Bibliothek,
  Chronik), geht unter `beginTransaction()` und `SELECT … FOR UPDATE`.
  `respond()` rollt eine offene Transaktion zurueck.
- **Die Bibliothek** schickt der Browser als Patch (`libPatch` in
  `js/util.js`), der Server mischt ihn (`bibliothekMischen`). Die ganze
  Bibliothek (`library`) nur noch zum Zurueckspielen.
- **Die Bibliothek liegt zeilenweise** in `hb_lib` (seit v6.11): je
  Eintrag einer Sammlung eine Zeile (`art` = spell, item …, `k` = Name,
  ein doppelter Name bekommt eine Nummer; im Primaerschluessel steht
  `kh` = MD5 des Namens, damit er auch auf aelteren Datenbanken unter
  767 Bytes bleibt), jede Einstellung (`_adventures`,
  `_laeden` …) eine Zeile mit `art` `_`. `bibSchreiben` vergleicht ueber
  `hash` und schreibt nur Geaendertes; `hb_lib_art` merkt sich je
  Schluessel, wann er sich bewegt hat, und ein Laden mit `seit` bringt
  nur diese Teile (`bib_teile`, im Browser `bibTeileAnwenden`). Umgezogen
  wird beim ersten Zugriff (`bibStellen`, Merker `bib_zeilen:<code>` in
  `hb_meta`); `hb_sessions.library_json` bleibt als Stand vom Umzug
  stehen und wird nicht mehr geschrieben. Grenze: 2 MB je Eintrag, keine
  fuer das Ganze.
- **Mehrere Abenteuer:** Der Kampf der Spielleitung liegt im Geraet je
  Abenteuer (`hb_kampf:<advId>`, der Kampf traegt `advId`); gespiegelt
  wird nur der des offenen Abenteuers. Die Chronik wird mit `adv_id`
  gespeichert und je Abenteuer zusammengefuehrt. Jede Abfrageschleife,
  die einen Stand (`…StandRef`) mitschickt, setzt ihn zu Beginn auf −1.
- **Bilder** stehen nicht mehr als Data-URL im JSON. Der Server legt sie
  beim Speichern (Bogen, Gegenstand, Bibliothek, Gegner, DM-Bibliothek,
  Nachricht zur Probe) als Datei ab — `planer-dateien/<Ablage der
  Gruppe>/bild-<sha256>.<endung>`, die Ablage steht in `hb_meta`
  (`bilder:<code>`) — und schreibt den Pfad hinein (`bilderAuslagern`).
  Der Pfad ist relativ zu `api.php`, also auch zur `index.html`. Die
  Antwort meldet, was ersetzt wurde (`bilder`), der Browser uebernimmt es
  (`bilderEinsetzen`). Was noch eingebettet ist, zieht beim Laden um.
  Nur PNG, JPEG, WebP und GIF; ein SVG bleibt eingebettet.
- **Alte Bilddateien** raeumt `bilderAufraeumen` weg: einmal am Tag nach
  einem vollen Laden von selbst, von Hand im Kontofenster der Verwaltung
  (`bilder_aufraeumen`). Gesucht wird in allen Textspalten der Gruppe
  (`bilderInGebrauch`) — **wer eine neue Spalte anlegt, in der ein
  Bildpfad stehen kann, traegt sie dort ein**, sonst gelten ihre Bilder
  als verwaist. Geloescht wird erst nach einer Woche als Waise
  (`hb_meta` `bilder_waisen:<code>`); scheitert die Suche, nichts.

## Serverseite lokal testen

`api.php` lief frueher erst auf dem Server zum ersten Mal. Seit XAMPP
danebensteht, geht es vorher:

```bash
powershell -NoProfile -Command ".\dev\start.ps1 -Neu"
C:/xampp/php/php.exe dev/test-api.php
```

`start.ps1` startet MariaDB und den eingebauten PHP-Server auf Port 8123.
`-Neu` legt die Wegwerfdatenbank `heldenbuch_dev` frisch an, `-Stop`
beendet beides. `dev/test-api.php` prueft die Schnittstelle ueber echte
HTTP-Anfragen.

Die Anwendung sucht `api.php` neben sich — zum Ausprobieren mit Server
deshalb **http://127.0.0.1:8123/index.html** aufrufen und nicht den
Devserver auf 8777. Wer beides trennen will, setzt `sv_url` von Hand:

```js
localStorage.setItem('sv_url', 'http://127.0.0.1:8123')
```

**Achtung:** die `config.php` im Projektordner zeigt auf die Datenbank der
Gruppe. Der Testlauf fasst sie nicht an — `api.php` nimmt `HB_CONFIG` nur
an, wenn PHP von der Kommandozeile oder aus dem eingebauten Server laeuft,
und `dev/db-neu.php` verweigert die Arbeit, wenn der Host nicht dieser
Rechner ist oder die Datenbank nicht auf `_dev` endet.

## Deploy

Push auf `master` → GitHub-Action → SFTP. Die Action stempelt den
Commit-Kurzhash in die `?v=`-Verweise und vergleicht anschließend jede
ausgelieferte Datei per Prüfsumme mit der hochgeladenen.

Der Upload löscht bewusst nichts auf dem Server — `config.php` mit den
Datenbank-Zugangsdaten liegt nur dort und muss überleben.

Offene Seiten erfahren von einer neuen Auslieferung über `version.json`:
die Action stempelt die Nummer in `window.HB_BAU` der Seiten und lädt
`version.json` als **letzte** Datei hoch, nach allem anderen. `js/neu.js`
fragt jede Minute und beim Zurückkommen zum Tab; ist nichts ungespeichert
und kein Dialog offen (`window.hbOffen`), lädt die Seite sich selbst neu,
sonst steht unten ein Hinweis. Ausprobieren von Hand: `dev/neu-schau.html`
mit einer selbst angelegten `version.json` im Wurzelordner (gitignored).

Die Datenbank sichert der Hoster alle 24 Stunden. Ob das auch die Dateien
auf dem Webspace umfasst (`planer-dateien/`: Kartenkacheln, Bilder und
Videos des Tagebuchs), ist nicht geklärt.
