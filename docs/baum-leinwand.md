# Baum-Leinwand

Der ganze Baum auf einer Leinwand: alle Personen des Projekts, stufenlos zoombar, zum Untersuchen und
Durchforschen (D25, Etappe E7). Gebaut sind Anordnung, Zeichner und die Ansicht „Baum“ (`src/tree/`,
`src/views/Tree.tsx`); der Filterkatalog in Abschnitt 7 ist eine Sammlung für später. Die Technik wurde
zuerst in einer Probe mit erfundenen Daten erprobt (`.scratch/tree-canvas/`, nicht im Repository).

## 1. Zweck und Abgrenzung

- Die übrigen Ansichten beantworten eine Frage mit Zahlen (P1, `docs/konzept.md`). Die Leinwand ist die
  Ausnahme: Sie zeigt das Ganze, und die Fragen stellt man an das Bild, durch Hervorheben und Färben.
- Sie ersetzt die Ansicht „Graph“ nicht von selbst. Ob Vorfahren, Nachkommen und Pfad (E6) künftig hier
  als Hervorhebung leben statt als eigene Zeichnung, ist offen (Abschnitt 8).
- Nur lesen (D2). Die Leinwand ändert nichts an den Daten.

## 2. Platz im Rahmen

- Eigener Bereich „Baum“ in der Programmleiste, nach „Graph“ und neben „Karte & Zeit“ (Karte Alt+7, Baum Alt+8; die zehnte Ansicht hat Alt+0); die beiden Leinwände stehen in der Programmleiste zwischen zwei feinen Trennlinien (`CANVAS_VIEWS` in `store.ts`, `.navsep`); danach folgen Prüfen, Konsolidieren (geplant) und Anmerkungen. Die
  Leinwand füllt den Inhaltsbereich.
- Der Baum ist eine Ansicht wie die anderen, mit Kopfleiste, Navigation und rechter Leiste
  (`docs/abschnitte.md` Abschnitt 5). Beide Leisten sind hier anfangs zugeklappt; ihr Zustand wird für
  die Leinwände getrennt gemerkt. Die aufgeklappten Details liegen über dem rechten Rand der Leinwand,
  statt sie schmaler zu machen.
- Auf der Leinwand schweben: drei Leisten (links Filtern, Mitte die Darstellung, rechts Einfärben) mit
  der Filter-Tafel links und der Färbe-Tafel rechts darunter (D53, `docs/leinwand-leisten.md`); die
  Stammbäume in Farbe stehen oben in der Färbe-Tafel,
  Tooltip, kleine Karte mit dem Ausschnitt (unten rechts, Klick und Ziehen springt dorthin). Die Auswahl
  steht in der Kopfleiste.
- Über 10.000 Personen (gezählt nach dem Zeitfenster) ist „Baum“ in der Navigation ausgegraut; der
  Tooltip und die Ansicht sagen warum und bieten das Zeitfenster an (T98, `TREE_MAX` in
  `src/tree/model.ts`). Die Anordnung bräuchte dort Minuten und hielte das Fenster so lange an.

## 3. Bedienung

| Eingabe | Wirkung |
|---|---|
| Ziehen | verschieben |
| Mausrad, Pinch | stufenlos zoomen auf die Stelle unter dem Zeiger |
| Umschalt+Mausrad | seitwärts verschieben |
| Umschalt+Ziehen, `Z` | Rechteck aufziehen, hineinzoomen |
| Doppelklick | hinein, mit Umschalt hinaus |
| Klick | Person wählen, Details |
| Pfeiltasten | verschieben, mit Umschalt schnell |
| Strg+Pfeiltasten | von der gewählten Person zu Eltern, Kind, Nachbarn |
| `+` `-` `0` `1` | größer, kleiner, ganzer Baum, Lesegröße |
| Rücktaste | vorheriger Ausschnitt |
| `X` | zum anderen Platz einer Person, die mehrfach im Baum steht |
| `D` | zweite Plätze bei den Geschwistern an und aus |
| `/`, `F` | Person suchen |

Selten Gebrauchtes steht nicht in der Leiste, sondern im Menü „Darstellung des Baums“ (`Quick`, `QGroup`,
`QRow` in `src/canvas/frame.tsx`): Tiefe der hervorgehobenen Linien, Markierung der Stammbäume, die
Eingeheiratete doppelt zeigen und die Schalter für die Ferne (Höhe füllen, Männer oben, Frauen unten).
Die Tasten H, G und D schalten sie weiter ohne Menü. In der Leiste bleibt davon nur „Linien“.

Die Suche in der Leiste ist kein Filter: Sie wählt eine Person und fährt den Ausschnitt in der Größe, die
er gerade hat, zu ihr; die Auswahl bleibt, wie sie ist. Jedes Wort muss im Namen oder in den Lebensjahren
vorkommen („anna 1871“), die ersten zwölf Treffer stehen zur Wahl (Pfeiltasten, Eingabe, Klick).

