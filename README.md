# FamilyDeck

Ein analytischer Betrachter für Familiendaten aus GEDCOM-Dateien. Statt eines großen Stammbaums zeigt
FamilyDeck nach dem Import, **wer wann und wo lebte**: Übersicht, Verlauf, Statistik, Karte und Zeit. Jede Zahl
lässt sich anklicken und grenzt die Auswahl ein, bis zur einzelnen Person. Die GEDCOM-Datei bleibt dabei
unverändert, FamilyDeck liest sie nur.

## Installieren

Unter [Releases](https://github.com/bespex/FamilyDeck/releases) liegen ein Debian-Paket (`.deb`, für Debian,
Ubuntu und Mint) und ein AppImage. Das AppImage läuft ohne Installation auf den meisten Linux-Systemen:
herunterladen, ausführbar machen, starten.

Für Windows 10 und 11 liegt dort `FamilyDeck_<Version>_x64-setup.exe`. Der Installer braucht keine
Administratorrechte. Er ist nicht signiert, deshalb warnt Windows beim ersten Start („Der Computer wurde
durch Windows geschützt“): „Weitere Informationen“, dann „Trotzdem ausführen“.

Aus dem Quelltext (Rust, Node.js mit npm, die Tauri-Abhängigkeiten für Linux mit WebKitGTK 4.1):

```
./run.sh                    # Entwicklung, mit Neuladen
./run.sh ~/Ahnen/Familie    # gleich einen Ordner öffnen
./run.sh --release          # optimiert bauen und starten
```

## Ein Projekt öffnen

1. **Projekt öffnen** wählt einen Ordner mit einer GEDCOM-Datei, oder eine einzelne Datei: Dann legt
   FamilyDeck daneben einen Projektordner an. Medien, auf die die Datei verweist, findet FamilyDeck auch dann,
   wenn die Pfade aus einem anderen Programm oder von einem anderen Rechner stammen (Dialog „Medienordner“).
2. Der Import liest die Datei in `project.db` im Projektordner. Abweichungen vom Standard brechen ihn nicht
   ab: Sie werden aufbewahrt und im Einlesebericht genannt.
3. Beim ersten Start bietet FamilyDeck das **Mini-GOV** an, ein Ortsverzeichnis, das man selbst lädt.
   Ohne es kennt FamilyDeck Orte in Deutschland, Polen, Tschechien, Österreich, den Niederlanden und
   Dänemark; mit ihm auch die USA, Frankreich, Skandinavien und weitere Länder.
4. Eigene Berichtigungen und Entscheidungen liegen getrennt in `project.db`; die GEDCOM-Datei bleibt unverändert.
   Das spätere Einspielen einer aktualisierten Fassung derselben Datei (Re-Import) ist in Arbeit.

Ohne eigene Datei zeigt das **Demo-Projekt** alle Ansichten mit einer erfundenen Familie.

## Was die Ansichten beantworten

| Ansicht | Frage |
|---|---|
| Übersicht | Wer, wann, wo, wie lebten sie, was ist offen? Kompakt auf einer Seite oder als Steckbrief zum Lesen |
| Verlauf | Wie veränderte sich das Bild von Jahrzehnt zu Jahrzehnt: Orte, Geburten, Umzüge, Linien? |
| Personen | Wer gehört zur Auswahl? Liste mit Suche und Sortierung |
| Statistik | Wie alt wurden sie, wann heirateten sie, wie groß waren die Familien, welche Berufe und Vornamen? Mit Median und Spannweite; zu kleine Gruppen zeigen die Fälle einzeln statt einer Zahl |
| Vergleich | Wie unterscheiden sich zwei Gruppen, etwa zwei Linien oder zwei Jahrhunderte? |
| Graph | Wie hängen zwei Personen zusammen? |
| Baum | Der ganze Stammbaum auf einer Fläche, stufenlos zoombar, einfärbbar nach Eigenschaften |
| Karte | Wo lebten sie, wohin zogen sie? Umrisse ohne Netzzugriff, Kacheln auf Wunsch |
| Medien | Bilder, Dokumente und PDF nach Person, Art und Jahr, mit Betrachter |
| Prüfen | Was in den Daten nicht stimmen kann, und wo Ortsangaben die Lage offen lassen |

Bedingungen aus allen Ansichten lassen sich kombinieren und als Gruppe speichern.

## Datenschutz

- Personendaten bleiben auf dem Rechner. FamilyDeck arbeitet ohne Konto und ohne Netz.
- Als AppImage und unter Windows fragt FamilyDeck beim Start bei GitHub nach, ob es eine neue Version gibt. Dabei geht
  nichts über dich oder deine Daten hinaus. Aus dem Paket (`.deb`) installiert fragt es nicht, dort aktualisiert `apt`.
- Einzige Ausnahme ist eine KI, die man selbst einrichtet und für das jeweilige Projekt freigibt. Menschen, die vielleicht
  leben, brauchen eine eigene Freigabe und werden vor jeder Anfrage genannt.
- Ortsverzeichnisse liegen auf dem Rechner. Nach außen geht höchstens ein Ortsname, und nur bei einem Dienst,
  den man selbst einschaltet (Kartenkacheln, Ortssuche, `docs/online-dienste.md`).
- Die GEDCOM-Datei wird nie geändert. Eigene Angaben liegen getrennt in `project.db`.

## Mehr

| Thema | Dokument |
|---|---|
| Was sich geändert hat | `CHANGELOG.md` |
| Funktionen und Bedienung | `docs/konzept.md` |
| Statistik und ihre Grenzen | `docs/statistik.md` |
| Orte und Ortsverzeichnisse | `docs/orte.md` |
| Aufbau, Datenmodell, Re-Import | `docs/architektur.md` |
| GEDCOM und Dialekte | `docs/gedcom.md` |
| Entscheidungen | `docs/ENTSCHEIDUNGEN.md` |
| Prüfen und Konsolidieren (Konzept) | `docs/pruefen-konsolidieren.md` |

Technik: Tauri 2, Rust, React, be spex kit. Lizenz: MIT (`LICENSE`). Ortsdaten: GeoNames (CC BY 4.0),
Wikidata (CC0), Umrisse von Natural Earth (gemeinfrei); das Mini-GOV (CC BY-ND 4.0) liefert FamilyDeck nicht
mit. Teil der be-spex-Familie (CodeDeck, FileDeck, Tasqlet …).
