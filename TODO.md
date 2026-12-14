# TODO

<!-- Nächste Kennungen: T109, I23. -->
<!-- Cluster: Windows (E9), Große Datenmengen (E13), Unplausible Daten (E14), Prüfen und Korrigieren
     (E10, E15), Erprobung mit Nutzern (E16), Weitere. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->

### Windows
- [ ] T69 Windows-Installer signieren?
  - Ohne Signatur warnt SmartScreen bei der Installation. Ein Zertifikat kostet Geld; für Testnutzer geht es ohne. Entscheidung vor T68.

### Große Datenmengen
- [ ] T103 Leistung bei sehr großen Dateien (Befund 13)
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
  - Fertig, wenn: Ursache gemessen und ein Weg mit dem Nutzer entschieden ist.
- [ ] T99 „Prüfen“ bei sehr vielen Befunden (Befund 9)
  - Beobachtet: Mit vielen Befunden wird die Seite unübersichtlich. Vorschlag des Nutzers: je Kachel nur
    die ersten zehn zeigen.
  - Zu klären: Reihenfolge (was zuerst: schwerste, jüngste, nach Person), wie man an den Rest kommt („alle
    N zeigen“, als Auswahl in „Personen“), ob die Kachel die Gesamtzahl nennt; gilt auch für die
    Ortsbefunde (`PlaceFindings`). Einstieg: `src/views/demo/Review.tsx`, `src/review.ts`.
  - Weitere Idee des Nutzers: je Prüfung eine Kachel nur mit Statistik (Zahl, Anteil, Verteilung), ohne die
    Befunde selbst; die Befunde öffnen sich in einem Popup oder einer Detailseite. Mit der Top-10-Lösung
    vergleichen.
  - Fertig, wenn: Vorschlag mit dem Nutzer abgestimmt ist.

### Unplausible Daten
- [ ] T106 Was die Auswertungen sonst noch stört: Bestandsaufnahme
  - Warum: Frühe Daten (T102) und unglaubwürdige Lebensspannen (erledigt, D45) sind nur zwei Fälle.
  - Sammeln: Jahre in der Zukunft, Eltern bei der Geburt zu jung oder zu alt,
    Ereignisse nach dem Tod, Platzhalter statt Namen oder Daten, Dubletten, Daten nur als Text,
    sagenhafte Linien; was die Beispieldateien und die Dateien der Befunde sonst zeigen.
  - Zu klären: je Fall zählen (lokal, nur Zahlen) und entscheiden: ausblenden, kennzeichnen oder in
    „Prüfen“ melden; ein Muster zusammen mit T102 (Untergrenze) und T62.
  - Fertig, wenn: die Liste mit Anzahlen steht und je Fall ein Vorschlag mit dem Nutzer abgestimmt ist.
- [ ] T102 Frühe und sagenhafte Daten: beim Import hinweisen und eine Untergrenze wählen lassen (Befund 11)
  - Beobachtet: In einer Datei mit Königshäusern reichen die Jahre bis -2342; im Steckbrief „-2342–1953“.
    Rund 340 Datumsangaben vor Christus („ABT N BC“, „N BC“, „AFT N BC“, auch „abt. N BC (or …)“), dazu
    rund 400 vor dem Jahr 500. Sie ziehen alle Diagramme in die Länge (T93) und verzerren die Statistik; Lebensspannen über 120 Jahre zählen schon nirgends mehr (D45).
  - Vorschlag des Nutzers: Der Dialog nach dem Import (D42, `QualityDlg`) nennt Geburten vor Christus und
    lässt wählen, ab welchem Jahr die Daten übernommen werden; wer früher liegt, ist ein stiller Filter, der
    überall gilt.
  - Zu klären: Wo der Filter wirkt (Datensatz in `src/data.ts` vor allen Ansichten, gespeichert je Projekt
    in `usr_*`, nie in der GEDCOM-Datei, D2); wie sichtbar er ist (Kopfleiste, Steckbrief „n Personen vor
    Jahr X ausgeblendet“) und wie man ihn wieder ändert; was mit Personen ohne eigenes Datum geschieht,
    deren Vorfahren davor liegen; Vorschlag für die Grenze (Jahr 500? erste Lücke in den Geburten?);
    Darstellung der Jahre vor Christus (T93).
  - Fertig, wenn: Vorschlag mit dem Nutzer abgestimmt ist.
