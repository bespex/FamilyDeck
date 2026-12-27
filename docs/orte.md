# Orte, Regionen und Wanderungen

Stand 2026-12-11. Konzept vom Nutzer freigegeben (D19). Gilt vor
der Ortsauflösung mit Diensten (E5, `docs/online-dienste.md`) und bereitet sie vor. Quellen der
Verzeichnisse: Abschnitt 9; Original und kuratiert: Abschnitt 10.

## 1. Befund

Heute leitet `src/data.ts` die Region aus der **Stelle** im Ortstext ab (vorletzter Teil, bei zwei
Teilen der zweite) und zählt eine Wanderung, sobald zwei aufeinanderfolgende Ereignisse einer Person
verschiedene **Ortstexte** haben. Beides geht davon aus, dass ein Ort immer gleich und immer mit
denselben Ebenen geschrieben ist. Die Beispieldateien zeigen anderes (nur Struktur, gezählt am
2026-12-11):

| Befund | Ancestry-Exporte | RootsMagic-Export |
|---|---|---|
| verschiedene Ortstexte | rund 580 | 350 |
| Teile je Ortstext | 1 bis 7, am häufigsten 4, ein Drittel hat 1 bis 3 | 1 bis 7, am häufigsten 4, fast die Hälfte hat 1 bis 3 |
| Ortsnamen (erster Teil) in mehr als einer Schreibweise | rund 1 von 4 | rund 1 von 4 |
| Ortsnamen, die nach heutiger Regel mehr als eine Region bekommen | rund 1 von 5 | rund 1 von 5 |
| zweiteilige Ortstexte, deren „Region“ der Staat ist | 2 von 3 | 4 von 10 |
| Regionsnamen, die anderswo eine Ebene tiefer stehen | 1 von 4 | 1 von 5 |
| Ortstexte mit leeren Teilen | 10 | 3 |
| Ebenen im Kopf erklärt (`PLAC`/`FORM`) | nein | nein |

Folgen:

- **Ebenen vermischt:** „Ort, Landkreis, Land, Staat“ liefert das Bundesland, „Ort, Landschaft, Staat“
  die Landschaft, „Ort, Staat“ den Staat. Dieselbe Familie erscheint so nacheinander in einem Land und
  in einer Landschaft darin, und die Statistik meldet eine Wanderung vom Land in die Landschaft.
- **Falsche Wanderungen zwischen Schreibweisen:** Derselbe Ort einmal mit, einmal ohne Landkreis sind
  zwei Ortstexte und damit eine Station mehr.
- **Regionenliste ohne Ordnung:** Staaten, Länder, historische Staaten und Landschaften stehen
  nebeneinander und zählen gegeneinander.

Die Dateien erklären ihre Ebenen nicht. Wer die Ebene eines Teils kennen will, muss den Namen kennen;
die Stelle allein reicht nicht.

## 2. Grundsatz

**Ein Ort ist ein Ort, nicht sein Text.** FamilyDeck macht in drei Schritten aus Ortstexten Orte:

1. **Zerlegen:** jeden Teil einer Ebene zuordnen, nach dem Namen, nicht nach der Stelle.
2. **Zusammenführen:** Schreibweisen desselben Ortes zu einer Ortsidentität verbinden.
3. **Region zuweisen:** je Ortsidentität eine Region auf einer festen Ebene, aus der vollständigsten
   Schreibweise.

Wanderungen und Regionen rechnen danach nur noch mit Ortsidentitäten. Die Ortstexte bleiben unverändert
im Import (`imp_place`, D2) und sind in den Details sichtbar (P7).

## 3. Zerlegen: Ebenen erkennen

| Ebene | Beispiele (allgemein, nicht aus den Beispieldateien) |
|---|---|
| Staat | Deutschland, Germany, Niederlande, USA |
| Land | heutige Länder und Provinzen; historische Staaten und Provinzen (Preußen, Hannover, Westfalen, Schlesien) |
| Gegend | Landkreis, Kreis, Amt, Landschaft (Ostfriesland, Münsterland, Emsland) |
| Ort | Stadt, Gemeinde, Dorf, Kirchspiel |
| Ortsteil | Ortsteil, Hof, Straße |

- Grundlage ist ein **mitgeliefertes Verzeichnis** (Datei im Kern, ohne Netz): Staaten mit deutschen und
  englischen Namen, deutsche Länder heute, historische Staaten und Provinzen ab 1800, verbreitete
  Landschaften, jeweils mit Ebene und dem Land, in dem sie liegen. Mit E5 kommen GeoNames und GOV dazu.
- Erkannt wird von rechts: Steht ein bekannter Staat am Ende, ist der Teil davor ein Land, wenn das
  Verzeichnis ihn als Land kennt, sonst eine Gegend, wenn es ihn als Gegend kennt. Der erste Teil ist der
  Ort. Was dazwischen unbekannt bleibt, behält die Ebene „unbekannt“ und wird nicht geraten (P6).
- Leere Teile (`Ort, , Land, Staat`) zählen nicht als Ebene.
- Zusätze wie „Kreis“, „Landkreis“, „Amt“, „Kirchspiel“ im Teil machen ihn zur Gegend bzw. zum Ort, auch
  wenn der Name unbekannt ist; „Hof“, „Ortsteil“, „OT“ machen ihn zum Ortsteil, der Teil rechts davon ist
  dann der Ort.

