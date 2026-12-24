# Architektur

Stand 2026-12-11. Entwurf; Stack und Datenmodell werden in E1 und E2 bestätigt.

## 1. Stack

| Bereich | Wahl | Warum |
|---|---|---|
| Hülle | Tauri 2 | klein, wie CodeDeck, FileDeck, Qiew; Linux zuerst, Windows ohne Umbau (D1) |
| Kern | Rust (`crates/familydeck-core`) | GEDCOM, Wiedererkennen, Abfragen; ohne Oberfläche testbar |
| Oberfläche | React, TypeScript, Vite, be spex kit (`@bespex/themes`) | wie die Geschwister |
| Speicher | SQLite (`rusqlite`), eine Datenbank je Projekt | Transaktionen, schnelle Aggregation |
| Karte | MapLibre GL | Vektorkarte, Kreise, Linien, Zeitfilter |
| Diagramme | Apache ECharts oder eigene SVG-Bausteine | entscheidet E4; Klick und Bereichsauswahl sind Pflicht |
| Graph | ELK (`elkjs`), Darstellung in SVG | geschichtetes Layout für Teilbäume und Pfade |
| Tabellen | TanStack Table und Virtual | zehntausende Zeilen |

**Windows:** Tauri nutzt dort WebView2 (in Windows 10/11 vorhanden). Gebaut wird über GitHub Actions.
Zu beachten: Pfade nie selbst zusammensetzen, Dateizuordnung für `.familydeck`, Installer NSIS je
Nutzer, unsigniert (D57: SmartScreen warnt beim ersten Start), mit Prüfsumme in jeder Release. **macOS** ließe sich bauen, wird aber nicht geprüft und nicht
ausgeliefert. **iPad** läuft damit nicht; denkbar wäre später ein Web-Betrachter für exportierte Projekte
(Idee in `TODO.md`).

## 2. Projekt auf der Platte

Ein Projekt ist ein **gewöhnlicher Ordner**: die GEDCOM-Datei, ihre Medien und daneben, was FamilyDeck
anlegt (D9). Der Ordner bleibt auch ohne FamilyDeck lesbar, und ein Genealogieprogramm kann weiter
hineinexportieren.

```
Ahnen-Beispiel/                Projektordner
  Beispiel.ged                 die GEDCOM-Datei; FamilyDeck liest sie nur
  Beispiel-Medien/ …           Medien, die schon da lagen; bleiben, wie sie sind
  media/                       nur bei Bedarf: Medien, die nach Rückfrage von außerhalb übernommen wurden
  .familydeck/                    alles von FamilyDeck
    project.json               Id, Name, GEDCOM-Datei, Formatversion; bei Weg 2 der Ordner, aus dem die Datei kam
    media.json                 Umleitungen: Originaltext von `FILE` → Pfad im Projekt
    project.db                 Identitäten, Importdaten und eigene Daten (SQLite)
    history/                   frühere Fassungen der GEDCOM-Datei, je Re-Import eine
    backups/                   Datenbank vor jedem Import
```

**Zwei Wege zum Projekt:**

1. **Ordner öffnen:** Der Nutzer wählt einen Ordner mit einer GEDCOM-Datei (und ihren Medien). FamilyDeck
   benutzt genau diesen Ordner und legt nur `.familydeck/` an. Liegen mehrere GEDCOM-Dateien darin, wählt
   der Nutzer eine; ein Ordner ist ein Projekt.
2. **GEDCOM-Datei einspielen:** FamilyDeck schlägt einen neuen Ordner im Projekte-Ordner vor (Einstellung,
   Vorgabe `~/FamilyDeck`, dazu der Dateiname); der Nutzer kann Ort und Namen ändern. Der Ordner muss neu oder
   leer sein: ein nicht leerer wird abgelehnt, ein bestehendes Projekt zum Öffnen angeboten. FamilyDeck
   kopiert die Datei hinein. Liegen die meisten verwiesenen Medien schon im Ordner der
   Datei, schlägt FamilyDeck stattdessen vor, diesen Ordner als Projekt zu benutzen (Weg 1).