Jeder Sprung (Rechteck, ganzer Baum, zu einer Person) merkt den Ausschnitt davor.

Die Prozentzahl ist der Maßstab: 100 % ist die Lesegröße (der Name in der Schriftgröße der App, dorthin
springt „1:1“), darüber wird alles größer. Wie viel vom Baum zu sehen ist, sagt die Fußzeile als Zahl
(„326 von 1 925 im Bild“) und die kleine Karte als Rahmen; ein Prozentwert dafür liefe gegen die
Zoom-Knöpfe und wäre in Lesegröße fast immer null.

## 4. Darstellung: stetig, nicht in Stufen

Das Aussehen einer Person ist eine stetige Funktion des Zooms. Es gibt keine Darstellungsstufen, zwischen
denen umgeschaltet wird; was zu klein ist, um gesehen zu werden, wird weggelassen, und das spart die Zeit.

- **Form:** Strich → Quadrat oder Kreis → Kasten. Breite und Höhe wachsen stetig aus der kleinen Marke.
- **Geschlecht ohne Farbe:** eckig (Mann), rund (Frau), abgeschrägt (unbekannt). Dieselbe Regel gilt von
  der kleinen Marke bis zum Kasten: Die Ecke hat den Radius der halben kleineren Seite, also Kreis bei der
  Marke und abgerundeter Kasten später. Wo Formen nicht mehr zu erkennen sind (ganzer Baum), stehen Männer
  oben und Frauen unten im Band ihrer Generation; die Verschiebung geht mit dem Zoom stetig gegen null.
- **Text:** Name, Lebensdaten, Ort und Beruf, Zahlen. Jede Zeile hat eine feste Größe im Baum und wird ab
  etwa 3 px Schriftgröße eingeblendet, dann wächst sie mit. Gekürzt wird einmal, auf die Breite des Kastens.
  Beim Namen weichen die Vornamen, der Nachname bleibt (`name.ts`): erst der zweite Vorname als Buchstabe
  und weitere weg, dann alle als Buchstaben, dann einer, zuletzt der Nachname allein.
- **Farben:** Fläche und Rahmen tragen je ein Kriterium (Abschnitt 7), die Schrift bleibt Tinte. Kleine
  Marken tragen die volle Farbe, Kästen mit Text eine Tönung davon; dazwischen wird gemischt. Nur Rollen
  des Farbthemas (`var(--sx-…)`), für die Leinwand einmal je Thema aufgelöst.
- **Linien:** Ehe dick, Partnerschaft gepunktet, Kind dünn, angenommenes Kind gestrichelt (aus
  `imp_member.pedigree`; der Datensatz der Oberfläche trägt das noch nicht). In der Ferne treten die Linien
  zurück, je kleiner die Personen sind; Linien zwischen Hervorgehobenen behalten ihre Kraft. Abschaltbar.
- **Linien der gewählten Person:** Ist eine Person gewählt, sind die Linien ihrer Familien (Eltern und
  Geschwister, Partner und Kinder, an jedem ihrer Plätze) kräftig in der Akzentfarbe, alle anderen treten
  zurück. Wo mehrere Linien dicht beieinander laufen, folgt man ihnen so, nicht mit dem Auge. Für ganze
  Linien gibt es die Bedingungen „Vorfahren von“ und „Nachkommen von“ der gemeinsamen Auswahl
  (Rechtsklick auf eine Person).
- **Höhe füllen:** Ein ganzer Baum ist viel breiter als hoch. In der Ferne füllt deshalb die Höhe das
  Fenster, nur die Breite zoomt; ab der Größe, bei der Text erscheint, gilt ein Maßstab für beide.
  Umschaltbar auf einen Maßstab durchgehend.

## 5. Zeichentechnik

Canvas 2D, ohne Bibliothek. Was sie schnell macht:

1. Gezeichnet wird nur, wenn sich etwas geändert hat, und höchstens einmal je Bild des Bildschirms.
   (Lehre aus der Probe: Ein Schritt, der selbst das nächste Bild anfordert, darf es nicht zweimal tun;
   sonst verdoppeln sich die Aufrufe mit jedem Bild.)
2. Nur was im Fenster liegt: Zeilen nach Generation, in der Zeile binäre Suche nach x. Daten in flachen
   Feldern (`Float32Array`), nicht in Objekten.
3. Wenige Zustandswechsel: Formen und Linien je Farbe sammeln, je Farbe einmal zeichnen. Einfache
   Rechtecke einzeln füllen, nicht als ein Pfad aus Zehntausenden.
