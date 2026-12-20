# Räume: Orte geografisch bündeln

Stand 2026-12-13. Konzept vom Nutzer freigegeben (D39). Ergänzt `docs/orte.md` (Ebenen, Umzüge D36),
`docs/statistik.md` (Mindestzahlen) und `docs/karte.md`.

## 1. Problem

Die Ansichten fragen Regionen auf zwei Ebenen: **Gegend** (Kreis oder Landschaft) und **Provinz** (D38).
Beide sind Verwaltungsgrenzen und für Familiengeschichte meist falsch geschnitten:

- **Zu grob:** Ein Kreis umfasst oft mehrere Kirchspiele, zwischen denen Familien zogen. Ein Umzug
  innerhalb des Kreises ist unsichtbar, auch wenn er 30 km weit ging.
- **Falsch geschnitten:** Liegen zwei Orte 5 km auseinander, aber auf beiden Seiten einer Kreisgrenze,
  zählt das als Umzug von Kreis zu Kreis. Deshalb gewinnen benachbarte Kreise beim „häufigsten Umzug“.
- **Grenzen wandern:** Kreise wurden mehrfach neu geschnitten. Die Ortsangaben nennen mal den
  historischen, mal den heutigen Kreis, mal keinen.
- **Linien fehlen:** Wanderungen werden heute über die ganze Datei gezählt. Die spannende Frage ist,
  welcher Nachname bzw. Stammbaum wann aus welchem Raum in welchen zog. Dazu gehören Abstecher mit
  Rückkehr und Auswanderungen.

Was Genealogen tatsächlich sagen, ist „aus dem Raum um X“: eine Gegend, die man an ihrem Hauptort
erkennt, unabhängig von Verwaltungsgrenzen.

## 2. Grundsatz

- **Ein Raum ist eine Gruppe nahe beieinander liegender Orte**, berechnet aus den Koordinaten der Orte
  im Projekt. Benannt wird er nach dem Ort mit den meisten Ereignissen darin: **„~ X“** (D46), in
  diesem Dokument auch „Raum um X“ genannt.
- **Räume ergänzen die Verwaltungsebenen, sie ersetzen sie nicht.** Gegend und Provinz bleiben, was die
  Quelle und das Verzeichnis sagen: nachprüfbar und vertraut. Räume sind eine Auswertung der eigenen
  Daten. Sie sind fein genug für Wanderungen und kennen keine Grenzen.
- **Räume entstehen nur aus Orten mit Koordinaten.** Orte ohne Lage, aber mit einem Nachbarort (`near`),
  gehören zu dessen Raum. Alle übrigen zählen als „ohne Raum“, sichtbar und anklickbar wie „ohne Gegend“.
- **Räume sind stabil:** Derselbe Datenstand ergibt dieselben Räume (keine Zufallswerte, keine
  Abhängigkeit von der Reihenfolge). Ein Raum wird über seinen Hauptort angesprochen, eine Ortsidentität.
  Gespeicherte Filter bedeuten so nach einem Re-Import dasselbe, solange der Hauptort bleibt.
- **Nichts verlässt den Rechner.** Gerechnet wird lokal aus `geo_*`, ohne Dienst.

## 3. Ebenen

Die Ebenen bilden eine Folge von fein nach grob. Der Schalter in den Kopfleisten wird dreiteilig:

| Ebene | Woher | Größe | Wofür vor allem |
|---|---|---|---|
| **Raum** | aus den eigenen Orten berechnet | etwa 10–25 km | Umzüge, Linien, Vergleich, Karte |
| **Gegend** | Ortsangabe und Verzeichnis | Kreis oder Landschaft | Einordnen, Grenzen der Verwaltung |
| **Provinz** | Ortsangabe und Verzeichnis | Bundesland, Provinz | Herkunft im Großen, Auswanderung |

- Ein Raum liegt meist in einer Gegend, darf aber über eine Grenze reichen. Er ist keine Unterteilung
  der Gegend, sondern eine eigene Sicht. Die Anzeige nennt deshalb die Gegend dazu, wo es eine
  eindeutige gibt: „Raum um X (Kreis Y)“; liegt er in mehreren: „Raum um X (Kreis Y, Kreis Z)“.
