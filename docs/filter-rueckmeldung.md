# Filter: Rückmeldung und Wirkung

Stand 2026-12-20, umgesetzt (D51). Ergänzt P2 „Eine Auswahl für alles“ in `docs/konzept.md`
und die Bausteine der Kopfleiste in `docs/abschnitte.md`. Ein späteres Tutorial zum Durchklicken baut
darauf auf, ersetzt es aber nicht.

## 1. Befund

Ein Filter entsteht an vielen Stellen: im Kontextmenü einer Wanderung („Eingrenzen: die 2, die so
gezogen sind“), eines Balkens, eines Ortes, in den Details („Als Filter“), in der Tafel „Einfärben und
Filtern“, über eine Gruppe. Danach geschieht heute:

- Die Kopfleiste zeigt ein Zeichen mehr und „2 von 1.424“, ohne Bewegung und ohne Wort.
- Der Zähler „Personen“ in der Leiste links springt auf 2.
- Die Ansicht ändert sich, je nach Art verschieden: Auf der Karte fehlen die anderen, im Baum sind sie
  grau, in der Statistik sind die Diagramme kleiner oder sagen „zu wenig“.
- „Prüfen“, „Konsolidieren“ und die Karten zur Datei zeigen weiter alle, ohne das zu sagen.

Wer nicht weiß, was die Kopfleiste ist, merkt nur, dass sich das Bild verändert hat. Er erfährt nicht,
**was** er eingegrenzt hat, **wo** er die Personen als Liste sieht, **welche** Ansichten jetzt anders
rechnen und **wie** er es zurücknimmt.

## 2. Grundsätze

- **G1 Jede Änderung wird beantwortet, dort wo sie entsteht und dort, wo der Filter steht.** Die
  Antwort führt den Blick von der Hand (Klickpunkt) zur Kopfleiste.
- **G2 Die Antwort sagt in Worten, was geschah,** mit Zahl: „2 Personen: von ~ Musterfehn nach
  ~ Neudorf gezogen“, nicht nur ein Zeichen.
- **G3 Der nächste Schritt wird angeboten, nicht aufgedrängt:** „Als Liste zeigen“ und „Zurück“ stehen
  in der Antwort. Die Ansicht wechselt nie von selbst.
- **G4 Wo der Filter wirkt, steht er; wo er nicht wirkt, steht das auch.** Jede Ansicht sagt es
  selbst, nicht nur die Kopfleiste.
- **G5 Ruhig:** Bewegung höchstens einmal und unter einer Sekunde, kein Dauerblinken, keine Töne, keine
  Dialoge. Mit „Bewegung reduzieren“ des Systems (`prefers-reduced-motion`) nur Farbe statt Bewegung.
- **G6 Einmal erklären, dann still:** Ausführliche Hinweise kommen beim ersten Mal und hängen an der
  Einstellung „Bedienhinweise zeigen“ (`showHints`); danach bleibt nur die kurze Antwort.

## 3. Bausteine

### B1 Flug zur Kopfleiste

Beim Setzen von außerhalb der Kopfleiste fliegt das Zeichen der Bedingung (`SEL_ICON`) vom Klickpunkt in
die Zusammenfassung der Kopfleiste (rund 400 ms, eine Kurve, kein Nachfedern). Dort leuchtet das neue
Zeichen einmal in der Akzentfarbe auf, die Zahl zählt sichtbar von der alten zur neuen („1.424 → 2“,
300 ms). Entfernen läuft ohne Flug: Das Zeichen verblasst, die Zahl zählt hoch.

Warum: Der Blick folgt der Bewegung und lernt so beim ersten Mal, wo der Filter wohnt, ohne Text.

### B2 Quittung mit Handlungen

Unter der Kopfleiste, an der Zusammenfassung angesetzt, erscheint eine schmale Sprechblase:

```
 ▲
 Gefiltert: 2 von 1.424 Personen
 von ~ Musterfehn nach ~ Neudorf gezogen
 [Als Liste zeigen]  [Wo wirkt das?]  [Zurück  Strg+Z]
```