**Medien außerhalb des Projektordners** (absoluter Pfad oder relativ zu einem Ordner, aus dem die Datei
kam) zeigt FamilyDeck zuerst dort, wo sie liegen. Auf Rückfrage verschiebt es sie nach `media/`; wahlweise
kopiert es nur, damit ein anderes Programm, das auf die alten Pfade zeigt, weiterarbeitet. Die GEDCOM-Datei
ändert sich dabei nicht: `media.json` merkt sich, wohin der Verweis jetzt führt. Vorhandene Dateien werden
nie überschrieben; bei gleichem Namen kommt der Name des alten Ordners davor.

**Der Ordner ist verschiebbar.** Relative Medienpfade meinen den Projektordner selbst, wo immer er
liegt; eine Kopie des Ordners ist ein eigenes Projekt mit eigenen Medien. Nur beim Einspielen einer
einzelnen Datei (Weg 2) merkt sich `project.json` den Ordner, aus dem sie kam. Pfade in `project.json`
und `media.json` gelten nur innerhalb des Projektordners; ein Projekt aus einer neueren Formatversion
oder mit beschädigter `media.json` wird nicht geöffnet statt stillschweigend überschrieben.

**Noch nicht aufgelöst:** Windows-Pfade (`C:\…`) auf Linux werden über die Suche nach dem Dateinamen im
Projektordner gefunden, wenn die Dateien mitkopiert wurden; sonst stehen sie als „fehlt“ im Bericht.
Online-Verweise (`http…`) bleiben Weblinks und werden nicht geladen (`docs/gedcom.md` Abschnitt 6).

**Re-Import:** Eine neue Fassung ersetzt die GEDCOM-Datei im Projektordner erst nach der Vorschau; die
alte wandert nach `.familydeck/history/`. Schreibt ein Genealogieprogramm selbst in den Ordner, bemerkt
FamilyDeck die geänderte Prüfsumme beim Öffnen und bietet den Re-Import an.

- **Weitergabe:** der ganze Ordner, als Zip `<Name>.familydeck`, mit konsistentem Datenbankabzug (`VACUUM
  INTO`). Wahlweise ohne lebende Personen und ohne Anmerkungen; dann fehlt auch die GEDCOM-Datei. Nie
  dabei: die Freigabe für eine KI (`aiRelease`, D59); auf einem anderen Rechner wird neu gefragt.
- Einstellungen und zuletzt geöffnete Projekte stehen in `~/.config/familydeck/config.toml`, Vorschaubilder
  und Kartenkacheln im Cache des Rechners (`~/.cache/familydeck`). Unter Windows (D30):
  `%APPDATA%\familydeck` für Einstellungen und Mini-GOV, `%LOCALAPPDATA%\familydeck` für Fensterzustand
  und Vorschaubilder (`src-tauri/src/settings.rs`). Geocoding-Ergebnisse gehören ins Projekt.

## 3. Quellcode

```
crates/familydeck-core/   gedcom/ (Zeichen mit ANSEL, Zeilen, Datensätze mit Bericht, Datumsleser, Bedeutung, dialect/, schneller Durchlauf)
                       model.rs (Personen, Familien, Ereignisse, Belege, Medien: herstellerneutral, D13)
                       db.rs (project.db: Schema)  import.rs (erster Import)  media.rs  project.rs
                       query.rs (Datensatz für die Ansichten, gespeicherte Gruppen)
                       places/ (Ebenen T37, curate.rs + geo.rs: kuratierte Orte T38)  geplant: matching/
src-tauri/             Befehle zwischen Kern und Oberfläche, Einstellungen (~/.config/familydeck/config.toml)
src/                   App.tsx, store.ts, actions.ts, backend.ts (mit Attrappen für die Vorschau im Browser),
                       components/ (Rahmen, Details, Betrachter, Dialoge, Diagramme), views/, i18n.ts + i18n.de.ts
                       data.ts (Datensatz der Ansichten: Demo oder aus dem Kern), demo/ (erfundene Familie; Auswahl
                       und Kennzahlen), views/demo/ (Ansichten, für Demo und echtes Projekt)
testdata/              nur erfundene GEDCOM-Dateien und Medien
```

