# Konzept: Funktionen und Bedienung

Stand 2026-12-11. Der Clickdummy (`.scratch/clickdummy/index.html`) zeigt alles hier Beschriebene mit
erfundenen Daten.

## 1. Wofür FamilyDeck da ist

Wer seine Familie erforscht, hat nach Jahren in Ancestry oder MyHeritage Tausende Personen, aber wenig
Überblick. Stammbaum-Programme zeigen Linien; sie beantworten keine Fragen über viele Menschen zugleich.
FamilyDeck beantwortet solche Fragen:

- Wer lebte wann und wo? Wohin sind Zweige gezogen, und wann?
- Wie haben sich Lebensdauer, Kindersterblichkeit, Heiratsalter, Familiengröße, Berufe, Vornamen verändert?
- Worin unterscheiden sich zwei Linien, Regionen oder Jahrhunderte?
- Wo sind Lücken, Widersprüche, unbelegte Angaben? Was ist als Nächstes zu tun?
- Wie sind zwei bestimmte Menschen verwandt?

FamilyDeck ist kein Editor. Die GEDCOM-Datei bleibt die Quelle, gepflegt im Programm des Nutzers. FamilyDeck
liest sie, wertet sie aus und legt eigene Beobachtungen daneben.

## 2. Bedienphilosophie

### P1 Fragen statt Bäume

Jede Ansicht beginnt mit einer Frage (sie steht im Kopf der Ansicht: „Wo lebten sie, und wohin zogen
sie?“). Der Einstieg ist die Übersicht mit Kennzahlen, nicht eine Person. Ein Graph entsteht nur als
Antwort auf eine konkrete Frage: Vorfahren dieser Person, Nachkommen dieses Paares, Pfad zwischen diesen
beiden.

### P2 Eine Auswahl für alles

Die **Auswahl** steht in der Mitte der Kopfleiste jeder Ansicht: die Zeichen der Bedingungen und die Zahl
(„416 von 1.925“), daneben Zurücksetzen. Ein Klick klappt die Bedingungen auf, je eine Zeile (Region
Westfalen · Name Schulte · lebte 1810–1869). Alle Ansichten zeigen dieselbe Auswahl: Wechselt man von der
Statistik zur Karte, sieht man dieselben Menschen. Ohne Bedingung steht dort nur „+ Filter“.

- Jede Art von Bedingung hat ein **Zeichen** in der Akzentfarbe, überall dasselbe (Kopfleiste, Menü
  „+ Eingrenzen“). Eine umgedrehte Bedingung („nicht“) ist hohl gezeichnet.
- Je Zeile: „nicht“ dreht die Bedingung um, × entfernt sie. Ab der vierten steht „+n weitere“.
- Werkzeuge: **+ Eingrenzen** (erst die Art, dann ihr Wert aus den vorhandenen, die häufigsten zuerst;
  Jahre als Spanne; Nachkommen über die Personenwahl), **Zurück** (Strg+Z nimmt die letzte Änderung
  zurück), als **Gruppe** speichern, **Zurücksetzen**. Rechtsklick auf einen Wert bietet „Ausschließen“.
- **Zugeklappt** ist die Seitenleiste ein Streifen: oben Aufklappen, senkrecht und groß der Name dessen,
  was die Details zeigen, dazu ein Zeichen für die Bezugsperson. In schmalen Fenstern steht nur
  der Streifen.
- Bedingungen: Lebenszeit, geboren, Name, Region, Ort, Wanderung, Geschlecht, Beruf, Tag,
  Forschungsstand, Nachkommen von, Datenlücke; jede auch umgedreht. Später: Oder-Verknüpfung, eigene
  Abfrage.

### P3 Alles Sichtbare ist ein Einstieg (Drill-Down)

Jede Zahl, jeder Balken, jeder Name, jeder Ort lässt sich anklicken:

| Geste | Wirkung |
|---|---|
| Klick | grenzt die Auswahl ein (Balken 1850er → lebte 1850–1859) |
| Umschalt+Klick | grenzt ein und zeigt die Personen |
| Rechtsklick | Menü: eingrenzen, als Liste, auf der Karte, mit der Auswahl vergleichen, ausschließen, anmerken |
| Klick auf Person oder Ort | Details in der Seitenleiste, ohne die Ansicht zu verlassen |
| ✎ an Modul, Fakt, Beziehung | Anmerkung dazu |