- Steht 6 Sekunden, bleibt unter dem Zeiger stehen, geht mit Esc oder einem Klick daneben.
- Text aus dem Chip der Bedingung (`chip()` in `select.ts`), dieselben Worte wie in der Kopfleiste.
- „Als Liste zeigen“ öffnet „Personen“ mit dem Filter; „Wo wirkt das?“ klappt die Zusammenfassung mit
  der Wirkungsübersicht (B4) auf; „Zurück“ ist `undo()`.
- Bei 0 Personen statt der Liste: „Niemand passt. Die letzte Bedingung leert den Filter.“ und „Zurück“
  zuerst.
- Ersetzt den bisherigen schlichten Toast für Filteränderungen; andere Meldungen bleiben Toasts.
- Nicht bei Änderungen in der Kopfleiste selbst: Dort sieht man, was man tut.

### B3 Merkmal in der Navigation

Fast alle Ansichten folgen dem Filter; ein Zeichen an jeder sagte nichts (Rückmeldung des Nutzers nach
dem ersten Bau). Darum trägt dauerhaft nur die Ausnahme ein Zeichen: Solange ein Filter gesetzt ist,
haben „Prüfen“, „Konsolidieren“ und „Anmerkungen“ einen durchgestrichenen Trichter, der Tooltip sagt
„Zeigt alle: der Filter gilt hier nicht“. „Personen“ zeigt die gefilterte Zahl (wie heute). Beim Setzen
leuchten die Zeilen der Ansichten, die dem Filter folgen, einmal nacheinander von oben nach unten auf
(ein Lauf, unter einer Sekunde) und tragen danach nichts: Man sieht im Moment der Änderung, welche
Ansichten jetzt anders rechnen.

### B4 Wirkungsübersicht im aufgeklappten Filter

Unter den Bedingungen der aufgeklappten Zusammenfassung steht je Art der Wirkung eine Zeile: links die
Ansichten (jede ein Verweis), rechts in einer Spalte, was der Filter dort tut. Ansichten, die gleich
wirken, teilen sich eine Zeile; jede Zeile bleibt einzeilig, die Tafel ist dafür breiter (500 px):

| Ansichten | Wirkung |
|---|---|
| Übersicht, Verlauf, Statistik | nur mit den Gefilterten |
| Personen | als Liste (n) |
| Medien | nur ihre Medien |
| Vergleich | sie sind Gruppe A |
| Graph | schlägt sie vor, zeigt alle |
| Karte & Zeit | nur ihre Ereignisse und Wanderungen |
| Baum | alle, die übrigen grau |
| Nicht in: Prüfen, Konsolidieren, Anmerkungen | zeigen immer alle |

Die Zeilen kommen aus einem Register neben `VIEW_NAME` (je Ansicht `filter: "only" | "grey" | "a" |
"suggest" | "none"` und ein Satz), damit eine neue Ansicht ihre Wirkung mitbringt und sie hier nicht vergessen wird.

### B5 Jede Ansicht sagt es selbst

- **Ansichten, die filtern:** Neben der Frage im Kopf der Ansicht steht ein schmales Band „Gefiltert ·
  2 von 1.424“ mit dem Trichterzeichen; Klick öffnet die Zusammenfassung, × setzt zurück. Es ersetzt
  nicht die Kopfleiste, es verbindet den Inhalt mit ihr.
- **Leinwände:** Die Fußzeile der Karte nennt es schon („2 von 1.424 Personen“), der Baum sagt in seiner
  Fußzeile „1.422 grau: nicht im Filter“.
- **Ansichten, die nicht filtern:** ein ruhiger Satz an derselben Stelle: „Zeigt alle Personen; der
  Filter gilt hier nicht.“
- **Zu wenige Personen:** Die Statistik sagt es schon je Diagramm (`tier`, „zu wenig“); zusätzlich nennt
  das Band die Grenze: „Tragfähig ab 20 Personen.“ (`MIN_GROUP`)

### B6 Erstes Mal

Beim ersten Filter in einer Installation (und wieder, wenn „Bedienhinweise zeigen“ neu eingeschaltet
wird) hängt an der Zusammenfassung zusätzlich eine größere Blase mit drei Sätzen:

