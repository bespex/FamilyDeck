# ROADMAP: KinDeck erste Version

<!-- Entwurf zur Freigabe (T1). Status: [ ] offen, [~] in Arbeit, [x] erledigt. -->

Ziel: Eine Desktop-App für Linux, die Ancestry-GEDCOM-Dateien tolerant einliest, über Dashboard,
Statistik, Karte und Graph auf Anforderung erschließt und Re-Importe ohne Verlust eigener Daten übersteht.

Stand: 2026-12-11

## E1: Oberflächen-Gerüst

Status: in Arbeit

Ziel: Die App läuft mit allen Ansichten und Demodaten; die Bedienung lässt sich beurteilen, Geplantes ist sichtbar gekennzeichnet.

Voraussetzung: T1 (Arbeit begonnen, Freigabe der Roadmap steht noch aus)

- [ ] T18 Review des Gerüsts
- [ ] T21 Beim Einspielen einer Datei den Projektordner wählen lassen
- [x] T5 Tauri-Gerüst mit kit, Einstellungen und Sprachumschaltung
- [~] T6 Fensterrahmen: Ansichtsleiste, Auswahlleiste, Seitenleiste, Zeitleiste
- [~] T7 Alle Ansichten als Gerüst mit erfundenen Demodaten
- [~] T8 Befehlspalette, Kontextmenü und Tastenkürzel
- [x] T9 Geplante Funktionen sichtbar kennzeichnen (blass, Etappe, Hinweis beim Klick)

Prüfung: Der Nutzer klickt sich durch die App und bestätigt die Bedienung.

## E2: GEDCOM lesen und Projekte

Status: offen

Ziel: Echte Daten fließen in die Ansichten; Projekte lassen sich anlegen und öffnen.

Voraussetzung: E1

- [ ] T10 GEDCOM-Leser: Zeichen, Zeilen, Datensätze, tolerant mit Bericht
- [ ] T11 Datumsleser mit deutschen und englischen Formen
- [ ] T12 Ancestry-Dialekt
- [~] T13 Projektordner und SQLite-Schema (Identität, `imp_*`, `usr_*`)
- [ ] T14 Erster Import in ein neues Projekt mit Bericht
- [ ] T15 Echte Daten in Personenliste, Seitenleiste und Übersicht
- [~] T16 Medien aus lokalen Dateiverweisen
- [ ] T19 Medienansicht schnell machen
- [ ] T20 Medien in Reitern und Gruppen, mit Jahresleiste

Prüfung: Beide Beispieldateien sind als Projekte importiert, der Bericht nennt jede Abweichung, die Personenliste stimmt mit Ancestry überein.

## E3: Re-Import und eigene Daten

Status: offen

Ziel: Neue Fassungen der GEDCOM-Datei lassen sich einspielen; Anmerkungen, Tags, Forschungsstand und Gruppen bleiben erhalten.

Voraussetzung: E2, T3

Prüfung: Re-Import einer geänderten Fassung zeigt die Vorschau richtig, unsichere Fälle stehen in „Prüfen“, keine eigene Angabe geht verloren.

## E4: Dashboard, Statistik und Vergleich

Status: offen

Ziel: Kacheln, Statistiken und Vergleich rechnen mit echten Daten, Drill-Down überall, Kacheln anordnen.

Voraussetzung: E2

Prüfung: Jede Zahl führt per Klick zu den Personen dahinter; Unsicheres ist ausgewiesen.

## E5: Karte und Orte

Status: offen

Ziel: Orte werden aufgelöst und korrigiert, die Karte zeigt Stationen und Wanderungen über die Zeit.

Voraussetzung: E2, T2

Prüfung: Über 90 % der Ereignisse der Beispieldateien liegen auf der Karte, Mehrdeutiges ist in „Prüfen“ lösbar.

## E6: Graph und Weitergabe

Status: offen

Ziel: Vorfahren, Nachkommen und Verwandtschaftspfad auf Anforderung; Projekte und Anmerkungen lassen sich exportieren.

Voraussetzung: E3

Prüfung: Ein exportiertes `.kindeck`-Archiv öffnet auf einem zweiten Rechner vollständig; der KI-Export trägt den Zusammenhang jeder Anmerkung.

## Später

- Windows-Build mit Installer über GitHub Actions.
- Weitere Dialekte und GEDCOM 7 (I5).
- MCP-Server und Web-Betrachter (I1, I2).