**Umgesetzt (T37)** in `crates/familydeck-core/src/places/mod.rs`, Verzeichnis `crates/familydeck-core/data/place-levels.tsv`
(rund 3 500 Einträge mit Ebene, Lebensdauer und Zugehörigkeit, erzeugt von `tools/place-levels.mjs`):

- Ein Name kann mehrere Ebenen haben („Westfalen“: Landschaft und, als Kurzname der Provinz, Land;
  historische Staaten: Staat oder, neben einem heutigen Staat, Land). Von rechts nimmt jeder Teil die
  höchste seiner Ebenen, die unter der seines rechten Nachbarn liegt.
- Verglichen wird ohne Groß- und Kleinschreibung, mit ausgeschriebenen Umlauten und ohne Akzente
  („Preussen“ = „Preußen“); was in Klammern steht, zählt nicht.
- Kürzel („USA“, „DDR“, US-Staaten als „IA“) gelten ganz rechts, weiter links nur, wenn sie in dem Teil
  rechts von ihnen liegen („NDS, D“). Gängige deutsche Kürzel, die Wikidata nicht kennt („D“, „NDS“, „LK“),
  ergänzt das Erzeugungsskript.
- Staaten und Länder werden auch **ungefähr** gefunden: mit ein bis zwei Tippfehlern oder als erstes
  Wort eines längeren Teils („Deutschland BRD“). Solche Teile sind markiert (`approx`), damit Prüfen sie
  zeigt. Staatsnamen stehen zusätzlich auf Französisch, Niederländisch, Italienisch, Spanisch, Latein,
  Dänisch und Schwedisch im Verzeichnis.
- Der erste Teil ist der Ort. Kennt das Verzeichnis seinen Namen als Gegend oder Land, steht das als
  `could_be` daneben („Ostfriesland, Deutschland“); ob der Text überhaupt einen Ort nennt, entscheidet das
  Zusammenführen (T38).
- Auf den Beispieldateien bleiben 8 bis 13 % der Teile unbekannt, fast alle zwischen Ort und Gegend
  (Gemeinden, Kirchspiele). Die ordnet erst GeoNames ein (T41); bis dahin wird nichts geraten.

## 4. Zusammenführen: eine Identität je Ort

- Zwei Ortstexte sind **derselbe Ort**, wenn ihr Ort-Teil gleich ist (Groß- und Kleinschreibung,
  Leerzeichen, „St.“/„Sankt“ angeglichen) und sich ihre erkannten Ebenen nicht widersprechen: Eine
  Schreibweise darf Ebenen weglassen, aber keine andere nennen. „Ort, Staat“ und „Ort, Kreis, Land,
  Staat“ werden eins; „Ort, Land A, Staat“ und „Ort, Land B, Staat“ bleiben zwei Orte.
- Passt eine kurze Schreibweise zu **mehreren** vollständigen (gleicher Ortsname in zwei Ländern), wird
  nicht zusammengeführt; der Fall steht in „Prüfen“ mit den Kandidaten, vorgeschlagen nach den übrigen
  Orten derselben Person.

**Umgesetzt (T38)** in `crates/familydeck-core/src/places/curate.rs` (Regeln) und `geo.rs` (Tabellen):

- **Widerspruch** heißt: zwei verschiedene Einträge des Verzeichnisses auf derselben Ebene, die nicht
  beide stimmen können. Kein Widerspruch sind ein Eintrag im anderen, eine Landschaft neben einem Kreis
  (zwei Ordnungen), und Einträge, die nie gleichzeitig bestanden (Provinz Hannover, dann Niedersachsen).
  Eine Landschaft und ein Kreis widersprechen sich doch, wenn sie in verschiedenen Provinzen liegen
  oder der Kreis weit von ihr liegt. Wie weit eine Landschaft reicht, weiß das Verzeichnis nicht (nur
  ihre Provinz); das sagt die Datei: die Kreise, die ihre Texte zusammen mit der Landschaft nennen
  („Dorf, Wittmund, Ostfriesland“). Ein Kreis, dessen Mitte mehr als 80 km von all diesen liegt, ist
  draußen; „Dorf, Ostfriesland“ und „Dorf, Hildesheim“ sind dann zwei Orte (`scapes_apart` in
  `places/geo.rs`). Nennt kein Text die Landschaft mit einem Kreis, bleibt es beim Grundsatz.
- **Staaten** widersprechen sich nur außerhalb einer gemeinsamen Staatenfolge, unabhängig von den Jahren,
  weil Grenzen wanderten: Preußen, Deutsches Reich und Deutschland sind eine Folge, Preußen und Polen
  wegen der Ostgebiete auch, Preußen und Österreich nicht. Die Folgen stehen als kleine Liste in
  `places/mod.rs` (`SUCCESSIONS`); ein historischer Staat zählt mit dem Staat, in dem er lag.
- **Verschoben** ist ein Teil, der eine Ebene tiefer steht als alles, was das Verzeichnis unter dem Namen
  kennt („Ort, Hannover, Preußen“: die Provinz an der Stelle des Kreises). Er sagt über seine Ebene nichts
  Sicheres und widerspricht nichts.
- Die vollständigste Schreibweise gründet den Ort, kürzere schließen sich an. Passt eine zu mehreren
  Orten, bleibt sie ein eigener Ort und steht mit den Kandidaten in „Prüfen › Orte prüfen“; der
  Vorschlag nach den übrigen Orten der Person und das Entscheiden kommen mit T39.
