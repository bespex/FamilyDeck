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

Ein Projekt ist ein **gewöhnlicher Ordner**: die GEDCOM-Datei, ihre Medien und daneben, was KinDeck
anlegt (D9). Der Ordner bleibt auch ohne KinDeck lesbar, und ein Genealogieprogramm kann weiter
hineinexportieren.

```
Ahnen-Beispiel/                Projektordner
  Beispiel.ged                 die GEDCOM-Datei; KinDeck liest sie nur
  Beispiel-Medien/ …           Medien, die schon da lagen; bleiben, wie sie sind
  media/                       nur bei Bedarf: Medien, die nach Rückfrage von außerhalb übernommen wurden
  .kindeck/                    alles von KinDeck
    project.json               Id, Name, GEDCOM-Datei, Formatversion, Ordner der GEDCOM beim Import
    media.json                 Umleitungen: Originaltext von `FILE` → Pfad im Projekt
    project.db                 Importdaten und eigene Daten (SQLite, ab E2)
    history/                   frühere Fassungen der GEDCOM-Datei, je Re-Import eine
    backups/                   Datenbank vor jedem Import
```

**Zwei Wege zum Projekt:**

1. **Ordner öffnen:** Der Nutzer wählt einen Ordner mit einer GEDCOM-Datei (und ihren Medien). KinDeck
   benutzt genau diesen Ordner und legt nur `.kindeck/` an. Liegen mehrere GEDCOM-Dateien darin, wählt
   der Nutzer eine; ein Ordner ist ein Projekt.
2. **GEDCOM-Datei einspielen:** KinDeck legt im Projekte-Ordner (Einstellung, Vorgabe `~/KinDeck`) einen
   neuen Ordner an und kopiert die Datei hinein. Liegen die meisten verwiesenen Medien schon im Ordner der
   Datei, schlägt KinDeck stattdessen vor, diesen Ordner als Projekt zu benutzen (Weg 1).

**Medien außerhalb des Projektordners** (absoluter Pfad oder relativ zu einem Ordner, aus dem die Datei
kam) zeigt KinDeck zuerst dort, wo sie liegen. Auf Rückfrage verschiebt es sie nach `media/`; wahlweise
kopiert es nur, damit ein anderes Programm, das auf die alten Pfade zeigt, weiterarbeitet. Die GEDCOM-Datei
ändert sich dabei nicht: `media.json` merkt sich, wohin der Verweis jetzt führt. Vorhandene Dateien werden
nie überschrieben; bei gleichem Namen kommt der Name des alten Ordners davor.

**Noch nicht aufgelöst:** Windows-Pfade (`C:\…`) auf Linux werden über die Suche nach dem Dateinamen im
Projektordner gefunden, wenn die Dateien mitkopiert wurden; sonst stehen sie als „fehlt“ im Bericht.
Online-Verweise (`http…`) bleiben Weblinks und werden nicht geladen (`docs/gedcom.md` Abschnitt 6).

**Re-Import:** Eine neue Fassung ersetzt die GEDCOM-Datei im Projektordner erst nach der Vorschau; die
alte wandert nach `.kindeck/history/`. Schreibt ein Genealogieprogramm selbst in den Ordner, bemerkt
KinDeck die geänderte Prüfsumme beim Öffnen und bietet den Re-Import an.

- **Weitergabe:** der ganze Ordner, als Zip `<Name>.kindeck`, mit konsistentem Datenbankabzug (`VACUUM
  INTO`). Wahlweise ohne lebende Personen und ohne Anmerkungen; dann fehlt auch die GEDCOM-Datei.
- Einstellungen und zuletzt geöffnete Projekte stehen in `~/.config/kindeck/config.toml`, Vorschaubilder
  und Kartenkacheln im Cache des Rechners (`~/.cache/kindeck`). Geocoding-Ergebnisse gehören ins Projekt.

## 3. Quellcode

