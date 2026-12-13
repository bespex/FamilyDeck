# ROADMAP: FamilyDeck erste Version

<!-- Vom Nutzer freigegeben am 2026-12-11. Status: [ ] offen, [~] in Arbeit, [x] erledigt. -->

Ziel: Eine Desktop-App für Linux, die Ancestry-GEDCOM-Dateien tolerant einliest, über Dashboard,
Statistik, Karte und Graph auf Anforderung erschließt und Re-Importe ohne Verlust eigener Daten übersteht.

Stand: 2026-12-12

## E1: Oberflächen-Gerüst

Status: erledigt

Ergebnis: Die App läuft mit Projektordnern, Übersicht, Medien und einem Demo-Projekt, in dem alle Ansichten arbeiten; der Nutzer hat die Bedienung am 2026-12-11 bestätigt.

## E2: GEDCOM lesen und Projekte

Status: in Arbeit

Ziel: Echte Daten fließen in die Ansichten; Projekte lassen sich anlegen und öffnen.

Voraussetzung: E1

- [x] T10 GEDCOM-Leser: Zeichen, Zeilen, Datensätze, tolerant mit Bericht
- [x] T11 Datumsleser mit deutschen und englischen Formen
- [x] T12 Ancestry-Dialekt
- [x] T13 Projektordner und SQLite-Schema (Identität, `imp_*`, `usr_*`)
- [x] T25 RootsMagic-Dialekt
- [x] T14 Erster Import in ein neues Projekt mit Bericht
- [x] T15 Echte Daten in Personenliste, Seitenleiste und Übersicht
- [x] T16 Medien aus lokalen Dateiverweisen
- [x] T23 Medien mit unpassendem Pfad findig suchen
- [x] T22 Dateien über ein eigenes Protokoll ausliefern statt über die Asset-Freigabe
- [x] T19 Medienansicht schnell machen
- [x] T20 Medien in Reitern und Gruppen, mit Jahresleiste
- [x] T35 Medien: Inhaltsleiste, offene Gruppen und Sortierung nach Datum
- [ ] T31 Medienansicht: Alben und Tabelle

Prüfung: Beide Beispieldateien sind als Projekte importiert, der Bericht nennt jede Abweichung, die Personenliste stimmt mit Ancestry überein.

## E3: Re-Import und eigene Daten

Status: offen

Ziel: Neue Fassungen der GEDCOM-Datei lassen sich einspielen; Anmerkungen, Tags, Forschungsstand und Gruppen bleiben erhalten.

Voraussetzung: E2, T3

Prüfung: Re-Import einer geänderten Fassung zeigt die Vorschau richtig, unsichere Fälle stehen in „Prüfen“, keine eigene Angabe geht verloren.

## E4: Dashboard, Statistik und Vergleich

Status: in Arbeit

Ziel: Die Übersicht ist fest gestaltet (Kompakt und Steckbrief, D16); Statistik und Vergleich rechnen mit echten Daten, Drill-Down überall.

Voraussetzung: E2

- [x] T32 Testlauf für TypeScript mit erfundenem Kleindatensatz
- [x] T33 Bezugsperson und Projektwerte im Projekt speichern
- [x] T30 Absprung aus der Übersicht und Zurück in einem Schritt
- [x] T26 Gerüst der Übersicht: Kompakt und Steckbrief mit den Modulen `when` und `who`
- [x] T27 Module `life`, `cmp` und `check`
- [x] T28 Module `kin`, `where` und `media`
- [~] T29 Steckbrief vervollständigen, alte Übersicht entfernen, Abnahme
- [x] T45 Auswahl unten in der rechten Seitenleiste statt als Leiste über den Ansichten
- [ ] T42 Statistik: Mindestzahlen, Fälle je Balken und Hinweis bei zu wenigen Fällen
- [ ] T43 Statistik: Karten auf ehrliche Aussagen umstellen
- [ ] T44 Statistik: Karte Vollständigkeit der Erfassung

Prüfung: Jede Zahl führt per Klick zu den Personen dahinter; Unsicheres ist ausgewiesen; die Übersicht erfüllt `docs/uebersicht.md` Abschnitt 7.

## E5: Karte und Orte

Status: in Arbeit

Ziel: Orte werden aufgelöst und korrigiert, die Karte zeigt Stationen und Wanderungen über die Zeit.

Voraussetzung: E2; T2 erst für T46 (Grundkarte)

- [x] T37 Ortsverzeichnis und Ebenen je Ortsteil
- [x] T38 Kuratierte Orte: Schreibweisen desselben Ortes zusammenführen
- [x] T39 Region je Ebene und Wanderungen zwischen kuratierten Orten
- [x] T40 Orte: Kuratiert und Original umschalten
- [x] T41 Orte mit Koordinaten: GeoNames-Auszug mitliefern
- [~] T46 Karte mit echten Orten
- [~] T64 Regionale Prüfregeln und Eigenschaften je Ort
- [ ] T48 Stationen nach Ereignisart wählen
- [x] T47 Mini-GOV laden und lesen

Prüfung: Keine Wanderung zwischen Schreibweisen desselben Ortes; über 90 % der Ereignisse der Beispieldateien liegen auf der Karte, Mehrdeutiges ist in „Prüfen“ lösbar.

## E6: Graph und Weitergabe

Status: offen

Ziel: Vorfahren, Nachkommen und Verwandtschaftspfad auf Anforderung; Projekte und Anmerkungen lassen sich exportieren.

Voraussetzung: E3