- Auf den Beispieldateien werden aus 334 und 580 Ortstexten 224 und 349 Orte; bis zu 19 Schreibweisen
  sind ein Ort, mehrfach bleiben nur Namen verschiedener Orte (zwei Kreise, zwei US-Staaten).
- Jeder Ortstext behält seine eigene Identität (Original). Die Zusammenführung ist eine eigene,
  jederzeit neu berechenbare Zuordnung „Ortstext → kuratierter Ort“ (Abschnitt 10), keine Verschmelzung
  von Identitäten. Der Nutzer kann sie in „Prüfen“ trennen oder selbst Orte zusammenlegen
  (`usr_place`, bleibt beim Re-Import und bei jeder Neuberechnung).
- Ortstexte, die **nur eine Region** nennen („Landschaft, Staat“), sind keine Orte, sondern unscharfe
  Angaben: Sie bekommen eine Region, aber keinen Kreis auf der Karte und keine eigene Station.

## 5. Region und Wanderungen

**Region** ist je Ortsidentität eine feste Ebene, genommen aus der vollständigsten Schreibweise (die
mit den meisten erkannten Ebenen). Für die **Gegend** gilt eine Reihenfolge (D50), weil eine Datei
denselben Ort mal mit dem Kreis, mal mit der Landschaft schreibt:

1. der Landkreis, in dem der Ort laut Verzeichnis liegt, wenn seine Lage sicher und seine eigene ist (nicht
   die des Nachbarn oder des Kreises, für den er steht). Eine genannte Landschaft bleibt, wenn das
   Verzeichnis den Kreis nicht in ihrer Provinz kennt: Dann ist die Lage fraglich, nicht der Text
   (`own_district` in `places/geo.rs`);
2. sonst ein genannter Kreis, den das Verzeichnis kennt, dann ein unbekannter;
3. zuletzt die Landschaft (`curate.rs`).

Unter Gleichen entscheidet der Text, nicht die beim Import ausgeloste Identität: Zwei Importe derselben
Datei ergeben dieselben Regionen. Die Ansichten fragen nach der Region **auf einer Ebene**:

- **Provinz** (im Code `land`, D38; früher „Land“) und **Gegend** sind wählbar, in der Statistik, im Vergleich, in der Auswahl (Chip „Region“
  mit Ebene) und auf der Karte. Vorgabe: Gegend (Abschnitt 7).
- Ein Ort ohne Angabe auf der gewählten Ebene zählt als „ohne {Ebene}“, sichtbar und anklickbar, nie
  als die nächsthöhere Ebene.

**Wanderung** heißt weiter „belegte Stationen“ (P6) und wird so gezählt:

1. Stationen sind die datierten Ereignisse einer Person mit Ortsidentität, in der Reihenfolge des Lebens.
2. Eine neue Station entsteht nur, wenn die **Ortsidentität** wechselt. Eine andere Schreibweise
   desselben Ortes ist keine Bewegung.
3. Unscharfe Angaben (nur Region) beenden oder beginnen keine Wanderung, wenn sie den Ort davor oder
   danach **enthalten**; sie zählen nur, wenn sie ihm widersprechen.
4. Wanderungen **zwischen Regionen** zählen nur, wenn beide Regionen auf der gewählten Ebene bekannt und
   verschieden sind. „Land → Gegend in diesem Land“ kann so nicht mehr entstehen.
5. Mit Koordinaten (E5) kommt ein Abstand dazu: Wechsel unter etwa 10 km heißen „Umzug in der Nähe“ und
   lassen sich ausblenden.

**Lebensmittelpunkt** (D44) ist, wo eine Person als Erwachsene lebte, nach Stärke der Hinweise: die
Geburtsorte der eigenen Kinder, sonst die Wohnorte, sonst Tod, Begräbnis oder Einäscherung, sonst die
Heirat. Je Stufe gilt der Ort, den die meisten Hinweise nennen (bei Gleichstand der frühere); Orte, die nur
eine Region sind, zählen nur, wenn es nichts Schärferes gibt. Die **Herkunft** ist der Geburtsort, sonst der
Taufort. Umgesetzt in `src/centre.ts`.

**Umzug** (D36, seit D44 nach Generationen) ist, was Karte, Übersicht, Verlauf und der Filter „Umzug“
zählen: vom Lebensmittelpunkt der Eltern (des Vaters, sonst der Mutter) zum eigenen; ohne Eltern in der
Datei von der eigenen Herkunft. Die Bögen zeigen so, wohin sich eine Familie über die Generationen
verlagert hat, nicht, wo eine Person einmal war. Eine Heirat verortet eine Person, die sonst nichts hat,
macht aber für sich allein **keinen Umzug**: Ein Lebensmittelpunkt allein aus der Heirat beginnt und endet
keinen. Heiratet ein Mann im Dorf der Frau und kommen die Kinder in seinem zur Welt, ist das für ihn kein
Umzug; für sie einer vom Ort ihrer Eltern in seinen. Liegen Anfang und Ende in verschiedenen Regionen der
gewählten Ebene, ist es ein Umzug von der einen in die andere; je Paar von Regionen gilt die mittlere
Entfernung. Auf der Ebene „Raum“ ist ein Umzug unter dem Radius eines Raums keiner (Nachbarn über eine
Raumgrenze). Die Arten der Umzüge und wie die Übersicht den prägnantesten wählt, stehen in
`docs/raeume.md` Abschnitt 6a (D40). Umgesetzt in `src/moves.ts`. Die Stationen und Wechsel oben bleiben
für die Karte (Darstellung „Stationen eines Lebens“, `Data.TRIPS`) und die Prüfregeln.

