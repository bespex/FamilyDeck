# TODO

<!-- Nächste Kennungen: T45, I9. -->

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
- [~] T29 Steckbrief vervollständigen, alte Übersicht entfernen, Abnahme
  - Warum: Erst mit Kopf, Inhaltszeile und Kapitel „Die Datei“ ist der Steckbrief ein Bericht; danach kann das Alte weg.
  - Fertig, wenn: `docs/uebersicht.md` Abschnitt 7 erfüllt ist. Gebaut und geprüft: Demo-Projekt in beiden Darstellungen (Browser-Vorschau, 1280 × 760), die Datei mit wenigen Personen (Test), die Sätze auf beiden Beispieldateien (Rechnung, ohne Oberfläche).
  - [ ] Sichtprüfung durch den Nutzer in der App: beide Darstellungen mit den echten Projekten, Absprung und Zurück, Ausgangsperson benennen
  - Siehe: docs/uebersicht.md#7-fertig-wenn
- [ ] T38 Kuratierte Orte: Schreibweisen desselben Ortes zusammenführen
  - Warum: Rund ein Viertel der Ortsnamen steht in mehreren Schreibweisen; jede zählt heute als eigener Ort und als Wanderung.
  - Fertig, wenn: `geo_*`-Tabellen ordnen jeden Ortstext einem kuratierten Ort zu (Stufen 1 und 2), neu berechnet bei Änderung von Import, Verzeichnis oder `usr_place`; mehrdeutige stehen mit Kandidaten in „Prüfen“, unscharfe Angaben (nur Region) sind als solche markiert; der Importbericht nennt Ortstexte und Orte.
  - Siehe: docs/orte.md#4-zusammenführen-eine-identität-je-ort
- [ ] T39 Region je Ebene und Wanderungen zwischen kuratierten Orten
  - Warum: Wanderungen wie „Land → Landschaft darin“ sind Artefakte der Schreibweise, keine Bewegungen.
  - Fertig, wenn: Datensatz liefert Orte mit Region je Ebene; Statistik, Vergleich, Auswahl und Karte fragen eine Ebene (umschaltbar), „ohne {Ebene}“ ist sichtbar; Wanderungen folgen den Regeln in Abschnitt 5; `region()` in `src/data.ts` ist entfernt; mit beiden Beispieldateien keine Wanderung zwischen Schreibweisen desselben Ortes.
  - [ ] Abschnitt „Orte“ in Prüfen und Schreibweisen in den Details des Ortes
  - Siehe: docs/orte.md#5-region-und-wanderungen
- [ ] T40 Orte: Kuratiert und Original umschalten
  - Warum: Man soll sehen, was die Datei wirklich sagt, und der Kuratierung nicht blind folgen müssen.
  - Fertig, wenn: Schalter „Orte: Kuratiert | Original“ in Karte & Zeit, Statistik der Wanderungen, Details eines Ortes und „Prüfen › Orte“, für alle Ansichten zugleich; Original zeigt Ortstexte ohne Regionen, Region-Chips sind dann ausgegraut mit Grund; das Projekt nennt die Stufe der Orte.
  - Siehe: docs/orte.md#10-original-und-kuratiert
- [ ] T41 Ortsverzeichnisse laden: GeoNames je Land und Mini-GOV
  - Warum: Koordinaten für die Karte und historische Zugehörigkeit, ohne Ortsnamen des Nutzers ins Netz zu geben.
  - Fertig, wenn: GeoNames-Länderdatei auf Wunsch geladen und im Cache, Zuordnung mit historischen Namen (Stufe 3); Mini-GOV unverändert geladen und gelesen (Stufe 4); Namensnennungen in „Über KinDeck“.
  - [ ] Vorher prüfen: Spalten des Mini-GOV (Zugehörigkeiten, Zeiträume, Koordinaten) und Größe der Länderdateien von GeoNames
  - Siehe: docs/orte.md#9-quellen-der-verzeichnisse, docs/online-dienste.md
- [ ] T42 Statistik: Mindestzahlen, Fälle je Balken und Hinweis bei zu wenigen Fällen
  - Warum: Ein Balken aus 4 Personen sieht aus wie einer aus 400 und legt einen Befund nahe, den es nicht gibt.
  - Fertig, wenn: jede Karte zeigt die Fälle, Stufen tragfähig/dünn/zu wenig wie im Konzept; eine Karte ohne tragfähigen Abschnitt zeigt den Satz und die Einzelfälle als Punkte.
  - Siehe: docs/statistik.md#3-zu-wenige-fälle-sagen-nicht-zeichnen
- [ ] T43 Statistik: Karten auf ehrliche Aussagen umstellen
  - Warum: Zählungen über die Zeit messen die Erfassung, nicht die Bevölkerung; Ø ohne Streuung täuscht.
  - Fertig, wenn: die Karten folgen der Tabelle im Konzept (Median mit Bereich, Nenner, „erfasst“, Fußzeilen zur Verzerrung); in `when` entfallen die Todesfälle.
  - Siehe: docs/statistik.md#4-die-karten-im-einzelnen
- [ ] T44 Statistik: Karte Vollständigkeit der Erfassung
  - Warum: Zeigt, wie gut jede Zeit erfasst ist, statt es als Verlauf zu tarnen, und führt nach Prüfen.
  - Fertig, wenn: je Jahrzehnt gestapelte Anteile (Geburtsdatum, Sterbedatum, Eltern, Quelle), Klick wählt die Personen ohne das Merkmal; auch als Modul der Übersicht.
  - Siehe: docs/statistik.md#neue-karte-vollständigkeit-der-erfassung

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
- I8 Auswahl rechts unten in der Seitenleiste statt als Leiste über den Ansichten
  - Unter den Details, sichtbar sobald gefiltert wird; je Bedingung eine Zeile (Zeichen, Wert, „nicht“, entfernen), ab der vierten „+n weitere“, Kopf faltet auf eine Zeile; „+ Bedingung“, Zurück, Speichern, Zurücksetzen. Zugeklappt: schmale Leiste mit dem Namen des gezeigten Objekts senkrecht und den Zeichen der Filter. Ein Symbol je Kategorie, alle in der Akzentfarbe, „nicht“ hohl.
  - Entwurf (nicht im Repo): `.scratch/auswahl/c-rechts-unten.html`