- **Vorgabe:** Raum für Umzüge und Linien, sobald es Räume gibt (die meisten Orte haben Koordinaten);
  sonst Gegend wie heute. Der Schalter gilt weiter für alle Ansichten zugleich (T39).
- Eine **Feinheit** (eng, mittel, weit) legt fest, wie groß ein Raum wird. Sie hat keine eigene Ebene,
  ist eine Einstellung des Projekts (`usr_*`) und steht dort, wo der Schalter steht. Vorgabe: mittel.

## 4. Berechnung

**Verfahren (umgesetzt, T78):** Gründer nach Gewicht, in `crates/familydeck-core/src/places/rooms.rs`.
Das agglomerative Bündeln aus dem Entwurf wurde verworfen: Es ist aufwendiger, und der Name eines Raums
hinge nicht so klar am häufigsten Ort.

1. Eingang: jeder kuratierte Ort mit Koordinaten (eigenen oder denen des Ortes, an dem er liegt,
   `near`) und der Zahl seiner Ereignisse im ganzen Projekt. Gerechnet wird nicht über den Filter: Ein
   Raum ändert sich nicht, wenn man filtert. Orte, die nur eine Region nennen, bleiben außen vor.
2. Der schwerste noch freie Ort **gründet** einen Raum und nimmt alle freien Orte im **Radius** (eng
   6 km, mittel 10 km, weit 18 km). Dann kommt der nächste freie Ort an die Reihe.
3. Danach geht jeder Ort zum nächstgelegenen Gründer in seinem Radius. Ein Ort auf der Grenze zweier
   Räume landet so beim näheren Hauptort, nicht beim ersten.
4. Ein Raum mit weniger als 3 Ereignissen geht im nächsten größeren Raum auf, wenn alle seine Orte
   höchstens den doppelten Radius von dessen Hauptort entfernt liegen.
5. Gleichstände entscheidet die Ortskennung: Gleiche Orte ergeben in jeder Reihenfolge dieselben Räume.
6. **Hauptort** ist der Gründer; er gibt Name und Kennung.

**Gemessen** an den drei Beispieldateien (nur Zahlen):

| | eng | mittel | weit |
|---|---|---|---|
| Räume | 65–68 | 43–54 | 26–38 |
| Räume mit mindestens 20 Ereignissen | 5–16 | 4–11 | 4–8 |
| Anteil der Ereignisse in den 10 größten Räumen | 68–74 % | 74–82 % | 79–86 % |
| weitester Ort vom Hauptort | 7–11 km | 17–18 km | 26–34 km |

- 85–88 % der Ereignisse mit Ort liegen in einem Raum, der Rest hat keine Koordinaten.
- Die Gruppierung dauert rund 3 ms für einige hundert Orte. Langsam ist nur das erste Zusammenführen der
  Orte nach dem Import, und das geschieht ohnehin.
- Die Messung wiederholt `cargo run --release --example rooms -- <Datei.ged>`.

**Aufbewahrt statt jedes Mal gerechnet** (Nutzer, 2026-12-13): Räume ändern sich kaum, und ein Raum soll
nicht unter der Hand anders heißen.

- Sie stehen in `geo_room` (Ort, Größe, Hauptort) und werden einmal berechnet, wenn ein Projekt noch
  keine hat.
- Danach rechnet sie nur die Aktion **„Räume neu berechnen“** neu. Sie steht im Projektdialog (Klick
  auf das Projekt) mit dem Datum der letzten Berechnung, in der Befehlspalette und in der Kartentafel
  „Wie Orte gelesen werden“, aber nicht dauerhaft in den Kopfleisten.
