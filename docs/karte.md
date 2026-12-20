# Karte & Zeit

Stand: 2026-12-12 (D29). Erster Schritt von T46 ist gebaut; was fehlt, steht in Abschnitt 5 und in `TODO.md`.

Frage der Ansicht (`docs/konzept.md`): Wo lebten sie, und wohin zogen sie?

## 1. Grundkarte: eigene Umrisse, Kacheln auf Wunsch

Die Karte zeichnet FamilyDeck selbst, auf einer Leinwand wie den Baum: Umrisse der Länder (Küsten und
heutige Grenzen), Seen und Flüsse aus Natural Earth 1:10m (gemeinfrei), dazu die feineren Flüsse und Seen,
die Natural Earth für Europa und Nordamerika führt. Die großen Flüsse stehen ab der Größe eines Kontinents,
die kleineren, sobald ein Land das Fenster füllt. Wasser trägt die Rolle `--sx-info`. Die Daten liegen als
`src/map/world.json` bei (etwa 6 MiB, gepackt 1,7 MiB, erst mit der Ansicht geladen; Koordinaten in
Zweihundertstel Grad); `tools/outlines.mjs` erzeugt sie neu. Damit verlässt nichts den Rechner, auch kein
Kartenausschnitt, und die Karte geht ohne Netz.

Der Preis: keine Straßen, keine Ortsnamen außer den eigenen, keine Geländeform. Dafür gibt es zwei Wege
nach außen, beide nur auf Wunsch (D32):

- **Kacheln von OpenFreeMap** als Kartengrund, im Menü „Wie Orte gelesen werden“ unter „Kartengrund“
  (`src/map/tiles.ts`). MapLibre zeichnet sie in einer Ebene unter der Leinwand und wird erst beim
  Einschalten geladen; die Leinwand bleibt die eine Karte, nimmt alle Eingaben und zeichnet dann keinen
  eigenen Grund. Die Ebene folgt der Kamera (`MapRenderer.onDraw`). Stil nach dem Thema: `dark` oder
  `positron`, nach dem Laden umgefärbt mit den Rollen des Themas (Wasser, Straßen, Grenzen, Namen), weil
  die Stile des Dienstes unter Kreisen zu blass sind. Zwei Stufen, Wechsel mit `M`: „Karte im Hintergrund“ (dezent,
  die Kreise tragen die Namen) und „Karte deutlich“ (Straßen und Namen der Karte treten hervor, die Kreise
  bleiben ohne Namen, außer dem unter dem Zeiger und dem gewählten). `M` schaltet die Kacheln nie ein. Hinaus gehen die betrachteten Kartenausschnitte, nichts über Personen. Die Wahl gilt bis
  zum Ende der Sitzung. Quellennachweis steht in der Fußzeile.
- **Ein Ort im Browser:** „In OpenStreetMap öffnen“ und „In Google Maps öffnen“ im Rechtsklick-Menü eines
  Kreises und in den Details eines Ortes („Auf einer Karte nachsehen …“). Hinaus geht nur die Koordinate.
  Die Adresse baut der Kern aus zwei Zahlen (`open_map`), das Fenster kann keine andere Seite öffnen lassen.

Projektion ist Web-Mercator (`src/map/project.ts`), damit die Kachel-Ebene deckungsgleich liegt.

## 2. Was die Karte zeigt

- **Orte als Kreise:** die Fläche wächst mit der Zahl der Ereignisse dort. Die Kreise behalten beim Zoomen
  ihre Größe auf dem Bildschirm, nur die Karte wächst. Namen stehen bei den größten Orten zuerst, jeder dort,
  wo noch kein anderer steht.
