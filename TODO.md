# TODO

<!-- Nächste Kennungen: T116, I26. -->
<!-- Cluster: Windows (E9), Große Datenmengen (E13), Unplausible Daten (E14), Prüfen und Korrigieren
     (E10, E15), Erprobung mit Nutzern (E16), Weitere. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->

### Windows
- [ ] T69 Windows-Installer signieren?
  - Ohne Signatur warnt SmartScreen bei der Installation. Ein Zertifikat kostet Geld; für Testnutzer geht es ohne. Entscheidung vor T68.

### Große Datenmengen
- [~] T103 Leistung bei sehr großen Dateien (Befund 13)
  - Beobachtet mit rund 200.000 Personen, 90.000 Familien, 79.000 Ortsnamen: Karte & Zeit gut benutzbar;
    Übersicht langsam, geht; Verlauf braucht sehr lange bis zum ersten Bild, danach flüssig; Prüfen
    (rund 26.000 Befunde) lädt so lange, dass der Nutzer abbrach; Baum nicht versucht.
  - Einordnung des Nutzers: solche Größen sind nicht das Ziel von FamilyDeck; überfordert ja, unbenutzbar
    nein. Es geht um Engpässe und ehrliches Verhalten, nicht um Optimierung für jede Größe.
  - Zu klären: wo die Zeit bleibt (Messung je Ansicht: Import, `fromCore`, `review.ts`, `trend/model.ts`,
    Übersichtsmodule), Rückmeldung während langer Rechnung, Grenzen je Ansicht als ein Muster mit T98,
    T99 und I21.
  - Richtung des Nutzers: ab einer bestimmten Größe Teure abschalten (etwa den Baum) oder begrenzen (etwa
    die Prüfregeln), damit die App benutzbar bleibt, statt an der falschen Stelle zu optimieren.
  - Gemessen 2026-12-18 mit einer erfundenen Datei (200.000 Personen, 54.000 Familien, 31.000 Ortstexte;
    Erzeuger und Messskripte in `.scratch/t103-gross/`, Kern: `examples/timing.rs`): Import 13 s; erstes
    Öffnen 6,5 min, fast alles in „Schreibweisen zusammenführen“ (Tippfehlersuche je unbekanntem Ortsteil
    gegen alle Länder- und Provinznamen), behoben: jetzt rund 1 min für Import und erstes Öffnen. Oberfläche:
    `fromCore` 3–6 s, Übersicht rund 10 s („Wo“ 5 s, „Offen“ 2–5 s), Verlauf 20 s, davon 16 s Karten je
    Jahrzehnt, behoben: rund 3 s; Prüfen 2,5–6 s Rechnung, dazu das Zeichnen von 26.000 Befunden (T99);
    Baum 57 s nur für die Anordnung (T98); Karte 1–3 s.
  - Noch zu messen: wie lange das Fenster für Übersicht und Prüfen zeichnet (nur in der App).
  - Nebenbefund: dieselbe Datei ergibt von Lauf zu Lauf leicht verschieden viele Orte (15.485, 15.502,
    15.513), schon vor den Änderungen; vermutlich eine Reihenfolge, die von einer HashMap abhängt.
  - Fertig, wenn: Messwerte je Ansicht vorliegen und ein Vorschlag mit dem Nutzer abgestimmt ist.
