<?php
// ════════════════════════════════════════════════════════════════
//  Testlauf gegen die oertliche Schnittstelle
// ════════════════════════════════════════════════════════════════
// Prueft api.php ueber echte HTTP-Anfragen — also den ganzen Weg: JSON
// hinein, Statuscode und JSON heraus. Alles gegen die Wegwerfdatenbank.
//
//   .\dev\start.ps1 -Neu
//   php dev/test-api.php --neu
//
// Seit Stufe 7 kennt der Server nur noch Konten. Deshalb faengt der Lauf
// da an, wo eine neue Aufstellung anfaengt: mit dem ersten Konto, und
// erst danach mit einer Gruppe.

$BASIS = getenv('HB_TEST_URL') ?: 'http://127.0.0.1:8123/api.php';

// Mit --neu wird die Testdatenbank vorher geleert. Der Lauf braucht das:
// das erste Konto laesst sich nur anlegen, solange es keines gibt, und
// genau das soll geprueft werden.
if (in_array('--neu', $argv ?? [], true)) {
    passthru(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/db-neu.php'), $rc);
    if ($rc !== 0) exit($rc);
}

$gruen = 0; $rot = 0;

function abschnitt(string $t): void { echo "\n-- $t\n"; }

function ruf(string $action, array $daten = []): array {
    global $BASIS;
    $roh = json_encode(array_merge(['action' => $action], $daten), JSON_UNESCAPED_UNICODE);
    $ctx = stream_context_create(['http' => [
        'method'        => 'POST',
        'header'        => "Content-Type: application/json\r\n",
        'content'       => $roh,
        'ignore_errors' => true,           // 4xx/5xx sind hier Ergebnisse, keine Fehler
        'timeout'       => 15,
    ]]);
    $antwort = @file_get_contents($BASIS, false, $ctx);
    $status  = 0;
    foreach ($http_response_header ?? [] as $z) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $z, $m)) $status = (int)$m[1];
    }
    if ($antwort === false) {
        fwrite(STDERR, "Keine Antwort von $BASIS - laeuft dev/start.ps1?\n");
        exit(1);
    }
    return ['status' => $status, 'body' => json_decode($antwort, true) ?? ['roh' => $antwort]];
}

function pruefe(string $was, bool $ok, string $zusatz = ''): bool {
    global $gruen, $rot;
    if ($ok) { $gruen++; echo "  ok    $was\n"; }
    else     { $rot++;   echo "  FEHL  $was" . ($zusatz ? "  -> $zusatz" : '') . "\n"; }
    return $ok;
}
function kurz(array $a): string {
    return $a['status'] . ' ' . mb_substr((string)($a['body']['message'] ?? ''), 0, 70);
}

$admin     = 'admin';                  // muss zu ADMIN_USER passen
$adminPass = 'adminpasswort';
$code      = 'T' . substr((string)time(), -6) . rand(10, 99);
$gruppePw  = 'gruppenpasswort';

// ════════════════════════════════════════════════════════════════
//  Das erste Konto
// ════════════════════════════════════════════════════════════════
abschnitt('Das erste Konto');
$r = ruf('user_create', ['name' => 'irgendwer', 'neu' => 'egalegal']);
$frisch = $r['status'] === 403;
pruefe('ein fremder Name wird als erstes Konto abgelehnt (403)', $frisch,
       kurz($r) . ($r['status'] === 401 ? '  - Datenbank nicht leer, mit --neu starten' : ''));
if (!$frisch) { echo "\nAbbruch: der Lauf braucht eine leere Datenbank.\n  php dev/test-api.php --neu\n"; exit(1); }
$r = ruf('user_create', ['name' => $admin, 'neu' => $adminPass]);
pruefe('der Name aus der Konfiguration wird angelegt (201)', $r['status'] === 201, kurz($r));
$r = ruf('user_create', ['name' => 'nochwer', 'neu' => 'egalegal']);
pruefe('danach geht es nicht mehr ohne Anmeldung (401)', $r['status'] === 401, kurz($r));

abschnitt('Anmelden');
$r = ruf('login', ['user' => $admin, 'password' => 'falsch']);
pruefe('falsches Passwort wird abgelehnt (401)', $r['status'] === 401, kurz($r));
$r = ruf('login', ['user' => 'gibtsnicht', 'password' => $adminPass]);
pruefe('unbekannter Name wird abgelehnt (401)', $r['status'] === 401, kurz($r));
pruefe('und die Antwort verraet nicht, welches von beidem falsch war',
       ($r['body']['message'] ?? '') === 'Name oder Passwort falsch.');
$r = ruf('login', ['user' => $admin, 'password' => $adminPass]);
pruefe('richtiges Passwort meldet an (200)', $r['status'] === 200, kurz($r));
$tAdmin = (string)($r['body']['token'] ?? '');
pruefe('die Kennung ist 64 Zeichen lang', strlen($tAdmin) === 64, (string)strlen($tAdmin));
pruefe('das erste Konto ist die Verwaltung', ($r['body']['user']['ist_admin'] ?? false) === true);
$r = ruf('me', ['token' => $tAdmin]);
pruefe('me kennt das Konto', ($r['body']['user']['name'] ?? '') === $admin);
$r = ruf('me', ['token' => str_repeat('a', 64)]);
pruefe('eine erfundene Kennung wird abgelehnt (401)', $r['status'] === 401, kurz($r));

// ════════════════════════════════════════════════════════════════
//  Die Gruppe
// ════════════════════════════════════════════════════════════════
abschnitt('Eine Gruppe anlegen');
$r = ruf('register', ['code' => $code, 'password' => $gruppePw]);
pruefe('ohne Anmeldung geht das nicht mehr (401)', $r['status'] === 401, kurz($r));
$r = ruf('register', ['code' => $code, 'password' => $gruppePw, 'token' => $tAdmin]);
pruefe('die Verwaltung legt an (201)', $r['status'] === 201, kurz($r));
$r = ruf('register', ['code' => $code, 'password' => $gruppePw, 'token' => $tAdmin]);
pruefe('derselbe Code wird abgelehnt (409)', $r['status'] === 409, kurz($r));
$r = ruf('register', ['code' => 'x', 'password' => $gruppePw, 'token' => $tAdmin]);
pruefe('ein zu kurzer Code wird abgelehnt (400)', $r['status'] === 400, kurz($r));

abschnitt('Der alte Zugang ist zu');
foreach ([['load', []], ['save_library', ['library' => []]],
          ['save_char', ['char_id' => 'x', 'char' => ['id' => 'x', 'name' => 'X']]],
          ['load_logs', []]] as $paar) {
    $r = ruf($paar[0], array_merge(['code' => $code, 'password' => $gruppePw], $paar[1]));
    pruefe($paar[0] . ' mit dem Gruppenpasswort wird abgewiesen (403)', $r['status'] === 403, kurz($r));
}
$r = ruf('dm_load', ['code' => $code, 'password' => $gruppePw, 'dm_password' => 'egal']);
pruefe('dm_load mit dem DM-Passwort ebenso (403)', $r['status'] === 403, kurz($r));
pruefe('und die Meldung sagt, was zu tun ist',
       strpos((string)($r['body']['message'] ?? ''), 'Konto') !== false,
       (string)($r['body']['message'] ?? ''));

abschnitt('Konten und Rollen');
$spieler = 'spieler' . rand(1000, 9999);
$zweiter = 'zweiter' . rand(1000, 9999);
$dm      = 'meister' . rand(1000, 9999);
$dm2     = 'zweitdm' . rand(1000, 9999);
$ids = [];
foreach ([$spieler, $zweiter, $dm, $dm2] as $n) {
    $r = ruf('user_create', ['token' => $tAdmin, 'name' => $n, 'neu' => 'einmalpasswort']);
    $ids[$n] = (int)($r['body']['id'] ?? 0);
}
pruefe('vier Konten angelegt', count(array_filter($ids)) === 4, json_encode($ids));
$r = ruf('user_create', ['token' => $tAdmin, 'name' => $spieler, 'neu' => 'einmalpasswort']);
pruefe('derselbe Name wird abgelehnt (409)', $r['status'] === 409, kurz($r));
$r = ruf('user_create', ['token' => $tAdmin, 'name' => 'ab', 'neu' => 'einmalpasswort']);
pruefe('ein zu kurzer Name wird abgelehnt (400)', $r['status'] === 400, kurz($r));

foreach ([[$spieler, 'spieler'], [$zweiter, 'spieler'], [$dm, 'dm'], [$dm2, 'dm']] as $paar) {
    ruf('member_set', ['token' => $tAdmin, 'user_id' => $ids[$paar[0]],
                       'gruppe' => $code, 'rolle' => $paar[1]]);
}
$anmelden = function ($name, $pw) {
    $r = ruf('login', ['user' => $name, 'password' => $pw]);
    return (string)($r['body']['token'] ?? '');
};
$tSpieler = $anmelden($spieler, 'einmalpasswort');
$tZweiter = $anmelden($zweiter, 'einmalpasswort');
$tDm      = $anmelden($dm,      'einmalpasswort');
$tDm2     = $anmelden($dm2,     'einmalpasswort');
pruefe('alle vier koennen sich anmelden', $tSpieler && $tZweiter && $tDm && $tDm2);
$r = ruf('login', ['user' => $spieler, 'password' => 'einmalpasswort']);
pruefe('und muessen das Einmalpasswort wechseln',
       ($r['body']['user']['muss_wechseln'] ?? false) === true);
$r = ruf('me', ['token' => $tSpieler]);
pruefe('me nennt Gruppe und Rolle',
       (($r['body']['user']['gruppen'][0]['rolle'] ?? '') === 'spieler'),
       json_encode($r['body']['user']['gruppen'] ?? null));
$r = ruf('me', ['token' => $tAdmin]);
pruefe('die Verwaltung erfaehrt, welche Gruppen es gibt',
       in_array($code, $r['body']['user']['alle_gruppen'] ?? [], true),
       json_encode($r['body']['user']['alle_gruppen'] ?? null));
$r = ruf('user_list', ['token' => $tSpieler]);
pruefe('ein Spieler sieht die Kontenliste nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('user_list', ['token' => $tAdmin]);
pruefe('die Verwaltung schon (200)', $r['status'] === 200, kurz($r));
pruefe('Passwort-Hashes stehen nicht darin',
       !array_key_exists('pass_hash', ($r['body']['users'][0] ?? ['pass_hash' => 1])));

abschnitt('Passwort wechseln');
$r = ruf('password_change', ['token' => $tSpieler, 'alt' => 'falsch', 'neu' => 'meineigenes']);
pruefe('mit falschem alten Passwort geht nichts (401)', $r['status'] === 401, kurz($r));
$r = ruf('password_change', ['token' => $tSpieler, 'alt' => 'einmalpasswort', 'neu' => 'kurz']);
pruefe('ein zu kurzes neues Passwort wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('password_change', ['token' => $tSpieler, 'alt' => 'einmalpasswort', 'neu' => 'meineigenes']);
pruefe('mit dem richtigen alten geht es (200)', $r['status'] === 200, kurz($r));
$tSpieler = $anmelden($spieler, 'meineigenes');
pruefe('das neue Passwort gilt', $tSpieler !== '');
$r = ruf('login', ['user' => $spieler, 'password' => 'einmalpasswort']);
pruefe('das alte gilt nicht mehr (401)', $r['status'] === 401, kurz($r));

// ════════════════════════════════════════════════════════════════
//  Bogen, Gegenstaende, Bibliothek
// ════════════════════════════════════════════════════════════════
abschnitt('Charakter speichern und laden');
$held = ['id' => 'h1', 'name' => 'Armin', 'charClass' => 'Kämpfer', 'level' => 3,
         'hp' => 18, 'maxHp' => 24, 'tempHp' => 0, 'adventure' => 'strahd'];
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'char' => $held]);
pruefe('save_char speichert (200)', $r['status'] === 200, kurz($r));
$rev1 = (int)($r['body']['rev'] ?? -1);
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
$geladen = $r['body']['chars'][0] ?? [];
pruefe('der Held kommt zurueck', ($geladen['name'] ?? '') === 'Armin');
pruefe('Umlaute ueberstehen den Weg', ($geladen['charClass'] ?? '') === 'Kämpfer',
       (string)($geladen['charClass'] ?? ''));
pruefe('das Inventar ist leer, nicht fehlend', ($geladen['inventory'] ?? null) === []);
pruefe('load liefert eine Abgleich-Kennung', !empty($r['body']['poll_token']));
$token = (string)$r['body']['poll_token'];

abschnitt('Der Hintergrundabgleich');
$r = ruf('poll', ['code' => $code, 'poll_token' => $token]);
pruefe('poll antwortet (200)', $r['status'] === 200, kurz($r));
pruefe('poll traegt die Trefferpunkte mit',
       (($r['body']['vitals']['h1']['hp'] ?? null) === 18), json_encode($r['body']['vitals'] ?? null));
$r = ruf('poll', ['code' => $code, 'poll_token' => 'falschefalschefalsche']);
pruefe('poll mit falscher Kennung wird abgelehnt (401)', $r['status'] === 401, kurz($r));
// Der Kern der Sparsamkeit: eine reine Trefferpunktaenderung darf bei
// niemandem einen vollen Ladevorgang ausloesen.
$held['hp'] = 7;
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'char' => $held]);
$rev2 = (int)($r['body']['rev'] ?? -1);
pruefe('geaenderte Trefferpunkte zaehlen den Stand NICHT hoch', $rev2 === $rev1,
       "vorher $rev1, nachher $rev2");
$r = ruf('poll', ['code' => $code, 'poll_token' => $token]);
pruefe('poll zeigt die neuen Trefferpunkte', ($r['body']['vitals']['h1']['hp'] ?? null) === 7);
$held['level'] = 4;
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'char' => $held]);
pruefe('eine andere Aenderung zaehlt den Stand hoch', (int)$r['body']['rev'] > $rev2);

abschnitt('Gegenstaende und Bibliothek');
$r = ruf('save_item', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1',
                       'item_id' => 'i1', 'item' => ['id' => 'i1', 'name' => 'Seil']]);
pruefe('save_item speichert (200)', $r['status'] === 200, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
pruefe('der Gegenstand haengt am Helden',
       (($r['body']['chars'][0]['inventory'][0]['name'] ?? '') === 'Seil'));
$r = ruf('delete_item', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'item_id' => 'i1']);
pruefe('delete_item loescht (200)', $r['status'] === 200, kurz($r));
$r = ruf('save_library', ['code' => $code, 'token' => $tDm,
                          'library' => ['_adventures' => [
                              ['id' => 'strahd',  'name' => 'Strahd'],
                              ['id' => 'eberron', 'name' => 'Eberron']]]]);
pruefe('save_library speichert (200)', $r['status'] === 200, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
pruefe('die Abenteuerliste kommt zurueck',
       (($r['body']['library']['_adventures'][0]['name'] ?? '') === 'Strahd'));

// Die Bibliothek einer gewachsenen Runde liegt bei gut 2 MB, und genau
// dort stand die Grenze. Wie hoch sie hier steht, sagt der Server selbst
// — auf diesem Rechner ist es max_allowed_packet, auf einem anderen die
// Grenze aus der api.php. Geprueft wird deshalb gegen seine Antwort und
// nicht gegen eine Zahl, die woanders gilt.
function fuellung(int $stueck): array {
    $raus = ['item' => []];
    for ($i = 0; $i < $stueck; $i++) {
        $raus['item'][] = ['id' => 'i' . $i, 'name' => 'Gegenstand ' . $i,
                           'description' => str_repeat('Beschreibung. ', 250)];
    }
    return $raus;
}
// Seit v6.11 liegt die Bibliothek zeilenweise: die alte Grenze fuer das
// Ganze (6 MB, oder max_allowed_packet) gibt es nicht mehr. Begrenzt ist
// nur noch der einzelne Eintrag.
$riesig = fuellung(2000);                       // gut 7 MB — frueher zu viel
$r = ruf('save_library', ['code' => $code, 'token' => $tDm, 'library' => $riesig]);
pruefe('eine Bibliothek ueber der alten Grenze geht jetzt durch (200)', $r['status'] === 200, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
$zahl = count($r['body']['library']['item'] ?? []);
pruefe('und kommt vollstaendig zurueck', $zahl === 2000, 'bekommen ' . $zahl);

// Ein einzelner Eintrag ueber 2 MB wird abgelehnt — mit seinem Namen.
$fett = $riesig;
$fett['item'][5]['description'] = str_repeat('x', 2100000);
$r = ruf('save_library', ['code' => $code, 'token' => $tDm, 'library' => $fett]);
pruefe('ein einzelner Eintrag ueber 2 MB wird abgelehnt (413)', $r['status'] === 413, kurz($r));
pruefe('die Meldung nennt den Eintrag', strpos((string)($r['body']['message'] ?? ''), 'Gegenstand 5') !== false,
       (string)($r['body']['message'] ?? ''));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
pruefe('der abgelehnte Stand hat nichts angefasst',
       count($r['body']['library']['item'] ?? []) === 2000
       && strlen((string)($r['body']['library']['item'][5]['description'] ?? '')) < 10000);

// Wieder aufraeumen, damit die folgenden Pruefungen ihre eigene Lage
// vorfinden und nicht die Gegenstaende von hier.
$r = ruf('save_library', ['code' => $code, 'token' => $tDm,
                          'library' => ['_adventures' => [
                              ['id' => 'strahd',  'name' => 'Strahd'],
                              ['id' => 'eberron', 'name' => 'Eberron']]]]);
pruefe('die Abenteuerliste steht wieder allein da', $r['status'] === 200, kurz($r));

abschnitt('Die Sachen der Spielleitung');
$r = ruf('dm_load', ['code' => $code, 'token' => $tSpieler]);
pruefe('ein Spieler bekommt die DM-Bibliothek nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('dm_load', ['code' => $code, 'token' => $tDm]);
pruefe('die Spielleitung schon (200)', $r['status'] === 200, kurz($r));
$r = ruf('dm_save_library', ['code' => $code, 'token' => $tDm,
                             'dm_library' => ['heldNotizen' => ['h1' => 'Fluch am Finger']]]);
pruefe('dm_save_library speichert (200)', $r['status'] === 200, kurz($r));
$r = ruf('dm_load', ['code' => $code, 'token' => $tDm]);
pruefe('die Heldennotiz kommt zurueck',
       (($r['body']['dm_library']['heldNotizen']['h1'] ?? '') === 'Fluch am Finger'));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
pruefe('ein Spieler bekommt sie nie zu sehen', !array_key_exists('dm_library', $r['body']));
$r = ruf('dm_save_enemy', ['code' => $code, 'token' => $tDm,
                           'enemy_id' => 'g1', 'enemy' => ['id' => 'g1', 'name' => 'Wolf', 'ac' => 13]]);
pruefe('dm_save_enemy speichert (200)', $r['status'] === 200, kurz($r));
$r = ruf('dm_load_enemies', ['code' => $code, 'token' => $tDm]);
pruefe('der Gegner kommt zurueck', (($r['body']['enemies'][0]['name'] ?? '') === 'Wolf'));
$r = ruf('dm_save_chronik', ['code' => $code, 'token' => $tDm, 'chronik' => ['uhren' => ['strahd' => 9]]]);
pruefe('dm_save_chronik speichert (200)', $r['status'] === 200, kurz($r));
$r = ruf('dm_load_chronik', ['code' => $code, 'token' => $tDm]);
pruefe('die Uhr steht auf 9', (($r['body']['chronik']['uhren']['strahd'] ?? 0) === 9));

// ════════════════════════════════════════════════════════════════
//  Besitz
// ════════════════════════════════════════════════════════════════
abschnitt('Ein Bogen ohne Besitzer');
// Seit Stufe 3 gehoert jeder neu angelegte Bogen dem, der ihn anlegt —
// h1 also der Spielleitung. Herrenlos sind nur noch die Boegen aus der
// Zeit davor, und den Fall stellen wir hier absichtlich her.
ruf('char_owner_set', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'owner' => null]);
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
pruefe('load nennt die Besitzer', array_key_exists('owners', $r['body']));
pruefe('h1 hat noch keinen', !isset($r['body']['owners']['h1']),
       json_encode($r['body']['owners'] ?? null));
$held['hp'] = 5;
$r = ruf('save_char', ['code' => $code, 'token' => $tSpieler, 'char_id' => 'h1', 'char' => $held]);
pruefe('ein herrenloser Bogen bleibt fuer jeden aenderbar (200)', $r['status'] === 200, kurz($r));

abschnitt('Ein Bogen mit Besitzer');
$r = ruf('char_owner_set', ['code' => $code, 'token' => $tSpieler,
                            'char_id' => 'h1', 'owner' => $ids[$spieler]]);
pruefe('ein Spieler nimmt sich keinen Bogen (403)', $r['status'] === 403, kurz($r));
$r = ruf('char_owner_set', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'owner' => 999999]);
pruefe('nicht an jemanden ausserhalb der Gruppe (404)', $r['status'] === 404, kurz($r));
$r = ruf('char_owner_set', ['code' => $code, 'token' => $tDm,
                            'char_id' => 'h1', 'owner' => $ids[$spieler]]);
pruefe('die Spielleitung ordnet zu (200)', $r['status'] === 200, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
pruefe('load nennt den Besitzer', (($r['body']['owners']['h1'] ?? 0) === $ids[$spieler]));
$held['hp'] = 4;
$r = ruf('save_char', ['code' => $code, 'token' => $tSpieler, 'char_id' => 'h1', 'char' => $held]);
pruefe('der Besitzer darf speichern (200)', $r['status'] === 200, kurz($r));
$held['hp'] = 99;
$r = ruf('save_char', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'h1', 'char' => $held]);
pruefe('ein anderer Spieler nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
$h1 = null; foreach ($r['body']['chars'] as $c) if ($c['id'] === 'h1') $h1 = $c;
pruefe('und es steht auch nichts Fremdes drin', ($h1['hp'] ?? null) === 4, json_encode($h1['hp'] ?? null));
$r = ruf('save_item', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'h1',
                       'item_id' => 'x1', 'item' => ['id' => 'x1', 'name' => 'Untergeschoben']]);
pruefe('auch kein Gegenstand im fremden Inventar (403)', $r['status'] === 403, kurz($r));
$r = ruf('delete_char', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'h1']);
pruefe('und geloescht wird er auch nicht (403)', $r['status'] === 403, kurz($r));
$held['hp'] = 4;
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'char' => $held]);
pruefe('die Spielleitung darf trotzdem (200)', $r['status'] === 200, kurz($r));

