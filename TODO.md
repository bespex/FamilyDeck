# TODO

<!-- Nächste Kennungen: T42, I8. -->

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
- [ ] T35 Medien: Inhaltsleiste, offene Gruppen und Sortierung nach Datum
  - Warum: Gruppen sind zahlreich und im Strom der Kacheln kaum zu erkennen; eingeklappte Gruppen helfen nicht beim Finden.
  - Fertig, wenn: jeder Reiter hat die Leiste mit Abschnitten und Sortierung wie im Konzept, sie läuft mit und springt; Gruppen sind immer offen (Einklappen und `mediaOpen` entfallen), der Kopf der aktuellen Gruppe bleibt stehen; „Alle“ ist nach Datum geordnet; mit beiden Beispieldateien flüssig.
  - [ ] Kopf der aktuellen Gruppe als eigene Schicht über den gezeichneten Zeilen, weil die Zeilen nur im Blick gezeichnet werden (`Rows`)
  - [ ] Leiste selbst nur im Blick zeichnen, wenn sie mehr als einige hundert Einträge hat
  - [ ] schwebende Marke für schmale Fenster und ausgeblendete Leiste
  - Siehe: docs/konzept.md (Inhaltsleiste und Sortierung nach Datum)
- [~] T29 Steckbrief vervollständigen, alte Übersicht entfernen, Abnahme
  - Warum: Erst mit Kopf, Inhaltszeile und Kapitel „Die Datei“ ist der Steckbrief ein Bericht; danach kann das Alte weg.
  - Fertig, wenn: `docs/uebersicht.md` Abschnitt 7 erfüllt ist. Gebaut und geprüft: Demo-Projekt in beiden Darstellungen (Browser-Vorschau, 1280 × 760), die Datei mit wenigen Personen (Test), die Sätze auf beiden Beispieldateien (Rechnung, ohne Oberfläche).
  - [ ] Sichtprüfung durch den Nutzer in der App: beide Darstellungen mit den echten Projekten, Absprung und Zurück, Ausgangsperson benennen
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
