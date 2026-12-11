# TODO

<!-- Nächste Kennungen: T35, I8. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->
- [ ] T2 Online-Dienste bestätigen: OpenFreeMap, GeoNames offline, GOV und Nominatim auf Knopfdruck
  - Siehe: docs/online-dienste.md
- [ ] T3 Bleiben Ancestry-Personen-IDs (XREF) zwischen zwei Exporten desselben Baums gleich?
  - Warum: Davon hängt ab, wie sicher der Re-Import Personen wiedererkennt.
  - Fertig, wenn: zwei Exporte desselben Baums im Abstand einiger Tage verglichen sind.
  - Teilbefund: RootsMagic übernimmt dieselben IDs als `_AMTID`; das spricht für Stabilität.

## Aufgaben
- [ ] T24 `@@` im Wert und Unterschiede von GEDCOM 7.0 in der Bedeutungsschicht
  - Warum: 5.5.1 schreibt ein `@` im Text doppelt, 7.0 benennt Tags um und ändert Strukturen (`NOTE`/`SNOTE`, `EXID`, `PHRASE`); beides liest die Schicht bisher wörtlich.
  - Fertig, wenn: eine erfundene 7.0-Datei und eine mit `@@` dasselbe Modell ergeben wie ihre 5.5.1-Entsprechung.
  - Siehe: docs/gedcom.md#2-schichten-des-lesers
- [ ] T31 Medienansicht: Alben und Tabelle
  - Warum: Aus dem Konzept „Medien gliedern“ fehlen der Reiter Alben (Ancestry `_ALBU`, nur im Dialekt-Modul) und die Liste als Tabelle.
  - Fertig, wenn: Ein Ancestry-Export mit Alben zeigt den Reiter, ohne Alben fehlt er; jede Gruppe lässt sich als Tabelle zeigen.
  - Siehe: docs/konzept.md (Medien gliedern)
- [ ] T32 Testlauf für TypeScript mit erfundenem Kleindatensatz
  - Warum: Module und Satzvorlagen der Übersicht sind reine Funktionen mit Bedingungen; ohne Testlauf bleibt „kein Satz unter der Mindestzahl“ unprüfbar.
  - Fertig, wenn: `npm test` läuft und in `docs/architektur.md#3-quellcode` bei den Prüfungen steht; ein erfundener Datensatz mit unter 20 Personen und einer mit genug Personen liegen als Fixtures vor; ein erster Test rechnet `metrics()` darauf.
  - [ ] Vor dem Einbau prüfen: Vitest zur eingesetzten Vite-Fassung, sonst `node --test`
  - Siehe: docs/uebersicht.md#8-umsetzung-in-schritten
- [ ] T33 Ausgangsperson und Projektwerte im Projekt speichern
  - Warum: Ahnenfächer und Graph brauchen einen Ausgangspunkt, die Übersicht merkt ihre Darstellung je Projekt (D17); beides sind eigene Daten und überstehen den Re-Import.
  - Fertig, wenn: „Als Ausgangspunkt“ in Seitenleiste und Rechtsklick setzt die Person, sie ist nach Neustart noch da; ohne Wahl gilt die jüngste Person mit Elternteil; der Graph öffnet ohne gewählte Person mit ihren Vorfahren und nennt die Vorgabe.
  - [ ] Kern: Projektwerte lesen und schreiben (`usr_view`, `kind = 'project'`), Rust-Test; Befehle in Tauri und `backend.ts`
  - [ ] `overviewLayout` im selben Wert, noch ohne Oberfläche (kommt mit T26)
  - Siehe: docs/uebersicht.md#3-die-module, docs/uebersicht.md#8-umsetzung-in-schritten
- [ ] T30 Absprung aus der Übersicht und Zurück in einem Schritt
  - Warum: Die Übersicht soll in die Analyse führen, nicht nur an Ort und Stelle filtern; vor den Modulen gebaut, damit jedes seine Elemente gleich richtig verdrahtet.
  - Fertig, wenn: Klick auf ein Element der heutigen Übersicht grenzt ein und öffnet die zuständige Ansicht, Tooltip nennt Ziel und Eingrenzung, Zurück stellt Ansicht und Auswahl in einem Schritt wieder her; Umschalt+Klick zeigt die Personen, Rechtsklick bietet „Nur eingrenzen“; in den übrigen Ansichten bleibt P3.
  - [ ] Verlauf merkt Auswahl und Ansicht je Schritt
  - [ ] Auswahl um `born` und `move` erweitern, mit Chip und Test
  - Siehe: docs/uebersicht.md#5-bedienung