abschnitt('Wer anlegt, besitzt');
$neu = ['id' => 'n1', 'name' => 'Eigener', 'charClass' => 'Magier', 'level' => 1,
        'hp' => 6, 'maxHp' => 6, 'adventure' => 'eberron'];
$r = ruf('save_char', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'n1', 'char' => $neu]);
pruefe('ein neuer Bogen wird angelegt (200)', $r['status'] === 200, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tZweiter]);
pruefe('und gehoert dem, der ihn angelegt hat',
       (($r['body']['owners']['n1'] ?? 0) === $ids[$zweiter]), json_encode($r['body']['owners'] ?? null));

// ════════════════════════════════════════════════════════════════
//  Spielleitung je Abenteuer
// ════════════════════════════════════════════════════════════════
abschnitt('Solange niemand eingetragen ist');
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
pruefe('load nennt die Spielleitungen', array_key_exists('adv_dms', $r['body']));
pruefe('und die Liste ist leer', empty((array)$r['body']['adv_dms']));
$r = ruf('save_char', ['code' => $code, 'token' => $tDm2, 'char_id' => 'h1', 'char' => $held]);
pruefe('jede Spielleitung darf ueberall (200)', $r['status'] === 200, kurz($r));

abschnitt('Eingetragen wird eingegrenzt');
$r = ruf('adv_dm_set', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'user_ids' => [$ids[$dm]]]);
pruefe('eine Spielleitung traegt sich nicht selbst ein (403)', $r['status'] === 403, kurz($r));
$r = ruf('adv_dm_set', ['code' => $code, 'token' => $tAdmin, 'adv_id' => 'strahd', 'user_ids' => [999999]]);
pruefe('ein Fremder wird abgelehnt (404)', $r['status'] === 404, kurz($r));
$r = ruf('adv_dm_set', ['code' => $code, 'token' => $tAdmin, 'adv_id' => 'strahd', 'user_ids' => [$ids[$dm]]]);
pruefe('die Verwaltung traegt ein (200)', $r['status'] === 200, kurz($r));
pruefe('die Antwort traegt die neue Karte',
       (($r['body']['adv_dms']['strahd'][0] ?? 0) === $ids[$dm]));
$held['hp'] = 3;
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'h1', 'char' => $held]);
pruefe('die eingetragene Spielleitung darf weiter (200)', $r['status'] === 200, kurz($r));
$r = ruf('save_char', ['code' => $code, 'token' => $tDm2, 'char_id' => 'h1', 'char' => $held]);
pruefe('die andere nicht mehr (403)', $r['status'] === 403, kurz($r));
pruefe('und die Meldung nennt den Grund',
       strpos((string)($r['body']['message'] ?? ''), 'Abenteuer') !== false,
       (string)($r['body']['message'] ?? ''));
$r = ruf('char_owner_set', ['code' => $code, 'token' => $tDm2, 'char_id' => 'h1', 'owner' => $ids[$zweiter]]);
pruefe('sie ordnet dort auch nichts zu (403)', $r['status'] === 403, kurz($r));

abschnitt('DM hier, Spieler nebenan');
$r = ruf('adv_dm_set', ['code' => $code, 'token' => $tAdmin,
                        'adv_id' => 'eberron', 'user_ids' => [$ids[$zweiter]]]);
pruefe('ein Spieler der Gruppe darf Spielleitung eines Abenteuers werden (200)',
       $r['status'] === 200, kurz($r));
$neu['hp'] = 4;
$r = ruf('save_char', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'n1', 'char' => $neu]);
pruefe('in seinem Abenteuer darf er alles (200)', $r['status'] === 200, kurz($r));
$r = ruf('dm_load', ['code' => $code, 'token' => $tZweiter]);
pruefe('und kommt an die Sachen der Spielleitung (200)', $r['status'] === 200, kurz($r));
$r = ruf('save_char', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'h1', 'char' => $held]);
pruefe('nebenan bleibt er Spieler (403)', $r['status'] === 403, kurz($r));
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'n1', 'char' => $neu]);
pruefe('und die Gruppenspielleitung ist in Eberron aussen vor (403)', $r['status'] === 403, kurz($r));
ruf('adv_dm_set', ['code' => $code, 'token' => $tAdmin, 'adv_id' => 'eberron', 'user_ids' => []]);
$r = ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'n1', 'char' => $neu]);
pruefe('ausgetragen gilt wieder die Rolle in der Gruppe (200)', $r['status'] === 200, kurz($r));
$r = ruf('dm_load', ['code' => $code, 'token' => $tZweiter]);
pruefe('und der Spieler ist wieder nur Spieler (403)', $r['status'] === 403, kurz($r));

abschnitt('Die Mitgliederliste');
$r = ruf('member_list', ['code' => $code, 'token' => $tSpieler]);
pruefe('ein Spieler bekommt sie nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('member_list', ['code' => $code, 'token' => $tDm]);
pruefe('die Spielleitung schon (200)', $r['status'] === 200, kurz($r));
pruefe('sie enthaelt die vier der Gruppe', count($r['body']['mitglieder'] ?? []) === 4,
       (string)count($r['body']['mitglieder'] ?? []));

// ════════════════════════════════════════════════════════════════
//  Das Abenteuerlog
// ════════════════════════════════════════════════════════════════
abschnitt('Wer geschrieben hat, steht als Kennung darin');
ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'd1', 'char' => [
    'id' => 'd1', 'name' => 'Strahd selbst', 'charClass' => 'Magier', 'level' => 9,
    'hp' => 60, 'maxHp' => 60, 'adventure' => 'strahd', 'dmOnly' => true]]);
ruf('save_log', ['code' => $code, 'token' => $tSpieler, 'entry' =>
    ['char_id' => 'h1', 'char_name' => 'Armin', 'tab' => 'attribute',
     'action' => 'Vom Spieler geschrieben', 'adv_id' => 'strahd']]);
ruf('save_log', ['code' => $code, 'token' => $tDm, 'entry' =>
    ['char_id' => 'd1', 'char_name' => 'Strahd selbst', 'tab' => 'notizen',
     'action' => 'Geheime Zeile zum DM-Helden', 'adv_id' => 'strahd']]);
ruf('save_log', ['code' => $code, 'token' => $tDm2, 'entry' =>
    ['char_id' => 'n1', 'char_name' => 'Eigener', 'tab' => 'waffen',
     'action' => 'Zeile aus Eberron', 'adv_id' => 'eberron']]);

$r = ruf('my_data', ['token' => $tSpieler]);
pruefe('my_data antwortet (200)', $r['status'] === 200, kurz($r));
pruefe('es kennt das eigene Konto', (($r['body']['konto']['name'] ?? '') === $spieler));
$eigene = array_column($r['body']['log'] ?? [], 'action');
pruefe('die eigene Zeile steht darin', in_array('Vom Spieler geschrieben', $eigene, true));
pruefe('fremde Zeilen nicht', !in_array('Zeile aus Eberron', $eigene, true));
$r = ruf('my_data', []);
pruefe('ohne Anmeldung gibt es keine Auskunft (401)', $r['status'] === 401, kurz($r));

abschnitt('Wer welche Zeilen zu sehen bekommt');
$holen = function ($daten) use ($code) {
    $r = ruf('load_logs', array_merge(['code' => $code, 'limit' => 100], $daten));
    return array_column($r['body']['logs'] ?? [], 'action');
};
$alsSpieler = $holen(['token' => $tSpieler]);
pruefe('ein Spieler sieht die Zeile zum DM-Helden nicht',
       !in_array('Geheime Zeile zum DM-Helden', $alsSpieler, true), implode(' | ', $alsSpieler));
pruefe('seine eigene schon', in_array('Vom Spieler geschrieben', $alsSpieler, true));
pruefe('und nichts aus dem fremden Abenteuer',
       !in_array('Zeile aus Eberron', $alsSpieler, true), implode(' | ', $alsSpieler));
$alsDm = $holen(['token' => $tDm]);
pruefe('die Spielleitung von Strahd sieht ihren DM-Helden',
       in_array('Geheime Zeile zum DM-Helden', $alsDm, true), implode(' | ', $alsDm));
$alsDm2 = $holen(['token' => $tDm2]);
pruefe('die andere Spielleitung sieht Strahd nicht',
       !in_array('Geheime Zeile zum DM-Helden', $alsDm2, true), implode(' | ', $alsDm2));
$alsAdmin = $holen(['token' => $tAdmin]);
pruefe('die Verwaltung sieht beides',
       in_array('Geheime Zeile zum DM-Helden', $alsAdmin, true)
       && in_array('Zeile aus Eberron', $alsAdmin, true));

abschnitt('Aufbewahrung');
$r = ruf('load', ['code' => $code, 'token' => $tAdmin]);
pruefe('load nennt die Frist', (($r['body']['log_tage'] ?? 0) === 180));
$r = ruf('log_frist_set', ['code' => $code, 'token' => $tSpieler, 'tage' => 30]);
pruefe('ein Spieler stellt sie nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('log_frist_set', ['code' => $code, 'token' => $tAdmin, 'tage' => 3]);
pruefe('unter sieben Tagen wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('log_frist_set', ['code' => $code, 'token' => $tAdmin, 'tage' => 30]);
pruefe('die Verwaltung stellt sie (200)', $r['status'] === 200, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tAdmin]);
pruefe('und load nennt die neue', (($r['body']['log_tage'] ?? 0) === 30));

// ════════════════════════════════════════════════════════════════
//  Konto entfernen
// ════════════════════════════════════════════════════════════════
abschnitt('Ein Konto entfernen');
$weg = 'wegdamit' . rand(1000, 9999);
$r = ruf('user_create', ['token' => $tAdmin, 'name' => $weg, 'neu' => 'einmalpasswort']);
$idWeg = (int)$r['body']['id'];
ruf('member_set', ['token' => $tAdmin, 'user_id' => $idWeg, 'gruppe' => $code, 'rolle' => 'spieler']);
$tWeg = $anmelden($weg, 'einmalpasswort');
ruf('save_char', ['code' => $code, 'token' => $tWeg, 'char_id' => 'w1', 'char' => [
    'id' => 'w1', 'name' => 'Verwaister Bogen', 'charClass' => 'Barde', 'level' => 1,
    'hp' => 8, 'maxHp' => 8, 'adventure' => 'eberron']]);
ruf('save_log', ['code' => $code, 'token' => $tWeg, 'entry' =>
    ['char_id' => 'w1', 'char_name' => 'Verwaister Bogen', 'tab' => 'notizen',
     'action' => 'Zeile eines spaeter geloeschten Kontos', 'adv_id' => 'eberron']]);

$r = ruf('user_delete', ['token' => $tSpieler, 'user_id' => $idWeg]);
pruefe('ein Spieler loescht kein Konto (403)', $r['status'] === 403, kurz($r));
$r = ruf('user_delete', ['token' => $tAdmin, 'user_id' => 999999]);
pruefe('ein unbekanntes Konto wird gemeldet (404)', $r['status'] === 404, kurz($r));
$r = ruf('user_list', ['token' => $tAdmin]);
$eigeneId = 0;
foreach ($r['body']['users'] as $x) if ($x['name'] === $admin) $eigeneId = (int)$x['id'];
$r = ruf('user_delete', ['token' => $tAdmin, 'user_id' => $eigeneId]);
pruefe('das eigene Konto bleibt (400)', $r['status'] === 400, kurz($r));
$r = ruf('user_delete', ['token' => $tAdmin, 'user_id' => $idWeg]);
pruefe('die Verwaltung loescht (200)', $r['status'] === 200, kurz($r));
$r = ruf('me', ['token' => $tWeg]);
pruefe('die Anmeldung ist damit weg (401)', $r['status'] === 401, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tAdmin]);
pruefe('der Bogen ist noch da',
       in_array('Verwaister Bogen', array_column($r['body']['chars'], 'name'), true));
pruefe('und gehoert jetzt niemandem', !isset($r['body']['owners']['w1']));
$r = ruf('load_logs', ['code' => $code, 'token' => $tAdmin, 'limit' => 100]);
$zeile = null;
foreach ($r['body']['logs'] as $l) if ($l['action'] === 'Zeile eines spaeter geloeschten Kontos') $zeile = $l;
pruefe('die Logzeile steht noch', $zeile !== null);
pruefe('ohne Kennung', $zeile !== null && $zeile['user_id'] === null);
pruefe('mit ihrem Inhalt', $zeile !== null && $zeile['char_name'] === 'Verwaister Bogen');

// ════════════════════════════════════════════════════════════════
//  Der Kampf auf dem Server
// ════════════════════════════════════════════════════════════════
// Die Frage, um die es hier geht, ist nicht "kommt er an" — sondern
// "was sieht ein Spieler davon". Ein Kampf, der die Trefferpunkte der
// Gegner ausliefert, nimmt der Runde das Herausfinden.
abschnitt('Der Kampf auf dem Server');

// $dm leitet Strahd (weiter oben eingetragen), $spieler nicht.
$kampf = [
    'aktiv' => true, 'phase' => 'kampf', 'name' => 'Am Tor', 'runde' => 2, 'zug' => 1,
    'teilnehmer' => [
        ['id' => 'held-h1', 'art' => 'held', 'charId' => 'h1', 'ini' => 17,
         'zustaende' => ['Gepackt'], 'erschoepfung' => 1, 'vorteil' => true, 'nachteil' => false],
        ['id' => 'g1', 'art' => 'gegner', 'name' => 'Wolf 1', 'ac' => 13,
         'hp' => 4, 'hpMax' => 11, 'tempHp' => 0, 'ini' => 12,
         'zustaende' => [], 'erschoepfung' => 0, 'notiz' => 'greift zuerst den Magier an'],
    ],
    'log' => [
        ['art' => 'start', 'r' => 1, 'wer' => 'Am Tor'],
        ['art' => 'schaden', 'r' => 2, 'wer' => 'Wolf 1', 'wert' => 7, 'von' => 11, 'auf' => 4],
    ],
];

$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'kampf' => $kampf]);
pruefe('ein Spieler schreibt keinen Kampf (403)', $r['status'] === 403, kurz($r));
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf]);
pruefe('die Spielleitung des Abenteuers schreibt ihn (200)', $r['status'] === 200, kurz($r));
pruefe('und bekommt einen Stand zurueck', (int)($r['body']['stand'] ?? 0) >= 1);
$standEins = (int)($r['body']['stand'] ?? 0);
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf]);
pruefe('jede Aenderung zaehlt den Stand hoch', (int)($r['body']['stand'] ?? 0) === $standEins + 1);
$stand = (int)($r['body']['stand'] ?? 0);
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => 'kein Objekt']);
pruefe('ein Kampf im falschen Format wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'kampf' => $kampf]);
pruefe('ohne Abenteuer geht es nicht (400)', $r['status'] === 400, kurz($r));

abschnitt('Die Spielleitung sieht alles');
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$k = $r['body']['kampf'] ?? [];
$gegner = null;
foreach ((array)($k['teilnehmer'] ?? []) as $t) if (($t['art'] ?? '') === 'gegner') $gegner = $t;
pruefe('sie liest den Kampf (200)', $r['status'] === 200, kurz($r));
pruefe('und wird als Spielleitung gefuehrt', ($r['body']['dm'] ?? false) === true);
pruefe('die Trefferpunkte des Gegners stehen da', ($gegner['hp'] ?? null) === 4);
pruefe('die Ruestungsklasse auch', ($gegner['ac'] ?? null) === 13);
pruefe('ihre Notiz ebenso', ($gegner['notiz'] ?? '') !== '');
pruefe('und das Protokoll ist mit dabei', count((array)($k['log'] ?? [])) === 2);

abschnitt('Der Spieler sieht den Zustand, nicht die Zahl');
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$k = $r['body']['kampf'] ?? [];
$gegner = null; $held = null;
foreach ((array)($k['teilnehmer'] ?? []) as $t) {
    if (($t['art'] ?? '') === 'gegner') $gegner = $t; else $held = $t;
}
pruefe('er liest den Kampf (200)', $r['status'] === 200, kurz($r));
pruefe('aber nicht als Spielleitung', ($r['body']['dm'] ?? true) === false);
pruefe('Runde und Zug stehen da', ($k['runde'] ?? 0) === 2 && ($k['zug'] ?? -1) === 1);
pruefe('der Gegner steht mit Namen da', ($gegner['name'] ?? '') === 'Wolf 1');
pruefe('seine Trefferpunkte nicht', !array_key_exists('hp', (array)$gegner));
pruefe('sein Maximum auch nicht', !array_key_exists('hpMax', (array)$gegner));
pruefe('seine Ruestungsklasse ebenso wenig', !array_key_exists('ac', (array)$gegner));
pruefe('die Notiz der Spielleitung erst recht nicht', !array_key_exists('notiz', (array)$gegner));
pruefe('stattdessen steht sein Zustand da', ($gegner['zustand'] ?? '') === 'Schwer verwundet',
       json_encode($gegner, JSON_UNESCAPED_UNICODE));
pruefe('mit einem groben Balken', ($gegner['balken'] ?? -1) === 0.37);
pruefe('das Protokoll bleibt draussen', !array_key_exists('log', (array)$k));
pruefe('der Held steht mit seiner Kennung da', ($held['charId'] ?? '') === 'h1');
pruefe('seine Zustaende sind sichtbar', ($held['zustaende'][0] ?? '') === 'Gepackt');
pruefe('die Initiative auch', ($held['ini'] ?? 0) === 17);
pruefe('und das Abenteuer sagt, ob Zahlen offen sind', ($k['hpOffen'] ?? null) === true);

abschnitt('Ein NSC im Kampf');
// Der NSC ist ein Bogen, den die Spieler nicht haben. Der Tracker schickt
// deshalb mit, was sie sehen duerfen: Name und Stand, wie beim Gegner.
$nscBogen = ['id' => 'n1', 'name' => 'Ireena', 'charClass' => 'Kämpfer', 'level' => 3,
             'hp' => 9, 'maxHp' => 30, 'ac' => 15, 'npc' => true, 'haltung' => 'freundlich',
             'dmOnly' => true, 'adventure' => 'strahd'];
ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'n1', 'char' => $nscBogen]);
$mitNsc = $kampf;
$mitNsc['teilnehmer'][] = ['id' => 'held-n1', 'art' => 'held', 'lager' => 'verbuendet',
    'name' => 'Ireena', 'hp' => 9, 'hpMax' => 30, 'ini' => 14, 'zustaende' => [], 'erschoepfung' => 0];