Auf der **Übersicht** ist ein Klick auf ein Element ein Absprung: er grenzt ein und öffnet die zuständige
Ansicht; Zurück kehrt in einem Schritt zurück (`docs/uebersicht.md` Abschnitt 5).

So führt der Weg von „Kindersterblichkeit je 50 Jahre“ über „1800–1849, Ostpreußen“ zur Liste der
Kinder und weiter zur einzelnen Familie, ohne dass man je eine Filtermaske ausfüllt.

### P4 Zeit ist immer da

Unten liegt die **Zeitleiste**: Geburten je Jahrzehnt, grau für alle, farbig für die Auswahl. Ziehen
wählt einen Zeitraum, Doppelklick hebt ihn auf. Die Karte hat zusätzlich ein eigenes Zeitfenster zum
Abspielen.

### P5 Kontext statt Seitenwechsel

Rechts sitzt die **Seitenleiste** (Inspektor). Sie zeigt die gewählte Person, den Ort oder die Anmerkung,
die man gerade schreibt. Die Ansicht in der Mitte bleibt stehen. Aus der Seitenleiste führen Aktionen
weiter: Vorfahren, „Eingrenzen: Nachkommen“, Lebensweg auf der Karte, anmerken.

Kontextmenüs sprechen in zwei Wörtern: **„Eingrenzen: …“** ändert den Filter aller Ansichten,
**„Zeigen: …“** ändert nur, was die Leinwand hervorhebt. Dasselbe Wort steht im Filter oben
(„Eingegrenzt auf“, „+ Eingrenzen“). Geplante Einträge stehen nur im Menü, wenn klar ist, was sie tun.

### P6 Ehrlich mit Unsicherheit

Genealogische Daten sind lückenhaft. FamilyDeck zeigt das, statt es zu glätten:

- ungefähre Daten („um 1850“, „vor 1790“) grau; Statistiken rechnen mit dem Zeitraum, den das Datum
  meint, und nennen unter jedem Diagramm, wie viele Personen ohne Angabe nicht mitgezählt sind;
- Wanderungen heißen „belegte Stationen“, nicht Wege;
- fehlende Eltern im Graphen sind gestrichelte Kästen „unbekannt“, kein leerer Raum.

### P7 Herkunft ist sichtbar

Was aus der GEDCOM-Datei kommt, ist nur lesbar und trägt seine Herkunft (`@I…@ · aus GEDCOM`). Eigene
Daten (Anmerkungen, Tags, Forschungsstand, Ortskorrekturen) stehen in einem eigenen, farbig markierten
Block „Eigene Daten · bleibt bei Re-Import“. Der Nutzer sieht jederzeit, was ein Re-Import ersetzt und
was er behält.

### P8 Die Zukunft ist schon da, aber ehrlich

Geplante Funktionen erscheinen an ihrem späteren Platz, blass und mit Etappe („E5“). Ein Klick sagt, was
dort kommen wird. So lässt sich die Bedienung früh beurteilen, und es entsteht keine Überraschung, wo
etwas später hinkommt.

Ein **Demo-Projekt** mit erfundener Familie zeigt alle Ansichten in Funktion (D11): Auswahl mit Chips und
Zurück, Gruppen, Zeitleiste, Rechtsklick-Menü, Details und Anmerkungen. Es steht als dritter Weg auf der
Startseite und in der Befehlspalette, ist in der Ansichtsleiste als Demo bezeichnet und speichert nichts.
Ein echtes Projekt arbeitet seit dem Import mit denselben Ansichten auf den eigenen Personen (D15):
Übersicht, Personen, Statistik, Vergleich, Graph, Prüfen, Auswahl, Zeitleiste, Suche und gespeicherte
Gruppen. Karte (E5) sowie Anmerkungen und Forschungsstand (E3) sind dort noch als geplant markiert und
verweisen auf das Demo-Projekt.

### P9 Tastatur und Suche