Gemessen an einer echten Datei mit rund 1.400 Personen: 976 Bögen von Station zu Station, 566 nach
Generationen; bei 375 Personen berührte ein Stationsbogen den Ort einer Heirat.

**Umgesetzt (T39)** in `src/data.ts` (`regionAt`, `stations`) und `src/select.ts` (`regionPath`):

- Ein Schalter **Gegend | Land** gilt für alle Ansichten zugleich (Kopf von Statistik und Vergleich; die
  Karte bekommt ihn mit T46), für die Sitzung, Vorgabe Gegend (bis T41 vorläufig Land, weil die meisten
  Ortsangaben keinen Kreis nennen; seitdem ergänzt der GeoNames-Auszug ihn).
- Eine Regions-Bedingung in der Auswahl behält ihre Ebene („Gegend: Ostfriesland“), auch wenn die
  Ansichten umschalten; gespeicherte Gruppen bedeuten später dasselbe.
- „ohne Gegend“ bzw. „ohne Land“ ist ein eigener Wert in der Auswahl; Wanderungen und das Band der
  Regionen lassen ihn aus.
- In „Prüfen › Orte prüfen“ wählt man für eine mehrdeutige Ortsangabe den Ort (vorgeschlagen ist der,
  in dessen Gegend oder Land die übrigen Orte derselben Personen liegen) oder lässt sie eigen; in den
  Details eines Ortes legt „Zusammenlegen …“ zwei Orte zusammen. Beides steht in `usr_place.same_as`.
- Auf den Beispieldateien nennen 61 % bzw. 58 % der Orte keine Gegend und 30 % bzw. 13 % kein Land: Viele
  Ortsangaben lassen den Kreis aus. Die Gegend ergänzt der GeoNames-Auszug (T41), wo der Ort sicher ist.

## 6. Prüfen und Sichtbarkeit

- „Prüfen“ bekommt einen Abschnitt **Orte**: unsichere Zusammenführungen mit Kandidaten, Ortsnamen mit
  mehreren Bedeutungen, Teile mit unbekannter Ebene (häufigste zuerst, mit Anzahl der Ereignisse).
- Die Details eines Ortes zeigen alle Schreibweisen mit Anzahl, die erkannte Ebene je Teil und woher
  sie kommt („Verzeichnis“, „Zusatz ‚Kreis‘“, „vom Nutzer“).
- Der Bericht des Imports nennt, wie viele Ortstexte zu wie vielen Orten zusammengeführt wurden.
- **Befunde zu Orten** (Karte in „Prüfen“): Wo der Regelsatz (Abschnitt 10) die Lage offen lässt, hält der
  Kern fest, warum (`geo_place.why`): `contradicted` Land oder Kreis im Text passen zu keinem Ort des Namens,
  `landscape` weit weg von den übrigen Orten derselben Landschaft, `unknown_district` nur ein Ort mit
  unbekanntem Kreis gefunden, `beside` fehlt im Verzeichnis und liegt beim Nachbarn im Text, `district` fehlt
  und liegt in Mitte oder Stadt seines Kreises. Die ersten drei sind meist Widersprüche im Text selbst.
- **Hinweis auf das Mini-GOV:** Fehlen Orte und ist das Mini-GOV nicht eingerichtet, sagt „Prüfen“ bei den
  Orten ohne Koordinaten, wie viele davon außerhalb der mitgelieferten Länder liegen könnten, mit dem Weg
  zur Einrichtung.
- **Artwort vor dem Namen:** „Gemeinde X“, „Stadt X“, „Kirchspiel X“ und „X“ sind ein Ort (`bare_key` in
  `places/mod.rs`); der Ort heißt X.

## 7. Festlegungen

- **Vorgabe der Regionsebene: Gegend**, weil Familienforschung in Landschaften und Kreisen denkt und
  Länder für norddeutsche Linien kaum unterscheiden; Land ist umschaltbar.
- **Heirat als Station:** Der Heiratsort ist oft der Ort der Braut. Er zählt als Station, ist aber in
  der Statistik der Wanderungen abwählbar (Filter nach Ereignisart, wie auf der Karte geplant).

## 8. Umsetzung

| Schritt | Inhalt | Wo |
|---|---|---|
| Verzeichnis | Staaten, Länder (heute und historisch), Landschaften mit Ebene und Zugehörigkeit, deutsch und englisch; erzeugt aus Wikidata (Abschnitt 9) | Skript in `tools/`, Datei im Kern, Test |
| Zerlegen | Ebene je Teil nach Abschnitt 3, in der kuratierten Schicht, nicht im Import | `gedcom/place` (geplant in `docs/architektur.md`), `geo_*` |
| Zusammenführen | Zuordnung Ortstext → kuratierter Ort, unsichere Fälle für „Prüfen“ | Kern, `geo_*` |
| Datensatz | Orte im Original und kuratiert (Ebenen, Region je Ebene, Koordinaten, Stufe); `region()` in `src/data.ts` entfällt | `query::dataset`, `src/data.ts` |
| Wanderungen | Regeln aus Abschnitt 5, für Demo und echtes Projekt | `src/data.ts`, `Stats.tsx`, `regionPath` |
| Prüfen | Abschnitt Orte | Prüfen, Seitenleiste |