Prüfung: Ein exportiertes `.familydeck`-Archiv öffnet auf einem zweiten Rechner vollständig; der KI-Export trägt den Zusammenhang jeder Anmerkung.

## E7: Baum-Leinwand

Status: in Arbeit

Ziel: Der ganze Baum eines echten Projekts ist in der App flüssig zu durchfahren: verschieben, stufenlos zoomen, Rechteck aufziehen, Personen wählen (D25).

Voraussetzung: E2

- [x] T49 Baum-Leinwand: Anordnung des ganzen Baums
- [x] T50 Baum-Leinwand: Renderer mit Kamera und stetiger Darstellung
- [x] T51 Baum-Leinwand: Ansicht im Rahmen mit schwebenden Tafeln
- [x] T52 Baum-Leinwand: Auswahl als Hervorhebung, Färben nach Merkmal
- [x] T54 Baum-Leinwand: eigenständige Stammbäume als Flächen, dreistufig umschaltbar
- [x] T55 Baum-Leinwand: Personensuche, die wählt und hinfährt
- [~] T53 Baum-Leinwand: Messung in der App mit den Beispieldateien

Prüfung: Beide Beispieldateien lassen sich in der App ohne Ruckeln zoomen und verschieben; keine Linie läuft quer durch eine Zeile.

## E8: Baum-Leinwand: Zeigen und Filtern

Status: in Arbeit

Ziel: Im Baum lässt sich jede Frage an die Personen stellen: eingrenzen, wen es betrifft, und zeigen, was man an ihnen sehen will (D28).

Voraussetzung: E7

- [x] T56 Kriterien-Register und Auswahl um Kriterien erweitert
- [x] T57 Tafel „Zeigen“: Suche, Vorschau, Eingrenzen, Legende
- [x] T58 Wertebereiche: Schieber, Verlauf, Abspielen
- [x] T59 Verwandtschaft: Bezüge zu einer oder zwei Personen
- [x] T60 Treffer: durchlaufen und je Stammbaum zählen
- [x] T61 Struktur des Baums und Beziehungslinien
- [x] T63 Verwandte der gewählten Person bis zu wählbarer Tiefe hervorheben
- [ ] T62 Unstimmiges über „Prüfen“ und Kriterien, die der Kern liefern muss

Prüfung: Die Fragen aus `docs/baum-filter.md` Abschnitt 2 lassen sich in beiden Beispieldateien stellen, ohne dass der Baum beim Ziehen eines Schiebers ruckelt.

## E9: Windows-Version

Status: in Arbeit

Ziel: FamilyDeck lässt sich unter Windows installieren und läuft dort wie unter Linux.

Voraussetzung: T67 braucht einen Rechner mit Windows; T68 die Entscheidung zur Signatur (T69)

- [x] T65 Ordner für Einstellungen, Zustand, Cache und Daten unter Windows
- [x] T66 Windows-Build in GitHub Actions: Installer und Tests
- [ ] T67 Auf echtem Windows prüfen und nachbessern
- [ ] T68 Windows-Installer veröffentlichen

Prüfung: Der Installer aus der Release-Seite installiert ohne Handgriffe; ein Projekt mit Medien öffnet, alle Ansichten laufen; die Tests sind in der CI unter Windows grün.

## E10: Konsolidieren: Fundament und Orte

Status: in Arbeit

Ziel: Berichtigungen liegen als eigene Daten neben der Datei, und Orte lassen sich an einer Werkbank berichtigen und vereinheitlichen.

Voraussetzung: D31; Konzept in `docs/konsolidierung.md`

- [x] T74 Ortsauskunft: alles über einen Ort auf einem Blatt, mit Verweisen
- [ ] T70 Konsolidieren: zählen, wie weit die Verzeichnisse die Zugehörigkeit zur Zeit tragen
- [ ] T71 Konsolidieren: Fundament
- [ ] T72 Konsolidieren: Bereich und Ortsblatt
- [ ] T73 Konsolidieren: Ortsregel, Standardform und Zeitstrahl der Zugehörigkeit

Prüfung: Ein falsch gelegter Ort einer Beispieldatei lässt sich im Ortsblatt berichtigen; Karte, Statistik und Baum rechnen in der Lesart „Berichtigt“ damit; die GEDCOM-Datei ist unverändert.

## E11: Räume und Linien

Status: in Arbeit

Ziel: Umzüge, Vergleiche und Statistik rechnen auf „Raum um X“ statt auf Verwaltungsgrenzen, und jede Linie zeigt ihren Weg über die Generationen.

Voraussetzung: Koordinaten der Orte (E5)

- [x] T78 Räume berechnen (R1)
- [x] T79 Räume in den Auswertungen (R2)
- [x] T80 Linien und ihre Wege (R3)
- [ ] T81 Räume korrigieren (R4)
- [x] T82 Räume im Kern vorberechnen (R5)

Prüfung: In einer erfundenen Testfamilie verschwinden die Umzüge zwischen Nachbarkreisen, und zwei Linien eines Namens mit Abstecher und Auswanderung werden richtig erkannt.

## Später

- Konsolidieren, weitere Schritte (`docs/konsolidierung.md` Abschnitt 10): Regeln und Stapel, Namen, Ausgabe (Arbeitsliste, konsolidierter Export, Einarbeiten in die Datei), Dubletten, Re-Import der Berichtigungen.
- Weitere Dialekte und GEDCOM 7 (I5).
- MCP-Server und Web-Betrachter (I1, I2).