4. Teilen sich in der Ferne mehrere Personen ein Pixel, genügt eine Marke je Pixel, Farbe und Band.
5. Text in Bewegung aus einem Bild-Cache: je Person ein kleines Bild, einmal in fester Schriftgröße
   gemalt und wie alles andere skaliert. Steht das Bild 140 ms, wird der Text scharf als Text gezeichnet.
   Grund: Text in jedem Bild in neuer Schriftgröße kostet in WebKitGTK ohne Grafikkarte 60 bis 110 ms.
6. Der Cache liegt auf kleinen Seiten (1024 px), gemalt wird vor dem ersten Zugriff eines Bildes, höchstens
   60 neue Personen je Bild. Sonst kopiert der Browser bei jedem Zugriff eine ganze Seite.

Gemessen (Technikprobe, 1600 × 900, ohne Skalierung, Flug durch den Baum mit 300 Bildern, mittlere
Zeichenzeit je Bild):

| Personen | WebKitGTK 2.52 ohne Grafikkarte | Chromium ohne Grafikkarte |
|---|---|---|
| 2 500 | 5 ms | 1 ms |
| 10 000 | 7 ms | nicht gemessen |
| 50 000 | 10 ms | 5 ms |

In der App (Demo-Projekt, 1 925 Personen, Entwicklungs-Build, WebKitGTK ohne Grafikkarte): 5 ms je Bild,
95 % unter 10 ms, ein Bild alle 17 ms. Die Ansicht misst selbst: Klick auf die Zeichenzeit unten rechts
oder Umschalt+M.

Nicht gemessen (T53): mit Skalierung (HiDPI), mit echten Dateien. Einzelne Bilder brauchten in
WebKitGTK bis etwa 190 ms (Ursache nicht eingegrenzt), das scharfe Nachzeichnen dort einmalig etwa 150 ms.

SVG oder DOM scheiden ab einigen tausend Elementen aus (Layout je Element). WebGL wäre erst jenseits von
etwa 100 000 Personen nötig und macht Text aufwendig.

## 6. Anordnung

Ein Behelf mit bekannten Grenzen, nach der ersten Erprobung mit echten Dateien umgebaut (`layout.ts`).
Gelesen wird der Baum von der Bezugsperson aus (der vom Nutzer benannten, sonst der Mitte des Baums).

1. **Generationen:** von der Bezugsperson aus: Partner teilen eine, Kinder stehen eine darunter, Eltern
   eine darüber. Widerspricht sich das (Ehe über Generationen oder unter Verwandten), rückt nach oben, wer
   zu tief steht: Eltern über ihr höchstes Kind, der Partner zum höheren Partner. Das trifft nur die
   Vorfahren dieser einen Ehe; es bleibt eine Familie, deren Kinder in zwei Zeilen stehen. (Zuerst wurde
   nach unten gerückt. Das nahm alle Nachkommen mit und mit jedem einen eingeheirateten Partner, der dann
   unter den eigenen Geschwistern stand, bis hinunter zur Bezugsperson.)
   Danach rücken die anderen Kinder hochgerückter Eltern nach, mit Partnern und eigenen Kindern: direkt
   unter die Eltern (bei zwei Elternpaaren unter das tiefere). Sonst blieben sie zwei Zeilen unter ihren
   Eltern, und ihre Linien liefen durch eine Zeile, in der die Kinder anderer stehen.
2. **Reihenfolge in der Zeile:** wie eine Ahnentafel von links nach rechts: was zur Vaterseite gehört,
   steht vor dem Paar, was zur Mutterseite gehört, dahinter, in jeder Zeile. Die Bezugsperson steht so
   unten in der Mitte. Über dem Vater lehnt alles nach links, über der Mutter nach rechts: Die Eltern
   beider Partner eines Paars der direkten Linie stehen auf der äußeren Seite, das Paar selbst innen. So
   stehen beide Großelternpaare nebeneinander über den Eltern. Eine Person steht mit ihren Partnern als
   Einheit, im Paar der Mann links. Zwei Regeln halten die Seiten getrennt, wo Vater und Mutter gemeinsame
   Vorfahren haben: Ein Verwandter, der in einen anderen Zweig geheiratet hat, zieht seine Eltern nicht
   dorthin; ein direkter Vorfahr wird vom eigenen Kind aus eingeordnet, nicht von seinen Eltern aus.
3. **Weniger Kreuzungen:** Abwechselnd wird jede Zeile nach dem Stand der Kinder und dann der Eltern
   sortiert, achtmal. Geschwister haben dieselben Eltern und landen so nebeneinander; wen keine Eltern
   einordnen, der geht mit den Geschwistern links von ihm mit, hinter ihnen.
