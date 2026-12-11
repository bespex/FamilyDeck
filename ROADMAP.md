# ROADMAP: FamilyDeck erste Version

<!-- Vom Nutzer freigegeben am 2026-12-11. Status: [ ] offen, [~] in Arbeit, [x] erledigt. -->

Ziel: Eine Desktop-App für Linux, die Ancestry-GEDCOM-Dateien tolerant einliest, über Dashboard,
Statistik, Karte und Graph auf Anforderung erschließt und Re-Importe ohne Verlust eigener Daten übersteht.

Stand: 2026-12-11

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
- [x] T33 Ausgangsperson und Projektwerte im Projekt speichern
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
- [ ] T46 Karte mit echten Orten
- [ ] T48 Stationen nach Ereignisart wählen
- [x] T47 Mini-GOV laden und lesen

Prüfung: Keine Wanderung zwischen Schreibweisen desselben Ortes; über 90 % der Ereignisse der Beispieldateien liegen auf der Karte, Mehrdeutiges ist in „Prüfen“ lösbar.

## E6: Graph und Weitergabe

Status: offen

Ziel: Vorfahren, Nachkommen und Verwandtschaftspfad auf Anforderung; Projekte und Anmerkungen lassen sich exportieren.

Voraussetzung: E3

Prüfung: Ein exportiertes `.familydeck`-Archiv öffnet auf einem zweiten Rechner vollständig; der KI-Export trägt den Zusammenhang jeder Anmerkung.

## Später

- Windows-Build mit Installer über GitHub Actions.
- Weitere Dialekte und GEDCOM 7 (I5).
- MCP-Server und Web-Betrachter (I1, I2).