- **Wanderungen als Bögen** aus den **Stationen eines Lebens** (D52, `Data.TRIPS`): jeder Ortswechsel
  zwischen zwei datierten Ereignissen einer Person; eine Heirat ist dabei keine Station, so macht die
  Hochzeit im Dorf der Braut keinen Weg hin und zurück. Die Umzüge der Generationen (D44, `Data.MOVES`)
  zeigten Fluchten und Vertreibungen oft gar nicht: wer keine Eltern in der Datei hat, zog nie, und eine
  Familie, die zusammen ging, ebenso wenig. Übersicht, Verlauf und der Filter „Umzug“ rechnen weiter mit
  den Generationen. Die Bögen tragen eine kurze Spitze am Ziel. Die
  Stärke hat vier Stufen nach der Zahl der Personen, die diesen Weg zogen (`arcStep` in `map/model.ts`):
  schwach für eine Person (ein Einzelfall), dünn für zwei bis vier, mittel ab fünf (ab da zählt die
  Statistik eine Wanderung als Aussage, `MIN_MOVE`), dick die stärksten zehn Prozent dieser Wege; gleiche
  Zahlen bekommen immer dieselbe Stufe. Stärkere Pfeile sind auch kräftiger in der Farbe. Ein Anteil an allen
  gezeigten Umzügen allein trug nicht: Je nach Ort sind es Hunderte Wege mit je einer oder zwei Personen, und
  jeder Weg blieb unter jeder Schwelle. Gezählt werden Personen, nicht Wanderungen: Wer einen Weg zweimal ging, zählt einmal, so wie der
  Filter „die X, die so gezogen sind“. Der Knopf „Wanderungen“ (`W`) zeigt die Stufe als Ziffer und öffnet
  einen Schieberegler: aus, nur die stärksten, ab 5, ab 2 (Vorgabe), alle. Jede Stufe nimmt die nächstschwächeren dazu,
  und dabei werden die stärkeren kräftiger und dunkler (`arcLook`): Allein sind die stärksten Wege zart,
  im ganzen Netz heben sie sich ab. `W` schaltet aus und zurück auf die zuletzt gewählte Stufe. Die
  Fußzeile nennt die gezeigten Stufen. Der Bogen neigt sich nach rechts, so liegen Hin- und Rückweg nicht
  aufeinander. Es sind erfasste Orte, nicht der Reiseweg.
- **Zusammenfassen** (D50, `src/map/bundle.ts`, `MapState.bundle`): Im Menü „Wanderungen“ verbinden die
  Bögen wahlweise Orte, Räume (Vorgabe), Provinzen oder Länder; die Kreise bleiben Orte. Hunderte Wege mit
  je einer Person werden so zu wenigen Strömen („Westfalen → Ohio“, „Deutschland → USA“), die Stärke
  zählt weiter Personen. Provinz und Land sind die heutigen, nach der Lage des Ortes; ohne Lage die
  genannte Provinz von heute („Niedersachsen“, nicht „Hannover“). Ein Gebiet steht in der Mitte der
  Ereignisse der Familie dort, ein Raum an seinem Hauptort; ein Gebiet ohne Ort mit Lage an seinem
  Mittelpunkt (`data/centres.tsv`, Namenspunkt aus Natural Earth, erzeugt von `tools/centres.mjs`). Kennt ein Ende nur die gröbere Ebene („Deutschland“ und
  ein Dorf in Niedersachsen), entsteht kein Scheinumzug: Der Weg wird nicht gezeichnet, sondern als
  unbekannt gezählt; über Staatsgrenzen hinweg gilt das Land („Westfalen → USA“). Bei Räumen gilt das
  nicht: Ein Raum ist ein Punkt auf der Karte, ein Ende ohne Raum endete in der Mitte eines Staates, wo
  kein Ort liegt. Solche Wege zählen dort als „Raum unbekannt“ und erscheinen bei Provinzen und Ländern.
  Umzüge innerhalb eines Gebiets und unbekannte nennt die Fußzeile als Zahl, aufgeschlüsselt im Tooltip. Ein Klick auf
  einen Bogen grenzt auf genau die Personen ein, die er zählt (`Sel.trip` mit Ebene). Der Ausschnitt bleibt
  auch beim Wechsel zu Provinzen und Ländern stehen; `0` holt alles herein. Bewusst nicht: Automatik nach Zoom (Bögen änderten sich,
  ohne dass man sieht, warum) und weite Umzüge stärker gewichten (ein dicker Pfeil hieße mal „viele“,
  mal „weit“). Die Wahl, was als Region zählt, steht nicht hier, sie ändert die Karte nicht; sie steht bei
  „Geburtsregion“ in der Tafel und in Statistik, Verlauf und Vergleich.
