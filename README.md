# FamilyDeck

Ein analytischer Betrachter für Familiendaten aus GEDCOM-Dateien. Statt eines großen Stammbaums zeigt
FamilyDeck nach dem Import ein **Dashboard**: Wer lebte wann und wo, wie haben sich Lebensdauer, Heiratsalter
und Familiengröße verändert, wohin sind die Menschen gezogen? Jede Zahl lässt sich anklicken und führt
tiefer, bis zur einzelnen Person. Einen Stammbaum oder Verwandtschaftspfad erzeugt FamilyDeck nur, wenn man
danach fragt.

- **Projekte:** mehrere Forschungsstände nebeneinander, jedes als eigener Ordner, als `.familydeck`-Archiv
  weiterzugeben.
- **Re-Import ohne Verlust:** Eine neue Fassung der GEDCOM-Datei ersetzt die Importdaten. Eigene
  Anmerkungen, Tags, Forschungsstand und Ortskorrekturen bleiben, Personen werden wiedererkannt.
- **Anmerkungen:** Beobachtungen zu Kennzahlen, Fakten, Beziehungen und Personen, exportierbar mit ihrem
  Zusammenhang, auch als Vorlage für eine KI.
- **Toleranter Import:** GEDCOM 5.5.1 und 7, Abweichungen werden verstanden oder aufbewahrt, nicht
  abgelehnt. Ancestry-Exporte zuerst.

**Stand:** Gerüst der App. FamilyDeck öffnet einen Ordner mit einer GEDCOM-Datei als Projekt (oder legt für
eine einzelne Datei einen an), zeigt Kennzahlen der Datei und alle Medien mit einem Betrachter für Bilder,
PDF und HTML. Die übrigen Ansichten sind sichtbar und als geplant gekennzeichnet. Was als Nächstes kommt:
`ROADMAP.md`.

```
./run.sh                    # Entwicklung, mit Neuladen
./run.sh ~/Ahnen/Familie    # gleich einen Ordner öffnen
./run.sh --release          # optimiert bauen und starten
```

Voraussetzungen: Rust, Node.js mit npm und die Tauri-Abhängigkeiten für Linux (WebKitGTK 4.1).

| Thema | Dokument |
|---|---|
| Funktionen und Bedienung | `docs/konzept.md` |
| Aufbau, Datenmodell, Re-Import | `docs/architektur.md` |
| GEDCOM und Dialekte | `docs/gedcom.md` |
| Karten und Ortsdienste | `docs/online-dienste.md` |
| Entscheidungen | `docs/ENTSCHEIDUNGEN.md` |

Technik: Tauri 2, Rust, React, be spex kit. Linux zuerst, Windows folgt. Lizenz: MIT (`LICENSE`). Teil
der be-spex-Familie (CodeDeck, FileDeck, Tasqlet …).