- **Starten:** `./run.sh [Ordner|Datei]` (Entwicklung mit Neuladen), `./run.sh --release`. Ohne Tauri
  läuft die Oberfläche mit erfundenen Daten im Browser: `npx vite`, Port 1460.
- **Demo-Projekt (D11):** `src/demo/data.ts` erzeugt aus festem Startwert immer dieselbe erfundene Familie
  (rund 1 900 Personen; einige Ehen verbinden Zweige, damit der Baum in fünf Stammbäume zerfällt, D27), `src/select.ts` rechnet darauf Auswahl, Chips, Zurück, Gruppen und
  Kennzahlen, `src/views/demo/` zeichnet die Ansichten. `backend.ts` beantwortet im Demo-Projekt alle
  Fragen zum Projekt aus den Attrappen statt aus dem Kern; nichts wird gespeichert. Die Karte ist bis E5
  eine eigene SVG-Zeichnung ohne Kacheln und ohne Netz (D12).
- **Echte Projekte rechnen in der Oberfläche (D15):** Beim Öffnen liest der Kern aus `project.db` einmal
  einen kompakten Datensatz (`query::dataset`, Befehl `dataset`): Personen mit Ereignissen (Jahr, Lesart
  genau/um/vor/nach, Tag und Monat, Ort), Familien, Orte mit ihren Teilen. Alle Verweise sind Identitäten
  (`entity.id`), nie GEDCOM-Nummern. `src/data.ts` bringt ihn in die Form des Demo-Projekts (`fromCore`)
  und leitet ab, was die Datei nicht sagt: Geburts- und Sterbejahr (ersatzweise aus Taufe und
  Bestattung, dann als „um“), lebend (kein Tod belegt und vor weniger als 100 Jahren geboren), Region
  (vorletzter Teil des Ortsnamens), Wanderungen (aufeinanderfolgende Orte); beides wird nach
  `docs/orte.md` durch Ortsidentitäten mit Ebenen ersetzt. Auswahl, Zeitleiste, Suche
  und Ansichten arbeiten danach für Demo und echtes Projekt mit demselben Code; ein echtes Projekt hat
  Lücken, die die Typen benennen (kein Geburtsjahr, nur ein Elternteil, Geschlecht unbekannt, keine
  Koordinaten). Gespeicherte Gruppen stehen in `usr_view` (Art `group`, die Auswahl als JSON; Befehle
  `groups`, `save_group`, `delete_group`). Karte (E5, Koordinaten fehlen) sowie Anmerkungen und
  Forschungsstand (E3) bleiben im echten Projekt als geplant markiert. Schlägt der Import fehl, öffnet
  das Projekt wie zuvor nur mit Übersicht und Medien.
- **Dateien im Fenster:** Das Fenster bekommt Bilder und Dokumente über ein eigenes Protokoll
  (`src-tauri/src/files.rs`, Adresse `familydeck-file://localhost/m/<Lesung>/<Nummer>/<Name>`). Es nennt nur
  die Nummer eines Mediums im offenen Projekt, nie einen Pfad; der Kern schlägt die Datei bei jeder
  Anfrage nach. Die Lesung zählt mit, wie oft ein Projekt gelesen wurde: Eine Adresse aus einem vorher
  offenen Projekt, oder aus demselben vor dem Übernehmen von Medien, führt ins Leere. Relative Adressen
  einer gespeicherten HTML-Seite gelten für Dateien unterhalb ihres Ordners und nur innerhalb des
  Projektordners. Teilabrufe (`Range`) gehen, damit Ton und Video springen können. Unter
  `/t/<Lesung>/<Nummer>` liefert dasselbe Protokoll das Vorschaubild (`familydeck-core/src/thumbs.rs`,
  höchstens vier Bilder gleichzeitig dekodiert); `store_preview` nimmt die von pdf.js gezeichnete erste
  Seite eines PDFs als rohe Bytes an. Unter Linux setzt der Start eine feste mmap-Schwelle für glibc, sonst
  behielte der Prozess nach einem Durchlauf durch ein großes Archiv über ein Gigabyte. Tauris
  Asset-Protokoll ist abgeschaltet (es konnte eine Freigabe nicht zurücknehmen). „Mit dem System öffnen“
  und „Im Ordner zeigen“ prüfen dieselbe Grenze. PDF zeigt pdf.js, weil WebKitGTK keinen eigenen
  PDF-Betrachter hat. HTML wird als Text gelesen und in einem `iframe` ohne Skripte gezeigt (`sandbox`,
  `srcdoc`), mit einer eigenen Inhaltsrichtlinie: Bilder und Stile nur aus dem Projekt, nichts aus dem Netz.