Tests mit einer erfundenen Datei `testdata/orte/` (D7): derselbe Ort in drei Schreibweisen, ein
Ortsname in zwei Ländern, nur Landschaft, nur Staat, leere Teile, historischer Staat; erwartet werden
Zahl der Ortsidentitäten, Region je Ebene und Zahl der Wanderungen.

## 9. Quellen der Verzeichnisse

Für Deutschland, Polen und Tschechien zuerst, aber nicht darauf beschränkt. FamilyDeck muss nicht alle Orte
der Welt kennen, nur die der Datei; die Verzeichnisse erlauben, sie ohne Netz zuzuordnen.

| Verzeichnis | Quelle | Lizenz | Wie es zu FamilyDeck kommt | Wofür |
|---|---|---|---|---|
| **Ebenen** (einige tausend Einträge): Staaten, Länder heute und historisch ab etwa 1800 (Provinzen, Regierungsbezirke), polnische Woiwodschaften und tschechische Kraje heute und historisch (Böhmen, Mähren, Österreichisch-Schlesien), Landkreise, Landschaften; Namen deutsch, englisch und in Landessprache; Zugehörigkeit mit Zeitraum | Wikidata (Abfrage über „liegt in der Verwaltungseinheit“ mit Anfangs- und Endzeit) | CC0 | einmal beim Entwickeln von einem Skript erzeugt, als Tabelle im Repository, mit jeder Fassung mitgeliefert | Abschnitt 3: Ebene je Teil |
| **Orte mit Koordinaten**: alle Orte und Gemeinden der Länder Deutschland, Polen, Tschechien, Österreich, Niederlande, Dänemark mit Verwaltungseinheiten und alternativen Namen, historische Namen eingeschlossen (deutsche Namen polnischer und tschechischer Orte), rund 194.000 Orte, 3,9 MB gepackt | GeoNames, Länderdateien | CC BY 4.0, Namensnennung | einmal beim Entwickeln von `tools/geonames.mjs` erzeugt (`data/geonames.tsv.gz`), mit jeder Fassung mitgeliefert (Nutzer, statt Laden je Land); weitere Länder lassen sich dem Skript hinzufügen | Abschnitt 4, Stufe 3 und Karte (T46) |
| **Historische Zugehörigkeit**: Kirchspiele, alte Kreise, Zugehörigkeit über die Zeit | GOV (Verein für Computergenealogie), Mini-GOV-Export und Webservice | Mini-GOV: CC BY-ND 4.0 (Namensnennung, keine Bearbeitung) | Mini-GOV auf Wunsch unverändert geladen und nur gelesen; FamilyDeck verbreitet keinen veränderten Auszug. Einzelabfragen am Webservice nur bei eingeschaltetem Dienst (es gehen Ortsnamen hinaus) | Zugehörigkeit zur Zeit des Ereignisses, Prüfen |

- Namensnennungen stehen in „Über FamilyDeck“ und im Projektarchiv, wenn es Daten dieser Quellen enthält.
- Meyers Gazetteer ist für die Forschung wertvoll, hat aber weder Lizenz noch Gesamt-Download; FamilyDeck
  verweist höchstens per Link darauf.
- **Mini-GOV (T47, umgesetzt):** eine Textdatei `gov-data_<Datum>.txt` (gepackt etwa 25 MB, entpackt
  etwa 110 MB, 1,3 Millionen Einträge) von `http://www.genealogy.net/gov/minigov/`, Spalten: Kennung,
  Typ, Typnummer, Name heute, letzter deutscher Name, Staat (Kfz-Zeichen), Zugehörigkeit 1 bis 4 als
  Kennungen anderer Einträge (in Deutschland Bundesland, Regierungsbezirk, Kreis, Gemeinde),
  Postleitzahl, Breite, Länge. Die Seite ist eine Cloud-Freigabe mit rund 300 Dateien (Auszüge, ältere
  Stände), in der niemand die richtige findet; „Herunterladen“ fragt deshalb ihre Liste ab und lässt den
  Browser die neueste Gesamtdatei `gov-data_<Datum>_<Zeit>.zip` laden (`src-tauri/src/minigov.rs`;
  gelingt das nicht, öffnet sich die Seite). Die Zugehörigkeit ist die heutige, ohne Zeiträume. Der Nutzer lädt die
  Datei herunter und wählt sie beim ersten Start oder in den Einstellungen; FamilyDeck bewahrt sie
  unverändert in `~/.local/share/familydeck/gov/` auf und legt daneben für sich einen Index im Format des
  GeoNames-Auszugs an (rund 820.000 Orte mit Koordinaten, ohne Friedhöfe, Kirchen, Ämter), einmal etwa
  4 Sekunden. Gefragt wird er nach dem Auszug: erst der Ort selbst in GeoNames, dann im GOV, erst danach
  der Nachbarort. Auf den Beispieldateien liegen damit 98 und 99 % der Ereignisse mit Ort auf der Karte.