- **Die Auswahl:** Die Karte zeigt die Ereignisse der Personen der gemeinsamen Auswahl. Anders als im Baum
  werden die anderen nicht grau, sondern fehlen: Ein Kreis ist eine Summe, kein Platz einer Person.
- **Zeit:** ein Fenster von 5, 10, 25 oder 50 Jahren, das sich schieben und abspielen lässt, oder der ganze
  Zeitraum. Es gilt nur für die Karte und ändert die Auswahl nicht.
- **Ereignisart:** alle, oder eine der Arten, die in der Datei mit Ort vorkommen (mit Anzahl).
- **Abdeckung:** Unten rechts steht, welcher Anteil der Ereignisse mit Ort auf der Karte liegt und wie viele
  Orte keine Koordinaten haben (im Tooltip die häufigsten). Ein Ort ohne Koordinaten liegt dort, wo der Ort
  liegt, den sein Text als nächsten nennt (`Place.near`).
- **Ausschnitt beim Öffnen:** der Kasten um die Orte, ohne je ein Zwanzigstel der Ereignisse an jedem Rand;
  ein einzelner Auswanderer zieht den Ausschnitt so nicht über den Atlantik.
  Ändern sich die Bedingungen des Filters, bleibt der Ausschnitt stehen (weder Zoom noch Verschiebung):
  man sieht, was der Filter in dem Teil der Karte tut, den man gerade ansieht; `0` holt alle Orte herein.

## 3. Einfärben und Filtern wie im Baum

Dieselben zwei Tafeln wie in der Baum-Leinwand (`FilterPanel` links, `ColourPanel` rechts, D53,
`docs/leinwand-leisten.md`), dieselben Eigenschaften, derselbe Zustand: Was im Baum eingefärbt ist, ist
es auch auf der Karte. Dazu kommt in beiden Tafeln die Gruppe **„Der Ort selbst“** mit den Angaben zum
Ort (`PLACE_FACTS`): in der Färbe-Tafel färbt eine davon den ganzen Kreis (statt der Anteile der
Personen), in der Filter-Tafel öffnet sie ihre Werte, und ein Wert grenzt auf die Personen mit einem
Ereignis an diesen Orten ein (`Sel.spots`). „Gebiet aufziehen“ (Taste `A`) steht oben in der Filter-Tafel. „Ereignisse“ und „Wanderungen“ sind Menüknöpfe der mittleren Leiste.

- **Einfärben nach** einer Eigenschaft teilt jeden Kreis in Tortenstücke nach den Werten der Personen
  seiner Ereignisse. Der Tooltip nennt die Zahlen.
- **Vorschau:** Der Zeiger auf einem Wert der Legende zeigt nur dessen Ereignisse. Eine Eigenschaft
  färbt erst mit dem Klick (D55), damit Färbung und Legende immer zusammen erscheinen.
- **Filter** sind die Bedingungen der gemeinsamen Auswahl und gelten in allen Ansichten.

Geographische Filter, die es nur gibt, weil die Orte Koordinaten haben:

| Filter | Wie | Bedingung |
|---|---|---|
| Ort | Rechtsklick auf einen Kreis | `Sel.place` |
| Umkreis | Rechtsklick: im Umkreis von 10, 25, 50, 100 km | `Sel.near` |
| Gebiet | Werkzeug „Gebiet aufziehen“ (`A`), Rechteck auf der Karte | `Sel.area` |
| Wanderung | Klick oder Rechtsklick auf einen Bogen: wer von dem einen Ort zum anderen zog | `Sel.trip` |

Dazu die Frage „Wo?“ im Register der Eigenschaften: Geburtsregion, Geburtsort, Sterbeort, Kilometer
zwischen Geburt und Tod, weiteste Station vom Geburtsort, Zahl der Orte im Leben, ein Ort ohne Koordinaten.