- **Prüfen:** `cargo test --workspace` (Rundreise-Test braucht `gramps`, sonst übersprungen), `cargo clippy --workspace --all-targets`, `npx tsc --noEmit`, `npm run lint`, `npm test`
  (Vitest; rechnet auf den erfundenen Familien in `src/testdata/families.ts`: `tiny` unter jeder Mindestzahl
  der Übersicht, `grown` darüber). `cargo run -p familydeck-core --example dataset -- <datei.ged> <aus.json>`
  schreibt den Datensatz der Ansichten in eine Datei (für echte Dateien nach `.scratch/`, nie ins Terminal).
  `npm run views` geht im Browser (Chromium oder Chrome) in zwei Breiten durch alle Ansichten der Demo und
  scheitert bei Fehlern in der Konsole, fehlenden Übersetzungen, abgeschnittenen Knöpfen und Bedienelementen
  ohne Namen; `npm run views -- <ordner>` legt Bilder ab. Der Linter (`eslint.config.js`) hat wenige Regeln,
  alle gegen Fehler, keine zum Stil. `.github/workflows/check.yml` prüft das bei jedem Push, dazu Clippy und bekannte Lücken in
  Abhängigkeiten; die Schritte teilen sich alle be-spex-Apps (https://github.com/bespex/.github).
  Die Oberfläche ohne App: `npx vite`, dann `http://localhost:1460/?demo` (Demo-Projekt).
  `cargo run -p familydeck-core --example survey -- <datei.ged>` gibt für echte Dateien nur Zahlen und Tags
  aus: Kodierung, Arten von Datensätzen, Abweichungen je Art, Datumsformen (Ziffern und Wörter
  maskiert), Medien. `--example datewords` zeigt für nicht gelesene Daten den Tag-Pfad und nur Wörter
  aus einer festen Liste. `--example model` zählt, was die Bedeutungsschicht verstanden hat (Ereignisse je
  Art, Belege, Verweise) und nennt aufbewahrte und unbekannte Tag-Pfade; `--example paths` listet
  Tag-Pfade mit Anzahl, `--example vocab` Werte einzelner Tags, maskiert bis auf eine feste Wortliste.
  `--example import` importiert eine Datei in eine Datenbank im Arbeitsspeicher und zählt, was darin
  steht; auf die Platte schreibt es nichts.

### Oberfläche: Auswahl, Eigenschaften, Leinwände (Stand 2026-12-12)

Vier Schichten, jede kennt nur die darunter:

1. **Daten** (`src/data.ts`): der Datensatz des offenen Projekts oder der Demo.
2. **Auswahl** (`src/select.ts`, Zustand `Sel` in `src/store.ts`): die Bedingungen aller Ansichten. Feste
   Bedingungen (Ort, Gebiet, Umkreis, Wanderung, Vorfahren …) haben je einen Schlüssel mit Prüfung und
   Beschriftung; Bedingungen auf Eigenschaften stehen unter `Sel.crit`. Prüfregeln liegen getrennt in
   `src/review.ts`.
3. **Eigenschaften** (`src/criteria/`): das Register, nach dem sich einfärben und filtern lässt. `model.ts`
   kennt nur Daten und Store; `list.ts` trägt die Einträge ein und wird einmal in `main.tsx` geladen. Die
   Auswahl liest das Register, nicht umgekehrt die Liste die Auswahl beim Laden.
4. **Leinwände** (`src/canvas/` gemeinsam, darüber `src/tree/` mit `views/Tree.tsx` und `src/map/` mit
   `views/Map.tsx`): Rechnen und Zeichnen je Leinwand sind rein und getestet; die Ansicht macht aus Maus
   und Tasten Bewegungen. Tafel, Rollenfarben, Zustand für Einfärben und Vorschau, Knöpfe und gemeinsame
   Tasten stehen einmal in `src/canvas/`. Eine Ansicht gibt der Tafel ihre führende Frage mit (die Karte
   „Wo?“).

Bewusst nicht zusammengelegt: feste Bedingungen und Eigenschaften. Eine feste Bedingung trägt einen
eigenen Wert (ein Rechteck, zwei Orte, eine Person), eine Eigenschaft einen Wert je Person. Eine neue
feste Bedingung braucht Typ (`store.ts`), Prüfung und Beschriftung (`select.ts`), Zeichen und Name
(`Selection.tsx`); der Compiler meldet jede vergessene Stelle.

## 4. Datenmodell

Vier Gruppen von Tabellen in einer Datenbank, damit ein Re-Import ganz oder gar nicht passiert. Das
Schema steht in `crates/familydeck-core/src/db.rs` (Version in `PRAGMA user_version`; eine Datenbank aus
einer neueren Fassung wird nicht geöffnet). Die Datenbank nutzt das Rollback-Journal, nicht WAL: Ein
Projektordner wird kopiert und synchronisiert, und eine Datenbank aus drei Dateien übersteht das nicht.

### Identität (dauerhaft)

| Tabelle | Inhalt |
|---|---|
| `entity` | eigene UUID, Art (Person, Familie, Ort, Quelle), Zustand `aktiv` · `fehlt` · `zusammengeführt` |
| `entity_key` | woran sie wiedererkannt wird: Ancestry-ID, `_UID`, XREF, Fingerabdruck, manuelle Zuordnung; je Import |
| `import_run` | Zeitpunkt, Datei, Ordner der Datei beim Einspielen (Basis für relative Medienpfade), Prüfsumme, Quellprogramm, Dialekt, Zählwerte, Bericht, Änderungsprotokoll |

### Kuratierte Orte `geo_*` (jederzeit neu berechenbar)

Berechnet aus `imp_place`, dem mitgelieferten Verzeichnis und `usr_place.same_as` (`docs/orte.md`
Abschnitte 4 und 10), neu nur, wenn sich eines davon oder die Regeln ändern (`places::geo::refresh`, beim
Laden des Datensatzes). Seit Schema 2.

| Tabelle | Inhalt |
|---|---|
| `geo_place` | kuratierter Ort: Kennung der vollständigsten Schreibweise, Name, Art (Ort oder nur Region), Ebenen, ungefähr gefunden; Koordinaten und GeoNames-Kennung, sicher oder Kandidaten zur Wahl, „bei“ (Weiler beim nächsten Ort) |
| `geo_text` | Ortstext → kuratierter Ort, mit Herkunft der Zuordnung (Text, Verzeichnis, Nutzer) |
| `geo_doubt` | Ortstexte, die zu mehreren Orten passen, mit den Kandidaten |
| `geo_state` | Stufe und Eingabe, aus der berechnet wurde |

### Importdaten `imp_*` (jederzeit aus der Datei neu aufbaubar)

| Tabelle | Inhalt |
|---|---|
| `imp_person`, `imp_name` | Geschlecht; mehrere Namen (Geburts-, Ehe-, Rufname), Teile `GIVN`, `SURN`, `NSFX` |
| `imp_family`, `imp_member` | Partner und Kinder, Art der Kindschaft |
| `imp_event` | Art, Person oder Familie, Datum, Ort, Wert (Beruf, Todesursache), Typ bei `EVEN`/`FACT` |
| `imp_place` | Originaltext, Teile, normalisierter Schlüssel (Teile ohne überzählige Leerzeichen, klein geschrieben) |
| `imp_source`, `imp_citation`, `imp_repo`, `imp_note`, `imp_link` | Belege, Notizen und wörtliche Zitate aus Quellen, Weblinks |
| `imp_external` | Verweis eines Belegs, einer Quelle oder eines Mediums auf einen Datensatz bei einem Dienst (Ancestry `_APID`, `_OID`) |
| `imp_media`, `imp_media_file`, `imp_media_ref` | Medium mit Titel, Art, Datum; seine Dateien mit `FILE`-Text, Format, Maßen; Verknüpfung zu Person, Name, Ereignis, Beleg oder Quelle mit Hauptbild und Ausschnitt (`docs/gedcom.md` Abschnitt 6) |
| `imp_tag`, `imp_tagging` | Tags aus dem Quellprogramm (Ancestry `_MTTAG`) und wer sie trägt, getrennt von eigenen Tags |
| `imp_raw` | Originalzeilen je Datensatz, damit nichts verloren geht |

Notizen, Weblinks, Belege und Medienverweise nennen ihren Besitzer mit Art und Nummer (`owner_kind`,
`owner`: person, name, event, family, source, repo, citation, media). Tage stehen als Zahl
`Jahr × 10 000 + Monat × 100 + Tag`, damit sie sich sortieren und vergleichen lassen. Verweise auf
Datensätze, die die Datei nicht enthält, bleiben als Text stehen und werden gezählt.

**Ob die Datei eines Mediums gefunden wird, steht nicht in der Datenbank.** Das hängt von der Platte ab,
nicht vom Import, und wird beim Öffnen des Projekts ermittelt (`media.rs`).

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
| `usr_view` | gespeicherte Gruppen (Auswahlen); Projektwerte (`kind = 'project'`): Bezugsperson (Ahnenfächer der Übersicht, Vorgabe des Graphen) und Darstellung der Übersicht (D17) |

## 5. Import und Re-Import

**Erster Import** (`import.rs`): Ein Projekt ohne Import wird beim Öffnen importiert. Die Datei wird
gelesen, zum Modell gemacht und in einer Transaktion geschrieben; jede Person, Familie, Quelle und jeder
Ort bekommt eine Identität (UUID) mit ihren Schlüsseln: bei Personen die sicheren aus dem Dialekt
(`ancestry-person`, `uid`) und der XREF, bei Familien und Quellen der XREF, bei Orten der normalisierte
Text. `import_run` hält Zeitpunkt, Datei, Prüfsumme, Programm, Dialekt, Zählwerte und den Bericht fest
(Abweichungen, Datumsformen, aufbewahrte und unbekannte Tags, Verweise ins Leere). Scheitert das
Schreiben, öffnet sich das Projekt trotzdem mit dem, was die Datei sagt, und die Übersicht nennt den
Grund. Ändert sich die Datei später, importiert FamilyDeck nicht von selbst neu, sondern meldet die
Änderung; das Einspielen ist der Re-Import:

1. Datei einlesen in einen Zwischenbereich, Bericht über Abweichungen.
2. Datensätze den Identitäten zuordnen (unten).
3. **Vorschau:** neu, geändert, fehlt, unsicher. Bis hier ändert sich nichts. Passt die Datei kaum zum
   Projekt, warnt FamilyDeck („falsche Datei?“).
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
zugeordneter Personen geschlossen von Ort A zu Ort B, schlägt FamilyDeck vor, Korrektur und Koordinaten
mitzunehmen. Ereignisse haben keine dauerhafte Identität; eine Anmerkung zu einem Fakt hängt an Person,
Art und Jahr und wird bei Abweichung zur Prüfung gestellt.

| Fall | Verhalten |
|---|---|
| Wert geändert | neuer Wert gilt, steht im Änderungsprotokoll; angemerkte Kennzahlen zeigen alt und neu |
| Person fehlt | Identität `fehlt`, eigene Daten bleiben; in „Prüfen“: zuordnen, behalten, löschen |
| im Quellprogramm zusammengeführt | Vorschlag, eigene Daten beider auf die verbleibende zu legen |
| aufgeteilt | eigene Daten bleiben beim besten Treffer, Hinweis zum Verschieben |
