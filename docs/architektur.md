# Architektur

Stand 2026-12-11. Entwurf; Stack und Datenmodell werden in E1 und E2 bestätigt.

## 1. Stack

| Bereich | Wahl | Warum |
|---|---|---|
| Hülle | Tauri 2 | klein, wie CodeDeck, FileDeck, Qiew; Linux zuerst, Windows ohne Umbau (D1) |
| Kern | Rust (`crates/kindeck-core`) | GEDCOM, Wiedererkennen, Abfragen; ohne Oberfläche testbar |
| Oberfläche | React, TypeScript, Vite, be spex kit (`@bespex/themes`) | wie die Geschwister |
| Speicher | SQLite (`rusqlite`), eine Datenbank je Projekt | Transaktionen, schnelle Aggregation |
| Karte | MapLibre GL | Vektorkarte, Kreise, Linien, Zeitfilter |
| Diagramme | Apache ECharts oder eigene SVG-Bausteine | entscheidet E4; Klick und Bereichsauswahl sind Pflicht |
| Graph | ELK (`elkjs`), Darstellung in SVG | geschichtetes Layout für Teilbäume und Pfade |
| Tabellen | TanStack Table und Virtual | zehntausende Zeilen |

**Windows:** Tauri nutzt dort WebView2 (in Windows 10/11 vorhanden). Gebaut wird über GitHub Actions.
Zu beachten: Pfade nie selbst zusammensetzen, Dateizuordnung für `.kindeck`, Installer (NSIS/MSI), ohne
Code-Signatur warnt SmartScreen. **macOS** ließe sich bauen, wird aber nicht geprüft und nicht
ausgeliefert. **iPad** läuft damit nicht; denkbar wäre später ein Web-Betrachter für exportierte Projekte
(Idee in `TODO.md`).

## 2. Projekt auf der Platte

```
~/KinDeck/Familie-Beispiel/
  project.json        Id, Name, Formatversion, Quelle
  project.db          Importdaten und eigene Daten (SQLite)
  gedcom/             jede importierte Datei unverändert, mit Zeitstempel
  attachments/        eigene Anhänge
  backups/            Datenbank vor jedem Import
```

- **Weitergabe:** ein Zip-Archiv `<Name>.kindeck` mit konsistentem Datenbankabzug (`VACUUM INTO`).
  Wahlweise ohne lebende Personen und ohne Anmerkungen; dann fehlen auch die GEDCOM-Originale.
- Kartenkacheln sind Cache des Rechners (`~/.cache/kindeck`), Geocoding-Ergebnisse gehören ins Projekt.

## 3. Quellcode (geplant)

```
crates/kindeck-core/   gedcom/ (lexer, records, date, place, dialect/ancestry)  model/  import/  matching/  query/  geo/
src-tauri/             Befehle zwischen Kern und Oberfläche
src/                   views/  modules/ (Kacheln)  selection/  inspector/  map/  graph/  i18n/
testdata/              nur erfundene GEDCOM-Dateien
```

## 4. Datenmodell

Drei Gruppen von Tabellen in einer Datenbank, damit ein Re-Import ganz oder gar nicht passiert.

### Identität (dauerhaft)

| Tabelle | Inhalt |
|---|---|
| `entity` | eigene UUID, Art (Person, Familie, Ort, Quelle), Zustand `aktiv` · `fehlt` · `zusammengeführt` |
| `entity_key` | woran sie wiedererkannt wird: Ancestry-ID, `_UID`, XREF, Fingerabdruck, manuelle Zuordnung; je Import |
| `import_run` | Zeitpunkt, Datei, Prüfsumme, Quellprogramm, Dialekt, Zählwerte, Bericht, Änderungsprotokoll |

### Importdaten `imp_*` (jederzeit aus der Datei neu aufbaubar)