**Lebensweg:** Ist eine Person gewählt (etwa aus den Details eines Ortes), zieht die Karte ihren Weg
durch ihre Stationen in der Reihenfolge ihres Lebens, jede mit Ort und Jahr, mit Pfeil je Abschnitt; die
Wanderungen aller treten dabei zurück, und die Karte fährt so, dass der ganze Weg zu sehen ist.

**Kuratiert/Original und Gegend/Land** stehen in der Leiste als schmale Auswahlen, mit derselben Wirkung
wie in der Statistik; der Ausschnitt bleibt beim Umschalten stehen.

**Personensuche** wie im Baum (`F` oder `/`, gemeinsamer Baustein `components/PersonFind.tsx`): Sie wählt
eine Person und zeigt damit ihren Lebensweg; sie filtert nichts.

**Ein neuer Filter** lässt die Karte dorthin fahren, wo die gefilterten Personen lebten. Die Vorschau aus
der Tafel bewegt die Karte nicht.

## 4. Bedienung

Ziehen verschiebt, Rad und Doppelklick zoomen auf die Stelle unter dem Zeiger. Klick auf einen Kreis
öffnet die Details des Ortes. Tasten: `0` Ausschnitt auf die Orte der gefilterten Personen (ohne eigenen Knopf), `+`/`-`, `A` Gebiet aufziehen, `W`
Wanderungen, `P` abspielen, `F` Person suchen, `K` Tafel, `B` alle Bedienelemente.

## 5. Offen

- PMTiles für eine Region: Kacheln ohne Netz.
- Jede Ereignisart einzeln an- und abwählbar statt einer Auswahl (T48).
- Messung an den Beispieldateien: Anteil der Ereignisse auf der Karte (Ziel über 90 %). Von den
  kuratierten Orten haben in beiden rund 87 % eigene Koordinaten; der Anteil der Ereignisse ist in der
  App abzulesen.
- Ideen für weitere geographische Filter und Darstellungen, noch nicht gebaut:
  - Freihand-Gebiet (Lasso) und Gebiet aus einer Region des Ortsverzeichnisses (Klick auf ein Land oder
    einen Kreis statt Rechteck).
  - Herkunft und Ziel: von einem Ort aus die Orte einfärben, aus denen Zuzug kam und wohin es ging.
  - Einzugsgebiet einer Heirat: Entfernung zwischen den Geburtsorten der Partner als Eigenschaft.
  - Lebenswege mehrerer Personen nacheinander abspielen (einer ist gebaut).
  - Dichte statt Kreise, wenn viele Orte dicht liegen; Zusammenfassen naher Orte beim Herauszoomen.
  - Schwerpunkt der Familie je Generation als wandernder Punkt.
  - Historische Grenzen (I3).

## 6. Angaben je Ort und geographische Prüfregeln

Die Karte stellt Fragen, die am Ort hängen statt an der Person. Dafür gibt es neben dem Register der
Eigenschaften je Person (`src/criteria/`) ein zweites je Ort: `src/map/facts.ts`.

**Angaben je Ort.** In der Leiste wählt man, wonach die Kreise eingefärbt sind: nach den Personen (die
Tafel, Kreis als Torte) oder nach einer Angabe über den Ort (der ganze Kreis in einer Farbe, Legende unten
rechts, Wert im Tooltip). Gerechnet wird auf dem, was die Karte gerade zeigt: Auswahl, Ereignisart und
Zeitfenster gelten mit.

| Angabe | Art |
|---|---|
| Zuzug gegen Wegzug | Zahl um null, zweiseitig (Wegzug `info`, Zuzug `accent`) |
| Erstes und letztes erfasstes Jahr, Jahre dazwischen | Zahl in fünf Stufen, Verlauf |
| Nachnamen hier | Zahl, Verlauf (nur Färben) |
| Lage fraglich: ein Befund der Prüfung bezweifelt die Lage, oder sie ist nicht gesichert | ja/nein, rot gegen grau |
| Personen mit einem Ereignis hier, Häufigster Nachname hier, Kilometer zum nächsten anderen Ort, Der Name steht an einer zweiten Stelle | im Register, aber in keiner Tafel angeboten (`docs/leinwand-kriterien.md` Abschnitt 4) |