> Das ist der Filter. Er gilt in allen Ansichten außer „Prüfen“ und „Konsolidieren“, bis du ihn zurücksetzt.
> Hier klappst du ihn auf, × setzt ihn zurück, Strg+Z nimmt den letzten Schritt zurück.

„Verstanden“ schließt sie für immer (eine Einstellung `seen.filter`). Das spätere Tutorial nutzt dieselbe
Blase (Anker, Text, Weiter) für seine Schritte, sodass es keine zweite Hinweis-Technik gibt.

## 4. Was wann geschieht

| Auslöser | B1 Flug | B2 Quittung | B3 Navigation | B6 erstes Mal |
|---|---|---|---|---|
| Kontextmenü „Eingrenzen“, Details „Als Filter“, Klick auf Zahl oder Balken | ja | ja | ja | ja |
| Tafeln „Filtern“ und „Einfärben“ (Wert, Trichter) | ja | ja | ja | ja |
| Gruppe gewählt | nein | ja (Name der Gruppe) | ja | ja |
| „+ Eingrenzen“ und Änderungen in der Kopfleiste | nein | nein | ja | ja |
| Zurück, Zurücksetzen | nein | kurz: „Filter zurückgesetzt: alle 1.424“ | ja | nein |
| Zeitleiste ziehen | nein | nein | nein | nein: sie ist eine eigene, sichtbare Bedingung |

Mehrere Änderungen kurz hintereinander (unter einer Sekunde) ergeben eine Quittung mit dem letzten
Stand, nicht eine Kette.

## 5. Bewusst nicht

- **Automatisch zu „Personen“ wechseln:** Wer auf der Karte eingrenzt, will meist die Karte sehen.
- **Dauerhafte Banner oder blinkende Kopfleiste:** Ein gesetzter Filter ist ein normaler Zustand.
- **Dialog „Filter gesetzt“:** unterbricht die Arbeit.
- **Die ganze Ansicht animieren** (Überblenden alt zu neu): teuer bei großen Dateien und lenkt vom Ort
  der Antwort ab.

## 6. Entscheidungen

Am 2026-12-20 so entschieden (D51): Flug zur Kopfleiste; die Quittung steht 6 Sekunden; „Als Liste
zeigen“ öffnet die Ansicht „Personen“, Zurück führt in die vorige; das Band steht in jeder Ansicht
zusätzlich zur Kopfleiste, oben über dem Inhalt (in der Kopfleiste stünde dieselbe Zahl doppelt); der
Hinweis beim ersten Mal kommt jetzt, als erster Baustein des Tutorials.

## 7. Umsetzung

- `setSel` und `undo` (`select.ts`) melden jede Änderung als `selFx` im Store: Anlass (`from(origin, …)`
  markiert Kopfleiste, Gruppe, Zeitleiste; alles andere ist „von außen“), Zahl vorher und nachher, die
  geänderte Bedingung. Darauf antworten alle Bausteine.
- B1, B2, B6: `components/FilterFx.tsx` (Flug mit der Web Animations API, Quittung, erstes Mal; gelesen
  wird `seenFilter` aus den Einstellungen, „Bedienhinweise zeigen“ setzt es zurück).
- B3: durchgestrichener Trichter bei den Ausnahmen und Aufleuchten der übrigen in `Side` (`Frame.tsx`), Lauf über CSS-Verzögerung je Zeile; `selFx.at`, damit eine später geöffnete Leiste nicht nachleuchtet.
- B4: `FilterReach` in `Selection.tsx`, aus dem Register `VIEW_FILTER` (`select.ts`).
- B5: `FilterBand` in `FilterFx.tsx` über dem Inhalt jeder Ansicht außer den Leinwänden; die Fußzeile
  des Baums nennt die grauen, die der Karte die Personen im Filter.
- Zählen der Zahl in der Kopfleiste: `useCount` in `Selection.tsx`.

Prüfung: Wer auf der Karte „Eingrenzen“ wählt, kann ohne Vorwissen sagen, wie viele Personen er hat,
wo er sie als Liste sieht, welche Ansichten sich geändert haben und wie er zurückkommt.