| Tabelle | Inhalt |
|---|---|
| `imp_person`, `imp_name` | Geschlecht; mehrere Namen (Geburts-, Ehe-, Rufname), Teile `GIVN`, `SURN`, `NSFX` |
| `imp_family`, `imp_member` | Partner und Kinder, Art der Kindschaft |
| `imp_event` | Art, Person oder Familie, Datum, Ort, Wert (Beruf, Todesursache), Typ bei `EVEN`/`FACT` |
| `imp_place` | Originaltext, Teile, normalisierter Schlüssel |
| `imp_source`, `imp_citation`, `imp_repo`, `imp_note`, `imp_media`, `imp_link` | Belege, Notizen, Medien, Weblinks |
| `imp_tag` | Tags aus dem Quellprogramm (Ancestry `_MTTAG`), getrennt von eigenen Tags |
| `imp_raw` | Originalzeilen je Datensatz, damit nichts verloren geht |

**Datum:** Originaltext, Art (genau, um, vor, nach, zwischen, von–bis, nur Text), Kalender, frühester und
spätester Tag. Statistiken rechnen mit dem Intervall und weisen Unsicheres aus (`docs/gedcom.md`).

### Eigene Daten `usr_*` (der Import schreibt hier nie)

| Tabelle | Inhalt |
|---|---|
| `usr_note` | Anmerkungen mit Anker (Kennzahl, Person, Fakt, Beziehung, Ort) und Zusammenhang |
| `usr_tag`, `usr_tagging` | eigene Tags |
| `usr_research` | Forschungsstand (offen, belegt, unklar), offene Frage |
| `usr_place` | Koordinaten, Korrektur, Zusammenlegung von Schreibweisen |
| `usr_geocode` | Cache: Suchtext, Treffer, Dienst, bestätigt |
| `usr_link` | eigene Verknüpfungen (vermutlich identisch, Pate, Hypothese) |
| `usr_view` | gespeicherte Gruppen (Auswahlen), Dashboard-Anordnung |

## 5. Re-Import

1. Datei einlesen in einen Zwischenbereich, Bericht über Abweichungen.
2. Datensätze den Identitäten zuordnen (unten).
3. **Vorschau:** neu, geändert, fehlt, unsicher. Bis hier ändert sich nichts. Passt die Datei kaum zum
   Projekt, warnt KinDeck („falsche Datei?“).
4. Nach Bestätigung: Sicherung, dann `imp_*` in einer Transaktion ersetzen.
5. Offene Fälle liegen in „Prüfen“. Der letzte Import lässt sich zurücknehmen (Warnung: eigene
   Änderungen seit dem Import gehen dabei verloren).

### Wiedererkennen von Personen

1. **Ancestry-ID:** Ancestry schreibt die Personen-ID als XREF (`@I<Zahl>@`). Bleibt sie zwischen Exporten
   desselben Baums gleich (noch zu prüfen, `TODO.md`), ist sie der sichere Schlüssel.
2. `_UID`/`UID` (andere Programme): sicher.
3. XREF anderer Programme nur zusammen mit Plausibilität (Name ähnlich, Geburtsjahr ±2, Geschlecht),
   weil manche Programme neu nummerieren.
4. Eindeutiger Fingerabdruck: Name, Geburtsdatum, Geburtsort, Eltern.
5. Punktwertung unter Kandidaten (Kölner Phonetik, Geburtsjahrzehnt) einschließlich schon zugeordneter
   Verwandter, in mehreren Durchläufen. Klarer Sieger: automatisch; sonst Vorschlag in „Prüfen“; nichts
   Passendes: neue Person.

Jede Identität wird höchstens einmal vergeben. Manuelle Entscheidungen gelten bei jedem späteren Import.
Familien folgen ihren Partnern und Kindern. Orte folgen dem normalisierten Text; wandern die Ereignisse
zugeordneter Personen geschlossen von Ort A zu Ort B, schlägt KinDeck vor, Korrektur und Koordinaten
mitzunehmen. Ereignisse haben keine dauerhafte Identität; eine Anmerkung zu einem Fakt hängt an Person,
Art und Jahr und wird bei Abweichung zur Prüfung gestellt.

| Fall | Verhalten |
|---|---|
| Wert geändert | neuer Wert gilt, steht im Änderungsprotokoll; angemerkte Kennzahlen zeigen alt und neu |
| Person fehlt | Identität `fehlt`, eigene Daten bleiben; in „Prüfen“: zuordnen, behalten, löschen |
| im Quellprogramm zusammengeführt | Vorschlag, eigene Daten beider auf die verbleibende zu legen |
| aufgeteilt | eigene Daten bleiben beim besten Treffer, Hinweis zum Verschieben |