- **Stand 1900:** GOV bietet auch Gemeinden und Wohnplätze mit Zugehörigkeit von 1900 an (Kreis,
  Regierungsbezirk, Provinz). Auf den Beispieldateien träfen sie nur ein Viertel der Orte; zurückgestellt
  als Idee (I9).

## 10. Original und kuratiert

Die Kuratierung ist eine **eigene Schicht über den Importdaten**, nicht Teil des Imports. Sie lässt sich
jederzeit neu berechnen, wenn ein Verzeichnis dazukommt oder sich ändert, und sie kann fehlen.

**Stufen**, je Ort sichtbar, das Projekt nennt den Stand („Orte: kuratiert mit Verzeichnis, 212 von 350
mit Koordinaten“):

| Stufe | braucht | liefert |
|---|---|---|
| 0 Original | nichts | Ortstexte wie geschrieben, jeder Text ein Ort, keine Regionen |
| 1 Text | nichts | Schreibweisen zusammengeführt, wo eine die andere enthält („Ort, Staat“ in „Ort, Kreis, Land, Staat“); Ebenen nur über Zusätze wie „Kreis“ |
| 2 Verzeichnis | Ebenen-Verzeichnis (mitgeliefert) | Ebene je Teil, Region je Ebene, Zusammenführen nach Abschnitt 4 |
| 3 Koordinaten | GeoNames-Auszug (mitgeliefert) | Koordinaten, Karte, Abstand bei Wanderungen, fehlende Gegend und fehlendes Land |
| 4 Geprüft | GOV, Nutzer | historische Zugehörigkeit, bestätigte und korrigierte Orte (`usr_place`) |

Ohne Netz und ohne Downloads arbeitet FamilyDeck also immer mindestens auf Stufe 3 (für die Länder des
Auszugs).

**Umgesetzt (T41):** `places/gazetteer.rs` liest den mitgelieferten Auszug, `geo.rs` ordnet jedem
kuratierten Ort Kandidaten gleichen Namens zu (auch historische und fremde Namen, Formen wie „Ort
(Gemeinde)“, „Ort/Gegend“, „Gemeinde Ort“, Text ohne Kommas). Ein genannter Staat, der dem Land des
Kandidaten widerspricht, schließt ihn aus („Deutschland“ gilt dabei auch für Gebiete des Deutschen
Reichs); ein widersprechendes Land oder ein widersprechender Kreis macht ihn nur schwach, weil Kreise oft
neu geschnitten wurden. Sicher ist ein Ort, wenn die besten Kandidaten auf einen Fleck fallen (unter
10 km); dann ergänzt er fehlende Gegend, Land und Staat unter dem Namen des Ebenen-Verzeichnisses.
Sonst nimmt FamilyDeck vorläufig den Kandidaten, der am nächsten an der Mitte der sicheren Orte liegt, und
„Prüfen › Wo liegt der Ort?“ bietet die Kandidaten an (`usr_place.latitude/longitude`).

Nachgeschärft nach Fehlern an echten Dateien (Regelstand 3, offene Projekte rechnen neu):

- Ein Eintrag ohne bekanntes Land (das Mini-GOV außerhalb Europas) ist kein Kandidat, wenn der Text einen
  Staat nennt: ein gleichnamiger Ort irgendwo auf der Welt belegt nichts.
- Ein Kreis steht nur für die Stadt, nach der er heißt: nie für einen Weiler gleichen Namens und nie für
  einen Ort, dem Land oder Staat des Textes widersprechen.
- Ein Gebäude oder Hof, beschrieben über seinen Ort („… Kirche … in Ort“), liegt in diesem Ort; „Weiler-Ort“
  ist der Weiler, wenn der Teil nach dem letzten Bindestrich selbst ein Ort ist.
- Ein Name, der in einem anderen Staat höher steht (ein Kreis, der wie eine Provinz im Ausland heißt), gilt
  auf seiner Ebene: zwei gleichnamige Orte in zwei Kreisen bleiben zwei Orte (`curate.rs`).

Regelstand 4:

- **Bezirk ohne Ort:** Nennt ein Text einen Bezirk und keinen Ort darin („Example County, State“), liegt er
  in der Mitte der Orte dieses Bezirks; ebenso ein Ort, dessen Bezirk die Verzeichnisse nur als Bezirk
  kennen. Von mehreren Bezirken eines Namens in mehreren Ländern wird keiner gewählt, wenn der Text nichts
  dazu sagt.
- **Nur ein Kreis** („Stadt, Land“, wo der Kreis wie seine Stadt heißt): die Stadt, nach der er heißt,
  sonst die Mitte seiner Orte. Ein Land oder eine Landschaft hat keine Lage, ein bloßer Name auch nicht.
- **Die eigene Familie entscheidet** unter mehreren Orten eines Namens: Nah an den sicheren Orten derselben
  Personen und ihrer Eltern, Partner und Kinder liegt der wahrscheinlichere, gleich auf welchem Kontinent.
  Vorher zählte die Mitte aller Orte des Baums. Nennt der Text selbst einen eindeutigen Nachbarort
  („Weiler, Dorf, …“), geht der vor. Der Ort bleibt unsicher, bis der Nutzer entscheidet.
- Ein Eintrag ohne jede Angabe, wo er liegt, zählt nicht, sobald der Text Staat, Land oder Kreis nennt.

Gemessen an den beiden Beispieldateien (nur Zahlen): 98 % und 95 % der Ereignisse mit Ort haben eine Lage.

