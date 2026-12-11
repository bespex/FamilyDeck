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

**Stand (0.1.0, Vorabversion):** FamilyDeck öffnet einen Ordner mit GEDCOM-Datei als Projekt oder legt für
eine einzelne Datei einen an. Die Übersicht zeigt Wer, Wann, Wo, den Ahnenfächer ab dem Mittelpunkt des
Stammbaums, wie die Menschen lebten, Offenes und einen Vergleich. Kombinierbare Bedingungen grenzen die Auswahl
ein, Gruppen halten sie fest. Ortsangaben werden zusammengeführt, gegliedert und ohne Netzzugriff verortet:
mit dem mitgelieferten Verzeichnis aus GeoNames und Wikidata, auf Wunsch ergänzt um das Mini-GOV, das man
selbst lädt. Alle Medien haben einen Betrachter für Bilder, PDF und HTML. Ansichten, die mit eigenen
Dateien noch nicht arbeiten (Karte, Anmerkungen), sind als geplant gekennzeichnet; im Demo-Projekt laufen
alle. Was als Nächstes kommt: `ROADMAP.md`.

**Installieren:** Unter [Releases](https://github.com/bespex/FamilyDeck/releases) liegen ein Debian-Paket
(`.deb`, für Debian, Ubuntu und Mint) und ein AppImage (läuft ohne Installation auf den meisten
Linux-Systemen: herunterladen, ausführbar machen, starten).

**Aus dem Quelltext:**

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
| Orte und Ortsverzeichnisse | `docs/orte.md` |
| Karten und Ortsdienste | `docs/online-dienste.md` |
| Entscheidungen | `docs/ENTSCHEIDUNGEN.md` |

Technik: Tauri 2, Rust, React, be spex kit. Linux zuerst, Windows folgt. Lizenz: MIT (`LICENSE`).
Ortsdaten: GeoNames (CC BY 4.0), Wikidata (CC0); das Mini-GOV (CC BY-ND 4.0) liefert FamilyDeck nicht mit. Teil
der be-spex-Familie (CodeDeck, FileDeck, Tasqlet …).