$mitNsc['teilnehmer'][] = ['id' => 'held-n2', 'art' => 'held', 'lager' => 'feind',
    'name' => 'Rahadin', 'hp' => 40, 'hpMax' => 40, 'ini' => 19, 'zustaende' => [], 'erschoepfung' => 0];
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $mitNsc]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$verb = null; $feind = null;
foreach ((array)(($r['body']['kampf'] ?? [])['teilnehmer'] ?? []) as $t) {
    if (($t['id'] ?? '') === 'held-n1') $verb = $t;
    if (($t['id'] ?? '') === 'held-n2') $feind = $t;
}
pruefe('der Verbündete steht mit Namen in der Reihe', ($verb['name'] ?? '') === 'Ireena', json_encode($verb, JSON_UNESCAPED_UNICODE));
pruefe('  … und ist als Verbündeter gekennzeichnet', ($verb['lager'] ?? '') === 'verbuendet');
pruefe('  … mit grobem Zustand statt Zahlen',
       ($verb['zustand'] ?? '') !== '' && !array_key_exists('hp', (array)$verb) && !array_key_exists('hpMax', (array)$verb));
pruefe('  … und ohne die Kennung seines Bogens', !array_key_exists('charId', (array)$verb));
pruefe('der feindliche NSC ist für die Runde ein Gegner wie jeder andere',
       ($feind['name'] ?? '') === 'Rahadin' && !array_key_exists('lager', (array)$feind)
       && !array_key_exists('charId', (array)$feind), json_encode($feind, JSON_UNESCAPED_UNICODE));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
$spielerChars = array_column((array)($r['body']['chars'] ?? []), 'id');
pruefe('der Bogen des NSC bleibt bei der Spielleitung', !in_array('n1', $spielerChars, true), json_encode($spielerChars));
pruefe('  … der alte DM-Held ebenso', !in_array('d1', $spielerChars, true), json_encode($spielerChars));
pruefe('  … die eigenen Bögen bekommt er weiter', in_array('h1', $spielerChars, true), json_encode($spielerChars));
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
$dmChars = array_column((array)($r['body']['chars'] ?? []), 'id');
pruefe('die Spielleitung bekommt ihn', in_array('n1', $dmChars, true), json_encode($dmChars));
$pt = (string)($r['body']['poll_token'] ?? '');
$r = ruf('poll', ['code' => $code, 'poll_token' => $pt]);
$vit = array_keys((array)($r['body']['vitals'] ?? []));
pruefe('der Abgleich traegt keine Lebenszeichen verborgener Bögen',
       !in_array('n1', $vit, true) && !in_array('d1', $vit, true) && in_array('h1', $vit, true), json_encode($vit));
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf]);

abschnitt('Verwandelt im Kampf');
$verw = $kampf;
$verw['teilnehmer'][0]['gestalt'] = ['name' => 'Brauner Bär', 'hp' => 30, 'hpMax' => 34, 'ac' => 11];
$verw['teilnehmer'][1]['gestalt'] = ['name' => 'Riesenspinne', 'hp' => 2, 'hpMax' => 26, 'ac' => 14];
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $verw]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$hv = null; $gv = null;
foreach ((array)(($r['body']['kampf'] ?? [])['teilnehmer'] ?? []) as $t) {
    if (($t['id'] ?? '') === 'held-h1') $hv = $t;
    if (($t['id'] ?? '') === 'g1') $gv = $t;
}
pruefe('die Runde sieht den Helden in seiner Gestalt, mit TP und RK',
       ($hv['gestalt']['name'] ?? '') === 'Brauner Bär' && ($hv['gestalt']['hp'] ?? 0) === 30 && ($hv['gestalt']['ac'] ?? 0) === 11,
       json_encode($hv, JSON_UNESCAPED_UNICODE));
pruefe('  … beim Gegner nur den Namen der Gestalt',
       ($gv['gestalt']['name'] ?? '') === 'Riesenspinne' && !array_key_exists('hp', (array)($gv['gestalt'] ?? [])),
       json_encode($gv, JSON_UNESCAPED_UNICODE));
pruefe('  … und sein grober Stand kommt aus der Gestalt', ($gv['zustand'] ?? '') !== ''
       && (float)($gv['balken'] ?? 1) < 0.2, json_encode($gv, JSON_UNESCAPED_UNICODE));
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf]);

abschnitt('Verdeckte Trefferpunkte gelten auch hier');
$lib = ruf('load', ['code' => $code, 'token' => $tDm])['body']['library'] ?? [];
$advs = $lib['_adventures'] ?? [];
foreach ($advs as $i => $a) if (($a['id'] ?? '') === 'strahd') $advs[$i]['hpVerdeckt'] = true;
$lib['_adventures'] = $advs;
$r = ruf('save_library', ['code' => $code, 'token' => $tDm, 'library' => $lib]);
pruefe('das Abenteuer wird auf verdeckt gestellt (200)', $r['status'] === 200, kurz($r));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('der Spieler erfaehrt es', (($r['body']['kampf']['hpOffen'] ?? true) === false));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung sieht weiter die Zahlen',
       ($r['body']['kampf']['teilnehmer'][1]['hp'] ?? null) === 4);

abschnitt('Die Karte, und was die Runde davon sieht');
// Der Tracker filtert schon vor dem Senden. Hier steht die zweite
// Grenze: was ohne Freigabe ankommt, geht trotzdem nicht hinaus.
$mitKarte = $kampf;
$mitKarte['karte'] = [
    'breite' => 5, 'hoehe' => 3, 'feldMeter' => 1.5,
    'gelaende' => '.......#.........',
    'figuren' => [
        'held-h1' => ['x' => 0, 'y' => 1, 'k' => 'Br'],
        'g1'      => ['x' => 4, 'y' => 1, 'k' => 'w1'],
    ],
    'verborgen' => ['g1'],
];
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $mitKarte]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('ohne Freigabe sieht die Runde keine Karte',
       !array_key_exists('karte', (array)($r['body']['kampf'] ?? [])), kurz($r));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung sieht sie trotzdem',
       ($r['body']['kampf']['karte']['breite'] ?? 0) === 5);

$mitKarte['karte']['zeigen'] = true;
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $mitKarte]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$ka = $r['body']['kampf']['karte'] ?? null;
pruefe('mit Freigabe kommt sie an', is_array($ka), kurz($r));
pruefe('mit ihren Maszen', ($ka['breite'] ?? 0) === 5 && ($ka['hoehe'] ?? 0) === 3);
pruefe('und dem ganzen Gelaende', ($ka['gelaende'] ?? '') === '.......#.........');
pruefe('der Held steht darauf', isset($ka['figuren']['held-h1']));
pruefe('die verborgene Figur nicht', !isset($ka['figuren']['g1']));
pruefe('sie steht auch sonst nirgends in der Karte',
       strpos(json_encode($ka), 'w1') === false, json_encode($ka));
pruefe('und die Liste der Verborgenen geht nicht mit',
       !array_key_exists('verborgen', (array)$ka));

// Zuruecknehmen muss sofort wirken — sonst bliebe eine Karte sichtbar,
// die die Spielleitung gerade zugemacht hat.
$mitKarte['karte']['zeigen'] = false;
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $mitKarte]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('die Freigabe laesst sich zurueckehmen',
       !array_key_exists('karte', (array)($r['body']['kampf'] ?? [])), kurz($r));

abschnitt('Was laeuft — nur von Helden');
$mitLauf = $kampf;
$mitLauf['laufend'] = [
    ['id' => 'lw1', 'vonId' => 'held-h1', 'von' => 'Brunhilde', 'seite' => 'held',
     'name' => 'Segen', 'konz' => true, 'bisRunde' => 12, 'zielIds' => ['held-h1'], 'ziele' => ['Brunhilde']],
    ['id' => 'lw2', 'vonId' => 'g1', 'von' => 'Wolf 1', 'seite' => 'gegner',
     'name' => 'Geheuel des Rudels', 'konz' => false, 'bisRunde' => 4, 'zielIds' => ['g1']],
];
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $mitLauf]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$lauf = (array)($r['body']['kampf']['laufend'] ?? []);
pruefe('der Spieler sieht, was Helden wirken', count($lauf) === 1 && ($lauf[0]['name'] ?? '') === 'Segen',
       json_encode($lauf, JSON_UNESCAPED_UNICODE));
pruefe('mit Runde, Konzentration und Ziel',
       ($lauf[0]['bisRunde'] ?? 0) === 12 && ($lauf[0]['konz'] ?? false) === true
       && ($lauf[0]['zielIds'][0] ?? '') === 'held-h1');
pruefe('was der Gegner wirkt, kommt nicht an',
       strpos(json_encode($r['body']['kampf'] ?? [], JSON_UNESCAPED_UNICODE), 'Geheuel') === false);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung sieht beides', count((array)($r['body']['kampf']['laufend'] ?? [])) === 2);

// Und der alte Kampf ohne Karte darf keine erfinden.
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('ein Kampf ohne Karte hat auch keine',
       !array_key_exists('karte', (array)($r['body']['kampf'] ?? [])));
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf]);
$stand = (int)($r['body']['stand'] ?? 0);

abschnitt('Der Stand spart die Antwort');
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'seit' => $stand]);
pruefe('wer schon den neuesten Stand hat, bekommt nur die Zahl',
       ($r['body']['stand'] ?? 0) === $stand && !array_key_exists('kampf', $r['body']));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'seit' => $stand - 1]);
pruefe('wer hinterher ist, bekommt den Kampf', isset($r['body']['kampf']));

abschnitt('Nebenan und danach');
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'eberron']);
pruefe('ein Abenteuer ohne Kampf antwortet mit Stand 0',
       ($r['body']['stand'] ?? -1) === 0
       && array_key_exists('kampf', $r['body']) && $r['body']['kampf'] === null);
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => null]);
pruefe('die Spielleitung raeumt den Kampf ab (200)', $r['status'] === 200, kurz($r));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('danach ist nichts mehr zu sehen',
       array_key_exists('kampf', $r['body']) && $r['body']['kampf'] === null);
$r = ruf('kampf_stand', ['code' => $code, 'adv_id' => 'strahd']);
pruefe('ohne Kennung geht gar nichts (403)', $r['status'] === 403, kurz($r));

abschnitt('Der Spieler sagt an');
// Ein frischer Kampf, in dem h1 steht. h1 gehoert dem Spieler.
$kampf2 = [
    'aktiv' => true, 'phase' => 'kampf', 'name' => 'Im Hof', 'runde' => 1, 'zug' => 0,
    'teilnehmer' => [
        ['id' => 'held-h1', 'art' => 'held', 'charId' => 'h1', 'ini' => 15,
         'zustaende' => [], 'erschoepfung' => 0],
        ['id' => 'g9', 'art' => 'gegner', 'name' => 'Ork', 'ac' => 14,
         'hp' => 15, 'hpMax' => 15, 'ini' => 9, 'zustaende' => [], 'erschoepfung' => 0],
    ],
];
ruf('char_owner_set', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'owner' => $ids[$spieler]]);
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf2]);

$ansage = ['art' => 'zauber', 'was' => 'Feuerball', 'grad' => 4,
           'ziele' => ['Ork'], 'zielIds' => ['g9'], 'text' => 'Ich zünde den Heuhaufen an.'];
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'ansage' => $ansage]);
pruefe('der Besitzer sagt an (200)', $r['status'] === 200, kurz($r));
pruefe('und bekommt sie zurueck', ($r['body']['ansage']['was'] ?? '') === 'Feuerball');
pruefe('mit eigener Kennung', strlen((string)($r['body']['ansage']['id'] ?? '')) > 6);
pruefe('und als Aktion, wenn nichts dabeisteht', ($r['body']['ansage']['typ'] ?? '') === 'aktion');

pruefe('die Ziele stehen mit Namen drin', ($r['body']['ansage']['ziele'][0] ?? '') === 'Ork');
pruefe('und mit Kennung, damit die Spielleitung sie nicht sucht',
       ($r['body']['ansage']['zielIds'][0] ?? '') === 'g9');

$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'ansage' => $ansage]);
pruefe('ein anderer Spieler nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'n1', 'ansage' => $ansage]);
pruefe('und auch nicht mit einem fremden Bogen (403)', $r['status'] === 403, kurz($r));
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'eberron',
                           'char_id' => 'h1', 'ansage' => $ansage]);
pruefe('ohne laufenden Kampf gibt es nichts anzusagen (404)', $r['status'] === 404, kurz($r));
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'ansage' => ['art' => 'frei', 'text' => '']]);
pruefe('eine leere Ansage wird abgelehnt (400)', $r['status'] === 400, kurz($r));

// Was geschickt wird, ist nicht, was gespeichert wird.
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
    'char_id' => 'h1', 'ansage' => ['art' => 'unfug', 'was' => str_repeat('x', 200),
                                    'grad' => 99, 'text' => 'kurz', 'runde' => 99,
                                    'hp' => 1, 'ziele' => array_fill(0, 30, 'z'),
                                    'zielIds' => array_fill(0, 30, 'q')]]);
$a = $r['body']['ansage'] ?? [];
pruefe('eine erfundene Art wird zu "frei"', ($a['art'] ?? '') === 'frei');
pruefe('ein zu langer Name wird gekuerzt', mb_strlen((string)($a['was'] ?? '')) === 80);
pruefe('ein unmoeglicher Grad wird gedeckelt', ($a['grad'] ?? -1) === 9);
pruefe('zu viele Ziele werden gekappt', count((array)($a['ziele'] ?? [])) === 12);
pruefe('ihre Kennungen ebenso', count((array)($a['zielIds'] ?? [])) === 12);
pruefe('fremde Felder kommen gar nicht erst mit',
       !array_key_exists('hp', $a) && ($a['runde'] ?? 0) === 1);

abschnitt('Die Ansagen ueberleben den Spiegel');
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung sieht beide Ansagen',
       count((array)($r['body']['kampf']['ansagen'] ?? [])) === 2);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'nur' => 'ansagen']);
pruefe('und kann sie einzeln holen (200)', $r['status'] === 200, kurz($r));
pruefe('ohne den ganzen Kampf', !array_key_exists('kampf', $r['body'])
       && count((array)($r['body']['ansagen'] ?? [])) === 2);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('der Spieler sieht sie auch',
       count((array)($r['body']['kampf']['ansagen'] ?? [])) === 2);

// Der Spiegel der Spielleitung schickt keine Ansagen mit — sie muessen
// trotzdem stehen bleiben.
$kampf2['runde'] = 2;
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf2]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('nach dem naechsten Spiegeln stehen sie noch da',
       count((array)($r['body']['kampf']['ansagen'] ?? [])) === 2);
pruefe('und die Runde ist mitgezogen', ($r['body']['kampf']['runde'] ?? 0) === 2);

// Wer sie mitschickt, will sie aendern.
$kampf2['ansagen'] = [];
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf2]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('mitgeschickt raeumt sie ab', count((array)($r['body']['kampf']['ansagen'] ?? [])) === 0);

abschnitt('Wurf, Urteil, Schaden, Eintrag');
$sagt = fn(array $a, string $tok = '') => ruf('kampf_eintrag', ['code' => $code, 'token' => $tok ?: $tSpieler,
    'adv_id' => 'strahd', 'char_id' => 'h1', 'ansage' => $a]);
$folgt = fn(string $id, array $was, string $tok = '', string $held = 'h1') => ruf('kampf_eintrag',
    ['code' => $code, 'token' => $tok ?: $tSpieler, 'adv_id' => 'strahd', 'char_id' => $held, 'ansage_id' => $id] + $was);
$urteilt = fn(string $id, array $was, string $tok = '') => ruf('kampf_urteil',
    ['code' => $code, 'token' => $tok ?: $tDm, 'adv_id' => 'strahd', 'ansage_id' => $id] + $was);
$dieAnsagen = fn(string $tok = '') => (array)(ruf('kampf_stand', ['code' => $code, 'token' => $tok ?: $tDm,
    'adv_id' => 'strahd'])['body']['kampf']['ansagen'] ?? []);
$hieb = ['art' => 'angriff', 'was' => 'Langschwert', 'pruef' => 'wurf', 'wert' => true, 'zielIds' => ['g9'], 'ziele' => ['Ork'],
         'wuerfe' => [['id' => 'g9', 'ziel' => 'Ork', 'wurf' => 21, 'nat' => 15, 'u' => 'krit'],
                      ['id' => 'g9', 'ziel' => 'Ork', 'wurf' => 999, 'nat' => 77]]];
$a = $sagt($hieb)['body']['ansage'] ?? [];
$aid = (string)($a['id'] ?? '');
pruefe('ein Angriff wartet auf das Urteil', ($a['phase'] ?? '') === 'offen', json_encode($a));
pruefe('sein eigenes Urteil bringt niemand mit', ($a['wuerfe'][0]['u'] ?? '-') === '');
pruefe('zwei Hiebe auf dasselbe Ziel bleiben zwei', count($a['wuerfe'] ?? []) === 2);
pruefe('ein unmoeglicher Wurf wird gedeckelt', ($a['wuerfe'][1]['wurf'] ?? 0) === 99 && ($a['wuerfe'][1]['nat'] ?? 0) === 20);
pruefe('der Spieler urteilt nicht (403)', $urteilt($aid, ['urteile' => [0 => 'treffer']], $tSpieler)['status'] === 403);
$r = $urteilt($aid, ['urteile' => [0 => 'treffer', 1 => 'daneben', 7 => 'treffer'], 'phase' => 'schaden']);
pruefe('die Spielleitung schon (200)', $r['status'] === 200, kurz($r));
$s = $dieAnsagen($tSpieler)[0] ?? [];
pruefe('der Spieler sieht Treffer und daneben', array_column($s['wuerfe'] ?? [], 'u') === ['treffer', 'daneben'], json_encode($s));
pruefe('und dass jetzt der Schaden dran ist', ($s['phase'] ?? '') === 'schaden');
pruefe('von der Ruestungsklasse steht da nichts', strpos(json_encode($dieAnsagen($tSpieler)), '"ac"') === false);
pruefe('zuruecknehmen geht jetzt nicht mehr (409)', $folgt($aid, ['zurueck' => true])['status'] === 409);
pruefe('eine leere Meldung auch nicht (400)', $folgt($aid, ['folge' => ['teile' => []]])['status'] === 400);
pruefe('ein anderer Spieler meldet nichts (403)',
       $folgt($aid, ['folge' => ['teile' => [['wert' => 5]]]], $tZweiter)['status'] === 403);
$r = $folgt($aid, ['folge' => ['dazu' => [['was' => 'Niederstrecken', 'grad' => 2]],
    'wuerfe' => [0 => ['u' => 'krit', 'teile' => [['k' => 'waffe', 'art' => 'Hieb', 'wert' => 9], ['k' => 'dazu:Niederstrecken', 'art' => 'gleißend', 'wert' => 13], ['wert' => 0]]]]]]);
pruefe('der Schaden kommt an (200)', $r['status'] === 200, kurz($r));
$s = $dieAnsagen()[0] ?? [];
pruefe('in Teilen, beim richtigen Hieb', array_column($s['wuerfe'][0]['teile'] ?? [], 'wert') === [9, 13], json_encode($s));
pruefe('das Urteil der Spielleitung bleibt dabei stehen', ($s['wuerfe'][0]['u'] ?? '') === 'treffer');
pruefe('das Niederstrecken ist dazugekommen', ($s['dazu'][0]['grad'] ?? 0) === 2);
pruefe('und es kann eingetragen werden', ($s['phase'] ?? '') === 'bereit');
$urteilt($aid, ['phase' => 'fertig']);
pruefe('eingetragen ist eingetragen (409)', $folgt($aid, ['folge' => ['teile' => [['wert' => 5]]]])['status'] === 409);
pruefe('eine erfundene Ansage gibt es nicht (404)',
       $folgt('gibtsnicht', ['zurueck' => true])['status'] === 404 && $urteilt('gibtsnicht', ['weg' => true])['status'] === 404);

$b = $sagt(['art' => 'zauber', 'was' => 'Feuerball', 'pruef' => 'rettung', 'wert' => true,
            'wuerfe' => [['id' => 'g9', 'ziel' => 'Ork']]])['body']['ansage'] ?? [];
$folgt($b['id'] ?? '', ['folge' => ['teile' => [['k' => 'wirkung', 'art' => 'Feuer', 'wert' => 28]]]]);
$s = $dieAnsagen()[1] ?? [];
pruefe('der Feuerball darf den Schaden vor dem Urteil melden', ($s['phase'] ?? '') === 'offen' && ($s['teile'][0]['wert'] ?? 0) === 28, json_encode($s));
$r = $urteilt($b['id'] ?? '', ['urteile' => [0 => 'misslungen'], 'phase' => 'schaden']);
pruefe('dann fragt das Urteil nicht noch einmal danach', ($r['body']['ansage']['phase'] ?? '') === 'bereit', kurz($r));