- [ ] T26 Gerüst der Übersicht: Kompakt und Steckbrief mit den Modulen `when` und `who`
  - Warum: Ein Modell für beide Darstellungen; mit zwei fertigen Modulen steht der ganze Weg von der Rechnung über den Satz bis zum Bild einmal.
  - Fertig, wenn: Umschalter im Kopf, je Projekt gemerkt; Kompakt in der festen Aufteilung, Steckbrief als Kapitelfolge; `when` und `who` mit Satz, kleinem und großem Bild und Absprung, für Demo und echtes Projekt; die sechs übrigen Module stehen an ihrem Platz als geplant; Kennzahlreihe, „+ Karte“ und `Dash.tsx` sind entfernt.
  - [ ] Modultyp, Satz als `{ key, values }`, Mindestzahlen als Konstanten; Tests für beide Module mit beiden Fixtures
  - [ ] Vorlagen deutsch und englisch, Mehrzahl über `plural()`
  - Siehe: docs/uebersicht.md#2-inhaltsmodell, docs/uebersicht.md#8-umsetzung-in-schritten
- [ ] T27 Module `life`, `cmp` und `check`
  - Warum: Ihre Zahlen gibt es schon in Statistik, Vergleich und Prüfen; es fehlen Bedingungen, Sätze und kleine Bilder.
  - Fertig, wenn: alle drei mit Satz, Ersatzsatz, Bild und Absprung in beiden Darstellungen; `cmp` ohne Gruppe nimmt die zwei größten Regionen, bei nur einer den Hinweis; ein Klick auf eine Prüfart öffnet „Prüfen“ nach ihr gefiltert.
  - [ ] Prüfpunkte bekommen eine Art, „Prüfen“ einen Filter danach
  - [ ] Linienbild (Lebensspanne, Kindersterblichkeit je 50 Jahre) und Ring in `Charts.tsx`
  - Siehe: docs/uebersicht.md#4-texte-aus-satzvorlagen
- [ ] T28 Module `kin`, `where` und `media`
  - Warum: die drei Module mit eigenem Bild: Ahnenfächer, Orte mit Regionenband, Vorschaureihe.
  - Fertig, wenn: Fächer über 7 Generationen von der Ausgangsperson mit Klick auf Feld, Lücke und Mitte und „Andere Person …“; `where` mit Kreisen und Bögen im Demo-Projekt, sonst Balken und Band, Karte als geplant (E5); `media` mit Vorschauen, ohne Medien als flaches Modul.
  - [ ] Regionenfolge (häufigste Region je Generation) als eigene Funktion: auch der Kopf des Steckbriefs braucht sie
  - Siehe: docs/uebersicht.md#3-die-module
- [ ] T29 Steckbrief vervollständigen, alte Übersicht entfernen, Abnahme
  - Warum: Erst mit Kopf, Inhaltszeile und Kapitel „Die Datei“ ist der Steckbrief ein Bericht; danach kann das Alte weg.
  - Fertig, wenn: `docs/uebersicht.md` Abschnitt 7 erfüllt ist, geprüft mit beiden Beispieldateien, dem Demo-Projekt und der Datei mit wenigen Personen; Kompakt passt auf 1280 × 760.
  - [ ] Kopf: Einleitungssatz, Kennzahlen, Auswahl, „eingelesen am …“; Inhaltszeile; „Im Steckbrief weiterlesen“; Export als geplant (E6)
  - [ ] Karten „Die Datei“ und „Einlesen“ in Kopf, Kapitel und `check` überführen; `basis` als Fußzeile und Tooltip
  - [ ] Doku nachziehen: `docs/gedcom.md` (Kachel „Einlesen“), Karte in `AGENTS.md`
  - Siehe: docs/uebersicht.md#7-fertig-wenn

## Ideen
<!-- Entwürfe. Nicht ohne ausdrückliche Freigabe umsetzen. -->
- I1 MCP-Server
  - KinDeck stellt Projekt, Auswahl und Anmerkungen einer KI über MCP bereit, damit sie Fragen direkt
    beantwortet und Rechercheschritte vorschlägt (Konvention: kit `docs/mcp.md`).
  - Weg 1 zu KI in KinDeck; Weg 2 ist I7.
- I7 KI-Analysen direkt in KinDeck
  - Fertige und eigene Prompts für Stammbäume, an eine lokale KI oder einen Dienst (Claude, Gemini,
    Codex); Ergebnis als Bericht oder kleine Fundstücke im Dashboard. Daten nur mit Zustimmung, sparsam
    oder anonymisiert über Kennungen. Ergänzt I1.
  - Siehe: docs/ki-entwurf.md
- I2 Web-Betrachter für exportierte Projekte
  - Dieselbe Oberfläche im Browser, liest ein `.kindeck`-Archiv nur lesend; liefe auch auf dem iPad.
- I3 Historische Grenzen und Karten
  - Zuschaltbare Ebene mit Grenzen von 1815, 1871, 1914, 1937; Quelle offen.
- I4 Forschungsaufträge aus Lücken
  - Aus „unbekannten Eltern“, fehlenden Daten und Anmerkungen werden Aufgaben mit Vorschlag der Quelle.
- I5 Weitere Dialekte
  - MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`).