4. **Weitere Plätze (D26):** Eine Person kann mehr als einen Platz haben.
   - *Bei den Geschwistern:* Geschwister stehen immer nebeneinander, nur ihre Partner dazwischen: Nur dann
     bleiben die Linien von den Eltern zu den Kindern kurz und getrennt. Ein Paar, bei dem beide Eltern im
     Baum haben, gehört in zwei Geschwisterreihen. Das geht auf, wo die beiden Reihen aneinanderstoßen und
     das Paar dazwischen steht. Sonst bekommt einer der beiden einen zweiten Platz bei den eigenen
     Geschwistern, der die Linie zu den Eltern trägt; die Person selbst steht weiter mit Partner und
     Kindern, bei den Geschwistern des Partners. Den zweiten Platz bekommt die Frau: Die Kinder stehen so
     bei der Familie des Vaters, und die Linie eines Nachnamens bleibt ein Stück. Wo das nicht entscheidet,
     bekommt ihn, wer weiter von den eigenen Geschwistern steht. Das gilt auch für die direkten Vorfahren
     der Bezugsperson. Danach wird neu sortiert, bis nichts mehr zu tun ist. Abschaltbar (`D`).
   - *In einer weiteren Familie:* Ein Kind zweier Familien (Adoption, Stiefeltern, doppelt genannt) zählt
     für die Familie, die die Daten zuerst nennen; der Kern nennt die leibliche zuerst. Hat diese keine
     Eltern in der Datei, eine andere aber schon, gilt die andere. Unter den Eltern jeder weiteren Familie
     steht ein eigener Platz, die Linie dorthin ist gestrichelt.
   - Weitere Plätze sind blasser, alle Plätze einer mehrfach gezeigten Person tragen eine Marke (zwei
     Kästchen). `X` springt zum anderen Platz, die gewählte Person ist an allen umrandet. Die Bedingung
     „Im Baum: zweimal im Baum“ der gemeinsamen Auswahl findet diese Personen.
5. **Linien nebeneinander:** Mit zweiten Plätzen zerfällt der Baum in Teile, die keine Linie verbindet:
   die Familie eines Mannes mit allen, die bei ihr stehen, und die Herkunftsfamilie seiner Frau um deren
   zweiten Platz. Die Reihenfolge dieser Teile ist frei. Sie stehen wie in einer Ahnentafel, nur ist die
   Linie der Bezugsperson in die Mitte geholt: links von ihr die Familie der Mutter des Vaters, dann die
   der Mutter des Großvaters und so fort, rechts die der Mutter; jenseits jedes Teils, was an ihm hängt
   (die fernsten Vorfahren zuerst). Jeder Teil hängt an dem, in den die nächste Vorfahrin geheiratet hat;
   stehen Vorfahren beider Seiten in einem Teil, entscheidet die nähere. Familien, in die Verwandte der
   mittleren Linie geheiratet haben, gehen auf die leichtere Seite; was an nichts hängt, bleibt rechts.
   Kein Teil steht mehr in einem anderen.
6. **Positionen:** Eltern stehen über ihren Kindern, und der Baum wird so breit, wie das verlangt
   (Nutzer, 2026-12-12: Breite ist kein Ziel, solange die Darstellung einfacher wird). Die Querlinie zu den
   Kindern läuft dann nur über diesen Kindern, und die Linien benachbarter Familien liegen nebeneinander
   statt übereinander. Gerechnet wird von links: Alles beginnt dicht gepackt und rückt nur nach rechts, bis
   drei Regeln gelten: rechts vom Nachbarn der Zeile; Eltern mindestens über der Mitte ihrer Kinder; das
   letzte Kind mindestens eine halbe Geschwisterreihe rechts der Eltern (eine dicht stehende Reihe steht
   dann mittig unter ihnen). Das ergibt den schmalsten Baum, der die Regeln hält.
   - *Spielraum,* wo es nicht anders geht: Ein Paar, bei dem beide Eltern
     haben, steht unter zwei Elternpaaren, die nebeneinander stehen müssen; wer Kinder von zwei Partnern
     hat, steht mit beiden enger, als die beiden Kinderreihen können.
   - *Ausgenommen:* Familien, für die die Regeln nicht aufgehen (Kinder stehen in anderer Folge als die
     Eltern, Halbgeschwister mit einer fremden Familie dazwischen). Vorab werden je Zeile die meisten
     Familien behalten, die zueinander passen; was sich erst beim Rechnen als Kreis zeigt, wird
     zurückverfolgt und die Familie mit den wenigsten Kindern ausgenommen. Deren Linie läuft so weit wie
     nötig. Ein Kreis zeigt sich daran, dass jemand weiter rechts steht als alle Einheiten nebeneinander:
     Breiter wird kein Baum, der die Regeln hält. Dort endet der Versuch, statt erst nach allen Durchläufen.
     Ohne diese Grenze fand in einem Fürstenhaus mit vielen Ehen unter Verwandten jeder Versuch erst nach
     Millionen Schritten einen Kreis, die Arbeit war nach einem Dutzend Versuchen aufgebraucht, und der Baum
     blieb so breit, wie er gewandert war (gut 4.700 Personen, 448.000 Kästen breit; mit der Grenze
     5.100 und doppelt so schnell). Bleibt die Arbeit dennoch aus, wäre eine einfache Ersatzanordnung
     denkbar (T100).
   - *Seiten:* Alles außer der Vaterseite beginnt rechts von deren Ende. Sonst stünde die Linie der
     Bezugsperson unter einer Vaterseite, die in den unteren Zeilen niemanden hat, am linken Rand.
   - *Geschwister rücken zusammen:* Nach der Rechnung steht jeder so weit links wie möglich; von einer
     Reihe, deren letztes Kind unter die Eltern gezogen wurde, bleiben die anderen mit einer Lücke zurück.
     Deshalb rückt danach, Zeile für Zeile von oben und in der Zeile von rechts, einer nach dem anderen zum
     Geschwister oder Partner rechts von ihm auf, und die Regeln werden neu eingeschwungen: Die eigenen
     Kinder kommen mit, die Eltern stehen wieder über der Mitte. Wie nah zwei Geschwister stehen können, sagen die Umrisse ihrer Nachkommen (wie bei
     Reingold und Tilford, von der untersten Zeile aufwärts gerechnet). Ein Paar unter zwei Elternpaaren
     rückt nicht auf: Es gehört in zwei Reihen. Geht die Lücke nach einem Schritt wieder auf (der
     andere wurde weggeschoben), wird der Schritt zurückgenommen. Das Ganze bis zu dreimal: Eine Reihe
     schließt sich erst, wenn die darunter Platz gemacht haben.
