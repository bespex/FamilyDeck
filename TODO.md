# TODO

<!-- Nächste Kennungen: T26, I7. -->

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
- [ ] T19 Medienansicht schnell machen
  - Warum: Die Ansicht lädt jede Vorschau als Original (im Beispiel 639 Dateien, 281 MB) und zeichnet alle Kacheln.
  - Fertig, wenn: 1 000 Medien öffnen in unter einer Sekunde und scrollen flüssig.
  - [ ] Vorschaubilder im Rust-Kern verkleinern (etwa 320 px) und in `~/.cache/kindeck/<Projekt>/` ablegen, Schlüssel Pfad + Größe + Änderungszeit
  - [ ] erste Seite von PDFs als Vorschau
  - [ ] nur sichtbare Kacheln zeichnen (Virtualisierung)
- [ ] T20 Medien in Reitern und Gruppen, mit Jahresleiste
  - Warum: Hunderte Medien als eine Kachelwand sind unübersichtlich; die Einteilung muss sich auf die Datei stützen.
  - Fertig, wenn: Reiter Personen, Ereignisse, Quellen, Ohne Datei mit Gruppen nach Anker; die Zeitleiste zählt Medien je Jahr, „ohne Jahr“ steht daneben; mit beiden Dialekten geprüft.
  - [ ] Scan merkt sich je Verweis den Anker (Person, Familie, Ereignis, Beleg mit Quelle) und das Datum
  - [ ] Jahr vom Datumsleser (`gedcom::date`): eigenes Datum, sonst Ereignis; nie geschätzt
  - Siehe: docs/konzept.md (Medien gliedern), docs/gedcom.md (Woran Medien hängen)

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