- [ ] T93 Diagramme bei sehr langer Spanne von Jahren (Befund 1)
  - Beobachtet: Übersicht „Wann“ einer Datei mit Geburten von etwa -550 bis 2000: die Jahreszahlen der
    x-Achse überlagern sich zu einem unlesbaren Band; im Satz steht das Jahr vor Christus als „-320“.
  - Zu klären: Wie wählen die Diagramme Schritte und Abstand der Beschriftungen (fester Abstand statt
    Mindestbreite?), welche Diagramme sind betroffen (Übersicht, Verlauf, Statistik, Zeitleiste der
    Fußzeile, Medien), wie werden Jahre vor Christus genannt (Sprache, D4).
  - Auch in der Statistik (Befund 6): „Heiratsalter“ und „Kinder je Familie“ mit Jahrgängen von etwa 300 bis
    2850; Jahreszahlen und die Zahlen „n=…“ darunter überlagern sich; ein Jahrgang 2850 liegt in der Zukunft
    (wohl ein falsches Datum, siehe T106).
  - Noch ungeklärt (Befund 2): In „Wie sie lebten“ endete die Achse bei -50, obwohl die Datei bis in die
    Gegenwart reicht; mit erfundenen Daten nicht nachgestellt.
  - Fertig, wenn: Ursache je Diagramm benannt und ein Vorschlag mit dem Nutzer abgestimmt ist; danach eine
    Aufgabe zum Bauen.

### Prüfen und Korrigieren
- [ ] T83 Manuelle Eingriffe jeder Art als Ganzes konzipieren (später, vor jeder Umsetzung)
  - Warum: Berichtigen, Zusammenführen, Umbenennen und Anmerken sind bisher je Bereich einzeln geplant; sie
    brauchen eine gemeinsame Datenhaltung (`usr_*`), Bedienung und Lesart, bevor eines davon gebaut wird.
  - Fertig, wenn: ein Abschnitt (eigenes Dokument) alle Eingriffe sammelt und als Ganzes beschreibt; die
    betroffenen Aufgaben verweisen darauf und sind danach neu geschnitten.
  - Sammeln: Konsolidieren T71–T73 (Berichtigungen, Ortsblatt, Ortsregel), Räume korrigieren T81,
    Berufe nach Bezeichnung (Fehlschnitte), Schreibweisen von Orten (`curate.rs`), Anmerkungen und Gruppen
    (E3, `usr_view`), Medienordner und Pfadersetzungen (`usr_media_root`), Linien (Zuordnung von Hand).
  - Siehe: docs/konsolidierung.md, docs/raeume.md Abschnitt 4 (R4), docs/statistik.md (Berufe)
- [ ] T104 Halbautomatische Korrekturen und Stapeländerungen
  - Warum: Viele Befunde aus „Prüfen“ haben eine naheliegende Berichtigung; bei Hunderten geht das nicht
    mehr einzeln von Hand.
  - Wunsch des Nutzers: Vorschläge aus den Prüfregeln einzeln oder als Stapel annehmen, mit Vorschau und
    Rücknahme, um die Datenqualität zu heben.
  - Zu klären: welche Befunde einen sicheren Vorschlag haben; Stapel nach Regel, Auswahl oder Kriterium;
    Datenhaltung als Berichtigung (D2, D31, T71); was ein Re-Import damit macht.
  - Voraussetzung: T83, T71.
  - Fertig, wenn: das Konzept mit dem Nutzer abgestimmt ist und in `docs/konsolidierung.md` steht.