**Strg+K** öffnet die Befehlspalette: Personen, Orte, Nachnamen (als Auswahl), Ansichten, Befehle.
**Alt+1 … 0** wechselt die Ansicht (Karte Alt+7, Baum Alt+8). Esc schließt, was offen ist.

## 3. Fensteraufbau

Der Rahmen folgt CodeDeck und FileDeck: Seitenleisten mit 44 px hohem Kopf, Überschriften in Kapitälchen
mit Zähler, das Deck als ruhige, abgesetzte Bühne, Farbthemen und Stile aus dem be spex kit.

```
┌ ❦ FamilyDeck   ⚟ ☰ ──────┬ ▣ Übersicht  Werkzeuge           Was steckt in diesen Daten? ┬ DETAILS      ◧ ┐
│ [Suchen …    Strg K]  ├ ⏷ AUSWAHL [Chip ×][Chip ×]                  594 von 1 925 ↶ ★ ┤                │
│ PROJEKT               │                                                              │ Person · Ort · │
│  FS Familie Schulte   │   Inhalt der Ansicht                                         │ Medium         │
│ ANSICHTEN             │                                                              │ Aktionen       │
│  Übersicht            │                                                              │ Lebenslauf …   │
│  Personen      1 925  │                                                              │ ┃ Eigene Daten │
│  Medien          639  │                                                              │                │
│  …                    │                                                              │                │
│ GRUPPEN  3            ├──────────────────────────────────────────────────────────────┤                │
│  + Auswahl speichern  │ Lebenszeit im Zeitraum │ ▁▂▃▅▆█▇▅▃▂ ziehen zum Wählen        │                │
└───────────────────────┴──────────────────────────────────────────────────────────────┴────────────────┘
```

- **Kopf links:** Zeichen und Schriftzug („Family“ im Markenorange, „Deck“ in der Textfarbe) führen zur
  Übersicht. Daneben die Schnelleinstellungen (Sprache, Geplantes zeigen, Bedienhinweise, Weg zu allen
  Einstellungen, auch `Strg+,`) und das Menü ☰: Neues Projekt (Dialog mit den Wegen zu einem Projekt),
  Projektordner öffnen, Letzte Projekte (Untermenü), Projekt schließen, Tastenkürzel, Über FamilyDeck.
- **Deck-Kopf:** Ansicht mit Symbol, ihre Werkzeuge, rechts kursiv die Frage, die sie beantwortet.
- Die Leiste links trägt Zähler: Personen, Medien (Warnfarbe bei Problemen), offene Prüfpunkte.
- Der Betrachter für Bilder und Dokumente legt sich über das Deck; Seitenleisten und Zeitleiste bleiben.

## 4. Ansichten