- [ ] T98 Baum bei sehr großen Dateien (Befund 8)
  - Beobachtet: Bei rund 30.000 Personen hat der Baum Probleme. Vorschlag des Nutzers: ab 10.000 Personen
    vorläufig nicht mehr anbieten (sichtbar, als nicht verfügbar gekennzeichnet); Idee: den Baum auf einen
    Zeitraum einschränken.
  - Stand heute: Filter grauen im Baum nur aus (`docs/baum-filter.md`, „Eingrenzen: immer Ausgrauen“);
    angeordnet wird immer die ganze Datei von der Bezugsperson aus (`layout` in `src/tree/layout.ts`,
    `treeModel`). Ein Zeitraum allein entlastet also nichts.
  - Zu klären: Wo es bricht (Anordnung, Text-Cache, Zeichnen; Messwerte in `docs/baum-leinwand.md`
    Abschnitt Zeichentechnik reichen bis 50.000 nur fürs Zeichnen), Grenze 10.000 als Sofortmaßnahme,
    Wege: nur die Auswahl anordnen (Baum zerfällt in Teile), Generationen um die Bezugsperson begrenzen,
    Anordnung im Hintergrund.
  - Gemessen (T103, erfundene Datei mit 200.000 Personen): die Anordnung allein (`treeModel`) dauert 57 s,
    vor dem ersten Zeichnen.
  - Sofortmaßnahme gebaut (2026-12-19): über 10.000 Personen (nach dem Zeitfenster) ist „Baum“ in der
    Navigation ausgegraut, der Tooltip und die Ansicht sagen warum und bieten das Zeitfenster an
    (`TREE_MAX` in `src/tree/model.ts`). Offen: ob die Grenze niedriger liegen soll (ein Fürstenhaus mit
    4.700 Personen braucht rund 6 s für die Anordnung) und welcher Weg auf Dauer gilt.
  - Fertig, wenn: Ursache gemessen und ein Weg mit dem Nutzer entschieden ist.

### Prüfen und Korrigieren
- [ ] T104 Halbautomatische Korrekturen, Projektregeln und Stapeländerungen (P5c)
  - Voraussetzung: T71, T72.
  - Konzept steht in `docs/pruefen-konsolidieren.md` (D56): Checkboxen in der Tabellen-Werkbank von „Konsolidieren“ nur für **belegte** Vorschläge; kontextuelle Stapel-Leiste → Stapelvorschau-Dialog (Fälle, Ereignisse, Personen, Alt → Neu, explizit ausgeschlossene unsichere Fälle, gemeinsames Rückgängigmachen über `batch_id`); wiederverwendbare Projektregeln (`usr_rule`) mit Vorschau.
  - [ ] Stapel-Auswahl und Stapelvorschau-Dialog in der Tabellen-Werkbank (`src/views/Consolidate.tsx`)
  - [ ] Kern-Befehl `apply_fix_batch` + `revert_fix_batch` (`crates/familydeck-core/src/fixes.rs`)
  - [ ] Projektregeln (`usr_rule`) anlegen, an-/abschalten, Treffervorschau
  - Fertig, wenn: belegte Ortsfälle sich gesammelt mit Vorschau anwenden und über das Protokoll gemeinsam zurücknehmen lassen; unsichere Fälle bleiben explizit ausgeschlossen.
- [ ] T105 Berichtigte Daten zurück in Zielsysteme (Ancestry, RootsMagic und andere) (P6)
  - Voraussetzung: T71, T72 (stabile Berichtigungen).
  - Stand Recherche 2026-12-20 (`docs/pruefen-konsolidieren.md` Abschnitt 16): kein Zielprogramm bietet sicheres Feld-für-Feld-Update über GEDCOM-XREF.
  - Entschieden (D56): zwei klar getrennte Angebote unter „Konsolidieren › Ausgabe“ – (1) **konsolidierte GEDCOM-Kopie** für einen neuen Baum (mit wählbarer überlieferter Form, Standard: Notiz am Ereignis; Begleitbericht enthaltener/ausgelassener Entscheidungen) und (2) **lokale Arbeitsliste** (CSV/HTML/Markdown nach Ort oder Person, manuell abhakbar + Abgleich beim Re-Import).
  - [ ] `export.rs`: aktive `usr_fix`-Werte neben D41-Buchstabenergänzung in die GEDCOM-Kopie schreiben, überlieferte Form als Notiz (wählbar), Plan um ausgelassene Entscheidungen erweitern
  - [ ] Lokale Arbeitsliste erzeugen + manuellen „dort übernommen“-Status speichern
  - [ ] Importläufe mit erfundenen Testdateien in Zielprogrammen prüfen, Grenzen dokumentieren
  - Fertig, wenn: beide Ausgaben für alle aktiven Berichtigungen arbeiten, exakt benennen was enthalten/ausgelassen ist und die Originaldatei unverändert bleibt.
  - Siehe: `docs/pruefen-konsolidieren.md`, `docs/konsolidierung.md` Abschnitt 6, D43, D56