$c = $sagt(['art' => 'merkmal', 'was' => 'Zweiter Atem', 'wert' => true])['body']['ansage'] ?? [];
pruefe('ohne Wurf fragt es gleich nach der Zahl', ($c['phase'] ?? '') === 'schaden');
$r = $folgt($c['id'] ?? '', ['zurueck' => true]);
pruefe('zuruecknehmen geht, solange nichts entschieden ist (200)', $r['status'] === 200 && count($dieAnsagen()) === 2, kurz($r));

// Was fertig ist, bleibt noch eine Runde stehen, Offenes laenger.
$spaeter = array_diff_key($kampf2, ['ansagen' => 1]);
foreach ([3 => 2, 4 => 1] as $runde => $soll) {
    $spaeter['runde'] = $runde;
    ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $spaeter]);
    $da = count($dieAnsagen());
    pruefe('in Runde ' . $runde . ' stehen noch ' . $soll, $da === $soll, (string)$da);
}
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf2]);

abschnitt('Eine geheime Ansage');
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
    'char_id' => 'h1', 'ansage' => ['art' => 'frei', 'text' => 'Ich stehle dem Ork den Beutel.', 'geheim' => true]]);
pruefe('sie wird angenommen (200)', $r['status'] === 200, kurz($r));
pruefe('und bleibt geheim', ($r['body']['ansage']['geheim'] ?? false) === true);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('ein Mitspieler liest den Kampf (200)', $r['status'] === 200, kurz($r));
pruefe('aber nicht die geheime Ansage',
       count((array)($r['body']['kampf']['ansagen'] ?? [])) === 0
       && strpos(json_encode($r['body'], JSON_UNESCAPED_UNICODE), 'Beutel') === false);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('wer sie gemacht hat, sieht sie', count((array)($r['body']['kampf']['ansagen'] ?? [])) === 1);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung auch', count((array)($r['body']['kampf']['ansagen'] ?? [])) === 1);
$kampf2['ansagen'] = [];
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf2]);

// Seit dem Zugfenster steht im Bogen mehr als Waffe und Zauber: ein
// Trank aus dem Inventar und ein Merkmal des Charakters. Die Liste der
// erlaubten Arten muss beides durchlassen, sonst kommt beim
// Spielleiter nur noch „Nur beschreiben“ an.
foreach ([['gegenstand', 'Trank der Heilung'], ['merkmal', 'Zweiter Atem']] as $paar) {
    $r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
        'char_id' => 'h1',
        'ansage' => ['art' => $paar[0], 'was' => $paar[1], 'zielIds' => ['g9']]]);
    pruefe('ein Zug der Art "' . $paar[0] . '" laesst sich ansagen (200)',
           $r['status'] === 200, kurz($r));
    pruefe('und behaelt seine Art', ($r['body']['ansage']['art'] ?? '') === $paar[0],
           (string)($r['body']['ansage']['art'] ?? ''));
    pruefe('und seinen Namen', ($r['body']['ansage']['was'] ?? '') === $paar[1]);
}

// Aktion, Bonusaktion, Reaktion — und mehrere davon nebeneinander.
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'ansage' => ['typ' => 'bonus', 'art' => 'gegenstand',
                                                           'was' => 'Heiltrank']]);
pruefe('eine Bonusaktion behaelt ihre Art', ($r['body']['ansage']['typ'] ?? '') === 'bonus', kurz($r));
$r = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'ansage' => ['typ' => 'erfunden', 'art' => 'frei',
                                                           'text' => 'Ich winke.']]);
pruefe('eine erfundene Art wird zur Aktion', ($r['body']['ansage']['typ'] ?? '') === 'aktion', kurz($r));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'nur' => 'ansagen']);
$alle = (array)($r['body']['ansagen'] ?? []);
pruefe('mehrere Ansagen desselben Helden stehen nebeneinander', count($alle) === 4,
       'Ansagen: ' . count($alle));
pruefe('und jede weiss, was sie ist', count(array_filter($alle,
       fn($a) => in_array($a['typ'] ?? '', ['aktion','bonus','reaktion'], true))) === 4);

ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => null]);

// Das Abenteuer wieder offen stellen, damit die folgenden Pruefungen
// dieselbe Ausgangslage haben wie bisher.
foreach ($advs as $i => $a) if (($a['id'] ?? '') === 'strahd') $advs[$i]['hpVerdeckt'] = false;
$lib['_adventures'] = $advs;
ruf('save_library', ['code' => $code, 'token' => $tDm, 'library' => $lib]);

abschnitt('Proben auf Ansage');
$r = ruf('probe_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('ohne Ansage steht nichts an (200)', $r['status'] === 200
       && array_key_exists('probe', $r['body']) && $r['body']['probe'] === null, kurz($r));

$r = ruf('probe_setzen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                          'probe' => ['art' => 'fert', 'wert' => 'aufmerksamkeit', 'sg' => 15]]);
pruefe('ein Spieler darf nicht ansagen (403)', $r['status'] === 403, kurz($r));

$r = ruf('probe_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'probe' => ['art' => 'fert', 'wert' => 'aufmerksamkeit', 'sg' => 15,
                                      'text' => 'Ist hier jemand durchgegangen?']]);
pruefe('die Spielleitung sagt an (201)', $r['status'] === 201, kurz($r));
$probeId = (string)($r['body']['probe']['id'] ?? '');
pruefe('die Ansage hat eine Kennung', strlen($probeId) > 6);

$r = ruf('probe_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'probe' => ['art' => 'fert', 'wert' => '', 'sg' => 15]]);
pruefe('eine Ansage ohne Gegenstand wird abgelehnt (400)', $r['status'] === 400, kurz($r));

$r = ruf('probe_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('der Spieler sieht sie (200)', $r['status'] === 200, kurz($r));
pruefe('und worauf gewuerfelt wird', ($r['body']['probe']['wert'] ?? '') === 'aufmerksamkeit');
$stand = (int)($r['body']['stand'] ?? 0);
$r = ruf('probe_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'seit' => $stand]);
pruefe('bei gleichem Stand kommt die Ansage nicht noch einmal',
       !array_key_exists('probe', $r['body']), kurz($r));

$r = ruf('probe_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'probe_id' => $probeId, 'name' => 'Armin',
                           'wurf' => 14, 'bonus' => 4]);
pruefe('der Besitzer meldet seinen Wurf (200)', $r['status'] === 200, kurz($r));

$r = ruf('probe_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'probe_id' => 'falschefalsche', 'name' => 'Armin',
                           'wurf' => 20, 'bonus' => 4]);
pruefe('ein Wurf auf eine alte Ansage wird abgelehnt (409)', $r['status'] === 409, kurz($r));

$r = ruf('probe_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'd1', 'probe_id' => $probeId, 'name' => 'Fremd',
                           'wurf' => 20, 'bonus' => 4]);
pruefe('fuer einen fremden Bogen darf niemand wuerfeln (403)', $r['status'] === 403, kurz($r));

$r = ruf('probe_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'probe_id' => $probeId, 'name' => 'Armin',
                           'wurf' => 17, 'bonus' => 4]);
$r = ruf('probe_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$antw = (array)($r['body']['probe']['antworten'] ?? []);
pruefe('zweimal melden ersetzt sich selbst', count($antw) === 1, 'Antworten: ' . count($antw));
pruefe('und zwar durch den neuen Wurf', (int)($antw[0]['wurf'] ?? 0) === 17);

// ── Nur an einzelne, und geheim ──
// Der Spieler besitzt h1, der Bogen d1 gehoert jemand anderem. Eine
// geheime Probe an d1 darf er deshalb gar nicht erst zu sehen bekommen.
$r = ruf('probe_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'probe' => ['art' => 'fert', 'wert' => 'heimlichkeit', 'sg' => 12,
                                      'fuer' => ['h1'], 'geheim' => true]]);
pruefe('eine geheime Probe an einen (201)', $r['status'] === 201, kurz($r));
pruefe('sie merkt sich, wer gefragt ist',
       ($r['body']['probe']['fuer'] ?? []) === ['h1'], kurz($r));
pruefe('und dass sie geheim ist', !empty($r['body']['probe']['geheim']), kurz($r));
$geheimId = (string)($r['body']['probe']['id'] ?? '');

$r = ruf('probe_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('der Gefragte sieht sie', ($r['body']['probe']['wert'] ?? '') === 'heimlichkeit', kurz($r));
$r = ruf('probe_stand', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('ein anderer Tisch sieht sie gar nicht',
       array_key_exists('probe', $r['body']) && $r['body']['probe'] === null, kurz($r));
$r = ruf('probe_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung sieht sie immer', ($r['body']['probe']['wert'] ?? '') === 'heimlichkeit', kurz($r));

// Ohne Empfaenger gibt es kein Geheimnis.
$r = ruf('probe_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'probe' => ['art' => 'fert', 'wert' => 'aufmerksamkeit', 'sg' => 12,
                                      'fuer' => [], 'geheim' => true]]);
pruefe('geheim ohne Empfaenger ist nicht geheim',
       empty($r['body']['probe']['geheim']), kurz($r));
$offenId = (string)($r['body']['probe']['id'] ?? '');
$r = ruf('probe_stand', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('und deshalb sehen sie alle', ($r['body']['probe']['wert'] ?? '') === 'aufmerksamkeit', kurz($r));

// ── Post an einzelne ──
$r = ruf('probe_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                           'char_id' => 'h1', 'probe_id' => $offenId, 'name' => 'Armin',
                           'wurf' => 18, 'bonus' => 3]);
pruefe('der Wurf geht durch (200)', $r['status'] === 200, kurz($r));