| Ansicht | Frage | Inhalt |
|---|---|---|
| Übersicht | Was steckt in diesen Daten? | Je Ansicht ein Modul mit Aussage aus einer Satzvorlage, eigenem Bild und Absprung; fest gestaltet, nicht konfigurierbar. Zwei Darstellungen: **Kompakt** (ein Bildschirm) und **Steckbrief** (Bericht zum Scrollen). Vorgabe: `docs/uebersicht.md` (D16) |
| Verlauf | Was änderte sich über die Jahre? | Fest gestaltet wie die Übersicht, Kacheln lassen sich nicht anordnen. Eine Achse aus Jahrzehnten für alles (D37): oben die Karte des Jahrzehnts, abspielbar, mit festem Ausschnitt und über alle Jahrzehnte vergleichbaren Kreisen, daneben die Kennzahlen des Jahrzehnts; darunter Regionen und Berufe als Anteile, Geburten, Umzüge (dunkel: ins Ausland), Lebensspanne, Heiratsalter, Kinder je Familie. Zählungen je Jahrzehnt, Mittelwerte über gleitende 30 Jahre, blass unter der Mindestzahl. Zeigen auf ein Diagramm setzt das Jahrzehnt, Klick hält es; „Eingrenzen: lebte …“ und die Legenden grenzen den Filter ein. Code: `src/trend/model.ts`, `src/views/Trend.tsx` |
| Personen | Wer gehört zur Auswahl? | Tabelle, sortierbar, Suche in der Auswahl, wählbare Spalten, CSV-Export |
| Medien | Welche Bilder und Dokumente gibt es? | Bilder und Dokumente als Kacheln mit Personen, Filter (Bilder, Dokumente, ohne Datei), Medien ohne Datei als Liste; Doppelklick oder Enter öffnet den Betrachter (Bild, PDF, HTML ohne Skripte, Text, Ton, Video, sonst Programm des Systems), ← → blättert; Medien außerhalb des Projektordners lassen sich nach Rückfrage übernehmen (D9, D10) |
| Statistik | Wie haben sich Leben und Familien verändert? | Lebensspanne, Kindersterblichkeit, Heiratsalter (Mann/Frau), Kinder je Familie, Wanderungen zwischen Regionen, Berufe je Epoche, Vornamen-Moden; später Saisonalität, Generationenabstand, Wiederheirat, eigene Abfrage |
| Karte & Zeit | Wo lebten sie, und wohin zogen sie? | Orte als Kreise nach Häufigkeit, Wanderungen als Bögen, Zeitfenster mit Abspielen, Filter nach Ereignisart; später Dichtekarte, historische Grenzen, Lebenswege einzeln |
| Vergleich | Worin unterscheiden sich zwei Gruppen? | A = Auswahl, B = Region, gespeicherte Gruppe oder per Rechtsklick; Kennzahlen nebeneinander; später dritte Gruppe und Verlauf über die Zeit |
| Baum | Was zeigt der ganze Baum? | Alle Personen auf einer Leinwand, stufenlos zoombar, mit schwebenden Tafeln; die Auswahl hebt hervor, die Fläche ist färbbar. Bewusste Ausnahme von P1 (D25, `docs/baum-leinwand.md`) |
| Graph | Wie hängen diese Menschen zusammen? | Vorfahren mit wählbarer Tiefe, ohne gewählte Person von der Bezugsperson aus (Abschnitt 6); später Nachkommen, Verwandtschaftspfad mit Bezeichnung („Cousin 2. Grades“), Netz der Auswahl |
| Prüfen | Was muss ich nach dem Import klären, und was tue ich mit diesem Befund? | Befunde nach Bereichen und Regeln, konkrete Treffer mit Schwere und Kontext, direkte Einzelentscheidung wo sinnvoll; Bewertungsstatus des Klärungsstands. Details: `docs/pruefen-konsolidieren.md` |
| Anmerkungen | Was habe ich mir notiert? | alle Anmerkungen mit Anker und Zusammenhang; Export als Markdown und als Vorlage für eine KI |

Dazu Dialoge: **Projekte** (wechseln, neu, Archiv öffnen, weitergeben mit „ohne lebende Personen“),
**GEDCOM einspielen** (Datei → Erkannt → Vorschau → Übernehmen), **Einstellungen** in Bereichen
mit einer Leiste links: Oberfläche (Sprache, Geplantes, Hinweise), Aussehen (Farbthema), Projekte
(Ordner für neue Projekte), Ergänzende Daten (mitgelieferte Verzeichnisse, Mini-GOV), Online-Dienste.

### Medien gliedern

Medien liegen in Reitern und darin in Gruppen. Eingeteilt wird nur nach dem, was die GEDCOM-Datei sicher
sagt: **wo ein Medium hängt**. Was auf einem Bild zu sehen ist (Porträt, Kirchenbuch, Urkunde), steht in
keiner der Beispieldateien zuverlässig und wird darum nicht geraten (P6).

| Reiter | Enthält, was in der Datei hängt an | Gruppen im Reiter |
|---|---|---|
| Personen | einer Person oder Familie direkt | je Person oder Familie, folgt der Auswahl |
| Ereignisse | einem Ereignis oder einem Beleg zu einem Ereignis | Geburt, Taufe, Heirat, Tod, Wohnort, … |
| Quellen | einem Beleg (Quellenangabe) | je Quelle, nach ihrem Titel |
| Alben | einem Album des Herstellers (Ancestry `_ALBU`), nur wenn es welche gibt | je Album |
| Ohne Datei | Verweis leer, im Netz oder nicht gefunden | Grund |

