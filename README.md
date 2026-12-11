# KinDeck

Ein analytischer Betrachter für Familiendaten aus GEDCOM-Dateien. Statt eines großen Stammbaums zeigt
KinDeck nach dem Import ein **Dashboard**: Wer lebte wann und wo, wie haben sich Lebensdauer, Heiratsalter
und Familiengröße verändert, wohin sind die Menschen gezogen? Jede Zahl lässt sich anklicken und führt
tiefer, bis zur einzelnen Person. Einen Stammbaum oder Verwandtschaftspfad erzeugt KinDeck nur, wenn man
danach fragt.

- **Projekte:** mehrere Forschungsstände nebeneinander, jedes als eigener Ordner, als `.kindeck`-Archiv
  weiterzugeben.
- **Re-Import ohne Verlust:** Eine neue Fassung der GEDCOM-Datei ersetzt die Importdaten. Eigene
  Anmerkungen, Tags, Forschungsstand und Ortskorrekturen bleiben, Personen werden wiedererkannt.
- **Anmerkungen:** Beobachtungen zu Kennzahlen, Fakten, Beziehungen und Personen, exportierbar mit ihrem
  Zusammenhang, auch als Vorlage für eine KI.
- **Toleranter Import:** GEDCOM 5.5.1 und 7, Abweichungen werden verstanden oder aufbewahrt, nicht
  abgelehnt. Ancestry-Exporte zuerst.

**Stand:** Konzept und Clickdummy. Was als Nächstes kommt: `ROADMAP.md`.

| Thema | Dokument |
|---|---|
| Funktionen und Bedienung | `docs/konzept.md` |
| Aufbau, Datenmodell, Re-Import | `docs/architektur.md` |
| GEDCOM und Dialekte | `docs/gedcom.md` |
| Karten und Ortsdienste | `docs/online-dienste.md` |
| Entscheidungen | `docs/ENTSCHEIDUNGEN.md` |

Technik: Tauri 2, Rust, React, be spex kit. Linux zuerst, Windows folgt. Lizenz: MIT (`LICENSE`). Teil
der be-spex-Familie (CodeDeck, FileDeck, Tasqlet …).