- [ ] T105 Berichtigte Daten zurück in Zielsysteme (Ancestry und andere)
  - Warum: Berichtigungen nützen erst, wenn sie im Programm ankommen, in dem der Baum gepflegt wird.
  - Zu klären: was jedes Zielsystem annimmt (Ancestry, RootsMagic, MyHeritage, Gramps: neuer Baum aus
    GEDCOM, Abgleich, nur von Hand), welche Form die Ausgabe braucht (Kopie wie D43, im Dialekt des Ziels;
    Arbeitsliste zum Nachtragen), was dabei verloren geht (Medien, Quellen, Kennungen, T3).
  - Fertig, wenn: je Zielsystem Weg und Grenzen dokumentiert und ein Vorschlag mit dem Nutzer abgestimmt ist.
  - Siehe: docs/konsolidierung.md (Ausgabe), D43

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
- [ ] T96 Steckbrief „Wo“: zu viel Information zerstört die Lesbarkeit (Befund 5)
  - Beobachtet: Der Text links reiht Umzugsarten, Linien mit jeder Station ihres Wegs, Abstechern und
    Auswanderern aneinander, fast jedes Wort ist ein Verweis. Unter der Karte ein Band aus Dutzenden
    Abschnitten, die meisten auf „a…“ gekürzt, darunter lange Erklärsätze. Der Tooltip eines Abschnitts
    wiederholt sich („around X · Jahre · Click for more details … · around X · lived Jahre“).
  - Zu klären: Was der Steckbrief je Modul höchstens sagt (Sätze, Verweise, Linien), was in die Ansicht
    dahinter gehört (Verlauf, Karte); ob das Band unter der Karte schmale Abschnitte zusammenfasst oder
    weglässt; ein Muster für Tooltips (Was · wann · wie viele, Hinweis auf den Klick einmal); ob die
    Erklärsätze unter die Info-Taste gehören. Gilt wohl für alle Module des Steckbriefs (`docs/uebersicht.md`).
  - Fertig, wenn: Ursache benannt und ein Vorschlag mit dem Nutzer abgestimmt ist.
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

### Prüfen und Korrigieren
- [ ] T70 Konsolidieren: zählen, wie weit die Verzeichnisse die Zugehörigkeit zur Zeit tragen
  - Warum: Die Vorgabe der Ortsregel (D31) hängt daran; Kreise haben in den mitgelieferten Daten lückenhafte Jahre.
  - Fertig, wenn: für beide Beispieldateien steht fest, welcher Anteil der Ereignisse sich ohne Netz je Ebene zeitgerecht zuordnen lässt (nur Zahlen), und was das volle GOV dazu liefern würde.
  - Siehe: docs/konsolidierung.md Abschnitt 7
- [ ] T71 Konsolidieren: Fundament
  - Vor Beginn: die offenen Punkte des Konzepts (Abschnitt 11, Nr. 4 bis 7) mit dem Nutzer ausführlich klären.
  - Warum: Ohne Berichtigungen als eigene Daten gibt es nichts, worauf die Werkbank arbeitet.
  - Fertig, wenn: eine Berichtigung (Name, Ort eines Ereignisses) lässt sich von Hand setzen, mit Grund und Beleg; die dritte Lesart „Berichtigt“ gilt in allen Ansichten; berichtigte Werte sind gekennzeichnet; Protokoll mit Rücknahme.
  - Siehe: docs/konsolidierung.md Abschnitte 1, 5 und 10
- [ ] T72 Konsolidieren: Bereich und Ortsblatt
  - Warum: Orte sind der größte und lohnendste Teil; die Fehler der Ortsauflösung lassen sich nur dort von Hand beheben.
  - Fertig, wenn: Bereich „Konsolidieren“ mit Fällen je Ort; Ortsblatt mit Schreibweisen, Kandidaten und Lebenswegen auf der Karte, Lage von Hand, Zusammenlegen und Trennen, Stätte in einem Ort.
  - Siehe: docs/konsolidierung.md Abschnitte 4.1 und 4.2
- [ ] T73 Konsolidieren: Ortsregel, Standardform und Zeitstrahl der Zugehörigkeit
  - Warum: Erst die Regel macht aus berichtigten Orten einheitliche, und die Zugehörigkeit zur Zeit ist die Vorgabe (D31).
  - Fertig, wenn: Ortsregel je Projekt; Standardform als Vorschau je Ort; Zeitstrahl der Zugehörigkeit mit den Ereignissen; Befunde zur Zeit; Wissen und Verweise aus den Verzeichnissen.
  - Siehe: docs/konsolidierung.md Abschnitte 4.3, 7 und 8
- [ ] T81 Räume korrigieren (R4)
  - Wartet auf T83 (Konzept für manuelle Eingriffe).
  - Fertig, wenn: Räume lassen sich zusammenlegen, teilen und umbenennen (`usr_room`), die Korrektur
    übersteht einen Re-Import.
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
