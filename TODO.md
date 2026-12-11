# TODO

<!-- Nächste Kennungen: T16, I6. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->
- [ ] T1 Roadmap E1–E6 freigeben
  - Siehe: ROADMAP.md
- [ ] T2 Online-Dienste bestätigen: OpenFreeMap, GeoNames offline, GOV und Nominatim auf Knopfdruck
  - Siehe: docs/online-dienste.md
- [ ] T3 Bleiben Ancestry-Personen-IDs (XREF) zwischen zwei Exporten desselben Baums gleich?
  - Warum: Davon hängt ab, wie sicher der Re-Import Personen wiedererkennt.
  - Fertig, wenn: zwei Exporte desselben Baums im Abstand einiger Tage verglichen sind.

## Aufgaben
- [ ] T5 Tauri-Gerüst mit kit, Einstellungen und Sprachumschaltung
  - Fertig, wenn: `./run.sh` startet die App unter Linux, Farbthema und Sprache lassen sich wählen.
- [ ] T6 Fensterrahmen: Ansichtsleiste, Auswahlleiste, Seitenleiste, Zeitleiste
  - Fertig, wenn: Auswahl mit Chips, Zurück und Gruppen wirkt in allen Ansichten.
  - Siehe: docs/konzept.md#2-bedienphilosophie
- [ ] T7 Alle Ansichten als Gerüst mit erfundenen Demodaten
  - Warum: Bedienung beurteilen, bevor echte Daten fließen (D5).
  - Siehe: .scratch/clickdummy/index.html (Vorbild), docs/konzept.md#4-ansichten
- [ ] T8 Befehlspalette, Kontextmenü und Tastenkürzel
- [ ] T9 Geplante Funktionen sichtbar kennzeichnen (blass, Etappe, Hinweis beim Klick)
- [ ] T10 GEDCOM-Leser: Zeichen, Zeilen, Datensätze, tolerant mit Bericht
  - Fertig, wenn: beide Beispieldateien und erfundene Problemdateien ohne Abbruch gelesen werden.
  - Siehe: docs/gedcom.md#2-schichten-des-lesers
- [ ] T11 Datumsleser mit deutschen und englischen Formen
  - Fertig, wenn: alle Datumsformen der Beispieldateien erkannt oder als Text ausgewiesen sind.
  - Siehe: docs/gedcom.md#3-datumsleser
- [ ] T12 Ancestry-Dialekt
  - Siehe: docs/gedcom.md#5-ancestry-dialekt
- [ ] T13 Projektordner und SQLite-Schema (Identität, `imp_*`, `usr_*`)
  - Siehe: docs/architektur.md#4-datenmodell
- [ ] T14 Erster Import in ein neues Projekt mit Bericht
- [ ] T15 Echte Daten in Personenliste, Seitenleiste und Übersicht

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