Offen: Nennt ein Text ein Land, dem alle Kandidaten widersprechen, nimmt FamilyDeck weiter den nächsten
schwachen Kandidaten als unsicher; Staaten und Länder allein („Texas, USA“) haben keine Lage. Fehlt ein
Weiler im Auszug, liegt er beim Ort, den sein Text als nächsten nennt, oder bei der Stadt, nach der ein
genannter Kreis heißt („bei …“). Auf den Beispieldateien liegen so 91 und 94 % der Ereignisse mit Ort
auf der Karte; es fehlen vor allem Orte in den USA, die der Auszug nicht enthält. Die Ebenen eines
kuratierten Orts tragen seitdem den Namen des Verzeichnisses, wenn der Teil einen Eintrag eindeutig
meint („Westerwald“, „Kreis Westerwald“ und „LK Westerwald“ sind eine Gegend).

### Regelsatz (Regelstand 11)

Ab Regelstand 9 folgt die Lage eines Orts einem Regelsatz in fester Reihenfolge statt Regeln für einzelne
Formen. Er gilt in jedem Land gleich; Einzelfälle aus echten Dateien prüfen ihn, sie bekommen keine
eigenen Regeln. Umgesetzt in `places/geo.rs` (`locate`).

1. **Lesen.** Aus allen Schreibweisen eines Orts: der Name, ohne vorangestellte Wörter, die keinen Ort
   meinen (Konfession, Kirche, Friedhof, in den Sprachen der Dateien, `NOT_PLACE_WORDS`); die
   **Nachbarn**, nächster zuerst: „Weiler b./bei/near/nahe/bij Dorf“, „Weiler Dorf“ ohne Komma (nur
   wenn das Ganze kein bekannter Ort ist, das erste Wort einer ist und das letzte kein Land und keine
   Gegend), dann die Teile zwischen Name und erster erkannter Ebene; die **Ebenen** aus allen
   Schreibweisen zusammen (sie widersprechen sich nicht, sonst wären sie nicht ein Ort).
2. **Kandidaten.** Ein genannter Staat schließt aus, bei jeder Suche, auch der nach einem Nachbarn.
   Land und Kreis bestätigen, widersprechen oder sagen nichts.
3. **Nachbarn auflösen.** Mit denselben Regeln; jeder Nachbar liegt beim nächsten genannten
   („Weiler, Dorf, Kirchspiel“), auch wenn ein genannter Kreis dagegen spräche.
4. **Entscheiden**, die erste Regel, die greift:
   - a. Ein Ort des Namens bis 20 km neben dem Nachbarn oder in der Einheit, die der Nachbar nennt
     (Gemeinde, County, Kreis): dieser, sicher; einer, dem Land oder Kreis widersprechen, nur wenn kein
     passender da ist. Ist der Nachbar eine Einheit ohne Ort ihres Namens, liegt der Ort in ihrer Mitte.
   - b. Sonst ein Ort des Namens im genannten Kreis: dieser, sicher.
   - c. Sonst liegt der Ort beim Nachbarn: sicher, wenn der Nachbar ein Ort ist; von mehreren Orten
     seines Namens wählt die Familie, dann unsicher.
   - d. Ohne Nachbarn: die Kandidaten mit den meisten Bestätigungen und ohne Widerspruch; an einer
     Stelle sicher, sonst wählt die Familie. Nennt der Text einen Kreis, ist ein Kandidat nur sicher,
     wenn sein eigener Kreis bekannt ist.
   - e. Kein passender Kandidat: der Kreis, den der Text nennt (die Stadt, nach der er heißt, oder die
     Mitte seiner Orte).
   - f. Sonst der Kandidat nächst der Familie, unsicher, mit Auswahl.

Bei „X Y“ ohne Komma entscheidet das Wort, das einen Ort eindeutig meint: ist X genau ein Ort, gilt X
(„Stadt Fährhaus“); sonst Y, wenn Y genau ein Ort ist („Oldendorf Stadt“, eines von vielen Oldendorf).

**Bloßer Name (Regelstand 11, D42):** Nennt ein Text nichts, was die Verzeichnisse kennen („Essex“,
„Worcester, Cathedral“, „Powys, Montgomeryshire, Wales“), beweist ein Ort gleichen Namens irgendwo wenig.
Trägt nur ein Weiler oder Ortsteil den Namen, ist er nicht sicher (Befund `bare`). Liegt der gewählte Ort
weiter als 2000 km von der Familie, bleibt der Text ohne Lage, die Orte des Namens bleiben zur Auswahl
(Befund `far`). Die Familie messen dabei nur ihre sicheren Orte mit bekannten Ebenen, damit sich
falsche Namensvettern nicht gegenseitig bestätigen; nächstgelegener zählt, so bleibt ein Auswanderer bei
seinen Orten. Ohne solche Orte wird nicht geprüft. Grund: Das Mini-GOV kennt rund 200.000 Orte in den USA
und kaum britische; britische Grafschaften fehlen auch im Ebenen-Verzeichnis (T90).