7. **Höhe der Linien:** Die Querlinie zu den Kindern bekommt je Familie eine eigene Höhe, wo sich die
   Linien benachbarter Familien sonst überdecken (von links nach rechts die tiefste freie; höchstens acht
   Höhen, darüber teilen sich Familien eine).
   Weitere Ehen (zwischen den beiden stehen andere Partner): Die Verbindung läuft unter den Kästen, je
   weiter die beiden auseinanderstehen, desto tiefer, damit zweite und dritte Ehe nicht aufeinanderliegen.
   Die Kinder hängen unter dem Partner, der abseits steht; an ihm erkennt man, aus welcher Ehe sie sind.

Gemessen an zwei echten Dateien (nur Zahlen, zweite Plätze an). „Geordnet“ ist der Stand nach Schritt 5
mit der früheren Positionsrechnung (Zeilen dicht, jede Einheit an den Platz, der dem Zug von Eltern und
Kindern am nächsten kommt), „jetzt“ der mit Schritt 6:

| 1 424 Personen, breiteste Zeile 201 | vor Schritt 5 | geordnet | jetzt |
|---|---|---|---|
| Bezugsperson, Lage in der Breite | 11 % | 52 % | 56 % |
| Breite in Plätzen | 259 | 271 | 437 |
| Kreuzungen von Linien | 329 | 255 | 33 |
| Familien, deren Linie mit drei oder mehr anderen übereinander läuft | | 62 von 379 | 6 |
| Familien, deren Eltern mehr als zwei Plätze neben den Kindern stehen | 139 | 94 | 17 |
| weitere Plätze | 84 | 84 | 84 |

| 535 Personen | vor Schritt 5 | geordnet | jetzt |
|---|---|---|---|
| Bezugsperson, Lage in der Breite | 10 % | 18 % | 10 % |
| Breite in Plätzen | 109 | 120 | 162 |
| Kreuzungen von Linien | 28 | 20 | 22 |
| Familien, deren Linie mit drei oder mehr anderen übereinander läuft | | 1 von 155 | 1 |
| Familien, deren Eltern mehr als zwei Plätze neben den Kindern stehen | 24 | 11 | 7 |
| weitere Plätze | 32 | 32 | 32 |

Ausgenommen sind im großen Baum 13 Familien, im kleinen 4. Im großen ist noch eine Geschwisterreihe von
Fremden unterbrochen (ohne zweite Plätze 62 von 379 Familien), im kleinen keine. Im kleinen Baum steht die
Bezugsperson zwischen beiden Seiten, aber nahe am linken Rand: Die Seite der Mutter ist dort etwa zehnmal
so breit wie die des Vaters. Rechenzeit: der große Baum etwa 0,1 s, ein erfundener mit 14 000 Personen etwa 1,4 s (zuvor 0,5 s).

Ausprobiert und verworfen:

- Der direkten Linie beim Rechnen der Positionen mehr Gewicht geben, große Geschwisterreihen schwächer
  ziehen lassen (wie in kinship2): änderte die Längen kaum.