Davor steht „Alle“: jede Datei einmal, ohne Gruppen, darunter die ohne Datei nach Grund. Medien, an denen
nichts hängt (ein Medien-Datensatz, auf den niemand verweist), stehen nur dort.

- Ein Medium mit mehreren Verweisen steht in jedem Reiter und jeder Gruppe, zu der ein Verweis gehört;
  die Kachel zeigt, wie oft es verwendet wird. Nichts wird nur einem Ort zugeschlagen.
- Quer dazu filtert die Art nach dem Format der Datei (Bild, PDF, HTML, Ton, Video); das ist sicher.
  Herstellerangaben wie `_TYPE photo/document` folgen nur dem Format und bringen nichts Neues.
- **Jahresleiste:** In der Medienansicht zählt die Zeitleiste unten Medien je Jahr statt Lebenszeiten;
  ziehen wählt einen Zeitraum. Das Jahr eines Mediums ist sein eigenes Datum (falls der Dialekt eines
  hat), sonst das Datum des Ereignisses, an dem es hängt. Alle übrigen stehen ehrlich als „ohne Jahr“
  neben der Leiste, anklickbar; aus Lebensdaten wird kein Jahr geschätzt.
- Gruppen sind immer offen; durch sie führt die **Inhaltsleiste** (unten). Geplant (T31): die Liste auf
  Wunsch als Tabelle, und der Reiter Alben.
- Die Medien folgen der gemeinsamen Auswahl: Ist sie eingegrenzt, zeigt die Ansicht nur Medien, die an
  einer gewählten Person hängen (an ihr, ihrer Familie, ihrem Ereignis oder Beleg).
- Jede Gruppe sagt, woher sie kommt („hängt an der Taufe“), wie überall in FamilyDeck (P7).

#### Inhaltsleiste und Sortierung nach Datum

Gruppen sind zahlreich (je Person, je Quelle) und im Strom der Kacheln schwer zu erkennen. Eine
**Inhaltsleiste** links im Deck zeigt alle Gruppen des Reiters und springt zu ihnen; der Inhalt bleibt
eine durchgehende Fläche. Entwurf mit erfundenen Daten: `.scratch/medien-gliederung/index.html` (nicht
im Repo).

| Reiter | Einträge der Leiste | Abschnitte der Leiste | Sortierung (Auswahl oben in der Leiste) | Innerhalb der Gruppe |
|---|---|---|---|---|
| Alle | Jahrzehnte mit Balken und Anzahl, zuletzt „ohne Jahr“ | Jahrhundert | **Datum** (Vorgabe), Titel (Abschnitte nach Anfangsbuchstabe) | nach Jahr; die erste Kachel eines Jahres trägt das Jahr als Marke |
| Personen | Vorname Nachname, Geburtsjahr, Anzahl | Nachname | Name (Vorgabe), Geburt (Abschnitte je 50 Jahre), Anzahl | nach Jahr |
| Ereignisse | Ereignisart, Anzahl | keine | Anzahl | nach Jahr |
| Quellen, Alben | Titel, Anzahl | Anfangsbuchstabe | Titel (Vorgabe), Anzahl | nach Jahr |
| Ohne Datei | Grund, Anzahl | keine | Anzahl | wie heute (Liste) |

- **Kopf jeder Gruppe** im Inhalt: Name, bei Personen Lebensdaten, Anzahl, Herkunft (P7) und ein
  Verweis „Person zeigen“ bzw. „Quelle zeigen“ (Seitenleiste). Der Kopf der Gruppe, in der man gerade
  ist, bleibt oben stehen, solange sie im Blick ist.
- **Mitlaufen:** Die Leiste markiert die aktuelle Gruppe (Akzentstrich) und hebt die übrigen sichtbaren
  hervor; sie scrollt selbst so, dass der aktuelle Eintrag sichtbar bleibt.
- **Springen:** Klick auf einen Eintrag scrollt die Gruppe an den Anfang. Alt+↑/↓ springt zur vorigen
  oder nächsten Gruppe.