$r = ruf('probe_nachricht', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                             'an' => ['h1'], 'text' => 'Heimlich']);
pruefe('ein Spieler schickt keine Post (403)', $r['status'] === 403, kurz($r));
$r = ruf('probe_nachricht', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                             'an' => [], 'text' => 'An niemanden']);
pruefe('Post an niemanden wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('probe_nachricht', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                             'an' => ['h1'], 'text' => '']);
pruefe('leere Post wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('probe_nachricht', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                             'an' => ['h1'], 'text' => 'Kratzspuren am Türrahmen.']);
pruefe('die Spielleitung schickt Post (200)', $r['status'] === 200, kurz($r));

$r = ruf('probe_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$post = (array)($r['body']['probe']['nachrichten'] ?? []);
pruefe('der Genannte bekommt sie', count($post) === 1
       && ($post[0]['text'] ?? '') === 'Kratzspuren am Türrahmen.', kurz($r));
$r = ruf('probe_stand', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('ein anderer Tisch bekommt sie nicht',
       count((array)($r['body']['probe']['nachrichten'] ?? [])) === 0, kurz($r));

$r = ruf('probe_nachricht', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                             'an' => ['h1'], 'bild' => 'nichtsalseintext']);
pruefe('was kein Bild ist, geht nicht durch (413)', $r['status'] === 413, kurz($r));
$r = ruf('probe_nachricht', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                             'an' => ['h1'], 'bild' => 'data:image/png;base64,' . str_repeat('A', 400001)]);
pruefe('und ein zu grosses auch nicht (413)', $r['status'] === 413, kurz($r));

$r = ruf('probe_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'probe' => null]);
pruefe('die Spielleitung raeumt ab (200)', $r['status'] === 200, kurz($r));
$r = ruf('probe_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('danach steht nichts mehr an',
       array_key_exists('probe', $r['body']) && $r['body']['probe'] === null, kurz($r));

abschnitt('Die Beute');
$r = ruf('beute_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('ohne Fund liegt nichts (200)', $r['status'] === 200
       && array_key_exists('beute', $r['body']) && $r['body']['beute'] === null, kurz($r));

$fund = ['titel' => 'Aus der Truhe', 'muenzen' => ['gp' => 17, 'sp' => 3],
         'stuecke' => [['name' => 'Ring des Schutzes', 'anzahl' => 1, 'notiz' => 'schimmert', 'wert' => 350000],
                       ['name' => 'Fackel', 'anzahl' => 5, 'notiz' => '', 'wert' => 'viel']]];
$r = ruf('beute_setzen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'beute' => $fund]);
pruefe('ein Spieler legt nichts hin (403)', $r['status'] === 403, kurz($r));

$r = ruf('beute_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'beute' => $fund]);
pruefe('die Spielleitung legt hin (201)', $r['status'] === 201, kurz($r));
$stuecke = (array)($r['body']['beute']['stuecke'] ?? []);
pruefe('zwei Stuecke liegen da', count($stuecke) === 2, 'Stuecke: ' . count($stuecke));
pruefe('und sie sind noch niemandem zugeteilt',
       array_key_exists('an', $stuecke[0]) && $stuecke[0]['an'] === null);
$stId = (string)($stuecke[0]['id'] ?? '');
pruefe('der Wert eines Stuecks kommt mit', ($stuecke[0]['wert'] ?? null) === 350000, kurz($r));
pruefe('ein unsinniger Wert wird zu nichts', ($stuecke[1]['wert'] ?? null) === 0);
pruefe('ohne Angabe ist die Seltenheit leer', ($stuecke[1]['seltenheit'] ?? null) === '');

$fundMehr = $fund;
$fundMehr['stuecke'][0] += ['seltenheit' => 'selten', 'gewicht' => '0,5', 'beschreibung' => 'Ein Ring.',
                            'tags' => ['Magisch', 'Magisch', '']];
$fundMehr['stuecke'][1] += ['seltenheit' => 'quatsch', 'gewicht' => 'viel'];
$r = ruf('beute_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'beute' => $fundMehr]);
$stuecke = (array)($r['body']['beute']['stuecke'] ?? []);
$stId = (string)($stuecke[0]['id'] ?? '');
pruefe('Seltenheit, Gewicht, Beschreibung und Tags kommen mit',
       ($stuecke[0]['seltenheit'] ?? '') === 'selten' && ($stuecke[0]['gewicht'] ?? '') === '0.5'
       && ($stuecke[0]['beschreibung'] ?? '') === 'Ein Ring.' && ($stuecke[0]['tags'] ?? []) === ['Magisch'], kurz($r));
pruefe('  … Unsinn wird zu nichts', ($stuecke[1]['seltenheit'] ?? null) === '' && ($stuecke[1]['gewicht'] ?? null) === '');

$aendern = ['name' => 'Ring des Schutzes', 'anzahl' => 1, 'notiz' => 'schimmert', 'wert' => 350000,
            'seltenheit' => 'sehrSelten', 'gewicht' => '', 'beschreibung' => 'Neu.', 'tags' => []];
$r = ruf('beute_stueck', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                          'stueck_id' => $stId, 'stueck' => $aendern]);
pruefe('ein Spieler aendert kein Stueck (403)', $r['status'] === 403, kurz($r));
$r = ruf('beute_stueck', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'stueck_id' => $stId, 'stueck' => $aendern]);
$s0 = ((array)($r['body']['beute']['stuecke'] ?? []))[0] ?? [];
pruefe('die Spielleitung aendert ein Stueck, das daliegt (200)', $r['status'] === 200
       && ($s0['seltenheit'] ?? '') === 'sehrSelten' && ($s0['beschreibung'] ?? '') === 'Neu.'
       && ($s0['id'] ?? '') === $stId, kurz($r));
$r = ruf('beute_stueck', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'stueck_id' => $stId, 'stueck' => ['name' => '']]);
pruefe('ohne Namen nicht (400)', $r['status'] === 400, kurz($r));
$r = ruf('beute_stueck', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'stueck_id' => 'gibtsnicht', 'stueck' => $aendern]);
pruefe('ein Stueck, das nicht daliegt (404)', $r['status'] === 404, kurz($r));

$r = ruf('beute_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'beute' => ['muenzen' => [], 'stuecke' => []]]);
pruefe('ein leerer Fund wird abgelehnt (400)', $r['status'] === 400, kurz($r));

$r = ruf('beute_nehmen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                          'stueck_id' => $stId, 'char_id' => 'h1', 'name' => 'Armin']);
pruefe('der Besitzer nimmt sich (200)', $r['status'] === 200, kurz($r));
$s0 = ((array)($r['body']['beute']['stuecke'] ?? []))[0] ?? [];
pruefe('und es steht auf seinen Namen', ($s0['anName'] ?? '') === 'Armin', kurz($r));

$r = ruf('beute_nehmen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                          'stueck_id' => $stId, 'char_id' => 'd1', 'name' => 'Fremd']);
pruefe('fuer einen fremden Bogen nimmt niemand (403)', $r['status'] === 403, kurz($r));

$r = ruf('beute_nehmen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                          'stueck_id' => 'gibtsnicht', 'char_id' => 'h1']);
pruefe('ein Stueck, das nicht daliegt (404)', $r['status'] === 404, kurz($r));

$r = ruf('beute_nehmen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                          'stueck_id' => $stId, 'char_id' => '']);
$s0 = ((array)($r['body']['beute']['stuecke'] ?? []))[0] ?? [];
pruefe('zuruecklegen geht auch (200)', $r['status'] === 200
       && array_key_exists('an', $s0) && $s0['an'] === null, kurz($r));

$r = ruf('beute_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'beute' => null]);
pruefe('die Spielleitung raeumt weg (200)', $r['status'] === 200, kurz($r));
$r = ruf('beute_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('danach liegt nichts mehr',
       array_key_exists('beute', $r['body']) && $r['body']['beute'] === null, kurz($r));

abschnitt('Post an die Spielleitung');
$r = ruf('post_senden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                         'char_id' => 'h1', 'text' => 'Ich stecke den Schlüssel heimlich ein.']);
pruefe('der Besitzer schreibt (201)', $r['status'] === 201, kurz($r));
$r = ruf('post_senden', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd',
                         'char_id' => 'h1', 'text' => 'Untergeschoben']);
pruefe('mit fremdem Bogen nicht (403)', $r['status'] === 403, kurz($r));
$r = ruf('post_senden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                         'char_id' => 'h1', 'text' => '   ']);
pruefe('ein leerer Zettel wird abgelehnt (400)', $r['status'] === 400, kurz($r));

$r = ruf('post_liste', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$pl = (array)($r['body']['post'] ?? []);
pruefe('der Schreiber sieht seinen Zettel', count($pl) === 1 && ($pl[0]['gelesen'] ?? true) === false, kurz($r));
pruefe('  … mit dem Namen des Helden', ($pl[0]['charId'] ?? '') === 'h1');
$postId = (int)($pl[0]['id'] ?? 0);
$r = ruf('post_liste', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('ein Mitspieler sieht nichts davon', count((array)($r['body']['post'] ?? [])) === 0, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung sieht ihn', count((array)($r['body']['post'] ?? [])) === 1
       && ($r['body']['ungelesen'] ?? 0) === 1, kurz($r));

$r = ruf('post_gelesen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'id' => $postId, 'gelesen' => true]);
pruefe('gelesen setzt nur die Spielleitung (403)', $r['status'] === 403, kurz($r));
$r = ruf('post_gelesen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'id' => $postId, 'gelesen' => true]);
pruefe('die Spielleitung hakt ab (200)', $r['status'] === 200, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('und der Schreiber sieht es', (($r['body']['post'][0]['gelesen'] ?? false) === true));
$r = ruf('post_loeschen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'id' => $postId]);
pruefe('Gelesenes nimmt der Schreiber nicht mehr zurueck (404)', $r['status'] === 404, kurz($r));
$r = ruf('post_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'id' => $postId]);
pruefe('die Spielleitung wirft ihn weg (200)', $r['status'] === 200, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('danach ist das Postfach leer', count((array)($r['body']['post'] ?? [])) === 0);

abschnitt('Post an jeden');
// Ein Held des zweiten Spielers, damit Spieler einander schreiben koennen.
$r = ruf('save_char', ['code' => $code, 'token' => $tZweiter, 'char_id' => 'p2',
                       'char' => ['id' => 'p2', 'name' => 'Ilvara', 'charClass' => 'Schurke', 'level' => 3,
                                  'hp' => 18, 'maxHp' => 18, 'adventure' => 'strahd']]);
pruefe('der zweite Spieler hat einen Helden (200)', $r['status'] === 200, kurz($r));

$r = ruf('post_senden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                         'an' => ['h1'], 'text' => 'Du erkennst das Wappen.']);
pruefe('die Spielleitung schreibt einem Helden (201)', $r['status'] === 201, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$z0 = ((array)($r['body']['post'] ?? []))[0] ?? [];
pruefe('der Spieler bekommt ihn', ($z0['text'] ?? '') === 'Du erkennst das Wappen.'
       && ($z0['eingang'] ?? false) === true && ($z0['von']['charId'] ?? 'x') === ''
       && ($z0['von']['name'] ?? '') === 'Spielleitung' && ($r['body']['ungelesen'] ?? 0) === 1, kurz($r));
$slId = (int)($z0['id'] ?? 0);
$r = ruf('post_liste', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('  … der andere nicht', count((array)($r['body']['post'] ?? [])) === 0, kurz($r));
$r = ruf('post_gelesen', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd', 'id' => $slId, 'gelesen' => true]);
pruefe('  … abhaken kann nur der Empfaenger (403)', $r['status'] === 403, kurz($r));
$r = ruf('post_gelesen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'id' => $slId, 'gelesen' => true]);
pruefe('  … der hakt ab (200)', $r['status'] === 200, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$z1 = ((array)($r['body']['post'] ?? []))[0] ?? [];
pruefe('  … und die Spielleitung sieht ihr Haekchen, als eigenen Zettel',
       ($z1['gelesen'] ?? false) === true && ($z1['eigen'] ?? false) === true
       && ($z1['an']['charId'] ?? '') === 'h1' && ($r['body']['ungelesen'] ?? 1) === 0, kurz($r));

$r = ruf('post_senden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                         'char_id' => 'h1', 'an' => ['p2'], 'text' => 'Lenk du die Wache ab.']);
pruefe('ein Spieler schreibt einem anderen (201)', $r['status'] === 201, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
$z2 = ((array)($r['body']['post'] ?? []))[0] ?? [];
pruefe('  … der bekommt ihn, von Armin an Ilvara', ($z2['von']['charId'] ?? '') === 'h1'
       && ($z2['an']['charId'] ?? '') === 'p2' && ($z2['eingang'] ?? false) === true, kurz($r));
$r = ruf('post_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('  … die Spielleitung liest ihn nicht', !in_array('Lenk du die Wache ab.',
       array_map(fn($p) => $p['text'] ?? '', (array)($r['body']['post'] ?? [])), true), kurz($r));
$r = ruf('post_senden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                         'an' => ['p2'], 'text' => 'Ohne Held']);
pruefe('ein Spieler schreibt nur als einer seiner Helden (400)', $r['status'] === 400, kurz($r));
$r = ruf('post_senden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                         'char_id' => 'p2', 'an' => ['h1'], 'text' => 'Untergeschoben']);
pruefe('  … und nicht als fremder (403)', $r['status'] === 403, kurz($r));
$r = ruf('post_senden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                         'an' => ['gibtsnicht'], 'text' => 'Hallo?']);
pruefe('an einen Bogen ohne Konto geht nichts (409)', $r['status'] === 409, kurz($r));
$r = ruf('post_loeschen', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd', 'id' => (int)($z2['id'] ?? 0)]);
pruefe('der Empfaenger wirft weg, was er bekam (200)', $r['status'] === 200, kurz($r));
$r = ruf('post_loeschen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'id' => $slId]);
pruefe('  … auch den Zettel der Spielleitung (200)', $r['status'] === 200, kurz($r));

abschnitt('Gegenstände übergeben');
// Armin (h1, Spieler) gibt Ilvara (p2, dem zweiten Spieler) etwas. Den
// fremden Bogen darf er nicht schreiben — die Übergabe muss trotzdem ankommen.
$r = ruf('save_item', ['code' => $code, 'token' => $tSpieler, 'char_id' => 'h1', 'item_id' => 'i_ueb',
                       'item' => ['id' => 'i_ueb', 'name' => 'Seil aus Hanf (15 m)', 'qty' => 1]]);
pruefe('Armin hat ein Seil (200)', $r['status'] === 200, kurz($r));
$r = ruf('item_uebergeben', ['code' => $code, 'token' => $tSpieler, 'von' => 'h1', 'an' => 'p2', 'item_ids' => ['i_ueb']]);
$neuId = (string)(($r['body']['ids'] ?? [])['i_ueb'] ?? '');
pruefe('Armin übergibt es an Ilvara (200)', $r['status'] === 200 && $neuId !== '', kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tZweiter]);
$inv = [];
foreach ((array)($r['body']['chars'] ?? []) as $c) if (($c['id'] ?? '') === 'p2') $inv = (array)($c['inventory'] ?? []);
pruefe('  … es liegt in Ilvaras Inventar', count(array_filter($inv, fn($i) => ($i['id'] ?? '') === $neuId
       && ($i['name'] ?? '') === 'Seil aus Hanf (15 m)')) === 1, json_encode($inv));
$r = ruf('load', ['code' => $code, 'token' => $tSpieler]);
$inv = [];
foreach ((array)($r['body']['chars'] ?? []) as $c) if (($c['id'] ?? '') === 'h1') $inv = (array)($c['inventory'] ?? []);
pruefe('  … und nicht mehr bei Armin', !array_filter($inv, fn($i) => ($i['id'] ?? '') === 'i_ueb'), json_encode($inv));
$r = ruf('item_uebergeben', ['code' => $code, 'token' => $tSpieler, 'von' => 'h1', 'an' => 'p2', 'item_ids' => ['i_ueb']]);
pruefe('ein zweites Mal geht nicht — es ist schon weg (409)', $r['status'] === 409, kurz($r));
$r = ruf('item_uebergeben', ['code' => $code, 'token' => $tZweiter, 'von' => 'h1', 'an' => 'p2', 'item_ids' => ['i_x']]);
pruefe('aus einem fremden Bogen nimmt niemand etwas (403)', $r['status'] === 403, kurz($r));
$r = ruf('item_uebergeben', ['code' => $code, 'token' => $tZweiter, 'von' => 'p2', 'an' => 'gibtsnicht', 'item_ids' => [$neuId]]);
pruefe('an einen Bogen, den es nicht gibt, nicht (404)', $r['status'] === 404, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => $tZweiter]);
$inv = [];
foreach ((array)($r['body']['chars'] ?? []) as $c) if (($c['id'] ?? '') === 'p2') $inv = (array)($c['inventory'] ?? []);
pruefe('  … und dabei verschwindet nichts', count(array_filter($inv, fn($i) => ($i['id'] ?? '') === $neuId)) === 1);

abschnitt('Die Rast');
$rast = ['art' => 'lang', 'regel' => 'grr', 'stufe' => 2, 'essen' => true,
         'teile' => ['Regen −1'], 'text' => 'Am Fluss', 'fuer' => ['h1'], 'antworten' => [['charId' => 'x']]];
$r = ruf('rast_setzen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'rast' => $rast]);
pruefe('ein Spieler sagt keine Rast an (403)', $r['status'] === 403, kurz($r));
$r = ruf('rast_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'rast' => $rast]);
pruefe('die Spielleitung sagt an (201)', $r['status'] === 201, kurz($r));
$rastId = (string)($r['body']['rast']['id'] ?? '');
pruefe('mitgeschickte Antworten zaehlen nicht', count((array)($r['body']['rast']['antworten'] ?? [1])) === 0);
$r = ruf('rast_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                         'rast' => ['art' => 'lang', 'fuer' => []]]);
pruefe('ohne jemanden, der rastet, nicht (400)', $r['status'] === 400, kurz($r));
$r = ruf('rast_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('der Spieler sieht die Rast', ($r['body']['rast']['stufe'] ?? 0) === 2
       && ($r['body']['rast']['regel'] ?? '') === 'grr', kurz($r));
$stand = (int)($r['body']['stand'] ?? 0);
$r = ruf('rast_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'seit' => $stand]);
pruefe('bei gleichem Stand nur die Zahl', !array_key_exists('rast', $r['body']));
$r = ruf('rast_antwort', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd', 'rast_id' => $rastId,
                          'char_id' => 'h1', 'name' => 'Fremd', 'text' => 'Untergeschoben']);
pruefe('fuer fremde Boegen antwortet niemand (403)', $r['status'] === 403, kurz($r));
$r = ruf('rast_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'rast_id' => 'alt',
                          'char_id' => 'h1', 'name' => 'Armin', 'text' => '+9 TP']);
pruefe('eine alte Rast wird abgewiesen (409)', $r['status'] === 409, kurz($r));
$r = ruf('rast_antwort', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'rast_id' => $rastId,
                          'char_id' => 'h1', 'name' => 'Armin', 'text' => '+9 TP (Ärmlich)']);
pruefe('der Besitzer uebernimmt (200)', $r['status'] === 200, kurz($r));
$r = ruf('rast_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$an = (array)($r['body']['rast']['antworten'] ?? []);
pruefe('die Spielleitung sieht, wer fertig ist', count($an) === 1 && ($an[0]['text'] ?? '') === '+9 TP (Ärmlich)', kurz($r));
$r = ruf('rast_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'rast' => null]);
pruefe('die Spielleitung beendet sie (200)', $r['status'] === 200, kurz($r));
$r = ruf('rast_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('danach ist keine mehr da', array_key_exists('rast', $r['body']) && $r['body']['rast'] === null, kurz($r));

// ════════════════════════════════════════════════════════════════
//  Der Abenteuerplaner
// ════════════════════════════════════════════════════════════════
abschnitt('Abenteuerplaner: Start und Karten');
$r = ruf('planer_start', ['code' => $code, 'token' => $tDm]);
$advPl = [];
foreach ((array)($r['body']['abenteuer'] ?? []) as $a) $advPl[$a['id']] = $a;
pruefe('planer_start nennt die Abenteuer (200)', $r['status'] === 200 && isset($advPl['strahd']), kurz($r));
pruefe('  … und dass die Spielleitung Strahd leitet', ($advPl['strahd']['leitest'] ?? null) === true);
$r = ruf('planer_start', ['code' => $code, 'token' => $tSpieler]);
$advSp = [];
foreach ((array)($r['body']['abenteuer'] ?? []) as $a) $advSp[$a['id']] = $a;
pruefe('  … der Spieler leitet es nicht', ($advSp['strahd']['leitest'] ?? null) === false, kurz($r));
$r = ruf('planer_start', ['code' => $code]);
pruefe('ohne Anmeldung gibt es nichts (403)', $r['status'] === 403, kurz($r));

$karteA = ['id' => 'k_testbarovia01', 'name' => 'Barovia', 'sichtbar' => true,
           'bild' => ['breite' => 512, 'hoehe' => 256], 'dm' => ['notiz' => 'Strahd wohnt im Norden']];
$karteB = ['id' => 'k_testgeheim01', 'name' => 'Amber-Tempel', 'sichtbar' => false];
$r = ruf('planer_karte_speichern', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'karte' => $karteA]);
pruefe('ein Spieler legt keine Karte an (403)', $r['status'] === 403, kurz($r));
$r = ruf('planer_karte_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte' => $karteA]);
pruefe('die Spielleitung legt eine Karte an (201)', $r['status'] === 201, kurz($r));
$ablageA = (string)($r['body']['karte']['ablage'] ?? '');
pruefe('  … sie bekommt eine zufaellige Ablage', preg_match('/^[0-9a-f]{32}$/', $ablageA) === 1, $ablageA);
$r = ruf('planer_karte_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                                    'karte' => array_merge($karteA, ['name' => 'Barovia (Tal)'])]);
pruefe('erneut speichern aendert sie (200)', $r['status'] === 200 && ($r['body']['karte']['name'] ?? '') === 'Barovia (Tal)', kurz($r));
pruefe('  … und die Ablage bleibt dieselbe', ($r['body']['karte']['ablage'] ?? '') === $ablageA);
$r = ruf('planer_karte_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte' => $karteB]);
pruefe('eine verborgene Karte (201)', $r['status'] === 201, kurz($r));
$r = ruf('planer_karte_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                                    'karte' => ['id' => 'k_ohne_namen', 'name' => '  ']]);
pruefe('ohne Namen geht es nicht (400)', $r['status'] === 400, kurz($r));
$r = ruf('planer_karte_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                                    'karte' => ['id' => '../boese', 'name' => 'X']]);
pruefe('eine Kennung mit Pfadzeichen wird abgewiesen (400)', $r['status'] === 400, kurz($r));

abschnitt('Abenteuerplaner: Orte und was Spieler sehen');
$ortOffen  = ['id' => 'o_testdorf01', 'karteId' => 'k_testbarovia01', 'art' => 'ort', 'sichtbar' => true,
              'name' => 'Dorf Barovia', 'dm' => ['notiz' => 'Ireena ist hier']];
$ortZu     = ['id' => 'o_testburg01', 'karteId' => 'k_testbarovia01', 'art' => 'ort', 'sichtbar' => false, 'name' => 'Ravenloft'];
$ortTempel = ['id' => 'o_testtempel1', 'karteId' => 'k_testgeheim01', 'art' => 'ort', 'sichtbar' => true, 'name' => 'Eingang'];
foreach ([$ortOffen, $ortZu, $ortTempel] as $o) {
    $r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj' => $o]);
    pruefe('Ort ' . $o['name'] . ' angelegt (201)', $r['status'] === 201, kurz($r));
}
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                                  'obj' => ['id' => 'j_testreise1', 'karteId' => 'k_testbarovia01', 'art' => 'reise', 'sichtbar' => false,
                                            'routeId' => 'r_x', 'pos' => 12.5, 'tagebuch' => [['nr' => 1]]]]);
pruefe('eine Reise ist eine erlaubte Art (201)', $r['status'] === 201, kurz($r));
ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'j_testreise1']);
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                                  'obj' => array_merge($ortOffen, ['id' => 'o_testfalsch', 'art' => 'drache'])]);
pruefe('eine unbekannte Art wird abgewiesen (400)', $r['status'] === 400, kurz($r));
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                                  'obj' => array_merge($ortOffen, ['id' => 'o_testwaise', 'karteId' => 'k_gibtsnicht'])]);
pruefe('ein Ort ohne vorhandene Karte wird abgewiesen (404)', $r['status'] === 404, kurz($r));
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'obj' => $ortOffen]);
pruefe('ein Spieler legt keinen Ort an (403)', $r['status'] === 403, kurz($r));

$r = ruf('planer_laden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('die Spielleitung laedt zwei Karten und drei Orte',
       $r['status'] === 200 && count($r['body']['karten'] ?? []) === 2 && count($r['body']['objekte'] ?? []) === 3, kurz($r));
pruefe('  … samt ihrer Notizen', (($r['body']['karten'][0]['dm']['notiz'] ?? '') !== '') || (($r['body']['karten'][1]['dm']['notiz'] ?? '') !== ''));
pruefe('  … und weiss, dass sie leitet', ($r['body']['dm'] ?? null) === true);
$standVorher = (int)($r['body']['stand'] ?? 0);
pruefe('  … der Stand zaehlt jede Aenderung', $standVorher >= 5, (string)$standVorher);

$r = ruf('planer_laden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$kSp = (array)($r['body']['karten'] ?? []);
$oSp = (array)($r['body']['objekte'] ?? []);
pruefe('der Spieler sieht nur die sichtbare Karte', count($kSp) === 1 && ($kSp[0]['id'] ?? '') === 'k_testbarovia01', json_encode(array_column($kSp, 'id')));
pruefe('  … ohne die Notiz der Spielleitung', !array_key_exists('dm', $kSp[0] ?? []));
pruefe('  … und nur den sichtbaren Ort darauf', count($oSp) === 1 && ($oSp[0]['id'] ?? '') === 'o_testdorf01', json_encode(array_column($oSp, 'id')));
pruefe('  … der sichtbare Ort auf der verborgenen Karte bleibt verborgen',
       !in_array('o_testtempel1', array_column($oSp, 'id'), true));
pruefe('  … auch dessen Notiz ist weg', !array_key_exists('dm', $oSp[0] ?? []));
$r = ruf('planer_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('planer_stand nennt denselben Stand', (int)($r['body']['stand'] ?? -1) === $standVorher, kurz($r));

abschnitt('Abenteuerplaner: Dateiablage');
$png  = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
$webp = 'RIFF' . pack('V', 26) . 'WEBPVP8L' . str_repeat("\0", 14);
$hoch = fn(string $tok, string $karte, array $dateien) => ruf('planer_dateien_hoch',
    ['code' => $code, 'token' => $tok, 'adv_id' => 'strahd', 'karte_id' => $karte, 'dateien' => $dateien]);
$r = $hoch($tSpieler, 'k_testbarovia01', [['pfad' => 'kacheln/0/0/0.png', 'daten' => base64_encode($png)]]);
pruefe('ein Spieler laedt nichts hoch (403)', $r['status'] === 403, kurz($r));
$r = $hoch($tDm, 'k_testbarovia01', [['pfad' => 'kacheln/0/0/0.png',  'daten' => base64_encode($png)],
                                     ['pfad' => 'kacheln/1/0/0.webp', 'daten' => base64_encode($webp)],
                                     ['pfad' => 'karte.json',         'daten' => base64_encode('{"stufen":2}')]]);
pruefe('die Spielleitung laedt drei Dateien hoch (201)', $r['status'] === 201 && ($r['body']['anzahl'] ?? 0) === 3, kurz($r));
foreach (['../../api.php', 'kacheln/../../x.png', '.htaccess', 'boese.php', 'bild.PNG', 'a/b.png.php', 'kacheln\\0.png'] as $pf) {
    $r = $hoch($tDm, 'k_testbarovia01', [['pfad' => $pf, 'daten' => base64_encode($png)]]);
    pruefe('abgewiesen: ' . $pf . ' (400)', $r['status'] === 400, kurz($r));
}
$r = $hoch($tDm, 'k_testbarovia01', [['pfad' => 'kacheln/0/0/1.png', 'daten' => base64_encode($png)],
                                     ['pfad' => 'getarnt.png', 'daten' => base64_encode('<?php echo 1;')]]);
pruefe('ein Bild, das keines ist, wird abgewiesen (415)', $r['status'] === 415, kurz($r));
$r = ruf('planer_dateien_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01']);
$pfade = array_column((array)($r['body']['dateien'] ?? []), 'pfad');
pruefe('  … und das ganze Buendel bleibt draussen, auch die gute Datei davor',
       !in_array('kacheln/0/0/1.png', $pfade, true), json_encode($pfade));
pruefe('die Liste nennt genau die drei Dateien',
       $pfade === ['kacheln/0/0/0.png', 'kacheln/1/0/0.webp', 'karte.json'], json_encode($pfade));
pruefe('  … mit ihrer Groesse', (int)($r['body']['bytes'] ?? 0) === strlen($png) + strlen($webp) + 12, (string)($r['body']['bytes'] ?? ''));
$dateiUrl = preg_replace('#/api\.php$#', '', $BASIS) . '/planer-dateien/' . $ablageA . '/kacheln/0/0/0.png';
$geholt = @file_get_contents($dateiUrl);
pruefe('die Kachel liegt unter ihrer Adresse', $geholt === $png, $dateiUrl);
pruefe('die Ablage hat ihre .htaccess', is_file(__DIR__ . '/../planer-dateien/.htaccess'));
$r = ruf('planer_dateien_liste', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01']);
pruefe('die Dateiliste ist Sache der Spielleitung (403)', $r['status'] === 403, kurz($r));

abschnitt('Abenteuerplaner: Handouts');
$r = ruf('member_list', ['code' => $code, 'token' => $tDm]);
$uids = [];
foreach ((array)($r['body']['mitglieder'] ?? []) as $mm) $uids[(string)$mm['name']] = (int)$mm['id'];
$idSpieler = $uids[$spieler] ?? 0;
$idZweiter = $uids[$zweiter] ?? 0;
pruefe('die Kennungen der Spieler sind bekannt', $idSpieler > 0 && $idZweiter > 0, json_encode($uids));
$hAlle = ['id' => 'h_testbrief01', 'art' => 'handout', 'karteId' => '', 'sichtbar' => true, 'titel' => 'Brief an alle',
          'ablage' => str_repeat('a', 32), 'an' => [], 'dm' => ['notiz' => 'gefaelscht']];
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj' => $hAlle]);
$ablageH = (string)($r['body']['ablage'] ?? '');
pruefe('ein Handout braucht keine Karte (201)', $r['status'] === 201, kurz($r));
pruefe('  … seinen Ordner vergibt der Server, nicht die Anwendung', preg_match('/^[0-9a-f]{32}$/', $ablageH) === 1 && $ablageH !== str_repeat('a', 32), $ablageH);
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj' => array_merge($hAlle, ['titel' => 'Brief (neu)'])]);
pruefe('  … und er bleibt beim erneuten Speichern', ($r['body']['ablage'] ?? '') === $ablageH, kurz($r));
$hEiner = ['id' => 'h_testgeheim1', 'art' => 'handout', 'karteId' => '', 'sichtbar' => true, 'titel' => 'Nur für einen',
           'an' => [$idSpieler, $idSpieler, 'x']];
ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj' => $hEiner]);
$hZu = ['id' => 'h_testzu00001', 'art' => 'handout', 'karteId' => '', 'sichtbar' => false, 'titel' => 'Noch nicht verteilt'];
ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj' => $hZu]);
$r = $hoch($tDm, '', [['pfad' => 'brief.png', 'daten' => base64_encode($png)]]);
pruefe('ohne Karte und ohne Eintrag gibt es keine Ablage (404)', $r['status'] === 404, kurz($r));
$r = ruf('planer_dateien_hoch', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'h_testbrief01',
                                 'dateien' => [['pfad' => 'brief.png', 'daten' => base64_encode($png)]]]);
pruefe('ein Bild kommt in den Ordner des Handouts (201)', $r['status'] === 201, kurz($r));
pruefe('  … und liegt dort', is_file(__DIR__ . '/../planer-dateien/' . $ablageH . '/brief.png'));
$r = ruf('planer_dateien_hoch', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'o_testdorf01',
                                 'dateien' => [['pfad' => 'x.png', 'daten' => base64_encode($png)]]]);
pruefe('ein Ort hat keinen eigenen Ordner (404)', $r['status'] === 404, kurz($r));
$r = ruf('planer_dateien_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'h_testbrief01']);
pruefe('die Dateiliste des Handouts', array_column((array)($r['body']['dateien'] ?? []), 'pfad') === ['brief.png'], kurz($r));
$handouts = fn(array $antwort) => array_column(array_filter((array)($antwort['body']['objekte'] ?? []), fn($o) => ($o['art'] ?? '') === 'handout'), 'id');
$r = ruf('planer_laden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$h1 = $handouts($r); sort($h1);
pruefe('der Spieler bekommt den Brief an alle und den an ihn, nicht den unverteilten', $h1 === ['h_testbrief01', 'h_testgeheim1'], json_encode($h1));
$brief = array_values(array_filter($r['body']['objekte'], fn($o) => $o['id'] === 'h_testbrief01'))[0] ?? [];
pruefe('  … ohne Notiz, mit dem Ordner für das Bild', !array_key_exists('dm', $brief) && ($brief['ablage'] ?? '') === $ablageH);
$geheim = array_values(array_filter($r['body']['objekte'], fn($o) => $o['id'] === 'h_testgeheim1'))[0] ?? [];
pruefe('  … die Empfänger ohne Doppel und ohne Unfug', ($geheim['an'] ?? null) === [$idSpieler], json_encode($geheim['an'] ?? null));
$r = ruf('planer_laden', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
pruefe('ein anderer Spieler bekommt nur den Brief an alle', $handouts($r) === ['h_testbrief01'], json_encode($handouts($r)));
$r = ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'h_testbrief01']);
pruefe('ein Handout wird gelöscht (200)', $r['status'] === 200, kurz($r));
pruefe('  … samt seinem Ordner', !is_dir(__DIR__ . '/../planer-dateien/' . $ablageH));
ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'h_testgeheim1']);
ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'h_testzu00001']);

abschnitt('Abenteuerplaner: Quests, Wissen, Fraktionen');
foreach ([['q_testquest01', 'quest', true], ['n_testhinweis1', 'hinweis', false], ['f_testfrakt01', 'fraktion', true]] as [$qid, $qart, $qsicht]) {
    $r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
        'obj' => ['id' => $qid, 'art' => $qart, 'karteId' => '', 'sichtbar' => $qsicht, 'titel' => 'Test ' . $qart, 'ablage' => str_repeat('b', 32), 'dm' => ['notiz' => 'x']]]);
    pruefe($qart . ' braucht keine Karte (201)', $r['status'] === 201, kurz($r));
}
$r = ruf('planer_laden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$q = array_values(array_filter((array)$r['body']['objekte'], fn($o) => $o['id'] === 'q_testquest01'))[0] ?? [];
pruefe('  … eine Quest bekommt keinen Ordner, auch wenn die Anwendung einen schickt', !array_key_exists('ablage', $q), json_encode($q));
$r = ruf('planer_laden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$ids = array_column((array)$r['body']['objekte'], 'id');
pruefe('der Spieler bekommt die sichtbare Quest und Fraktion, nicht den unbekannten Hinweis',
       in_array('q_testquest01', $ids, true) && in_array('f_testfrakt01', $ids, true) && !in_array('n_testhinweis1', $ids, true), json_encode($ids));
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
    'obj' => ['id' => 'q_testquest02', 'art' => 'quest', 'karteId' => 'k_gibtsnicht', 'sichtbar' => true]]);
pruefe('  … mit genannter, aber fehlender Karte nicht (404)', $r['status'] === 404, kurz($r));
$r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
    'obj' => ['id' => 'o_ohnekarte01', 'art' => 'ort', 'karteId' => '', 'sichtbar' => true]]);
pruefe('ein Ort braucht weiter eine Karte (404)', $r['status'] === 404, kurz($r));
foreach (['q_testquest01', 'n_testhinweis1', 'f_testfrakt01'] as $qid) ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => $qid]);

abschnitt('Abenteuerplaner: Heldengruppen');
$r = ruf('planer_helden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$hIds = array_column((array)($r['body']['helden'] ?? []), 'id');
pruefe('planer_helden nennt die Bögen des Abenteuers (200)', $r['status'] === 200 && in_array('h1', $hIds, true), kurz($r) . ' ' . json_encode($hIds));
pruefe('  … nur wenige Angaben, kein ganzer Bogen',
       array_keys(($r['body']['helden'][0] ?? [])) === ['id', 'name', 'nurDm', 'npc', 'haltung', 'stufe', 'rk', 'tp', 'tpMax'],
       json_encode(array_keys(($r['body']['helden'][0] ?? []))));
$nscZeile = null;
foreach ((array)($r['body']['helden'] ?? []) as $h) if (($h['id'] ?? '') === 'n1') $nscZeile = $h;
pruefe('  … der NSC ist als solcher gekennzeichnet, mit Haltung und Werten',
       ($nscZeile['npc'] ?? false) === true && ($nscZeile['haltung'] ?? '') === 'freundlich'
       && ($nscZeile['rk'] ?? 0) === 15 && ($nscZeile['tpMax'] ?? 0) === 30, json_encode($nscZeile, JSON_UNESCAPED_UNICODE));
$r = ruf('planer_helden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
pruefe('  … nur für die Spielleitung (403)', $r['status'] === 403, kurz($r));
ruf('planer_karte_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte' => ['id' => 'k_testgruppe01', 'name' => 'Gruppenkarte', 'sichtbar' => true]]);
$spur = [['zeit' => 10, 'x' => 1, 'y' => 1], ['zeit' => 20, 'x' => 50, 'y' => 60], ['zeit' => 30, 'x' => 90, 'y' => 99]];
foreach ([['g_testoffen001', true], ['g_testzu000001', false]] as [$gid, $offenSpur]) {
    $r = ruf('planer_obj_speichern', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
        'obj' => ['id' => $gid, 'art' => 'gruppe', 'karteId' => 'k_testgruppe01', 'sichtbar' => true, 'name' => 'Gruppe', 'helden' => ['h1'], 'spur' => $spur, 'spurFuerSpieler' => $offenSpur]]);
    pruefe('eine Heldengruppe wird gespeichert (201)', $r['status'] === 201, kurz($r));
}
$r = ruf('planer_laden', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$gr = [];
foreach ((array)$r['body']['objekte'] as $o) if (($o['art'] ?? '') === 'gruppe') $gr[$o['id']] = $o;
pruefe('der Spieler bekommt die freigegebene Spur ganz', count($gr['g_testoffen001']['spur'] ?? []) === 3);
pruefe('  … von der anderen nur den Punkt, an dem sie jetzt steht', ($gr['g_testzu000001']['spur'] ?? null) === [['zeit' => 30, 'x' => 90, 'y' => 99]], json_encode($gr['g_testzu000001']['spur'] ?? null));
$r = ruf('planer_laden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$gz = array_values(array_filter((array)$r['body']['objekte'], fn($o) => $o['id'] === 'g_testzu000001'))[0] ?? [];
pruefe('  … die Spielleitung sieht beide ganz', count($gz['spur'] ?? []) === 3);
ruf('planer_karte_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testgruppe01']);

abschnitt('Abenteuerplaner: Loeschen');
$r = ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'o_testburg01']);
pruefe('ein Ort wird geloescht (200)', $r['status'] === 200, kurz($r));
$r = ruf('planer_obj_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'obj_id' => 'o_testburg01']);
pruefe('  … ein zweites Mal ist er nicht mehr da (404)', $r['status'] === 404, kurz($r));
$hoch($tDm, 'k_testbarovia01', [['pfad' => 'b2/0/0/0.png', 'daten' => base64_encode($png)],
                                 ['pfad' => 'orte/o_testdorf01/a1.png', 'daten' => base64_encode($png)],
                                 ['pfad' => 'orte/o_testdorf01/a2.png', 'daten' => base64_encode($png)]]);
$liste = fn() => array_column((array)(ruf('planer_dateien_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01'])['body']['dateien'] ?? []), 'pfad');
$r = ruf('planer_dateien_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01', 'pfade' => ['orte/o_testdorf01/a1.png']]);
pruefe('einzelne Dateien lassen sich loeschen', $r['status'] === 200 && !in_array('orte/o_testdorf01/a1.png', $liste(), true) && in_array('orte/o_testdorf01/a2.png', $liste(), true), kurz($r));
$r = ruf('planer_dateien_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01', 'praefix' => 'b2']);
pruefe('ein altes Kartenbild als Ordner', $r['status'] === 200 && !in_array('b2/0/0/0.png', $liste(), true) && in_array('kacheln/0/0/0.png', $liste(), true), kurz($r));
$r = ruf('planer_dateien_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01', 'praefix' => 'orte/o_testdorf01']);
pruefe('die Bilder eines Orts als Ordner', $r['status'] === 200 && !in_array('orte/o_testdorf01/a2.png', $liste(), true), kurz($r));
foreach (['..', '../x', 'a/b/c', '/b2', 'B2'] as $pr) {
    $r = ruf('planer_dateien_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01', 'praefix' => $pr]);
    pruefe('abgewiesener Ordner: ' . $pr . ' (400)', $r['status'] === 400, kurz($r));
}
$r = ruf('planer_dateien_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01', 'pfade' => ['../../api.php']]);
pruefe('abgewiesene Datei beim Loeschen (400)', $r['status'] === 400, kurz($r));
pruefe('  … api.php steht noch', is_file(__DIR__ . '/../api.php'));
$r = ruf('planer_dateien_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01']);
$r2 = ruf('planer_dateien_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01']);
pruefe('planer_dateien_weg leert die Ablage', $r['status'] === 200 && ($r2['body']['dateien'] ?? null) === [], kurz($r));
$hoch($tDm, 'k_testbarovia01', [['pfad' => 'kacheln/0/0/0.png', 'daten' => base64_encode($png)]]);
$r = ruf('planer_karte_loeschen', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01']);
pruefe('ein Spieler loescht keine Karte (403)', $r['status'] === 403, kurz($r));
$r = ruf('planer_karte_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testbarovia01']);
pruefe('die Spielleitung loescht die Karte (200)', $r['status'] === 200, kurz($r));
pruefe('  … samt ihrem Ordner', !is_dir(__DIR__ . '/../planer-dateien/' . $ablageA));
$r = ruf('planer_laden', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('  … und ihren Orten', !in_array('o_testdorf01', array_column((array)($r['body']['objekte'] ?? []), 'id'), true)
       && count($r['body']['karten'] ?? []) === 1, kurz($r));
ruf('planer_karte_loeschen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'karte_id' => 'k_testgeheim01']);

abschnitt('Das Sitzungstagebuch');
// Ein winziges PNG, gueltig bis in die Signatur — der Server prueft sie.
$png = base64_encode(base64_decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='));

$r = ruf('tagebuch_sitzung', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
    'sitzung' => ['datum' => '2026-09-18', 'titel' => 'Im Keller von Barovia', 'spielzeit' => 'Tag 3, 20 Uhr']]);
pruefe('auch ein Spieler legt einen Abend an (201)', $r['status'] === 201, kurz($r));
$sitzungId = (string)($r['body']['id'] ?? '');
$ablage = (string)($r['body']['ablage'] ?? '');
pruefe('  … und bekommt Kennung und Ablage', $sitzungId !== '' && preg_match('/^[0-9a-f]{32}$/', $ablage) === 1,
       $sitzungId . ' / ' . $ablage);
$r = ruf('tagebuch_sitzung', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
    'sitzung' => ['datum' => 'gestern', 'titel' => 'Schief']]);
pruefe('ein Datum, das keines ist, wird abgewiesen (400)', $r['status'] === 400, kurz($r));

// Je Person ein Eintrag.
$r = ruf('tagebuch_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
    'sitzung_id' => $sitzungId, 'text' => 'Wir sind durch den Keller raus.', 'char_id' => 'h1', 'char_name' => 'Armin']);
pruefe('der Spieler schreibt seinen Eintrag (200)', $r['status'] === 200, kurz($r));
$r = ruf('tagebuch_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
    'sitzung_id' => $sitzungId, 'text' => 'Wir sind durch den Keller raus. Und der Wirt log.']);
pruefe('  … ein zweites Mal überschreibt ihn', $r['status'] === 200, kurz($r));
$r = ruf('tagebuch_eintrag', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
    'sitzung_id' => $sitzungId, 'text' => 'Strahd hat sie gehen lassen — vorerst.', 'nur_dm' => true]);
pruefe('die Spielleitung schreibt ihren, nur für sich (200)', $r['status'] === 200, kurz($r));

$r = ruf('tagebuch_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
$s = ($r['body']['sitzungen'] ?? [])[0] ?? [];
pruefe('die Spielleitung liest beide Einträge', count($s['eintraege'] ?? []) === 2, json_encode($s['eintraege'] ?? [], JSON_UNESCAPED_UNICODE));
pruefe('  … und wird als Spielleitung geführt', ($r['body']['dm'] ?? false) === true);
pruefe('  … der Abend trägt Titel und Spielzeit',
       ($s['titel'] ?? '') === 'Im Keller von Barovia' && ($s['spielzeit'] ?? '') === 'Tag 3, 20 Uhr', json_encode($s, JSON_UNESCAPED_UNICODE));
$r = ruf('tagebuch_liste', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$sS = ($r['body']['sitzungen'] ?? [])[0] ?? [];
$texte = array_column($sS['eintraege'] ?? [], 'text');
pruefe('der Spieler liest nur einen — der geheime bleibt beim Server',
       count($texte) === 1 && strpos($texte[0], 'Keller') !== false, json_encode($texte, JSON_UNESCAPED_UNICODE));
pruefe('  … und sein eigener ist als seiner gekennzeichnet', (($sS['eintraege'][0]['meiner']) ?? false) === true);
$r = ruf('tagebuch_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
    'sitzung_id' => $sitzungId, 'text' => 'Heimlich', 'nur_dm' => true]);
$r = ruf('tagebuch_liste', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
$fremd = array_column((($r['body']['sitzungen'] ?? [])[0]['eintraege'] ?? []), 'text');
pruefe('ein Spieler kann sich nicht verstecken — nur die Spielleitung darf das',
       in_array('Heimlich', $fremd, true), json_encode($fremd, JSON_UNESCAPED_UNICODE));

// Bilder und Videos haengen an der Sitzung. Sie gehen stueckweise hinauf
// (tagebuch_stueck, je 4 MB); eine kleine Datei ist ein einziges Stueck.
const STUECK = 4194304;
$ablagePfad = __DIR__ . '/../planer-dateien/' . $ablage;
$stueck = function (string $token, string $upload, int $nr, string $ganz, string $endung, array $mehr = [])
          use ($code, $sitzungId) {
    $groesse = strlen($ganz);
    return ruf('tagebuch_stueck', array_merge([
        'code' => $code, 'token' => $token, 'adv_id' => 'strahd', 'sitzung_id' => $sitzungId,
        'upload' => $upload, 'nr' => $nr, 'gesamt' => max(1, (int)ceil($groesse / STUECK)),
        'groesse' => $groesse, 'endung' => $endung,
        'daten' => base64_encode(substr($ganz, $nr * STUECK, STUECK)),
    ], $mehr));
};
// Eine ganze Datei, Stueck fuer Stueck; zurueck kommt die letzte Antwort.
$hinauf = function (string $token, string $ganz, string $endung, string $titel = '') use ($stueck) {
    $upload = bin2hex(random_bytes(16));
    $gesamt = max(1, (int)ceil(strlen($ganz) / STUECK));
    for ($nr = 0; $nr < $gesamt; $nr++) {
        $r = $stueck($token, $upload, $nr, $ganz, $endung, ['titel' => $titel]);
        if ($r['status'] !== 200) return $r;
    }
    return $r;
};
$pngRoh = base64_decode($png);

$r = $hinauf($tSpieler, $pngRoh, 'png', 'Der Tisch');
pruefe('ein Spieler hängt ein Bild an (201)', $r['status'] === 201, kurz($r));
$bildId = (int)($r['body']['bild']['id'] ?? 0);
$datei = (string)($r['body']['bild']['datei'] ?? '');
pruefe('  … der Name kommt vom Server, nicht vom Browser', preg_match('/^[0-9a-f]{16}\.png$/', $datei) === 1, $datei);
pruefe('  … und die Datei liegt in der Ablage', is_file($ablagePfad . '/' . $datei));
$r = $hinauf($tSpieler, 'kein Bild', 'png');
pruefe('was kein Bild ist, kommt nicht hinein (415)', $r['status'] === 415, kurz($r));
clearstatcache();
pruefe('  … und lässt keine halbe Datei zurück', !glob($ablagePfad . '/*.teil'), implode(', ', glob($ablagePfad . '/*.teil') ?: []));
$r = $hinauf($tSpieler, $pngRoh, 'exe');
pruefe('  … und eine fremde Endung erst recht nicht (415)', $r['status'] === 415, kurz($r));

// Ein Video: der kleinste MP4-Kopf, der die Kennung traegt.
$mp4 = "\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" . str_repeat("\x00", 64);
$r = $hinauf($tSpieler, $mp4, 'mp4', 'Der Wurf');
pruefe('ein Video geht hinein (201)', $r['status'] === 201, kurz($r));
$videoId = (int)($r['body']['bild']['id'] ?? 0);
$videoDatei = (string)($r['body']['bild']['datei'] ?? '');
pruefe('  … und heißt .mp4', preg_match('/^[0-9a-f]{16}\.mp4$/', $videoDatei) === 1, $videoDatei);
$r = $hinauf($tSpieler, "\x1A\x45\xDF\xA3" . str_repeat("\x00", 64), 'webm');
pruefe('WebM auch (201)', $r['status'] === 201, kurz($r));
$webmId = (int)($r['body']['bild']['id'] ?? 0);
$r = $hinauf($tSpieler, 'kein Video', 'mp4');
pruefe('was kein Video ist, bleibt draußen (415)', $r['status'] === 415, kurz($r));
$r = $hinauf($tSpieler, $mp4, 'mov');
pruefe('  … und MOV ebenso (415)', $r['status'] === 415, kurz($r));

// Die Grenzen stehen in der angesagten Groesse — der Server sagt nein,
// bevor ein Byte liegt. Ein Video darf seit dem stueckweisen Hochladen
// weit groesser sein als eine einzelne Anfrage.
$ansage = function (int $groesse, string $endung, int $gesamt, string $daten = 'x') use ($code, $tSpieler, $sitzungId) {
    return ruf('tagebuch_stueck', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
        'sitzung_id' => $sitzungId, 'upload' => bin2hex(random_bytes(16)), 'nr' => 0,
        'gesamt' => $gesamt, 'groesse' => $groesse, 'endung' => $endung, 'daten' => base64_encode($daten)]);
};
$r = $ansage(13000000, 'png', 4);
pruefe('ein Bild über 12 MB wird abgewiesen (413)', $r['status'] === 413, kurz($r));
$r = $ansage(1200000000, 'mp4', 287);
pruefe('  … ein Video über 1 GB ebenso (413)', $r['status'] === 413 && strpos($r['body']['message'] ?? '', '1 GB') !== false, kurz($r));
$r = $ansage(300000000, 'mp4', 3);
pruefe('Stücke, die nicht zur Größe passen, werden abgewiesen (400)', $r['status'] === 400, kurz($r));
$r = $ansage(300000000, 'mp4', 72, 'zu kurz');
pruefe('  … ebenso ein Stück mit falscher Länge (400)', $r['status'] === 400, kurz($r));
$r = ruf('tagebuch_stueck', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'sitzung_id' => $sitzungId,
    'upload' => '../../etc', 'nr' => 0, 'gesamt' => 1, 'groesse' => 1, 'endung' => 'png', 'daten' => 'eA==']);
pruefe('  … und eine Kennung, die ein Pfad sein will (400)', $r['status'] === 400, kurz($r));

// Mehrere Stuecke, mit allem, was unterwegs passiert: eine Antwort geht
// verloren (dasselbe Stueck kommt zweimal), eines wird uebersprungen.
$lang = $mp4 . random_bytes(2 * STUECK + 1000 - strlen($mp4));
$upl = bin2hex(random_bytes(16));
// Ein halber Upload von vorgestern liegt noch herum.
$altTeil = $ablagePfad . '/' . str_repeat('a', 32) . '.teil';
file_put_contents($altTeil, 'alt');
touch($altTeil, time() - 3 * 86400);
$r = $stueck($tSpieler, $upl, 0, $lang, 'mp4', ['titel' => 'Die Brücke']);
pruefe('das erste von drei Stücken kommt an (200)', $r['status'] === 200 && ($r['body']['nr'] ?? -1) === 0, kurz($r));
clearstatcache();
pruefe('  … und räumt halbe Uploads von vorgestern weg', !is_file($altTeil));
$r = $stueck($tSpieler, $upl, 0, $lang, 'mp4', ['titel' => 'Die Brücke']);
pruefe('  … ein zweites Mal geschickt, ist es kein Fehler (200)', $r['status'] === 200, kurz($r));
clearstatcache();
pruefe('  … und liegt trotzdem nur einmal da', filesize($ablagePfad . '/' . $upl . '.teil') === STUECK,
       (string)@filesize($ablagePfad . '/' . $upl . '.teil'));
$r = $stueck($tSpieler, $upl, 2, $lang, 'mp4', ['titel' => 'Die Brücke']);
pruefe('ein übersprungenes Stück wird bemerkt (409)', $r['status'] === 409, kurz($r));
pruefe('  … und der Server sagt, wo es weitergeht', ($r['body']['erwartet'] ?? null) === 1, kurz($r));
$r = $stueck($tSpieler, $upl, 1, $lang, 'mp4', ['titel' => 'Die Brücke']);
pruefe('  … also das zweite (200)', $r['status'] === 200, kurz($r));
$r = $stueck($tSpieler, $upl, 2, $lang, 'mp4', ['titel' => 'Die Brücke']);
pruefe('  … und das letzte legt das Video an (201)', $r['status'] === 201, kurz($r));
$langDatei = (string)($r['body']['bild']['datei'] ?? '');
$langId = (int)($r['body']['bild']['id'] ?? 0);
clearstatcache();
pruefe('  … Byte für Byte, was hinaufging', is_file($ablagePfad . '/' . $langDatei)
       && md5_file($ablagePfad . '/' . $langDatei) === md5($lang), $langDatei);
pruefe('  … und ohne Teildatei daneben', !is_file($ablagePfad . '/' . $upl . '.teil'));
$r = $stueck($tSpieler, bin2hex(random_bytes(16)), 1, $lang, 'mp4');
pruefe('wer mitten in einem fremden Upload einsteigt, fängt vorne an (409)',
       $r['status'] === 409 && ($r['body']['erwartet'] ?? null) === 0, kurz($r));
$r = ruf('tagebuch_liste', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
$das = array_values(array_filter((($r['body']['sitzungen'] ?? [])[0]['bilder'] ?? []), fn($b) => ($b['id'] ?? 0) === $langId));
pruefe('das lange Video steht mit Titel und Größe in der Liste',
       ($das[0]['titel'] ?? '') === 'Die Brücke' && (int)($das[0]['bytes'] ?? 0) === strlen($lang), json_encode($das, JSON_UNESCAPED_UNICODE));

$r = ruf('tagebuch_bild_weg', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'bild_id' => $videoId]);
pruefe('wer es hochgeladen hat, löscht es auch (200)', $r['status'] === 200, kurz($r));
clearstatcache();
pruefe('  … und die Datei ist fort', !is_file($ablagePfad . '/' . $videoDatei));
ruf('tagebuch_bild_weg', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'bild_id' => $webmId]);
ruf('tagebuch_bild_weg', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'bild_id' => $langId]);