- Zweite Plätze erst ab großem Abstand von den Geschwistern, die direkte Linie ausgenommen und als
  Ahnentafel in der Mitte festgehalten: Die Eltern der Bezugsperson standen dann dicht über ihr, aber
  60 Geschwisterreihen blieben zerrissen, fast alle die eines direkten Vorfahren, und ihre langen Linien
  lagen zu viert und mehr übereinander.

- Die Zeilen dicht halten und Eltern nur stärker über ihre Kinder ziehen (Gewicht 3 bis 30): bis 25 %
  breiter, weiter 50 bis 62 Familien mit vier und mehr Linien übereinander. In lückenlos vollen Zeilen
  können Eltern nicht über ihren Kindern stehen.
- „Geschwister bleiben beim Geschwister rechts“ als vierte Regel in Schritt 6: geht nicht auf, wo ein Paar
  unter zwei weit entfernten Elternpaaren steht. Deshalb erst danach, in eigenen Durchgängen.
- Beim Zusammenrücken den nötigen Abstand zweier Geschwister schätzen (aus der wieder aufgegangenen Lücke,
  oder aus derselben Rechnung von rechts her): Weil alle zugleich rücken und einer den nächsten schiebt,
  wird der Falsche verantwortlich gemacht; Geschwister blieben 17 Plätze auseinander. Alle Zeilen zugleich
  statt von oben nach unten: Untere Reihen schließen sich und gehen wieder auf.
- Alle einer Zeile zugleich aufrücken lassen, mit drei Versuchen je Person: Wo einer den anderen nur
  wegschiebt, wandert der Baum mit jedem Versuch nach rechts (556 statt 460 Plätze), und die Versuche sind
  verbraucht, bevor Platz ist; in einer Familie blieben 63 Plätze Lücke.
- Nach dem Ordnen der Teile (Schritt 5) noch einmal nach Eltern und Kindern sortieren: Die Teile mischen
  sich wieder, Geschwisterreihen reißen auf.
- Jenseits jedes Teils die nächsten Vorfahren zuerst statt der fernsten: nicht entschieden. Im großen Baum
  206 statt 255 Kreuzungen, im kleinen 26 statt 20; es bleibt bei der Folge der Ahnentafel.

Hintergrund (Recherche 2026-12-12): Das Verfahren ist eine geschichtete Zeichnung (Sugiyama, wie
Graphviz `dot`, das Gramps für seine Graphen nimmt). Personen doppelt zu zeigen stammt aus kinship2
(`align.pedigree`). Ohne Überschneidungen lässt sich ein Baum mit Verwandtenehen im Allgemeinen nicht
zeichnen.

Bekannte Grenzen:

- Der Baum ist nach Vaterlinien geordnet. Die Bezugsperson steht in der Linie ihres Vaters; die Vorfahren
  der Mutter hängen an deren zweitem Platz, rechts daneben. Eine Ahnentafel mit beiden Elternpaaren über
  dem Paar und geschlossene Geschwisterreihen schließen einander aus, sobald die Geschwister der Vorfahren
  mit ihren Nachkommen im Baum stehen.
- Die Seiten sind nicht rein: Stehen in einer Familie Vorfahren des Vaters und der Mutter (Schwestern,
  Cousinen), liegt sie auf der Seite der näheren. Sind die Seiten ungleich groß, steht die Bezugsperson
  zwischen ihnen, aber nicht in der Mitte der Breite.
- Der Baum ist breit: gut doppelt so breit wie seine breiteste Zeile. Rechts von einer Familie mit vielen
  Nachkommen bleiben in den oberen Zeilen Lücken.
- Lücken zwischen Geschwistern bleiben, wo die Kinder einer Familie in zwei Zeilen stehen (Ehe über
  Generationen): Unter der Lücke stehen dann die Nachkommen des höher stehenden Geschwisters.
- Alles lehnt nach links: Eltern stehen über der Mitte ihrer Kinder oder rechts davon, nie links.
- Die Linien der ausgenommenen Familien laufen weit und über andere hinweg.
- Ein weiterer Platz zeigt nicht, wo die Person selbst steht; man springt mit `X` hin.
- Offen für echte Daten: unverbundene Teilbäume zeitlich ausrichten (Geburtsjahre; sie stehen rechts, oben
  bündig).

### Eigenständige Stammbäume (D27)