### Erprobung mit Nutzern
- [ ] T108 Testnutzer gewinnen: in Foren um Unterstützung bitten
  - Warum: Bisher prüft nur der Entwickler mit eigenen Dateien; echte Nutzer bringen andere Programme,
    Dateien, Rechner und Erwartungen.
  - Zu klären: welche Foren und Gruppen (deutsch und englisch, Ancestry- und Genealogie-Foren, Regeln
    für Eigenwerbung), Text des Aufrufs, Weg für Rückmeldungen (Issues, Formular, Mail), was Tester
    mitteilen sollen, ohne Familiendaten zu schicken (Befunde nur als Struktur, Screenshots ohne Namen),
    ab wann (nach E9, damit Windows-Nutzer mitmachen können).
  - Fertig, wenn: Foren, Aufruf und Rückmeldeweg mit dem Nutzer abgestimmt sind.

### Weitere
- [ ] T100 Baum noch stark auseinandergerissen (Befund 10)
  - Beobachtet: In einer mittelgroßen Datei liegen Eltern und Kinder weit auseinander: lange waagerechte
    Linien über die halbe Breite, schmale Spalten am Rand, viel leere Fläche in den Flächen der Teile.
    Zweites Beispiel: zwei kleine Stammbäume stehen weit links, durch eine breite leere Lücke vom Rest
    getrennt; die Lücke trägt keine Personen.
  - Zu klären: Welche Regel der Anordnung (`src/tree/layout.ts`: Reihenfolge, zweite Plätze, Teile je
    Zeile, D27) die Lücken erzeugt; mit erfundener Familie gleicher Form nachstellen; was die Bezugsperson
    dabei ausmacht.
  - Fertig, wenn: Ursache benannt und ein Vorschlag mit dem Nutzer abgestimmt ist.
  - Gefunden (2026-12-19): Ein Baum mit vielen Ehen unter Verwandten zerriss, weil jeder Versuch der
    Anordnung erst nach Millionen Schritten einen Kreis fand und die Arbeit ausging; behoben durch die
    Breitengrenze (`docs/baum-leinwand.md`, „Ausgenommen“). Es bleiben breite leere Läufe in derselben
    Datei. Später möglich: einfache Ersatzanordnung, wenn die Arbeit trotzdem ausgeht.
- [ ] T2 Online-Dienste bestätigen: GOV-Webservice und Nominatim auf Knopfdruck (OpenFreeMap ist bestätigt und gebaut, D32)
  - Siehe: docs/online-dienste.md
- [ ] T3 Bleiben Ancestry-Personen-IDs (XREF) zwischen zwei Exporten desselben Baums gleich?
  - Warum: Davon hängt ab, wie sicher der Re-Import Personen wiedererkennt.
  - Fertig, wenn: zwei Exporte desselben Baums im Abstand einiger Tage verglichen sind.
  - Teilbefund: RootsMagic übernimmt dieselben IDs als `_AMTID`; das spricht für Stabilität.

## Aufgaben