**Verlorene Buchstaben (D41):** Vor dem Zusammenführen werden Ortstexte mit „�“ ergänzt
(`places/mend.rs`). Jedes Wort mit „�“ wird mit den Wörtern der Verzeichnisse verglichen, die einen
Buchstaben jenseits von ASCII tragen (Namen und Einheiten, mit ihrer Häufigkeit): „�“ steht für genau
einen solchen Buchstaben, die übrigen müssen gleich sein. Übernommen wird das einzige passende Wort oder
eines, das mindestens fünfmal so häufig ist wie das nächste („Tübingen“ gegen „Täbingen“); sonst bleibt
das Wort. Zusammengesetzte Wörter werden in zwei Teile zerlegt („Südmähren“). Wörter unter vier Zeichen
bleiben, wie sie sind. Gespeichert wird der ergänzte Text in `geo_text.mended`; die Ansichten zeigen ihn,
`imp_place` behält den Text der Datei. Gemessen an einer Datei mit 2.642 beschädigten Ortstexten: 2.285
ergänzt, übrig bleiben vor allem fremdsprachige Namen.

**Landschaft:** Eine Landschaft erkennt man an den Orten, die sie nennen. Liegt ein sicher gefundener Ort
weiter als 40 km von allen (mindestens drei) sicheren Orten, die dieselbe Landschaft nennen, und liegt ein
Ort seines Namens darin, ist er nicht sicher; die Familie wählt unter denen in der Landschaft.

**Staaten und Ebenen beim Zerlegen:** Ein genannter Staat entscheidet, welche Bedeutung eines Namens
darunter gilt („Friesland, Germany“: der Landkreis, nicht die niederländische Provinz). Ein Staatsname mit
mehreren Bedeutungen meint den Staat, in dem die genannten Länder liegen, und unter diesen den heutigen
(„Österreich“ ist die Republik und widerspricht „Deutschland“; „Brünn, Mähren, Österreich“ bleibt das
Kaisertum). Zwei Kreise, die nie gleichzeitig bestanden, gelten nur als Vorgänger und Nachfolger, wenn sie
im selben Land lagen oder in Ländern, die einander folgten.

Einheiten werden ohne ihr Artwort verglichen („Kreis X“, „X County“, „Politischer Bezirk X“, „X kraj“ =
„X“), auch wo der Auszug sie nur über ihre Wikidata-Nummer kennt.

Gemessen an den drei Beispieldateien gegen Regelstand 8, mit dem Mini-GOV wie in der App (nur Zahlen):
Ereignisse mit Lage 98,3 → 98,4 % und 95,5 → 95,4 %, sicher verortet 97,7 → 98,0 % und 81,8 → 88,4 %. Alle
verschobenen Orte liegen jetzt bei ihrem genannten Nachbarn, in ihrem genannten Kreis oder County; einige
vorher falsch sichere sind jetzt unsicher und warten in „Prüfen“. Gemessen wird mit
`examples/dataset.rs` (`FAMILYDECK_GOV=<Ordner>` lädt das Mini-GOV) auf beiden Regelständen, verglichen
nach Ortstext.

Andere Länder: Der mitgelieferte Auszug enthält Deutschland, Polen, Tschechien, Österreich, die
Niederlande und Dänemark (`tools/geonames.mjs`). Orte in den USA, Frankreich, Schweden und anderswo kommen
aus dem Mini-GOV (rund 200 000 allein in den USA), das die App beim ersten Start anbietet; die Regeln gelten
für beide Quellen gleich.

**Umschalten:** Ein Schalter **Orte: Kuratiert | Original** gilt für alle Ansichten zugleich und steht
dort, wo Orte zählen: Kopf von Karte & Zeit und der Statistik der Wanderungen, Details eines Ortes,
„Prüfen › Orte“. Vorgabe ist Kuratiert; die Wahl gilt für die Sitzung.

- **Original** zeigt die Ortstexte, wie sie in der Datei stehen: jeder Text ein Ort, Wanderungen zwischen
  Texten, keine Regionen (Chips mit Region sind dann ausgegraut und sagen warum), auf der Karte nur
  Orte mit Koordinaten aus der Datei. So sieht man, was die Datei wirklich sagt.
- **Kuratiert** zeigt Orte, Regionen und Wanderungen nach den Abschnitten 3 bis 5.
- „Prüfen › Orte“ zeigt beide nebeneinander: Ortstext → kuratierter Ort, Stufe, Quelle der Zuordnung;
  dort trennt oder bestätigt der Nutzer.

**Umgesetzt (T40):** Der Schalter steht im Kopf von Statistik und „Prüfen“ und gilt für alle Ansichten
und die Sitzung; die Karte bekommt ihn mit T46, im Demo-Projekt ist er gesperrt (keine
Datei). In „Original“ ruhen Bedingungen mit Region oder Wanderung (ausgegraut, mit Grund) und gelten in
„Kuratiert“ wieder; eine Ort-Bedingung gilt in beiden Sichten. Die Details eines Ortstexts nennen seinen
kuratierten Ort und bieten „getrennt führen“ an. „Prüfen“ zeigt alle Ortsangaben neben ihrem Ort
(„Ortsangaben und Orte“), die Datei-Karten nennen die Stufe.

**Speicher:** `geo_*`-Tabellen in `project.db` (kuratierter Ort, Zuordnung Ortstext → Ort, Ebenen,
Koordinaten, Stufe, Fassung der Verzeichnisse). Sie werden neu berechnet, wenn sich Importdaten,
Verzeichnisse oder `usr_place` ändern; verloren geht dabei nichts, weil Eigenes nur in `usr_place`
steht (D2).