- **Suchen:** ab 12 Gruppen ein Suchfeld in der Leiste; es filtert nur die Einträge der Leiste, nicht
  den Inhalt; Enter springt zum ersten Treffer.
- **Folgt den Filtern:** Auswahl, Art und Jahresleiste wirken auf Leiste und Inhalt gleich; Gruppen ohne
  Medien verschwinden, die Zahlen stimmen immer mit dem Inhalt überein.
- **Springen und Filtern sind getrennt:** Die Jahresleiste unten grenzt ein (ziehen), die Inhaltsleiste
  springt nur. Fährt man über ein Jahrzehnt der Inhaltsleiste, zeigt die Jahresleiste seinen Zeitraum an.
- **Platz:** Die Leiste steht links im Deck, neben der Navigation, und ist so breit wie ihre Einträge
  (170 bis 340 px). Sie lässt sich zuklappen (Einstellung der App); zugeklappt bleibt nur ein schmaler
  Streifen mit dem Knopf zum Aufklappen, nichts Schwebendes an anderer Stelle.
- **Gruppenköpfe** im Inhalt und Abschnitte der Leiste stehen hell und fett in der vollen Schriftfarbe,
  Abschnitte der Leiste mit einer Linie darüber. Nicht in der Akzentfarbe: Die bleibt dem Anklickbaren.
- Die Sortierung gilt je Reiter und bleibt für die Sitzung; die Vorgabe ist die in der Tabelle.

## 5. Anmerkungen

Anmerkungen sind die eigene Stimme des Forschers neben den importierten Daten. Sie hängen an einem Anker:

| Anker | Was mitgespeichert wird |
|---|---|
| Kennzahl | Name der Kennzahl, Wert zum Zeitpunkt der Anmerkung, die Auswahl, unter der sie galt |
| Person | die Identität der Person |
| Fakt | Person und Ereignis (Art, Jahr) |
| Beziehung | beide Personen und die Art (Vater, Mutter, Partner) |
| Ort | die Identität des Ortes |

- Ändert ein Re-Import den Wert einer angemerkten Kennzahl, zeigt FamilyDeck alt und neu.
- Verliert eine Anmerkung ihren Anker (Person fehlt in der neuen Datei), landet sie in „Prüfen“.
- **Export für eine KI:** jede Anmerkung mit ihrem Zusammenhang (Lebensdaten der Person, Ereignisse,
  Eltern, Auswahl und Wert der Kennzahl), dazu ein Auftrag („Prüfe die Beobachtungen, schlage Quellen und
  nächste Schritte vor“). Später als MCP-Server, über den eine KI das Projekt direkt befragt (Idee).

## 6. Projekte

Ein Projekt ist ein Forschungsstand mit einer GEDCOM-Quelle, zum Beispiel eine Familienlinie. Mehrere
Projekte liegen nebeneinander; das letzte öffnet beim Start.

Jedes Projekt hat eine **Bezugsperson**: der Nutzer benennt sie (Seitenleiste „Als Bezugsperson“,
Rechtsklick auf eine Person, „Andere Person …“ unter dem Ahnenfächer), sonst gilt der Mittelpunkt des
Stammbaums: die Person, deren Ahnen auf beiden Seiten am breitesten erfasst sind (`docs/uebersicht.md`). Von ihr gehen der Ahnenfächer der Übersicht und der Graph aus,
solange keine andere Person gewählt ist. „Andere Person …“ öffnet eine eigene Personensuche, nicht die
allgemeine Suche: Sie listet nur Personen (die Jüngsten zuerst, Name und Jahr eingebbar), und die Wahl
setzt unter dem Fächer die Bezugsperson, im Graph die gezeigte Person.
Sie gehört zu den eigenen Daten und übersteht den Re-Import (`docs/uebersicht.md` Abschnitt 3). Aufbau auf der Platte und Weitergabe:
`docs/architektur.md`.

## 7. Was ausdrücklich nicht dazugehört

- Bearbeiten von Personen, Familien und Daten (dafür gibt es das Stammbaum-Programm des Nutzers).
- Ein Stammbaum als Startbild oder Poster.
- Abgleich mit Online-Stammbäumen oder Hinweise („Hints“) aus Datenbanken.