```
crates/kindeck-core/   gedcom/ (Zeichen, Zeilen, schneller Durchlauf)  media.rs  project.rs
                       geplant: gedcom/ (records, date, place, dialect/…)  model/  import/  matching/  query/  geo/
src-tauri/             Befehle zwischen Kern und Oberfläche, Einstellungen (~/.config/kindeck/config.toml)
src/                   App.tsx, store.ts, actions.ts, backend.ts (mit Attrappen für die Vorschau im Browser),
                       components/ (Rahmen, Details, Betrachter, Dialoge), views/, i18n.ts + i18n.de.ts
testdata/              nur erfundene GEDCOM-Dateien und Medien
```

- **Starten:** `./run.sh [Ordner|Datei]` (Entwicklung mit Neuladen), `./run.sh --release`. Ohne Tauri
  läuft die Oberfläche mit erfundenen Daten im Browser: `npx vite`, Port 1450.
- **Dateien im Fenster:** Das Fenster lädt Bilder und Dokumente über das Asset-Protokoll von Tauri. Frei
  gegeben werden zur Laufzeit nur der Projektordner und einzelne Medien außerhalb, die die GEDCOM-Datei
  nennt. PDF zeigt pdf.js, weil WebKitGTK keinen eigenen PDF-Betrachter hat; HTML läuft in einem
  `iframe` ohne Skripte (`sandbox`).
- **Prüfen:** `cargo test -p kindeck-core`, `cargo clippy --workspace --all-targets`, `npx tsc --noEmit`.
  `cargo run --example survey -- <datei.ged>` gibt für echte Dateien nur Zahlen aus.

## 4. Datenmodell

Drei Gruppen von Tabellen in einer Datenbank, damit ein Re-Import ganz oder gar nicht passiert.

### Identität (dauerhaft)

| Tabelle | Inhalt |
|---|---|
| `entity` | eigene UUID, Art (Person, Familie, Ort, Quelle), Zustand `aktiv` · `fehlt` · `zusammengeführt` |
| `entity_key` | woran sie wiedererkannt wird: Ancestry-ID, `_UID`, XREF, Fingerabdruck, manuelle Zuordnung; je Import |
| `import_run` | Zeitpunkt, Datei, Ordner der Datei beim Einspielen (Basis für relative Medienpfade), Prüfsumme, Quellprogramm, Dialekt, Zählwerte, Bericht, Änderungsprotokoll |

### Importdaten `imp_*` (jederzeit aus der Datei neu aufbaubar)

| Tabelle | Inhalt |
|---|---|
| `imp_person`, `imp_name` | Geschlecht; mehrere Namen (Geburts-, Ehe-, Rufname), Teile `GIVN`, `SURN`, `NSFX` |
| `imp_family`, `imp_member` | Partner und Kinder, Art der Kindschaft |
| `imp_event` | Art, Person oder Familie, Datum, Ort, Wert (Beruf, Todesursache), Typ bei `EVEN`/`FACT` |
| `imp_place` | Originaltext, Teile, normalisierter Schlüssel |
| `imp_source`, `imp_citation`, `imp_repo`, `imp_note`, `imp_link` | Belege, Notizen, Weblinks |
| `imp_media`, `imp_media_ref` | Medium: `FILE`-Text, aufgelöster Pfad, Zustand (gefunden, fehlt, mehrdeutig), Art, Titel; Verknüpfung zu Person, Ereignis oder Quelle (`docs/gedcom.md` Abschnitt 6) |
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
| `usr_media_root` | weitere Medienordner und Pfadersetzungen (`C:\Ahnen` → `/home/x/Ahnen`), gewählte Treffer bei mehrdeutigen Medien |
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
2. `_UID`/`UID` (andere Programme, z. B. RootsMagic): sicher. RootsMagic schreibt zusätzlich `_AMTID`
   mit der Ancestry-Personen-ID; damit lassen sich Ancestry- und RootsMagic-Exporte verbinden.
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
