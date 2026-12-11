# TODO

<!-- Nächste Kennungen: T19, I7. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->
- [ ] T1 Roadmap E1–E6 freigeben
  - Siehe: ROADMAP.md
- [ ] T2 Online-Dienste bestätigen: OpenFreeMap, GeoNames offline, GOV und Nominatim auf Knopfdruck
  - Siehe: docs/online-dienste.md
- [ ] T3 Bleiben Ancestry-Personen-IDs (XREF) zwischen zwei Exporten desselben Baums gleich?
  - Warum: Davon hängt ab, wie sicher der Re-Import Personen wiedererkennt.
  - Fertig, wenn: zwei Exporte desselben Baums im Abstand einiger Tage verglichen sind.
  - Teilbefund: RootsMagic übernimmt dieselben IDs als `_AMTID`; das spricht für Stabilität.

## Aufgaben
- [ ] T18 Review des Gerüsts
  - Warum: Bevor E1 weitergeht, Code, Doku und Bedienung des Gerüsts prüfen und Schwächen früh beheben.
  - Fertig, wenn: Befunde sind behoben oder als Aufgaben eingetragen, der Nutzer hat die Bedienung gesehen.
  - [ ] Rust-Kern: `gedcom/`, `media.rs`, `project.rs` gegen `docs/gedcom.md` §6 und D9 (Sonderfälle, Fehlerwege)
  - [ ] Tauri-Befehle und Asset-Freigabe: nur Projektordner und genannte Medien, CSP
  - [ ] Oberfläche: nur `var(--sx-…)`, alle Texte über `t()` mit Deutsch, Geplantes gekennzeichnet
  - [ ] Echte App mit der Kopie unter `.scratch/Beispieldaten/rootsmagic-kopie` und mit `testdata/` durchklicken
  - Siehe: .scratch/prompts/review-geruest.md
- [~] T6 Fensterrahmen: Ansichtsleiste, Auswahlleiste, Seitenleiste, Zeitleiste
  - Fertig, wenn: Auswahl mit Chips, Zurück und Gruppen wirkt in allen Ansichten.
  - Stand: Rahmen steht; Auswahl, Zurück, Gruppen und Zeitleiste sind noch Platzhalter.
  - Siehe: docs/konzept.md#2-bedienphilosophie
- [~] T7 Alle Ansichten als Gerüst mit erfundenen Demodaten
  - Warum: Bedienung beurteilen, bevor echte Daten fließen (D5).
  - Stand: Übersicht und Medien laufen mit echten Daten, die übrigen Ansichten zeigen, was geplant ist.
  - Siehe: .scratch/clickdummy/index.html (Vorbild), docs/konzept.md#4-ansichten
- [~] T8 Befehlspalette, Kontextmenü und Tastenkürzel
  - Stand: Palette (Strg K) und Tastenkürzel laufen; Kontextmenü fehlt.
- [ ] T10 GEDCOM-Leser: Zeichen, Zeilen, Datensätze, tolerant mit Bericht
  - Fertig, wenn: beide Beispieldateien und erfundene Problemdateien ohne Abbruch gelesen werden.
  - Siehe: docs/gedcom.md#2-schichten-des-lesers
- [ ] T11 Datumsleser mit deutschen und englischen Formen
  - Fertig, wenn: alle Datumsformen der Beispieldateien erkannt oder als Text ausgewiesen sind.
  - Siehe: docs/gedcom.md#3-datumsleser
- [ ] T12 Ancestry-Dialekt
  - Siehe: docs/gedcom.md#5-ancestry-dialekt
- [~] T13 Projektordner und SQLite-Schema (Identität, `imp_*`, `usr_*`)
  - Stand: Projektordner nach D9 läuft (`.kindeck/project.json`, `media.json`); SQLite fehlt.
  - Siehe: docs/architektur.md#4-datenmodell
- [ ] T14 Erster Import in ein neues Projekt mit Bericht
- [ ] T15 Echte Daten in Personenliste, Seitenleiste und Übersicht
- [~] T16 Medien aus lokalen Dateiverweisen
  - Warum: Bilder und Dokumente zu Personen zeigen, ohne sie von Ancestry zu holen (D8).
  - Fertig, wenn: alle Verweise des RootsMagic-Exports werden aufgelöst (relativ zur GEDCOM-Datei, `\` als Trenner, Umlaute, Leerzeichen), fehlende stehen im Bericht, Vorschaubilder erscheinen in der Seitenleiste.
  - [x] Auflösung relativ, ohne Groß-/Kleinschreibung und nach Dateiname; Übernehmen ins Projekt
  - [ ] Pfadersetzung für ganze Ordner (alter Pfad → neuer Pfad) in den Einstellungen des Projekts
  - [~] RootsMagic-Dialekt: erkannt, eingebettete `OBJE` gelesen; `_UID`, `_AMTID` noch nicht ausgewertet
  - [x] erfundene Testdatei mit Medienordner in `testdata/`
  - [ ] Vorschaubilder verkleinert zwischenspeichern (`~/.cache/kindeck`), statt Originale zu laden
  - Siehe: docs/gedcom.md#6-medien-und-dateiverweise-d8

## Ideen
<!-- Entwürfe. Nicht ohne ausdrückliche Freigabe umsetzen. -->
- I1 MCP-Server
  - KinDeck stellt Projekt, Auswahl und Anmerkungen einer KI über MCP bereit, damit sie Fragen direkt
    beantwortet und Rechercheschritte vorschlägt (Konvention: kit `docs/mcp.md`).
- I2 Web-Betrachter für exportierte Projekte
  - Dieselbe Oberfläche im Browser, liest ein `.kindeck`-Archiv nur lesend; liefe auch auf dem iPad.
- I3 Historische Grenzen und Karten
  - Zuschaltbare Ebene mit Grenzen von 1815, 1871, 1914, 1937; Quelle offen.
- I4 Forschungsaufträge aus Lücken
  - Aus „unbekannten Eltern“, fehlenden Daten und Anmerkungen werden Aufgaben mit Vorschlag der Quelle.
- I5 Weitere Dialekte
  - MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`).