Mit zweiten Plätzen zerfällt der Baum in Teile, die keine Linie verbindet (Schritt 5): je eine Familie
mit allen, die bei ihr stehen. Verbunden sind zwei Teile nur durch die Person, die in beiden steht. Das
ist kein Notbehelf, sondern wird gezeigt: Jeder Teil ab 10 Plätzen ist ein Stammbaum mit eigener Fläche
hinter den Personen und einem Titel (häufigster Nachname, Zahl der Plätze). Zwei Stammbäume gleichen
Namens unterscheidet der Stammvater: „Adler (Konrad)“, der höchste Träger des Namens ohne Eltern in der
Datei. Ein kleinerer Teil zählt zu dem Stammbaum, in den er einheiratet, wenn er direkt daneben steht
(niemand anderes zwischen beiden, in jeder gemeinsamen Zeile): etwa Eltern und Geschwister einer Ehefrau.
Die übrigen kleinen Teile bleiben ohne Fläche (großer Baum: 20 Teile mit 77 Plätzen, vorher 41 mit 157).

- Die Fläche folgt den Zeilen: je Zeile vom ersten bis zum letzten der eigenen Personen, also gestuft.
  Die Anordnung ändert sich dafür nicht; in keiner Zeile reicht ein Teil in einen anderen (Test).
- Gezeichnet als eine Form mit runden Ecken und feiner Kontur, wie eine Karte, auf der die Personen
  liegen, mit Abstand zum Nachbarn. Stufen unter einer Platzbreite werden geglättet (die Kante nimmt
  die der Nachbarzeile), aber nur in Raum, der einen ganzen Platz darüber hinaus frei ist. Die erste
  Fassung aus harten Rechtecken je Zeile, die sich berührten, sah aus wie ein Zeichenfehler.
  Rechteckige Kacheln wurden verworfen: Die Teile sind verzahnt, nebeneinandergestellte Rechtecke
  kosten etwa 60 % mehr Breite (689 statt 437 Plätze im großen Baum), gestapelte die gemeinsamen Zeilen.
- Umschaltbar in drei Stufen: nicht hervorheben, dezent (zwei ruhige Töne im Wechsel, damit Nachbarn
  auch in der Ferne zu trennen sind), farbig (je Stammbaum eine Farbe der Reihe, im Wechsel; Fläche,
  Kontur und Titel im selben Farbton). Vorgabe:
  dezent. Ohne zweite Plätze gibt es keine Teile und keinen Schalter.
- Gefärbt wird nur der Hintergrund. In den Stufen „nicht“ und „dezent“ bleibt die Farbe der Personen
  frei für Merkmale und Filter (Abschnitt 7). „Farbig“ ist ein Blick aufs Ganze, keine Arbeitsansicht,
  und übersteuert: Solange sie an ist, tragen alle Personen eine Farbe, die Legende entfällt, das
  gewählte Merkmal ruht (blass in der Leiste) und gilt wieder, sobald man zurückschaltet. Wer in der
  Zeit ein Merkmal wählt, beendet den Blick (zurück auf dezent). Die Auswahl graut weiter aus. Jede
  künftige Färbung nach Filtern hält sich an dieselbe Regel.
- Die Titel stehen nicht an den Flächen, sondern in einer Leiste am unteren Rand des Fensters: je
  Stammbaum im Ausschnitt ein Balken, so breit wie das, was von ihm zu sehen ist, darüber der Titel.
  Die Leiste läuft beim Fahren und Zoomen mit; man sieht immer, welche Stammbäume im Fenster sind.
  Wo zwei Titel aufeinanderlägen, steht der des kleineren Stammbaums eine Zeile höher (ein Stammbaum
  kann genau über einem anderen liegen); ist auch dort kein Platz, entfällt er, sein Balken bleibt.
  Die Leiste ist immer farbig, auch in der Stufe „dezent“: Sie ist die Legende der Flächen. Steht der
  Zeiger auf einem Titel oder Balken, zeigt sich dieser eine Stammbaum farbig, die anderen ruhig, nur
  solange der Zeiger dort ist. Titel an den Flächen selbst wurden verworfen: Die Flächen sind hoch und
  schmal, ihre Spitze ist selten im Bild, die Titel standen verstreut.
- Tooltip: Über der Fläche neben den Personen nennt er den Stammbaum und seine Größe, die Kontur
  antwortet. Bei einer Person nennt er ihren Stammbaum und, bei zwei Plätzen, den anderen.
- Gemessen (nur Zahlen): großer Baum 76 Teile, 35 mit Fläche (1 351 von 1 508 Plätzen); kleiner Baum
  26 Teile, 17 mit Fläche (538 von 561). 58 bzw. 17 Teile haben genau eine Verbindung.
- Offen (I12): mehr Abstand zwischen den Flächen, Klick auf den Titel als Auswahl, Fläche zuklappen,
  Flächen in der kleinen Karte.

## 7. Hervorheben, Färben, Filtern (Sammlung)

Ausgearbeitet und zum Teil gebaut: `docs/baum-filter.md` (D28). Was hier steht, ist die Sammlung, aus der
das Konzept entstand; die Legende und die Farbauswahl der Leiste sind durch die Tafel „Zeigen“ ersetzt.

