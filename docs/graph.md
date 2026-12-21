# Graph: Personen-Analyse aus Ich-Sicht

Stand 2026-12-21. Ergänzt den großen Baum (`docs/baum-leinwand.md`): Während der **Baum** den
gesamten Stammbaum im Überblick zeigt (Zoom, Filter, Färben), ist der **Graph** das Mikroskop
für **eine Ausgangsperson** und ihre konkreten Beziehungen.

## 1. Fokus & eigener Verlauf

- Alles im Graph wird aus Sicht der gewählten **Ausgangsperson (Fokus)** gelesen (Standard: die
  Bezugsperson des Projekts).
- **Doppelklick** auf eine angezeigte Person (oder Auswahl über die Suche) macht sie zur neuen
  Ausgangsperson.
- Ein eigener **Fokus-Verlauf** (`graphHist`) merkt sich jede besuchte Ausgangsperson:
  - **Zurück-Button** springt einen Fokus-Schritt zurück (unabhängig vom globalen Ansichts-Zurück).
  - **Verlaufs-Dropdown** zeigt alle besuchten Ausgangspersonen zum direkten Rücksprung.

## 2. Fünf Modi

| Modus | Fragestellung | Besonderheiten |
|---|---|---|
| **Vorfahren** | Wer sind die direkten Vorfahren (2–7 Gen.)? | Gestrichelte „unbekannt“-Plätze (tote Enden), Ahnenverlust-/Implex-Marken, optionale Kekulé-Nummern, Füllgrad-Bilanz im Kopf |
| **Nachfahren** | Wer stammt von dieser Person ab (2–5 Gen.)? | Nachkommentafel mit einstellbarer Tiefe |
| **Sanduhr** | Vorfahren *und* Nachfahren gleichzeitig | Vorfahren links, Ausgangsperson mittig, Nachfahren rechts |
| **Umfeld** | Wer gehört zum direkten Familienkreis? | Eltern, alle Partner/Ehen (nummeriert), Voll- und Halbgeschwister, Kinder auf einer Fläche |
| **Verbindung** | Wie ist die Ausgangsperson mit Person B verwandt? | Suche nach Person B, kürzester Pfad + Alternativpfade, gemeinsame Vorfahren, benanntes Verwandtschaftsverhältnis |

## 3. Informationen an jeder Karte

- **Verwandtschaftsbezeichnung** aus Sicht der Ausgangsperson (sprachgerecht über `t()`, keine
  zusammengesetzten Strings).
- **Lebensüberlappung** (zuschaltbar): wie viele Jahre die Person zeitgleich mit der Ausgangsperson
  gelebt hat („Haben sich gekannt?“).
- **Rechtsklick-Menü:** Als Ausgangsperson setzen, mit Ausgangsperson vergleichen (`CompareDialog`),
  Verbindung zur Ausgangsperson zeigen, im Baum öffnen.

## 4. Leinwand-Bedienung

- Mausrad zum Zoomen, Ziehen zum Verschieben, Knöpfe für `+`, `−`, *Einpassen* und *SVG exportieren*.
