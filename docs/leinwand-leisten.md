# Leinwände: Filtern links, Einfärben rechts

Stand 2026-12-20, umgesetzt (D53). Gilt für Karte und Baum. Vorschau des Entwurfs:
`.scratch/leinwand-leisten/index.html` (nicht im Repo).

## 1. Warum

Die Tafel „Einfärben und Filtern“ tut zwei Dinge in einer Zeile: Ein Klick färbt ein, der Trichter am
Zeilenende grenzt ein. Dazu färbt die Karte ihre Kreise an einer zweiten Stelle, oben in der Leiste
(„Kreise: …“, Angaben zum Ort). Beides verwechselt man leicht.

Filtern und Färben beantworten verschiedene Fragen:

- **Filtern** bestimmt, *wer zählt*. Es gilt in allen Ansichten und steht in der Kopfleiste (D28, D51).
- **Färben** bestimmt, *wie es aussieht*. Es gilt nur in dieser Leinwand und ändert keine Zahl.

Darum bekommt jedes seine eigene Tafel, auch wenn die Kriterien fast dieselben sind. Fast alles lässt
sich auch färben: Ja/Nein zweifarbig, Zahlen als Verlauf, Kategorien je Wert.

## 2. Drei Leisten statt einer

Die eine schwebende Leiste oben links wird zu drei Leisten in einer Zeile:

| Leiste | Karte | Baum |
|---|---|---|
| **links: Filtern** | Knopf „Filtern“ (Tafel an/aus, Taste `K`); „Gebiet aufziehen“ (`A`) steht oben in der Filter-Tafel | Knopf „Filtern“ (`K`) |
| **Mitte: Darstellung** | − +, „Ereignisse“ (Menü), „Wanderungen“ (Menü, `W`), Personensuche, Kartengrund, Einstellungen, alles ausblenden (`B`) | ganzer Baum (`0`), − +, 1:1, Rechteck zoomen (`Z`), vorige Ansicht, Linien (`L`), Personensuche, „Wie der Baum gezeichnet wird“, alles ausblenden (`B`) |
| **rechts: Einfärben** | Knopf „Einfärben“ (Tafel an/aus, Taste `E`) | Knopf „Einfärben“ (`E`) |

- Die linke Leiste steht über der Filter-Tafel, die rechte über der Färbe-Tafel: Knopf und Tafel gehören
  sichtbar zusammen. Die mittlere steht mittig über der Leinwand.
- Menüs haben Knöpfe im Stil von „Wanderungen“: Zeichen, Aufschrift, Pfeil nach unten, hervorgehoben nur,
  solange das Menü offen ist. „Ereignisse“ wird ein solches Menü (Ereignisarten mit ihren Zahlen).
- Die Wanderungen bleiben in der Mitte: Sie sind Darstellung, kein Filter.
- „Gebiet aufziehen“ wandert zum Filtern: Es setzt eine Bedingung, wie „Ort“ und „Umkreis“.
- Wird es eng, kürzt zuerst die Mitte (Aufschriften weg, nur Zeichen), dann die Personensuche (nur Lupe).

## 3. Filter-Tafel (links)

Die große Fassung von „+ Eingrenzen“ der Kopfleiste, für die Leinwände.

1. **Oben die gesetzten Bedingungen** wie in der aufgeklappten Kopfleiste (D51 B4): je eine Zeile mit
   Zeichen, „nicht“, × , darunter „Gefiltert: n von m“. So sieht man an der Tafel, was schon gilt.
2. **Darunter die Kriterien** zum Hinzufügen: Suchfeld, Gruppen nach den acht Fragen (D28), je Zeile Name
   und Zahl. **Ein Klick öffnet die Werte** unter der Zeile (Kategorien mit Zahlen, Bereich mit
   Histogramm); ein Ja/Nein-Kriterium grenzt sofort ein. Ein Klick färbt hier nie.
3. **Vorschau beim Überfahren** eines Werts wie heute (`onLive`): Wer nicht passt, wird grau, solange
   der Zeiger dort steht.
4. Auf der Karte stehen in der Gruppe „Wo?“ zusätzlich die Filter, die nur sie setzen kann: „Gebiet
   aufziehen“ als Zeile mit Knopf und die Angaben zum Ort (Abschnitt 4) als Filter „Personen mit einem
   Ereignis an diesen Orten“ (`Sel.spots`).

## 4. Färbe-Tafel (rechts)

1. **Oben „Eingefärbt nach“**: das gewählte Kriterium mit ×, darunter die **Legende**. An jedem Wert ein
   Trichter „nur diese“: Färben, sehen, eingrenzen bleibt ein Weg in einer Tafel. Bei Zahlen der Bereich
   mit Histogramm und „Durchlaufen lassen“ wie heute.
2. **Darunter die Kriterien**: dieselben Gruppen wie links, ein Klick färbt. Kein Trichter in den Zeilen.
3. **Karte:** eine eigene Gruppe **„Der Ort selbst“** mit den Angaben zum Ort (`PLACE_FACTS`: zuerst und
   zuletzt erfasst, Zuzug gegen Wegzug, Nachnamen, Lage unsicher …). Gewählt, färben sie den ganzen
   Kreis; ein Kriterium der Personen teilt ihn in Anteile. Die Auswahl „Kreise: …“ oben entfällt.