Gebaut ist der Anfang: Die gemeinsame Auswahl der App (P2) graut im Baum alle anderen aus, „hervorgehoben“
in der Fußzeile führt den Ausschnitt auf die Treffer. Die Fläche ist färbbar nach Nachname, Geschlecht oder
Datenlage; ein Klick in die Legende grenzt die Auswahl ein, wo die App die Bedingung kennt. Linien zwischen
Hervorgehobenen bleiben, wie sie sind, die übrigen treten zurück; eine eigene Farbe für sie würde schreien,
sobald der halbe Baum hervorgehoben ist.

Über alles Weitere wird entschieden, nachdem die Leinwand in der App erprobt ist (D25). Die Sammlung hält
fest, was möglich ist.

**Drei Wirkungen** für jedes Kriterium: hervorheben (andere ausgegraut), färben (Fläche oder Rahmen, mit
anklickbarer Legende und Anzahl), dorthin gehen (Ausschnitt auf die Treffer, von Treffer zu Treffer).

**Technik:** Jedes Kriterium ist ein Feld mit einem Wert oder einer Kategorie je Person, einmal je Projekt
gerechnet. Ein Filter ist dann ein Durchlauf über alle Personen; ein Schieber wirkt, während man zieht.

| Gruppe | Kriterien |
|---|---|
| Merkmal | Nachname (auch Geburtsname, ähnliche Schreibweisen), Geschlecht, Region und Ort (Geburt, Tod, irgendeine Station), Beruf, Tags, Forschungsstand |
| Datenlage | vorhanden oder fehlend: Geburtsdatum, Geburtsort, Sterbedatum, Sterbeort, Heirat, Vater, Mutter, Quelle, Medien; Güte des Datums (genau, um, vor, nach); Enden der Forschung (Vorfahren ohne Eltern) |
| Besondere Lagen | ausgewandert (wohin), angenommen oder Pflegekind, Geburt vor der Heirat oder ohne Vater, Mehrlinge, als Kind gestorben, Mutter kurz nach einer Geburt gestorben, wieder verheiratet, kinderlos, Halbgeschwister, lebend |
| Wertebereich (Schieber) | Lebenszeit, Geburtsjahr, erreichtes Alter, Zahl der Kinder, Heiratsalter, Zahl der Ehen, Alter bei erstem und letztem Kind, Altersabstand der Partner, Zahl der Geschwister, Generation, Zahl der Quellen, Entfernung Geburtsort–Sterbeort, Zahl erfasster Vorfahren und Nachkommen |
| Bezug zu einer Person | Vorfahren, Nachkommen, beides, Blutsverwandte, Verwandtschaft bis Grad n, Vaterlinie (Name), Mutterlinie, Vater- und Mutterseite als zwei Farben, Pfad zwischen zwei Personen, gemeinsame Vorfahren zweier Personen |
| Graph | Rauten (Ahnenschwund: Personen, die mehrfach Vorfahr sind; Paare mit gemeinsamen Vorfahren), Inseln (unverbundene Teilbäume, je eine Farbe), Brücken (Personen, an denen zwei Zweige nur über eine Ehe hängen), Ehe über Generationen |
| Unstimmiges | Tod vor Geburt, Eltern bei der Geburt zu jung oder zu alt, Geburt nach dem Tod der Mutter oder lange nach dem des Vaters, Heirat als Kind oder nach dem Tod, Person als eigener Vorfahr, zwei Elternpaare, Verdacht auf doppelte Person; führt nach „Prüfen“ |

**Schieber für Wertebereiche:** eine Leiste mit zwei Griffen, darin die Verteilung der Werte als kleine
Balken (man sieht, wo etwas zu holen ist), Grenzen aus den Daten, „ohne Angabe“ als eigener Schalter.
Derselbe Wert kann stattdessen die Farbe sein (helle bis kräftige Tönung).

**Zusammenspiel mit der App:** Bedingungen verbinden sich mit „und“, jede lässt sich umkehren, wie in der
gemeinsamen Auswahl (P2). Vorschlag: Die Leinwand erweitert die gemeinsame Auswahl um diese Kriterien,
statt ein zweites Filtersystem zu führen; die Auswahl aus anderen Ansichten erscheint hier als Hervorhebung,
und was hier gefunden wird, lässt sich als Gruppe speichern und in Personen, Statistik und Vergleich ansehen.

## 8. Offen

- Verhältnis zur Ansicht „Graph“ und zu E6 (Abschnitt 1).
- Zeitleiste der App als Schieber „wer lebte in diesen Jahren“ auch hier, schwebend?
- Unbekannte Eltern als gestrichelte Kästen (P6) auch in der Leinwand, oder nur als Kriterium „Enden“?
- Die gewählte Person hier und die Details der rechten Seitenleiste: dieselbe Tafel, schwebend?