$r = ruf('tagebuch_liste', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd']);
$bilder = (($r['body']['sitzungen'] ?? [])[0]['bilder'] ?? []);
pruefe('alle sehen das Bild', count($bilder) === 1 && ($bilder[0]['titel'] ?? '') === 'Der Tisch', json_encode($bilder, JSON_UNESCAPED_UNICODE));
pruefe('  … aber es gehört einem anderen', ($bilder[0]['meins'] ?? true) === false);
$r = ruf('tagebuch_bild_weg', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd', 'bild_id' => $bildId]);
pruefe('ein fremdes Bild löscht niemand (403)', $r['status'] === 403, kurz($r));
$r = ruf('tagebuch_bild_weg', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'bild_id' => $bildId]);
pruefe('die Spielleitung darf es (200)', $r['status'] === 200, kurz($r));
clearstatcache();   // sonst antwortet PHP aus dem Gedaechtnis des ersten Blicks
pruefe('  … und die Datei ist fort', !is_file(__DIR__ . '/../planer-dateien/' . $ablage . '/' . $datei));

// Aufraeumen: der Abend geht mit allem.
$r = ruf('tagebuch_sitzung_weg', ['code' => $code, 'token' => $tZweiter, 'adv_id' => 'strahd', 'sitzung_id' => $sitzungId]);
pruefe('einen fremden Abend löscht niemand (403)', $r['status'] === 403, kurz($r));
$r = ruf('tagebuch_sitzung_weg', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd', 'sitzung_id' => $sitzungId]);
pruefe('wer ihn angelegt hat, löscht ihn (200)', $r['status'] === 200, kurz($r));
$r = ruf('tagebuch_liste', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd']);
pruefe('  … und dann ist das Tagebuch wieder leer', count($r['body']['sitzungen'] ?? []) === 0, kurz($r));
clearstatcache();
pruefe('  … samt seiner Ablage', !is_dir(__DIR__ . '/../planer-dateien/' . $ablage));
$r = ruf('tagebuch_eintrag', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
    'sitzung_id' => $sitzungId, 'text' => 'Zu spät']);
pruefe('in einen gelöschten Abend schreibt niemand mehr (404)', $r['status'] === 404, kurz($r));

abschnitt('PDF-Anhaenge an Gegenstaenden');
$anh = function (string $upload, int $nr, string $ganz, string $name = 'Brief.pdf', array $mehr = [])
       use ($code, $tSpieler) {
    $g = strlen($ganz);
    return ruf('anhang_stueck', array_merge(['code' => $code, 'token' => $tSpieler, 'upload' => $upload,
        'nr' => $nr, 'gesamt' => max(1, (int)ceil($g / STUECK)), 'groesse' => $g, 'name' => $name,
        'daten' => base64_encode(substr($ganz, $nr * STUECK, STUECK))], $mehr));
};
$brief = "%PDF-1.4\n" . str_repeat("Lieber Strahd, ", 200) . "\n%%EOF";
$r = $anh(bin2hex(random_bytes(16)), 0, $brief);
pruefe('ein kleines PDF geht in einem Stueck hinauf (201)', $r['status'] === 201, kurz($r));
$a = $r['body']['anhang'] ?? [];
pruefe('  … und kommt als Verweis zurueck', preg_match('/^[0-9a-f]{32}$/', $a['ablage'] ?? '') === 1
       && preg_match('/^[0-9a-f]{16}\.pdf$/', $a['datei'] ?? '') === 1 && ($a['name'] ?? '') === 'Brief.pdf'
       && ($a['bytes'] ?? 0) === strlen($brief), json_encode($a));
pruefe('  … die Datei liegt in ihrem Ordner, Byte fuer Byte',
       @file_get_contents(__DIR__ . '/../planer-dateien/' . ($a['ablage'] ?? 'x') . '/' . ($a['datei'] ?? 'x')) === $brief);
$r = $anh(bin2hex(random_bytes(16)), 0, 'kein PDF, nur Text');
pruefe('was kein PDF ist, bleibt draussen (415)', $r['status'] === 415, kurz($r));
$r = $anh(bin2hex(random_bytes(16)), 0, $brief, 'Brief.txt');
pruefe('  … auch dem Namen nach (415)', $r['status'] === 415, kurz($r));
$r = ruf('anhang_stueck', ['code' => $code, 'token' => $tSpieler, 'upload' => bin2hex(random_bytes(16)),
    'nr' => 0, 'gesamt' => 13, 'groesse' => 52428801, 'name' => 'Foliant.pdf', 'daten' => base64_encode('x')]);
pruefe('ueber 50 MB wird abgewiesen (413)', $r['status'] === 413, kurz($r));
$r = ruf('anhang_stueck', ['code' => $code, 'upload' => bin2hex(random_bytes(16)), 'nr' => 0, 'gesamt' => 1,
    'groesse' => strlen($brief), 'name' => 'Brief.pdf', 'daten' => base64_encode($brief)]);
pruefe('ohne Konto kein Anhang (403)', $r['status'] === 403, kurz($r));
// Ein dickes Buch in drei Stuecken, mit allem, was unterwegs passiert.
$buch = "%PDF-1.7\n" . random_bytes(2 * STUECK + 5000);
$up = bin2hex(random_bytes(16));
pruefe('das erste von drei Stuecken (200)', $anh($up, 0, $buch, 'Buch der Schatten.pdf')['status'] === 200);
pruefe('  … zweimal geschickt, kein Fehler (200)', $anh($up, 0, $buch, 'Buch der Schatten.pdf')['status'] === 200);
$r = $anh($up, 2, $buch, 'Buch der Schatten.pdf');
pruefe('ein uebersprungenes Stueck wird bemerkt (409, weiter bei 1)',
       $r['status'] === 409 && ($r['body']['erwartet'] ?? null) === 1, kurz($r));
pruefe('  … also das zweite (200)', $anh($up, 1, $buch, 'Buch der Schatten.pdf')['status'] === 200);
$r = $anh($up, 2, $buch, 'Buch der Schatten.pdf');
pruefe('  … und das letzte legt den Anhang an (201)', $r['status'] === 201, kurz($r));
$ab = $r['body']['anhang'] ?? [];
pruefe('  … ganz', md5_file(__DIR__ . '/../planer-dateien/' . ($ab['ablage'] ?? 'x') . '/' . ($ab['datei'] ?? 'x')) === md5($buch));
$r2 = $anh($up, 2, $buch, 'Buch der Schatten.pdf');
pruefe('kommt das letzte Stueck noch einmal, steht der Anhang schon da',
       $r2['status'] === 201 && ($r2['body']['anhang']['id'] ?? 0) === ($ab['id'] ?? -1), kurz($r2));
$r = $anh(bin2hex(random_bytes(16)), 1, $buch, 'Buch der Schatten.pdf');
pruefe('wer mitten in einem unbekannten Upload einsteigt, faengt vorne an (409, 0)',
       $r['status'] === 409 && ($r['body']['erwartet'] ?? null) === 0, kurz($r));

abschnitt('Der Puls');
// Eine Anfrage fuer alle Staende. Ohne Warten antwortet sie sofort; mit
// Warten haelt sie an, solange sich nichts tut — der eingebaute Server
// hier kappt das auf eine Sekunde, sonst laege alles andere still.
$puls = function (array $bekannt, int $warten, string $tok = '') use ($code, $tSpieler) {
    $t0 = microtime(true);
    $r = ruf('puls', ['code' => $code, 'token' => $tok !== '' ? $tok : $tSpieler, 'adv_id' => 'strahd',
                      'bekannt' => (object)$bekannt, 'warten' => $warten]);
    $r['dauer'] = microtime(true) - $t0;
    return $r;
};
$r = $puls([], 0);
pruefe('der Puls antwortet (200)', $r['status'] === 200, kurz($r));
$st0 = $r['body']['staende'] ?? [];
pruefe('  … mit allen Staenden', count(array_intersect(['rev', 'vit', 'kampf', 'probe', 'beute', 'rast', 'post'],
       array_keys($st0))) === 7, json_encode($st0));
$r = $puls($st0, 1);
pruefe('nichts Neues: er wartet', $r['dauer'] >= 0.8 && ($r['body']['staende'] ?? []) == $st0,
       round($r['dauer'], 2) . ' s');
// Trefferpunkte: aendern sich nur die, bewegt sich vit und nicht rev.
$heldP = ['id' => 'pulsheld', 'name' => 'Puls', 'hp' => 10, 'maxHp' => 10, 'adventure' => 'strahd'];
ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsheld', 'char' => $heldP]);
$st1 = $puls([], 0)['body']['staende'];
$heldP['hp'] = 4;
ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsheld', 'char' => $heldP]);
$r = $puls($st1, 1);
pruefe('ein Treffer: der Puls kehrt sofort zurueck', $r['dauer'] < 0.6, round($r['dauer'], 2) . ' s');
pruefe('  … die Trefferpunkte haben sich bewegt, die Boegen nicht',
       $r['body']['staende']['vit'] !== $st1['vit'] && $r['body']['staende']['rev'] === $st1['rev'],
       json_encode([$st1, $r['body']['staende']]));
$st2 = $r['body']['staende'];
$heldP['level'] = 2;
ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsheld', 'char' => $heldP]);
pruefe('eine Stufe mehr: die Boegen bewegen sich', $puls($st2, 1)['body']['staende']['rev'] !== $st2['rev']);
$r = ruf('puls', ['code' => $code, 'adv_id' => 'strahd', 'bekannt' => (object)[], 'warten' => 0]);
pruefe('ohne Konto kein Puls (403)', $r['status'] === 403, kurz($r));

abschnitt('Laden seit einem Zeitpunkt');
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
$zeit = (int)($r['body']['zeit'] ?? 0);
pruefe('das volle Laden nennt die Uhr des Servers', $zeit > 1700000000, (string)$zeit);
$r = ruf('load', ['code' => $code, 'token' => $tDm, 'seit' => $zeit + 3600]);
pruefe('seit einer Zeit, nach der nichts kam: kein Bogen, aber alle Kennungen',
       ($r['body']['delta'] ?? false) === true && ($r['body']['chars'] ?? null) === []
       && in_array('pulsheld', $r['body']['ids'] ?? [], true), kurz($r));
pruefe('  … und die Bibliothek bleibt weg', !array_key_exists('library', $r['body']));
ruf('save_item', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsheld',
                  'item_id' => 'pi1', 'item' => ['id' => 'pi1', 'name' => 'Pulsseil']]);
$r = ruf('load', ['code' => $code, 'token' => $tDm, 'seit' => $zeit - 2]);
$ids = array_column($r['body']['chars'] ?? [], 'id');
pruefe('ein neuer Gegenstand bringt seinen Bogen mit', in_array('pulsheld', $ids, true), json_encode($ids));
$ph = array_values(array_filter($r['body']['chars'] ?? [], fn($c) => ($c['id'] ?? '') === 'pulsheld'))[0] ?? [];
pruefe('  … samt Inventar', (($ph['inventory'][0]['name'] ?? '') === 'Pulsseil'), json_encode($ph['inventory'] ?? null));
$z2 = (int)ruf('load', ['code' => $code, 'token' => $tDm])['body']['zeit'];
sleep(1);
ruf('delete_item', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsheld', 'item_id' => 'pi1']);
$r = ruf('load', ['code' => $code, 'token' => $tDm, 'seit' => $z2 + 1]);
$ph = array_values(array_filter($r['body']['chars'] ?? [], fn($c) => ($c['id'] ?? '') === 'pulsheld'))[0] ?? null;
pruefe('ein geloeschter Gegenstand bringt seinen Bogen auch mit — ohne ihn',
       $ph !== null && ($ph['inventory'] ?? null) === [], json_encode($ph));
// Verborgene Boegen bleiben verborgen, auch in der Liste der Kennungen.
ruf('save_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsnsc',
                  'char' => ['id' => 'pulsnsc', 'name' => 'Geheim', 'dmOnly' => true, 'npc' => true, 'adventure' => 'strahd']]);
$r = ruf('load', ['code' => $code, 'token' => $tSpieler, 'seit' => $zeit - 2]);
pruefe('ein NSC steht beim Spieler weder in den Boegen noch in den Kennungen',
       !in_array('pulsnsc', $r['body']['ids'] ?? [], true)
       && !in_array('pulsnsc', array_column($r['body']['chars'] ?? [], 'id'), true));
ruf('delete_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsnsc']);
ruf('delete_char', ['code' => $code, 'token' => $tDm, 'char_id' => 'pulsheld']);
$r = ruf('load', ['code' => $code, 'token' => $tDm, 'seit' => $zeit - 2]);
pruefe('ein geloeschter Bogen fehlt in den Kennungen', !in_array('pulsheld', $r['body']['ids'] ?? [], true));