Eine neue Angabe ist ein Eintrag in `PLACE_FACTS` mit `num`, `cat` oder `flag` und `offer`; Stufen,
Farben (Skalen aus `canvas/scale.ts`) und Legende folgen daraus (`tonesOf`).

**Prüfregeln** (`src/review.ts`). Beide suchen den häufigsten Fehler der Ortsauflösung, den falschen von
mehreren Orten gleichen Namens, und schlagen nur an, wenn das Davor und Danach beieinander liegen:

- *Abstecher an einen fernen Ort:* drei aufeinander folgende datierte Stationen eines Lebens, die erste
  und dritte höchstens 50 km auseinander, die mittlere mindestens 300 km von beiden, alles in fünf Jahren.
  Wer wegzieht und bleibt, ist umgezogen und kein Befund.
- *Fern der Geschwister geboren:* dasselbe über die Geburtsorte der Kinder einer Familie in der Folge
  der Geburten, in acht Jahren; nur genaue Geburtsjahre zählen.
- *Fern der Eltern geboren:* Ein Elternteil ist kurz vor und kurz nach der Geburt am selben Ort belegt
  (höchstens zehn Jahre auseinander, 50 km), das Kind aber mindestens 300 km entfernt geboren, und kein
  Elternteil ist in diesen Jahren dort belegt.
- *Hin und her über große Entfernungen:* drei oder mehr Sprünge von über 300 km in einem Leben. Wer
  auswandert, springt einmal, wer zurückkehrt, zweimal.

Die ersten drei nennen den bezweifelten Ort (`ReviewItem.place`); die Angabe „Ein Befund der Prüfung
bezweifelt die Lage“ steckt nun in „Lage fraglich“.

**Wie Orte gelesen werden.** Statt zweier Schalter in der Leiste ein kleines Menü (`PlaceSettings` in
`src/canvas/frame.tsx`, gebaut aus `Quick` und `QRow`, die auch der Baum nutzt): Schreibweisen zusammengeführt oder wie die Datei sie schreibt; als Region zählt
Kreis/Landschaft oder Land/Provinz. Jede Wahl trägt eine Zeile, die sagt, was sie bewirkt.

**Eigenschaften der Personen auf der Karte.** Die Tafel lässt aus, was nur die Zeichnung des Baums
beschreibt (zweiter Platz, Stammbaum, Generation, Verbindung zweier Stammbäume; `Criterion.drawn`). Unter
„Wo?“ stehen dafür Fragen der Karte: gestorben, wo geboren; geboren, wo ein Elternteil geboren wurde;
Richtung der weitesten Station; Staaten im Leben.

**Filtern über die Legende.** Der Trichter an einer Stufe grenzt auf die Personen ein, die an einem der
Orte dieser Stufe ein Ereignis haben (Bedingung `spots` in `Sel`: Angabe, Text der Stufe, Orte). Die
Bedingung hält die Orte fest, wie sie beim Klick waren; sie rechnet sich nicht neu, wenn sich die Auswahl
danach ändert.

Offen: die Schwellen der Prüfregeln an echten Dateien, „Anteil belegter Ereignisse“ (T64).

## Abdeckung (T46, gemessen)

An den Beispieldateien liegen 90,2 bis 90,3 % der Ereignisse mit Ort auf der Karte (gemessen 2026-12-13,
nur Zahlen). Ohne Koordinaten bleiben 50 bis 85 Orte mit 100 bis 280 Ereignissen; etwa die Hälfte davon
liegt in einem anderen Staat als dem Heimatstaat, der Rest ohne erkannten Staat oder in Orten, die das
mitgelieferte Verzeichnis nicht kennt. Mehr bringen die Ortssuche online (T2) und das Ortsblatt (E10).