- `geo_state` merkt sich, aus welchem Stand der Orte sie stammen. Haben sich die Orte seitdem geändert
  (neue Koordinaten, zusammengeführte Orte, Re-Import), sagt es der Projektdialog. In der Kopfleiste
  erscheint dann neben den drei Größen ein farbiger Knopf zum Neuberechnen. Die Tafel „Größe eines Raums“ sagt es
  in Worten. Ist der Hauptort eines Raums seitdem verschwunden (etwa weil ein Ort in zwei getrennt wurde),
  heißt der Raum bis zum Neuberechnen nach seinem Ort mit den meisten Ereignissen; eine Kennung erscheint
  nie als Name.
- Die Größe gilt für die Sitzung. Das Demo-Projekt hat keine Räume.

**Eigene Korrekturen (R4):** Räume zusammenlegen, teilen, umbenennen oder einen Ort einem anderen Raum
zuweisen. Das wird in `usr_room` an Ortsidentitäten gespeichert, nie an Raumnummern, und nach jeder
Berechnung darübergelegt.

## 5. Linien

Eine **Linie** ist eine Familie über die Generationen: dieselbe Abstammung und derselbe Nachname.

- **Bildung:** Kinder gehören zur Linie ihres Vaters, wenn sie dessen Nachnamen tragen. Bei
  unehelichen Kindern oder Namensübernahme gilt die Mutter. Eingeheiratete Partner gehören zu ihrer
  Herkunftslinie, nicht zu der des Partners. Frauen bleiben mit ihrem Geburtsnamen in ihrer Linie und
  zählen dort bis zur Heirat; danach zählen ihre Ereignisse für die Linie des Mannes nicht mit.
- **Mehrere Linien desselben Namens** (nicht verbunden) bleiben getrennt und werden nach ihrem
  frühesten Raum unterschieden: „Name (Raum um X)“.
- **Die Linien eines Projekts** sind die mit mindestens 10 Personen. Die Liste ist nach Personen
  sortiert, die Bezugsperson und ihre Vorfahren zuerst.
- **Generationen der Linie:** gezählt in Schritten von Eltern zu Kind ab dem frühesten Vorfahren der
  Linie, nicht in festen Jahren. Ein Umzug geschieht meist mit einem Sohn oder einer Tochter; so fällt
  er genau auf den Schritt, an dem er geschah. Die Zeit einer Generation ist die Spanne der mittleren
  Hälfte ihrer Geburtsjahre. Wo Personen der Linie nicht über Eltern verbunden sind (Lücken im Baum),
  bilden sie eine eigene Teillinie, die nach ihren Geburtsjahren neben die passende Generation gelegt
  wird.
- **Weg einer Linie:** je Generation der Raum mit den meisten Geburten und Toden der Linie. Daraus
  entsteht eine Folge von Abschnitten: „Raum um A (Generation 1–3, 1650–1720) → Raum um B (4–6,
  1720–1810)“.
- **Befunde je Linie:**
  - **Umzug der Linie:** Der Schwerpunkt wechselt den Raum und bleibt mindestens eine Generation dort.
  - **Abstecher:** A → B → A innerhalb von zwei Generationen der Linie; wird als Abstecher genannt, nicht als zwei
    Umzüge.
  - **Ausbreitung:** Eine Linie lebt in einer Generation in mehreren Räumen mit je mindestens einem
    Drittel der Ereignisse.
  - **Auswanderung:** Personen der Linie enden in einem anderen Staat. Genannt werden Ziel und Jahre,
    schon ab einer Person.

Linien sind dieselbe Grundlage wie die Flächen je Stammbaum im Baum (D27), aber nach Namen
geschnitten. Der Baum kann sie später als Einfärbung nutzen.

**Umgesetzt (T80)** in `src/lines.ts`:

- Ein Kind gehört zur Linie des Elternteils, dessen Nachnamen es trägt, der Vater zuerst. Wer keinen
  solchen Elternteil hat, beginnt eine Linie. Unverbundene Teile sind eigene Linien, gleichnamige
  heißen dann „Name (erste Region)“.
- Wo eine Generation lebte, sagen die Geburten (und Taufen) aller und die Tode (und Begräbnisse) der
  Männer und der unverheirateten Frauen. Eine Generation ohne Ort gehört zum Abschnitt um sie herum.