abschnitt('Zwei Abenteuer, zwei Spielleitungen, ein Server');
// Das Schema steht nach der ersten Anfrage in hb_meta.
$r = ruf('me', ['token' => $tDm]);
pruefe('nach dem Aufbau antwortet der Server weiter (200)', $r['status'] === 200, kurz($r));

// Die Bibliothek: zwei Geraete aendern verschiedene Teile, keiner verliert.
ruf('save_library', ['code' => $code, 'token' => $tDm, 'library' => [
    'spell' => [['name' => 'Feuerball']],
    '_adventures' => [['id' => 'strahd', 'name' => 'Strahd'], ['id' => 'eberron', 'name' => 'Eberron']],
    '_laeden' => ['strahd' => ['name' => 'Bildrats Laden']],
]]);
$r = ruf('save_library', ['code' => $code, 'token' => $tDm, 'patch' => [
    'liste' => ['_adventures' => ['setzen' => [['id' => 'strahd', 'name' => 'Strahd', 'hpVerdeckt' => true]],
                                  'weg' => [], 'reihe' => ['strahd', 'eberron']]],
    'teil'  => ['_laeden' => ['setzen' => ['strahd' => ['name' => 'Bildrats Laden', 'offen' => true]], 'weg' => []]],
]]);
pruefe('ein Patch der Bibliothek geht durch (200)', $r['status'] === 200, kurz($r));
// Das zweite Geraet kannte Strahds Einstellung nicht und aendert Eberron.
$r = ruf('save_library', ['code' => $code, 'token' => $tDm2, 'patch' => [
    'liste' => ['_adventures' => ['setzen' => [['id' => 'eberron', 'name' => 'Eberron', 'kampfSicht' => 'ansage']],
                                  'weg' => [], 'reihe' => ['strahd', 'eberron']]],
    'teil'  => ['_laeden' => ['setzen' => ['eberron' => ['name' => 'Sharn-Basar']], 'weg' => []]],
    'setzen' => ['weapon' => [['name' => 'Langschwert']]],
]]);
$r = ruf('load', ['code' => $code, 'token' => $tDm]);
$lib = $r['body']['library'] ?? [];
$advs = array_column($lib['_adventures'] ?? [], null, 'id');
pruefe('Strahds Einstellung ueberlebt den Patch fuer Eberron',
       !empty($advs['strahd']['hpVerdeckt']) && ($advs['eberron']['kampfSicht'] ?? '') === 'ansage',
       json_encode($lib['_adventures'] ?? null));
pruefe('beide Laeden stehen da',
       !empty($lib['_laeden']['strahd']['offen']) && ($lib['_laeden']['eberron']['name'] ?? '') === 'Sharn-Basar',
       json_encode($lib['_laeden'] ?? null));
pruefe('und was keiner anfasste, bleibt', ($lib['spell'][0]['name'] ?? '') === 'Feuerball'
       && ($lib['weapon'][0]['name'] ?? '') === 'Langschwert');
$r = ruf('save_library', ['code' => $code, 'token' => $tDm, 'patch' => [
    'liste' => ['_adventures' => ['setzen' => [], 'weg' => ['eberron'], 'reihe' => ['strahd']]],
    'teil'  => ['_laeden' => ['setzen' => [], 'weg' => ['eberron']]],
]]);
$lib = ruf('load', ['code' => $code, 'token' => $tDm])['body']['library'] ?? [];
pruefe('herausnehmen geht auch', count($lib['_adventures'] ?? []) === 1 && !isset($lib['_laeden']['eberron']),
       json_encode($lib));