4. **Baum:** „Stammbäume farbig“ steht hier als erste Zeile (D27), nicht im Menü des Baums.
5. Ohne Wahl: „Alle tragen eine Farbe. Wähle unten, wonach eingefärbt wird.“

## 5. Färbe-Tafel und Detailspalte

Die Detailspalte öffnet sich auf Karte und Baum über dem rechten Rand (350 px), wenn man einen Ort oder
eine Person anklickt.

- Die rechte Leiste und die Färbe-Tafel stehen oben rechts **links neben der Detailspalte**: Ist sie
  offen, rücken beide um ihre Breite nach links, mit einer kurzen Bewegung. Beide bleiben offen.
- Beim Start ist die Filter-Tafel zu (Taste `K` oder der Knopf links öffnen sie), damit die Leinwand Platz hat.
  Die Färbe-Tafel ist offen, denn sie trägt die Legende.
- Reicht der Platz nicht für Filter-Tafel, Leinwand und beide rechten Spalten (Fenster unter etwa
  1400 px), klappt die Färbe-Tafel auf ihre Legende zusammen (Kopf und Werte, ohne Kriterienliste);
  ein Klick auf den Kopf klappt sie wieder auf.
- Die Detailspalte bleibt, wo sie ist: Sie ist das, was man gerade angeklickt hat, und hat Vorrang.

## 6. Was entfällt oder wandert

| Bisher | Künftig |
|---|---|
| Knopf „Einfärben und Filtern“ und eine Tafel | Knopf „Filtern“ links, Knopf „Einfärben“ rechts, je eine Tafel |
| Klick auf eine Zeile färbt, Trichter grenzt ein; zwei Hinweiszeilen | links grenzt der Klick ein, rechts färbt er; keine Hinweiszeilen nötig |
| „Kreise: …“ oben in der Kartenleiste | Gruppe „Der Ort selbst“ in der Färbe-Tafel, als Filter in der Filter-Tafel |
| „Gebiet aufziehen“ in der Mitte der Leiste | Zeile oben in der Filter-Tafel (Taste `A`); der Knopf in der linken Leiste entfiel als doppelt |
| „Alle Ereignisse“ als Auswahlfeld | Menüknopf „Ereignisse“ |
| „Stammbäume farbig“ im Menü des Baums | erste Zeile der Färbe-Tafel |

Bleibt: Legende der Angaben zum Ort unten links (`mfact`) entfällt, ihre Werte stehen in der Legende der
Färbe-Tafel. Der Zustand `show` (was gefärbt wird) bleibt, `canvasPanel` wird zu `canvasFilter` und
`canvasColour`.

## 7. Bauschritte

1. **Leisten:** drei Leisten in `canvas/frame.tsx` (`BarLeft`, `BarMid`, `BarRight`), Karte und Baum
   stellen ihre Knöpfe hinein; „Ereignisse“ als Menüknopf; Rücken neben der Detailspalte.
2. **Filter-Tafel:** aus `Panel.tsx` die Kriterienliste als gemeinsamer Teil (`CritList` mit `mode:
   "filter" | "colour"`); oben die gesetzten Bedingungen (Teil aus `Selection.tsx` wiederverwenden);
   „Gebiet aufziehen“ als Zeile.
3. **Färbe-Tafel:** „Eingefärbt nach“ mit Legende und Trichtern, dann `CritList` im Färbemodus;
   „Der Ort selbst“ aus `map/facts.ts`; „Stammbäume farbig“ im Baum.
4. **Aufräumen:** Auswahl „Kreise“, `mfact`, Hinweiszeilen, alter Knopf; Tasten; Doku (`docs/karte.md`,
   `docs/baum-filter.md`, `docs/baum-leinwand.md`).
5. **Prüfen:** Tests für `CritList` in beiden Modi (Klick färbt bzw. grenzt ein), Bild beider Leinwände mit
   und ohne Detailspalte, schmales Fenster.

## 8. Umsetzung

- `canvas/frame.tsx`: `Bars` (drei Leisten in einer Zeile, die vor der offenen Detailspalte endet),
  `FilterToggle` (`K`), `ColourToggle` (`E`).
- `canvas/Panel.tsx`: `CritList` (Eigenschaften nach Fragen, Klick je nach Tafel), `FilterPanel`,
  `ColourPanel` (klappt bei schmalem Fenster mit offener Detailspalte auf die Legende zusammen),
  `PanelGroup` für die Gruppen einer Ansicht.
- `components/Selection.tsx`: `CondList`, die Bedingungen, in der Kopfleiste und in der Filter-Tafel.
- Karte (`views/Map.tsx`): „Der Ort selbst“ in beiden Tafeln, „Gebiet aufziehen“, Menü „Ereignisse“.
- Baum (`views/Tree.tsx`): „Stammbäume“ als erste Gruppe der Färbe-Tafel.
- Zustand `canvasFilter`, `canvasColour` (statt `canvasPanel`); bei schmalem Fenster verlieren die Knöpfe
  der Mitte ihre Aufschrift (Container-Abfrage auf `.tbars`).
- Nicht umgesetzt: Die Filter-Tafel ersetzt „+ Eingrenzen“ der übrigen Ansichten nicht.