- Ausbreitung: zweite Region mit mindestens einem Drittel der Ereignisse, ab 3 Ereignissen.
- **Bemerkenswert** ist eine Linie nach jedem Ortswechsel (100), den Kilometern ihres Wegs und ihren
  Auswanderern (je 200, höchstens drei). Die Übersicht wichtet dazu mit der Wurzel der Personenzahl.
  Gemessen an den Beispieldateien: Mit 1 000 km je Auswanderer verdrängten diese jede Linie, die
  innerhalb des Landes zog.
- **Übersicht „Wo“:** die zwei bemerkenswertesten Linien als Satz („Linie N: Raum um A (ab 1650)
  (Abstecher nach B) → Raum um C (ab 1771); 1 nach Vereinigte Staaten“) und als Reiter über der kleinen
  Karte, die den Weg als Pfeilkette zeigt.
- **Verlauf:** Kachel „Linien und ihre Räume“, je Linie eine Zeile mit einem Band je Abschnitt auf der
  Zeitachse; schmale Bänder sind Abstecher. Klick auf den Namen grenzt auf die Linie ein, auf ein Band
  auf seine Region.
- **Filter „Linie“** (`Sel.line`, die Kennung des frühesten Vorfahren).
- Gemessen (nur Struktur): 15 bzw. 7 Linien ab 10 Personen; die größte mit 84 Personen über 14
  Generationen in 4 Abschnitten benachbarter Räume; Abstecher in beiden Dateien; Wege bis 1 000 km.

## 6. Was Räume verbessern

| Wo | Heute (Gegend) | Mit Räumen |
|---|---|---|
| Übersicht „Wo“ | häufigster Umzug zwischen Nachbarkreisen | Umzüge zwischen Räumen. Ein Umzug unter dem Durchmesser des Raums ist keiner. Dazu die zwei, drei bemerkenswertesten Linienwege: „Linie N: aus dem Raum um A über B nach C; 4 nach Amerika“ |
| Umzüge (D36) | Anfang und Ende in verschiedenen Kreisen | in verschiedenen Räumen. Die Entfernung bleibt dabei, damit „weitester“ und „auffälliger“ Umzug weiter gelten |
| Vergleich | zwei Kreise oder Provinzen | zwei Räume, zwei Linien oder Raum gegen Raum innerhalb einer Linie. Vorschläge nennen Paare mit genug Personen |
| Verlauf | Anteile je Kreis | Anteile je Raum, dazu ein Diagramm „Linien je Raum“: wann welche Linie wo war |
| Statistik | Werte je Gegend | Werte je Raum, mit denselben Mindestzahlen; Räume unter der Mindestzahl gehen in „übrige“ |
| Karte | Kreise je Ort | auf Wunsch Räume als Flächen (Hülle ihrer Orte) mit Namen; Linienwege als Pfeilketten, abspielbar im Verlauf |
| Filter | „Gegend: X“ | „Raum um X“, „Linie N“, „Umzug: Raum um A → Raum um B“ |
| Prüfen | — | Orte ohne Koordinaten, die einen Raum unterbrechen, als Befund „Ort ohne Lage“ mit Hinweis auf die Ortsauskunft |

## 6a. Arten der Umzüge (D40, umgesetzt)

Gemessen an den Beispieldateien verteilen sich weite Umzüge auf Räumen auf viele Paare mit je ein, zwei
Personen; die Mindestzahl erreichen nur Nachbarschaftsumzüge von 5–15 km. Darum werden Umzüge nach dem
gebündelt, was sie erzählt (`src/moves.ts`):

| Art | Wer | gebündelt nach | ab |
|---|---|---|---|
| **Auswanderung** | geboren im Heimatstaat, gestorben oder zuletzt wohnhaft in einem anderen | Zielstaat | 1 Person als Satz, 3 als Überschrift |
| **Zuzug** | geboren in einem heute anderen Staat, zuletzt im Heimatstaat (Schlesien, heute Polen, nach Friesland) | Herkunftsstaat | 3 |
| **Weit** | mehr als 50 km innerhalb eines Staates | Provinz von Anfang und Ende | 3 |
| **Nähe** | von Raum zu Raum (oder Gegend zu Gegend), weiter als der Radius eines Raums | Paar der Räume | 5 |