ruf('save_library', ['code' => $code, 'token' => $tDm, 'patch' => [
    'liste' => ['_adventures' => ['setzen' => [['id' => 'eberron', 'name' => 'Eberron']], 'weg' => [], 'reihe' => ['strahd', 'eberron']]],
]]);

// Die Chronik: jede Spielleitung schreibt nur ihr Abenteuer.
ruf('dm_save_chronik', ['code' => $code, 'token' => $tDm, 'chronik' => [
    'zeit' => ['strahd' => 100, 'eberron' => 50],
    'ereignisse' => [['id' => 'e1', 'adventure' => 'strahd'], ['id' => 'e2', 'adventure' => 'eberron']]]]);
$r = ruf('dm_save_chronik', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'chronik' => [
    'zeit' => ['strahd' => 160, 'eberron' => 0],
    'ereignisse' => [['id' => 'e1', 'adventure' => 'strahd'], ['id' => 'e3', 'adventure' => 'strahd']]]]);
pruefe('die Chronik je Abenteuer speichert (200)', $r['status'] === 200, kurz($r));
$ch = ruf('dm_load_chronik', ['code' => $code, 'token' => $tDm])['body']['chronik'] ?? [];
pruefe('die Uhr von Strahd laeuft weiter, die von Eberron bleibt stehen',
       ($ch['zeit']['strahd'] ?? 0) === 160 && ($ch['zeit']['eberron'] ?? 0) === 50, json_encode($ch['zeit'] ?? null));
$ids2 = array_column($ch['ereignisse'] ?? [], 'id');
sort($ids2);
pruefe('Eberrons Ereignis ueberlebt, Strahds neues steht da', $ids2 === ['e1', 'e2', 'e3'], json_encode($ids2));

// Ansagen: die Spielleitung nimmt eine heraus, ohne die anderen zu verlieren.
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => $kampf2]);
$a1 = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                            'char_id' => 'h1', 'ansage' => ['art' => 'frei', 'text' => 'Erste']])['body']['ansage']['id'] ?? '';
$a2 = ruf('kampf_eintrag', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd',
                            'char_id' => 'h1', 'ansage' => ['art' => 'frei', 'text' => 'Zweite']])['body']['ansage']['id'] ?? '';
// Die Spielleitung kannte nur die erste und nimmt sie heraus.
$r = ruf('kampf_urteil', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'ansage_id' => $a1, 'weg' => true]);
pruefe('eine herausnehmen geht durch (200)', $r['status'] === 200, kurz($r));
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'nur' => 'ansagen']);
$rest = array_column($r['body']['ansagen'] ?? [], 'id');
pruefe('die erste ist weg, die zweite steht noch', $rest === [$a2], json_encode($rest));
pruefe('die Spielleitung erfaehrt dazu, was beim Server laeuft',
       ($r['body']['kampf_kurz']['name'] ?? '') === ($kampf2['name'] ?? '-')
       && ($r['body']['kampf_kurz']['zahl'] ?? 0) === count($kampf2['teilnehmer']), json_encode($r['body']['kampf_kurz'] ?? null));
$r = ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd',
                          'kampf' => array_diff_key($kampf2, ['ansagen' => 1])]);
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'nur' => 'ansagen']);
pruefe('der Spiegel ohne Ansagen laesst sie stehen', array_column($r['body']['ansagen'] ?? [], 'id') === [$a2]);
// Der Kampf in Strahd beruehrt Eberron nicht.
$r = ruf('kampf_stand', ['code' => $code, 'token' => $tDm, 'adv_id' => 'eberron']);
pruefe('in Eberron laeuft davon nichts', ($r['body']['kampf'] ?? null) === null && (int)($r['body']['stand'] ?? 0) === 0,
       kurz($r));
ruf('kampf_setzen', ['code' => $code, 'token' => $tDm, 'adv_id' => 'strahd', 'kampf' => null]);

abschnitt('Bilder als Dateien');
// Ein PNG: die acht Bytes am Anfang reichen der Pruefung, der Rest macht
// die Data-URL lang genug, um als Bild zu gelten.
$pngRoh = "\x89PNG\r\n\x1a\n" . str_repeat("\0", 400);
$png    = 'data:image/png;base64,' . base64_encode($pngRoh);
$png2   = 'data:image/png;base64,' . base64_encode("\x89PNG\r\n\x1a\n" . str_repeat("\1", 400));
$pfadMuster = '#^planer-dateien/[0-9a-f]{32}/bild-[0-9a-f]{40}\.png$#';
$heldVon = function (string $id) use ($code, $tAdmin): array {
    $r = ruf('load', ['code' => $code, 'token' => $tAdmin]);
    foreach ($r['body']['chars'] ?? [] as $c) if (($c['id'] ?? '') === $id) return $c;
    return [];
};
$h1 = $heldVon('h1');
unset($h1['inventory']);
$r = ruf('save_char', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'char' => ['portrait' => $png] + $h1]);
$b = $r['body']['bilder'] ?? [];
pruefe('ein Portraet wird beim Speichern ausgelagert (200)', $r['status'] === 200 && count($b) === 1, kurz($r));
pruefe('  … die Antwort sagt, wo und was', ($b[0]['pfad'] ?? null) === ['portrait']
       && preg_match($pfadMuster, (string)($b[0]['url'] ?? '')) === 1
       && ($b[0]['laenge'] ?? 0) === strlen($png) && ($b[0]['ende'] ?? '') === substr($png, -32), json_encode($b));
$datei = __DIR__ . '/../' . ($b[0]['url'] ?? 'gibtsnicht');
pruefe('  … die Datei liegt in der Ablage, Byte fuer Byte', is_file($datei) && file_get_contents($datei) === $pngRoh);
pruefe('  … und im Bogen steht nur noch der Pfad', ($heldVon('h1')['portrait'] ?? '') === ($b[0]['url'] ?? '-'));
$r = ruf('save_char', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'char' => ['portrait' => $png] + $h1]);
pruefe('dasselbe Bild noch einmal: dieselbe Datei', ($r['body']['bilder'][0]['url'] ?? '') === ($b[0]['url'] ?? '-'));

$r = ruf('save_item', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'item_id' => 'bildstueck',
                       'item' => ['id' => 'bildstueck', 'name' => 'Amulett', 'imageData' => $png2]]);
pruefe('ein Gegenstandsbild ebenso', ($r['body']['bilder'][0]['pfad'] ?? null) === ['imageData']
       && preg_match($pfadMuster, (string)($r['body']['bilder'][0]['url'] ?? '')) === 1, kurz($r));

$r = ruf('save_library', ['code' => $code, 'token' => $tAdmin, 'patch' => [
    'setzen' => ['item' => [['name' => 'Krone'], ['name' => 'Spiegel', 'imageData' => $png2]]]]]);
pruefe('ein Bild in der Bibliothek ebenso, mit Pfad in der Bibliothek',
       ($r['body']['bilder'][0]['pfad'] ?? null) === ['item', 1, 'imageData'], kurz($r));

$svg = 'data:image/svg+xml;base64,' . base64_encode(str_repeat('<svg/>', 60));
$r = ruf('save_item', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'item_id' => 'svgstueck',
                       'item' => ['id' => 'svgstueck', 'name' => 'Karte', 'imageData' => $svg]]);
pruefe('ein SVG bleibt, wie es ist (keine Datei, die Skript tragen kann)', ($r['body']['bilder'] ?? null) === [], kurz($r));
ruf('delete_item', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'item_id' => 'svgstueck']);

// Was vor dem Umbau gespeichert war, zieht beim Laden einmal um.
require_once __DIR__ . '/config.dev.php';
if (substr(DB_NAME, -4) === '_dev') {
    $db = new PDO('mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS,
                  [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $alt = json_encode(['portrait' => $png2] + $h1, JSON_UNESCAPED_UNICODE);
    $db->prepare("UPDATE hb_chars SET char_json=? WHERE session_code=? AND char_id='h1'")->execute([$alt, $code]);
    $p = $heldVon('h1')['portrait'] ?? '';
    pruefe('ein Bild von frueher kommt beim Laden schon als Pfad', preg_match($pfadMuster, $p) === 1, substr($p, 0, 40));
    $st = $db->prepare("SELECT char_json FROM hb_chars WHERE session_code=? AND char_id='h1'");
    $st->execute([$code]);
    pruefe('  … und steht so auch in der Datenbank', strpos((string)$st->fetchColumn(), 'data:image/') === false);
    $st = $db->prepare("SELECT COUNT(*) FROM hb_meta WHERE schluessel='schema'");
    $st->execute();
    pruefe('der Stand des Schemas steht in hb_meta', (int)$st->fetchColumn() === 1);

    abschnitt('Alte Bilddateien aufraeumen');
    $png3 = 'data:image/png;base64,' . base64_encode("\x89PNG\r\n\x1a\n" . str_repeat("\3", 400));
    $r = ruf('save_item', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'item_id' => 'waise',
                           'item' => ['id' => 'waise', 'name' => 'Zerbrochener Spiegel', 'imageData' => $png3]]);
    $waisePfad = __DIR__ . '/../' . ($r['body']['bilder'][0]['url'] ?? 'gibtsnicht');
    $waiseName = basename($waisePfad);
    // Das Bild wird ersetzt — die Datei bleibt liegen und ist verwaist.
    ruf('save_item', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'item_id' => 'waise',
                      'item' => ['id' => 'waise', 'name' => 'Zerbrochener Spiegel', 'imageData' => '']]);
    $portraitPfad = __DIR__ . '/../' . ($heldVon('h1')['portrait'] ?? 'gibtsnicht');
    // Eine Datei aus derselben Sekunde gilt als gerade benutzt — der Lauf
    // schuetzt sie. Die Waise ist hier also ein paar Minuten alt.
    @touch($waisePfad, time() - 300);

    $r = ruf('bilder_aufraeumen', ['code' => $code, 'token' => $tSpieler]);
    pruefe('nur die Verwaltung raeumt auf (403)', $r['status'] === 403, kurz($r));
    $r = ruf('bilder_aufraeumen', ['code' => $code, 'token' => $tAdmin]);
    $s = $r['body']['bilder'] ?? [];
    pruefe('Pruefen zaehlt die Dateien und findet die Waise (200)',
           $r['status'] === 200 && ($s['waisen'] ?? 0) >= 1 && ($s['in_gebrauch'] ?? 0) >= 1
           && ($s['geloescht'] ?? -1) === 0, json_encode($s));
    pruefe('  … und loescht dabei nichts', is_file($waisePfad));
    $r = ruf('bilder_aufraeumen', ['code' => $code, 'token' => $tAdmin, 'loeschen' => true]);
    pruefe('eine frische Waise bleibt eine Woche stehen',
           is_file($waisePfad) && ($r['body']['bilder']['geloescht'] ?? -1) === 0, json_encode($r['body']['bilder'] ?? null));
    pruefe('  … und die Antwort sagt, wann sie frei wird', (int)($r['body']['bilder']['naechste'] ?? 0) > time());

    // Eine Woche spaeter.
    $st = $db->prepare("SELECT wert FROM hb_meta WHERE schluessel=?");
    $st->execute(['bilder_waisen:' . $code]);
    $waisen = json_decode((string)$st->fetchColumn(), true) ?: [];
    pruefe('die Waise steht in der Liste', isset($waisen[$waiseName]), json_encode($waisen));
    foreach ($waisen as $n => $seit) $waisen[$n] = time() - 8 * 86400;
    $db->prepare("UPDATE hb_meta SET wert=? WHERE schluessel=?")->execute([json_encode($waisen), 'bilder_waisen:' . $code]);
    $r = ruf('bilder_aufraeumen', ['code' => $code, 'token' => $tAdmin, 'loeschen' => true]);
    clearstatcache();
    pruefe('nach einer Woche ist sie weg', !is_file($waisePfad) && ($r['body']['bilder']['geloescht'] ?? 0) >= 1,
           json_encode($r['body']['bilder'] ?? null));
    pruefe('  … das Portraet, das noch in Gebrauch ist, nicht', is_file($portraitPfad));
    $r = ruf('save_item', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'item_id' => 'waise',
                           'item' => ['id' => 'waise', 'name' => 'Zerbrochener Spiegel', 'imageData' => $png3]]);
    clearstatcache();
    pruefe('wird dasselbe Bild wieder benutzt, ist die Datei wieder da', is_file($waisePfad));
}

abschnitt('Die Bibliothek zeilenweise');
if (isset($db)) {
    $zeilen = function (?string $art = null) use ($db, $code): int {
        $st = $db->prepare("SELECT COUNT(*) FROM hb_lib WHERE session_code=?" . ($art !== null ? " AND art=?" : ''));
        $st->execute($art !== null ? [$code, $art] : [$code]);
        return (int)$st->fetchColumn();
    };
    $lib = ruf('load', ['code' => $code, 'token' => $tAdmin])['body']['library'] ?? [];
    pruefe('jeder Gegenstand ist eine Zeile', $zeilen('item') === count($lib['item'] ?? []) && $zeilen('item') > 0,
           $zeilen('item') . ' / ' . count($lib['item'] ?? []));
    pruefe('die Abenteuer stehen als eine Zeile', $zeilen('_') >= 1);

    // Ein anderes Geraet holt nur, was sich bewegt hat. Vorher eine
    // Sekunde Ruhe: die Zeit ist sekundengenau, und was eben noch
    // geschrieben wurde, gehoert sonst mit dazu.
    sleep(1);
    $zeitVor = (int)(ruf('load', ['code' => $code, 'token' => $tAdmin])['body']['zeit'] ?? 0);
    sleep(1);
    ruf('save_library', ['code' => $code, 'token' => $tAdmin, 'patch' => [
        'setzen' => ['talent' => [['name' => 'Wachsam'], ['name' => 'Zäh']]]]]);
    $r = ruf('load', ['code' => $code, 'token' => $tAdmin, 'seit' => $zeitVor]);
    $teile = $r['body']['bib_teile'] ?? [];
    pruefe('beim Laden seit: nur der geaenderte Teil', array_keys($teile) === ['talent']
           && count($teile['talent']) === 2 && !isset($r['body']['library']), json_encode(array_keys($teile)));
    $zeitVor = (int)($r['body']['zeit'] ?? 0);
    sleep(1);
    ruf('save_library', ['code' => $code, 'token' => $tAdmin, 'patch' => ['weg' => ['talent']]]);
    $teile = ruf('load', ['code' => $code, 'token' => $tAdmin, 'seit' => $zeitVor])['body']['bib_teile'] ?? [];
    pruefe('ein geloeschter Teil kommt als null', array_key_exists('talent', $teile) && $teile['talent'] === null,
           json_encode($teile));
    $r = ruf('load', ['code' => $code, 'token' => $tAdmin, 'seit' => time() + 5]);
    pruefe('ohne Aenderung kommt keine Bibliothek mit', !isset($r['body']['bib_teile']) && !isset($r['body']['library']));

    // Nur die geaenderte Zeile wird geschrieben.
    $st = $db->prepare("SELECT k, hash FROM hb_lib WHERE session_code=? AND art='item' ORDER BY pos");
    $st->execute([$code]);
    $vorher = $st->fetchAll(PDO::FETCH_KEY_PAIR);
    $lib = ruf('load', ['code' => $code, 'token' => $tAdmin])['body']['library'] ?? [];
    $items = $lib['item'];
    $items[0]['description'] = 'Geändert';
    ruf('save_library', ['code' => $code, 'token' => $tAdmin, 'patch' => ['setzen' => ['item' => $items]]]);
    $st->execute([$code]);
    $nachher = $st->fetchAll(PDO::FETCH_KEY_PAIR);
    $anders = array_keys(array_filter($nachher, fn($h, $k) => ($vorher[$k] ?? '') !== $h, ARRAY_FILTER_USE_BOTH));
    pruefe('ein geaenderter Eintrag aendert eine Zeile', $anders === [$items[0]['name']], json_encode($anders));

    // Zwei Eintraege mit demselben Namen gehen nicht verloren.
    ruf('save_library', ['code' => $code, 'token' => $tAdmin, 'patch' => [
        'setzen' => ['wildshape' => [['name' => 'Wolf', 'cr' => '1/4'], ['name' => 'Wolf', 'cr' => '1'], ['name' => 'Bär']]]]]);
    $lib = ruf('load', ['code' => $code, 'token' => $tAdmin])['body']['library'] ?? [];
    pruefe('ein doppelter Name bleibt doppelt, in der Reihenfolge',
           array_map(fn($e) => ($e['name'] ?? '') . ':' . ($e['cr'] ?? '-'), $lib['wildshape'] ?? []) === ['Wolf:1/4', 'Wolf:1', 'Bär:-']
           && $zeilen('wildshape') === 3,
           json_encode($lib['wildshape'] ?? null));
    ruf('save_library', ['code' => $code, 'token' => $tAdmin, 'patch' => [
        'setzen' => ['wildshape' => [['name' => 'Bär'], ['name' => 'Wolf', 'cr' => '1/4']]]]]);
    $lib = ruf('load', ['code' => $code, 'token' => $tAdmin])['body']['library'] ?? [];
    pruefe('umsortiert und gekuerzt steht es so da', array_column($lib['wildshape'] ?? [], 'name') === ['Bär', 'Wolf']
           && $zeilen('wildshape') === 2, json_encode($lib['wildshape'] ?? null));

    // Der Umzug: eine Gruppe, deren Bibliothek noch als ein Stueck dasteht.
    $altLib = ['spell' => [['name' => 'Magisches Geschoss', 'level' => 1], ['name' => 'Säure', 'level' => 0],
                           ['name' => 'Saure', 'level' => 0]],
               'item' => [['name' => 'Spiegel', 'imageData' => $png2]],
               '_adventures' => [['id' => 'strahd', 'name' => 'Strahd']], '_laeden' => ['strahd' => ['name' => 'L']]];
    $db->prepare("DELETE FROM hb_lib WHERE session_code=?")->execute([$code]);
    $db->prepare("DELETE FROM hb_meta WHERE schluessel=?")->execute(['bib_zeilen:' . $code]);
    $db->prepare("UPDATE hb_sessions SET library_json=? WHERE code=?")
       ->execute([json_encode($altLib, JSON_UNESCAPED_UNICODE), $code]);
    $lib = ruf('load', ['code' => $code, 'token' => $tAdmin])['body']['library'] ?? [];
    pruefe('beim ersten Laden zieht die Bibliothek in die Zeilen', $zeilen() === 6, (string)$zeilen());
    pruefe('  … und kommt heraus, wie sie war',
           array_column($lib['spell'] ?? [], 'name') === ['Magisches Geschoss', 'Säure', 'Saure']
           && ($lib['_laeden']['strahd']['name'] ?? '') === 'L' && ($lib['_adventures'][0]['id'] ?? '') === 'strahd',
           json_encode($lib));
    pruefe('  … das Bild darin zieht gleich mit um',
           preg_match($pfadMuster, (string)($lib['item'][0]['imageData'] ?? '')) === 1);
    $r = ruf('kampf_stand', ['code' => $code, 'token' => $tSpieler, 'adv_id' => 'strahd']);
    pruefe('die Abenteuer-Einstellungen liest der Kampf aus der Zeile (200)', $r['status'] === 200, kurz($r));
}

abschnitt('Abmelden und Abwehr');
$r = ruf('logout', ['token' => $tZweiter]);
pruefe('logout antwortet (200)', $r['status'] === 200, kurz($r));
$r = ruf('me', ['token' => $tZweiter]);
pruefe('danach gilt die Kennung nicht mehr (401)', $r['status'] === 401, kurz($r));
$r = ruf('gibtsnicht', ['code' => $code, 'token' => $tAdmin]);
pruefe('unbekannte Aktion wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('save_char', ['code' => $code, 'token' => $tAdmin, 'char_id' => 'h1', 'char' => 'kein Objekt']);
pruefe('ein Charakter im falschen Format wird abgelehnt (400)', $r['status'] === 400, kurz($r));
$r = ruf('load', ['code' => 'GIBTSNICHT', 'token' => $tAdmin]);
pruefe('eine unbekannte Gruppe wird gemeldet (404)', $r['status'] === 404, kurz($r));
$r = ruf('load', ['code' => $code, 'token' => str_repeat('b', 64)]);
pruefe('eine erfundene Kennung wird abgelehnt (401)', $r['status'] === 401, kurz($r));

echo "\n" . str_repeat('=', 52) . "\n";
echo $rot === 0 ? "Alle $gruen Pruefungen bestanden.\n" : "$gruen bestanden, $rot fehlgeschlagen.\n";
exit($rot === 0 ? 0 : 1);