### Windows
- [ ] T67 Auf echtem Windows prüfen und nachbessern
  - Warum: Was die CI nicht sieht: Fenster, Schriften, Skalierung, Dialoge, Medien über das eigene Protokoll, angezeigte Pfade (kanonische Pfade tragen unter Windows den Vorsatz `\\?\`).
  - Fertig, wenn: Projekt aus einer GEDCOM-Datei mit Medienordner anlegen, öffnen, alle Ansichten, Medienbetrachter, Mini-GOV einrichten; Befunde behoben.
  - [ ] Kacheln und Kartenlinks in der App ansehen (aus T46)
- [ ] T68 Windows-Installer veröffentlichen
  - Warum: Die meisten Genealogie-Nutzer arbeiten unter Windows.
  - Fertig, wenn: ein Tag legt den Installer mit Prüfsumme in die Release; die Release-Seite nennt die Installation unter Windows.
  - Siehe: T69 (Signatur)

### Große Datenmengen
- [~] T53 Baum-Leinwand: Messung in der App mit den Beispieldateien
  - Warum: Gemessen ist bisher das Demo-Projekt in WebKitGTK ohne Grafikkarte und ohne Skalierung.
  - Fertig, wenn: Zeichenzeiten für beide Beispieldateien in der App stehen im Konzept (nur Zahlen), auch mit Bildschirmskalierung.
  - [ ] In der App je Beispieldatei die Ansicht „Baum“ öffnen, unten rechts auf die Zeichenzeit klicken (oder Umschalt+M), Zahlen notieren
  - Siehe: docs/baum-leinwand.md#5-zeichentechnik

### Unplausible Daten
- [ ] T112 Eigenarten einer Datei im Steckbrief und als Kriterien
  - Warum: Ahnenschwund, Adel und große Tiefe sind keine Fehler, sondern Aussagen über die Datei.
  - Fertig, wenn: Modul „Eigenart“ im Steckbrief nur bei Dateien mit Eigenart (A bis E zeigen es nicht); Kriterien „Titel“, „Ahnenschwund“, „Paar ist verwandt“; Nachnamen-Auswertungen sagen, wenn Nachnamen fehlen.
  - Siehe: docs/ungewoehnliche-daten.md Abschnitt 6

### Prüfen und Korrigieren
<!-- Reihenfolge nach D56: P1–P3 (T113, T99, T71, T114) erledigt · offen: T70 (parallel) → P4 (T115) → P5 (T72, T73, T104) → P6 (T105) -->

- [ ] T70 Konsolidieren: zählen, wie weit die Verzeichnisse die Zugehörigkeit zur Zeit tragen
  - Warum: Die Vorgabe der Ortsregel (D31, T73) hängt daran; Kreise haben in den mitgelieferten Daten lückenhafte Jahre. Kann parallel zu P4 laufen.
  - [ ] kleines Messbeispiel in `crates/familydeck-core/examples/` gegen die beiden Beispieldateien laufen lassen (nur Zahlen, keine Ortsnamen)
  - [ ] Anteil zeitgerecht bestimmbarer Ereignisse je Ebene (Staat, Provinz, Kreis) ohne Netz und Abgleich mit vollem GOV dokumentieren
  - Fertig, wenn: die Zahlen in `docs/konsolidierung.md` Abschnitt 7 stehen.

- [ ] T115 Bewertungsstatus und Fortschritt der Datenpflege (P4)
  - Voraussetzung: T71 und T114.
  - Warum: Nutzer sollen ehrlichen Fortschritt sehen, ohne dass weiche Hinweise oder Lücken das Bild verzerren.
  - [ ] Berechnung je Bereich aus gespeicherten `usr_fix`/`usr_review_state` (rein, getestet): harte/wahrscheinliche Fälle + offene Ortslagen im Nenner; „Später“ bleibt im Nenner; „Verbindung ohne Beleg“, „Älter als 100“ und „Lücken“ getrennt
  - [ ] Ruhiges Fortschrittsband in „Prüfen“ mit Gesamtquote (`X von Y geklärt`), expliziter Zahl harter Widersprüche und Fortschrittsbalken je entscheidbarem Bereich
  - [ ] Veränderung seit letztem Import / Regelstand kennzeichnen („neu seit Import“ / Widerspruch); bei unvergleichbaren Ständen keinen Trend behaupten
  - Fertig, wenn: Entscheiden eines Befunds das Fortschrittsband ehrlich und nachvollziehbar aktualisiert und zurückgestellte Fälle den Wert nicht künstlich schönen.

- [ ] T72 Konsolidieren: Tabellen-Werkbank (Weg A), Ortsblatt und Protokoll (P5a)
  - Voraussetzung: T71 (und T114 für gemeinsamen Editor).
  - Entwurf & Vertrag: `docs/pruefen-konsolidieren.md` (D56), Referenz `.scratch/pruefen-konsolidieren/konsolidieren.html`.
  - [ ] `src/views/Consolidate.tsx` auf Weg A umbauen: linke Werkbank-Leiste (*Bestand:* Orte, geplant Namen/Daten/Dubletten · *Werkbank:* Regeln, Protokoll, Ausgabe) + breite Übersichtstabelle (`In der Datei → Vorschau | Ereignisse | Sicherheit | Status`)
  - [ ] `TextsAndPlaces` aus dem alten „Prüfen“ in die Orts-Werkbank übernehmen
  - [ ] Ortsblatt als eigenes Blatt/Dialog (Ausbau von `PlaceSheet.tsx`): Schreibweisen an-/abwählen, Kandidaten + Lebenswege auf der Karte, Lage von Hand, Zusammenlegen/Trennen, Stätte im Ort, Rückverweise zu offenen Prüfbefunden
  - [ ] Gemeinsames **Protokoll** als eigener Bereich in der Werkbank-Leiste (filterbar, einzelne & Stapel-Rücknahme)
  - [ ] Sprung aus „Prüfen“ („Ähnliche Fälle in ‚Konsolidieren‘ bearbeiten“) öffnet gezielt den passenden Ortsfall
  - Fertig, wenn: „Konsolidieren“ optisch klar als Tabellen-Werkbank arbeitet, Ortsfälle im Ortsblatt berichtigt werden und jede Entscheidung aus „Prüfen“ und „Konsolidieren“ im selben Protokoll erscheint.

- [ ] T73 Konsolidieren: Ortsregel, Standardform und Zeitstrahl der Zugehörigkeit (P5b)
  - Voraussetzung: T70 und T72.
  - [ ] Ortsregel je Projekt (`usr_setting`): historische Zugehörigkeit wo bekannt (Vorgabe D31), Ebenenfolge, Sprache, Zusätze
  - [ ] Standardform-Vorschau in der Ortstabelle und im Ortsblatt; fehlende historische Jahre ehrlich als „heutig“ kennzeichnen
  - [ ] Zeitstrahl der Zugehörigkeit im Ortsblatt mit den Ereignissen der Datei + zeitliche Ortsbefunde für „Prüfen“
  - Fertig, wenn: die Ortsregel eine nachvollziehbare Standardform je Ort liefert und der Zeitstrahl unpassende Einheiten (z. B. „Niedersachsen“ für 1850) sofort sichtbar macht.

- [ ] T81 Räume korrigieren (R4)
  - Voraussetzung: T71 (gemeinsame Datenhaltung `usr_*` und Protokoll nach D56).
  - Fertig, wenn: Räume lassen sich zusammenlegen, teilen und umbenennen (`usr_room`), die Korrektur steht im Protokoll und übersteht einen Re-Import.
- [ ] T62 Unstimmiges über „Prüfen“ und Kriterien, die der Kern liefern muss
  - Gebaut: fünf weitere Befunde (nach dem Tod eines Elternteils geboren, Geschwister zu dicht, Geschlecht passt nicht zur Rolle, eigener Vorfahr, Verbindung ohne Beleg). Offen: vermutlich doppelt erfasste Personen (mit Ausnahme nachbenannter Kinder), Vater zu jung oder zu alt, Heirat vor Geburt oder nach Tod, Ereignis nach dem Tod; Adoption, Entfernung Geburtsort–Sterbeort, neu seit dem letzten Import.
  - [ ] Verwandtschaftsbezeichnung am Weg zwischen zwei Personen (über die Sprache, D4)
  - [ ] Zeitleiste „lebte in diesen Jahren“ mit Abspielen
  - Siehe: docs/baum-filter.md Abschnitte 2 D bis F
- [~] T64 Regionale Prüfregeln und Eigenschaften je Ort
  - Warum: Die Karte fragt anders als der Baum; was am Ort hängt statt an der Person, zeigt kaum ein anderes Werkzeug.
  - Fertig, wenn: die Kreise sich nach Angaben über den Ort einfärben und danach filtern lassen und „Prüfen“ geographische Befunde nennt, die an den Beispieldateien wenig Fehlalarm geben.
  - Gebaut: Register der Angaben je Ort (`src/map/facts.ts`, neun Angaben) mit Wahl in der Leiste, Legende mit Trichter je Stufe (Bedingung `spots`) und Tooltip, darunter „Name an einer zweiten Stelle“; zwei Prüfregeln (Abstecher an einen fernen Ort, fern der Geschwister geboren).
  - [ ] Angabe „Anteil belegter Ereignisse“ (braucht Belege je Ereignis im Datensatz der Ansichten)
  - [ ] Schwellen (50 km, 300 km, 5 und 8 Jahre) an beiden Beispieldateien prüfen
  - Siehe: docs/karte.md Abschnitt 6

### Erprobung mit Nutzern
- [ ] T107 Webseite um FamilyDeck erweitern
  - Warum: Testnutzer brauchen eine Stelle, an der sie lesen, was FamilyDeck kann, und es herunterladen.
  - Fertig, wenn: die Seite FamilyDeck mit Bildern (nur Demo-Projekt), Installation unter Linux und
    Windows, Datenschutz (Daten bleiben auf dem Rechner) und Weg für Rückmeldungen zeigt.
  - Vor Beginn: Repository und Aufbau der Webseite beim Nutzer erfragen.

### Weitere
- [ ] T90 Britische Inseln in die Ortsverzeichnisse
  - Warum: England, Wales, Schottland, Irland und ihre Grafschaften fehlen im Ebenen-Verzeichnis, britische
    Orte im GeoNames-Auszug; bloße Namen wie „Essex“ bleiben deshalb ohne Lage (D42).
  - Fertig, wenn: „Essex“ eine Grafschaft in England ist und britische Orte sicher auf der Karte liegen.
  - [ ] `tools/place-levels.mjs`: GB und IE in `NEAR`, Länder und Grafschaften (historische und heutige)
  - [ ] `tools/geonames.mjs`: GB und IE in den Auszug, Größe prüfen
  - [ ] mit `examples/places_quality.rs` an einer britischen Datei messen
  - Siehe: docs/orte.md#regelsatz-regelstand-11
- [~] T84 Aufräumen: Hinweise „geplant“, toter Code, Übersetzungen, Durchgang durch alle Ansichten
  - Warum: Eine fertige Fassung verspricht nichts, was es schon gibt, und zeigt keine Reste.
  - Fertig, wenn: jeder Hinweis „geplant“ stimmt (oder zeigt die echte Funktion), „Geplantes zeigen“ ist
    zu Beginn aus, toter Code und Warnungen sind weg, jeder Text hat seine Übersetzung, und jede Ansicht
    läuft mit Demo-Projekt, leerem Projekt und wenigen Personen ohne Fehler.
  - Gebaut: Hinweise „geplant“ geprüft (Lebensweg, „Auf der Karte“, Kacheln in den Einstellungen,
    Orte ohne Koordinaten in „Prüfen“ sind jetzt echt; Stufen erledigter Etappen heißen „später“ oder E10;
    Gruppen und Zeitleiste sagen bei einer Datei ohne Personen nichts Falsches mehr); „Geplantes zeigen“
    zu Beginn aus; toter Code und clippy-Warnungen weg; 129 verwaiste Übersetzungen entfernt, keine fehlt;
    Kompakt mit offener Seitenleiste zweispaltig; alle elf Ansichten im Demo-Projekt ohne Konsolenfehler.
  - [ ] In der App: eine Datei ohne Personen und eines der echten Projekte einmal durch alle Ansichten
- [ ] T31 Medienansicht: Alben und Tabelle
  - Warum: Aus dem Konzept „Medien gliedern“ fehlen der Reiter Alben (Ancestry `_ALBU`, nur im Dialekt-Modul) und die Liste als Tabelle.
  - Fertig, wenn: Ein Ancestry-Export mit Alben zeigt den Reiter, ohne Alben fehlt er; jede Gruppe lässt sich als Tabelle zeigen.
  - Siehe: docs/konzept.md (Medien gliedern)
- [ ] T48 Stationen nach Ereignisart wählen
  - Warum: Der Heiratsort ist oft der Ort der Braut und macht aus einer Heirat eine scheinbare Wanderung (D19, `docs/orte.md` Abschnitt 7).
  - Fertig, wenn: jede Ereignisart, die in der Datei vorkommt, ist einzeln an- und abwählbar (Schalter mit Anzahl), auf der Karte direkt neben der Karte, in der Statistik der Wanderungen im Kopf; eine gemeinsame Wahl für beide, Vorgabe alle.

## Ideen
<!-- Entwürfe. Nicht ohne ausdrückliche Freigabe umsetzen. -->

### Große Datenmengen
- I21 „Karte & Zeit“ ohne Ortsangaben inaktiv, mit Tooltip (Befund 12)
  - Hat ein Projekt keine Orte (oder keine mit Lage), zeigt die Navigation „Karte & Zeit“ ausgegraut mit
    Begründung im Tooltip, statt eine leere Karte zu öffnen. Ausgegraut statt versteckt, damit sichtbar
    bleibt, was die App kann; dasselbe Muster für andere Ansichten ohne Daten (Medien, Baum ab T98).

### Prüfen und Korrigieren
- I22 Personen und Bäume von Hand bearbeiten
  - Ausblick: später Personen, Familien und Verbindungen anlegen, ändern und löschen, nicht nur einzelne
    Werte berichtigen. Heute nur als Rahmen: T83 und T104 so anlegen, dass das möglich bleibt (eigene
    Daten in `usr_*`; die GEDCOM-Datei wird nie geändert, D2).
- I4 Forschungsaufträge aus Lücken
  - Aus „unbekannten Eltern“, fehlenden Daten und Anmerkungen werden Aufgaben mit Vorschlag der Quelle.

### Weitere
- I20 Verlauf: Kartenausschnitt verschieben und zoomen (Befund 3)
  - Die Karten je Jahrzehnt im Verlauf haben einen festen Ausschnitt (`frameOf`). Verschieben und Zoomen,
    am besten für alle Jahrzehnte gemeinsam, damit sie vergleichbar bleiben. Machbarkeit in der Analyse
    der Befunde klären.
- I18 Prüfreihe mit vielen GEDCOM-Dateien
  - Eine Reihe von Dateien verschiedener Programme und Länder (auch USA), lokal in `.scratch/`, gegen den
    Import (Dialekte, Bericht) und die Ortsbestimmung (Abdeckung, sicher, verschobene Orte) laufen lassen;
    Ausgabe nur Zahlen und Strukturen, Vergleich zweier Regelstände nach Ortstext.
- I12 Baum-Leinwand: eigenständige Stammbäume weiter ausbauen
  - Die Flächen je Stammbaum stehen (D27). Mögliche nächste Schritte: mehr Abstand zwischen den Flächen
    (macht den Baum breiter), Klick auf den Titel als Auswahl „dieser Stammbaum“, Fläche zuklappen,
    Flächen in der kleinen Karte.
  - Siehe: docs/baum-leinwand.md Abschnitt 6 „Eigenständige Stammbäume“
- I9 Kreis von 1900 als Regionsebene
  - GOV bietet Gemeinden und Wohnplätze mit Zugehörigkeit von 1900 (Kreis, Regierungsbezirk, Provinz); daraus eine dritte Ebene „Kreis 1900“ neben Gegend und Land. Auf den Beispieldateien träfen die Dateien nur ein Viertel der Orte, deshalb zurückgestellt (`docs/orte.md` Abschnitt 9).
- I1 MCP-Server
  - FamilyDeck stellt Projekt, Auswahl und Anmerkungen einer KI über MCP bereit, damit sie Fragen direkt
    beantwortet und Rechercheschritte vorschlägt (Konvention: kit `docs/mcp.md`).
  - Weg 1 zu KI in FamilyDeck; Weg 2 ist I7.
- I7 KI-Analysen direkt in FamilyDeck
  - Fertige und eigene Prompts für Stammbäume, an eine lokale KI oder einen Dienst (Claude, Gemini,
    Codex); Ergebnis als Bericht oder kleine Fundstücke im Dashboard. Daten nur mit Zustimmung, sparsam
    oder anonymisiert über Kennungen. Ergänzt I1.
  - Siehe: docs/ki-entwurf.md
- I2 Web-Betrachter für exportierte Projekte
  - Dieselbe Oberfläche im Browser, liest ein `.familydeck`-Archiv nur lesend; liefe auch auf dem iPad.
- I3 Historische Grenzen und Karten
  - Zuschaltbare Ebene mit Grenzen von 1815, 1871, 1914, 1937; Quelle offen.
- I5 Weitere Dialekte
  - MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`).