- **Heimatstaat** ist der Staat mit den meisten Ereignissen des Projekts.
- **Staat** ist der heutige: bei Orten mit Koordinaten der Staat des Verzeichnisorts, sonst der Staat,
  den der Text nennt, wenn es ihn heute gibt (`levels.country`, im Kern). „Germany“, „GERMANY“ und
  „Deutschland“ sind ein Staat. „Preußen“ oder „Oldenburg“ sind keiner, ein Umzug dorthin ist keine
  Auswanderung. Die Auswanderung braucht keine Koordinaten, denn Orte in Übersee hat das Verzeichnis nicht.
- **Prägnanz:** Die Überschrift nennt die Art mit den meisten Personen mal Kilometer (die Auswanderung
  zählt mindestens 1 000 km). Die anderen Arten folgen als Sätze.
- **Kleine Karte:** Reiter wählen die Art, die sie zeigt. Gezeichnet wird ein Weg von der Mitte der
  Anfangsorte zur Mitte der Endorte; bei der Auswanderung die Herkunft der Ausgewanderten, weil die Karte
  Übersee nicht kennt.
- Ein Klick auf eine Zahl oder einen Namen filtert genau diese Personen (Filter „Umzug“ mit Art).

## 7. Darstellung

- **Name:** überall „~ X“ (D46), mit Tooltip „~ X (Kreis Y), 14 Orte,
  2 300 Ereignisse“.
- **Ortsblatt:** Der Raum steht unter Gegend und Provinz, mit seinen Orten und einem Link „Personen im
  Raum“.
- **Farben:** Räume haben keine festen Farben. Sie erhalten die Reihenfolge der Serienfarben nach
  Ereignissen, wie Regionen heute.
- **Erklärung** in der Grundlage jeder Aussage: „Raum: Orte, die höchstens 20 km auseinanderliegen,
  benannt nach dem häufigsten Ort.“

## 8. Etappen

| Etappe | Ergebnis | Prüfung |
|---|---|---|
| R1 Räume berechnen | `places/rooms.rs`, `geo_room`; Ebene „Raum“ im Schalter; Ortsblatt nennt den Raum; Messung an den Beispieldateien (Laufzeit, Anzahl und Größe der Räume, Anteil ohne Raum) | Test mit erfundenen Orten: gleiche Eingabe ergibt gleiche Räume, Grenze hält, Hauptort ist der häufigste |
| R2 Räume in den Auswertungen | Umzüge, Übersicht „Wo“, Verlauf, Vergleich, Statistik und Filter auf Raum-Ebene | Die Nachbarkreis-Umzüge aus Abschnitt 1 verschwinden in einer erfundenen Testfamilie |
| R3 Linien | Linien bilden, Wege je Generation, Befunde (Umzug, Abstecher, Ausbreitung, Auswanderung); Sätze in der Übersicht, Filter „Linie“, Diagramm im Verlauf, Pfeilketten auf der Karte | Testfamilie mit zwei Linien eines Namens, einem Abstecher und einer Auswanderung |
| R4 Korrigieren | Räume zusammenlegen, teilen, umbenennen; `usr_room` | Korrektur übersteht einen Re-Import |
| R5 Im Kern | mit R1 erledigt: Räume rechnet der Kern und bewahrt sie auf | — |

## 9. Festlegungen (D39)

1. **Raum ist eine dritte Ebene** neben Gegend und Provinz, kein Ersatz. Vorgabe für alle Ansichten,
   wenn mindestens die Hälfte der Orte einen Raum hat; eine selbst gewählte Ebene bleibt (T79).
2. **Drei Stufen** der Feinheit: eng, mittel, weit.
3. **Linien nach Abstammung und Name:** eine Linie folgt der Abstammung, solange der Nachname gleich
   bleibt. Unverbundene Familien gleichen Namens bleiben getrennt.
4. **Wege in Generationen der Linie** (Eltern → Kind), nicht in festen 30 Jahren (Abschnitt 5).
