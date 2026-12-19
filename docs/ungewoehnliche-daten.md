# Ungewöhnliche Daten und Stammbäume

Stand 2026-12-19, abgestimmt (D49), Vorgabe für T109 bis T112. Gilt für alle Ansichten. Baut auf D45
(Lebensspanne höchstens 120 Jahre), D48 (Jahre vor Christus, lange Achsen), `docs/statistik.md`
(Mindestzahlen) und der Güte nach dem Import (D42) auf.

## 1. Worum es geht

Nicht jede Datei ist der Baum einer Familie aus Kirchenbüchern seit 1600. Manche reichen über Adelshäuser
bis in die Antike und weiter in sagenhafte Linien, manche haben Hunderttausende Personen aus fremden
Bäumen, manche sind über Generationen in sich verwandt. Dazu kommen in jeder Datei einzelne Angaben, die
nicht stimmen können. FamilyDeck soll beides auseinanderhalten:

- **Fehler** in einzelnen Angaben: ein Datum, das nicht stimmen kann, ein Platzhalter statt eines Namens.
  Sie dürfen keine Achse, kein Diagramm und keinen Mittelwert verzerren, und der Nutzer soll sie finden.
- **Eigenarten** einer Datei: frühe Linien, Adel, Ahnenschwund, große Tiefe. Sie sind kein Fehler. Die
  Ansichten sollen damit zurechtkommen und sie, wo es etwas sagt, auch zeigen.

## 2. Was die Dateien zeigen

Gezählt am 2026-12-19 mit `.scratch/t106-ungewoehnlich/projekte.py` aus den importierten Projekten
(`project.db`, so wie der Kern die Datei verstanden hat). Nur Anzahlen.

| Datei | Art | Personen | Programm |
|---|---|---:|---|
| A | eigener Baum, Ancestry-Export | 535 | RootsMagic |
| B | eigener Baum, Ancestry-Export | 1.424 | RootsMagic |
| C | öffentliche Beispieldatei, Musikerfamilie | 33 | PAF |
| D | öffentliche Beispieldatei, Präsidentenfamilie mit Linien ins Mittelalter | 529 | Family Origins |
| E | öffentliche Beispieldatei, Politikerfamilie | 208 | Ancestris |
| F | Herrscherhaus mit Verwandtschaft | 34.020 | Family Tree Maker |
| G | Königshäuser mit sagenhaften Linien (Befund 11) | 4.683 | unbekannt |
| H | mittelalterlicher Adel, sehr groß (Befund 13) | 203.154 | Legacy |

### 2.1 Zeit

| Fall | A | B | C | D | E | F | G | H |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Geburten vor Christus | 0 | 0 | 0 | 0 | 0 | 210 | 144 | 4 |
| Geburten vor 1000 | 0 | 0 | 0 | 0 | 0 | 1.162 | 965 | 125 |
| Geburten vor 1500 | 0 | 0 | 0 | 176 | 0 | 5.129 | 2.145 | 153.537 |
| Anteil der Geburten vor 1000 | – | – | – | – | – | 5 % | 40 % | 0,1 % |
| Teil der Zeitachse, den das früheste 1 % der Geburten belegt | 4 % | 12 % | 0 % | 4 % | 3 % | 44 % | 36 % | 75 % |
| Ereignisse in der Zukunft | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 1 |

Lesart: In F und H belegt ein Hundertstel der Personen die halbe bis drei Viertel der Zeitachse; die
Daten der übrigen 99 % drängen sich in einen schmalen Streifen. In G ist das Frühe kein Rand: 40 % der
Geburten liegen vor dem Jahr 1000. **Eine feste Regel, die „das Frühe“ abschneidet, passt deshalb auf
keine dieser Dateien zugleich** (Abschnitt 5).

### 2.2 Datumsangaben

| Fall | A | B | C | D | E | F | G | H |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Datumsangaben | 1.035 | 2.921 | 55 | 1.729 | 325 | 56.133 | 5.368 | 331.885 |
| nur als Text | 3 | 3 | 0 | 650 | 0 | 101 | 108 | 1.599 |
| ungefähr (um, vor, nach, zwischen, geschätzt) | 28 | 145 | 0 | 419 | 30 | 9.181 | 899 | 122.049 |
| Spanne über 10 Jahre | 5 | 50 | 0 | 25 | 16 | 5.704 | 168 | 21.789 |

Was als Text bleibt, nach Form:

- **Wort statt Datum** (H): „deceased“ 813, „dead“ 70, „died“ 3, „unknown“ 96, „?“ 235, „young“ 47,
  „infant“ 8. Ein „deceased“ sagt etwas: Die Person ist tot, das Datum fehlt. „young“ und „infant“
  sagen: jung gestorben.
- **LDS-Verordnungen** (D): „SUBMITTED“ und Datum mit Tempelkürzel dahinter, rund 640. Für die
  Auswertungen ohne Belang.
- **Formen, die der Leser lernen kann** (F, G): „BET 12 AND 15 JAN 1800“ (Tage einer Spanne vor dem
  Monat), „1750 OR 1751“ und „abt. 1750 (or 1751)“, „800 AD“, „44 BC“ mit Kleinbuchstaben oder Punkten;
  dazu bloße Zahlen bis 99 ohne Jahrhundert (ein Jahr 12 oder ein Tag 12?).

### 2.3 Lebensläufe

| Fall | A | B | C | D | E | F | G | H |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Tod vor Geburt | 2 | 2 | 0 | 5 | 0 | 70 | 3 | 1.646 |
| Lebensspanne über 120 Jahre | 0 | 1 | 0 | 2 | 0 | 30 | 25 | 307 |
| Lebensspanne 101 bis 120 Jahre | 0 | 4 | 0 | 1 | 1 | 84 | 6 | 1.424 |
| ohne Tod, geboren vor über 110 Jahren | 136 | 299 | 1 | 305 | 14 | 1.607 | 459 | 76.686 |
| ohne Tod, geboren in den letzten 100 Jahren | 21 | 30 | 0 | 0 | 63 | 3.284 | 1 | 7 |
| ohne jedes Datum | 61 | 81 | 4 | 0 | 52 | 7.110 | 1.513 | 22.655 |

„Ereignis nach dem Tod“ ist fast immer dasselbe wie „Tod vor Geburt“ (die Geburt liegt nach dem Tod).
Übrig bleiben LDS-Verordnungen (D, 140 Personen, nach dem Tod üblich), nachträglich verliehene Titel (F,
12) und zwei Berufsangaben (B): kein eigener Fall nötig.

### 2.4 Familien

| Fall | A | B | C | D | E | F | G | H |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Mutter unter 13 oder jünger als das Kind | 0 | 12 | 0 | 43 | 5 | 182 | 39 | 7.666 |
| Mutter 13 oder 14 | 0 | 2 | 0 | 11 | 0 | 59 | 12 | 2.407 |
| Mutter 47 bis 55 | 4 | 14 | 0 | 20 | 1 | 81 | 20 | 4.132 |
| Mutter über 55 | 0 | 4 | 0 | 21 | 0 | 64 | 12 | 4.026 |
| Vater unter 13 oder jünger als das Kind | 1 | 11 | 0 | 27 | 5 | 310 | 30 | 4.853 |
| Vater 61 bis 75 | 3 | 1 | 1 | 16 | 0 | 233 | 31 | 3.331 |
| Vater über 75 | 0 | 3 | 0 | 7 | 0 | 101 | 30 | 2.161 |
| Heirat vor der eigenen Geburt | 3 | 4 | 0 | 9 | 0 | 175 | 5 | 4.551 |
| Heirat unter 12 | 0 | 2 | 0 | 6 | 0 | 204 | 2 | 2.181 |
| Heirat mit 12 bis 14 | 3 | 2 | 0 | 4 | 0 | 242 | 11 | 2.789 |
| Heirat über ein Jahr nach dem eigenen Tod | 1 | 5 | 0 | 4 | 0 | 114 | 6 | 2.288 |
| Kinder einer Familie über 30 Jahre verteilt | 1 | 2 | 0 | 12 | 1 | 116 | 8 | 3.143 |
| fünf und mehr Partnerschaften | 0 | 0 | 0 | 0 | 0 | 28 | 0 | 238 |
| über 20 Kinder | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 19 |
| gleichgeschlechtliche Paare | 0 | 0 | 0 | 0 | 0 | 55 | 0 | 147 |

Heiraten mit 12 bis 14 sind in Adelshäusern belegt (Verlobung, Ehe im Kindesalter) und kein sicherer
Fehler. Gleichgeschlechtliche Paare sind kein Fehler; in F und H vor 1900 dürfte es meist ein vertauschtes
Geschlecht sein. Das sagt nur der Nutzer.

### 2.5 Namen

| Fall | A | B | C | D | E | F | G | H |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| Platzhalter als Vorname („Unknown“, „NN“, „?“, „Mrs.“, „Living“, „Infant“ …) | 1 | 3 | 0 | 6 | 0 | 0 | 3 | 1.004 |
| Platzhalter als Nachname | 2 | 4 | 0 | 0 | 0 | 2 | 0 | 196 |
| nur Vorname | 11 | 13 | 0 | 12 | 1 | 402 | 2.542 | 4.949 |
| nur Nachname | 3 | 4 | 0 | 1 | 0 | 144 | 5 | 2.303 |
| Titel im Namen (König, Herzog, Graf, Earl, Sir …) | 0 | 0 | 1 | 13 | 1 | 76 | 1.160 | 5.752 |
| Namen sagenhafter Gestalten vor 500 (Adam, Noah, Odin, Priamos …) | 0 | 0 | 0 | 0 | 0 | 57 | 39 | 42 |
| gleicher Name und gleiches Geburtsjahr (Gruppen) | 6 | 1 | 0 | 2 | 0 | 27 | 28 | 1.196 |
| Geschlecht unbekannt | 5 | 1 | 0 | 0 | 0 | 96 | 0 | 68 |

In G hat jede zweite Person keinen Nachnamen: Herrscher haben keinen. Das ist dort eine Eigenart,
kein Mangel; Nachnamen-Auswertungen (Linien D39, häufige Namen) sagen dort wenig.

### 2.6 Aufbau

| Fall | A | B | C | D | E | F | G | H |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| größte Tiefe (Generationen) | 15 | 15 | 8 | 13 | 9 | 120 | 172 | 42 |
| Personen mit mehr als 30 Generationen Vorfahren | 0 | 0 | 0 | 0 | 0 | 13.087 | 2.397 | 7.428 |
| Personen mit Ahnenschwund in 6 Generationen | 0 | 87 | 2 | 0 | 40 | 6.597 | 330 | 51.883 |
| stärkster Ahnenschwund in 6 Generationen | 0 % | 22 % | 0 % | 0 % | 6 % | 70 % | 42 % | 72 % |
| Paare mit gemeinsamem Vorfahren in 4 Generationen | 0 | 5 | 1 | 0 | 1 | 940 | 76 | 4.322 |
| Verweise auf fehlende Datensätze | 0 | 0 | 0 | 0 | 0 | 0 | 497 | 0 |

Ahnenschwund: Von den bis zu 126 Plätzen der ersten sechs Ahnengenerationen sind bei manchen Personen
in F nur 30 % mit verschiedenen Menschen besetzt. Das ist die bekannteste Eigenart von Herrscherhäusern
und für den Nutzer eine Aussage, kein Fehler.

## 3. Wie FamilyDeck mit einem Fall umgeht

Fünf Arten, je Fall eine (oder zwei):

| Art | Was geschieht | Beispiel heute |
|---|---|---|
| **Lesen** | Der Leser versteht die Form und macht ein Datum oder eine Aussage daraus | deutsche Monatsnamen, „um 1800“ |
| **Melden** | Befund in „Prüfen“, zählt in den Auswertungen mit | Mutter über 46, über 100 Jahre |
| **Nicht zählen** | Befund in „Prüfen“, zählt in keinem Diagramm und keinem Mittelwert; die Fußzeile nennt die Zahl und führt nach „Prüfen“ | Lebensspanne über 120 (D45), Tod vor Geburt |
| **Zeitfenster** | Alles vor einem Jahr bleibt außerhalb aller Ansichten, sichtbar und änderbar (Abschnitt 5) | neu (T102) |
| **Zeigen** | Eine Eigenart wird zur Aussage über die Datei: im Steckbrief, als Kriterium, als Färbung | neu |

Grundsatz: **Was nicht stimmen kann, zählt nicht; was nur ungewöhnlich ist, zählt und wird gemeldet;
was die Datei prägt, wird gezeigt.** Die GEDCOM-Datei bleibt unberührt (D2), alles Ausgeblendete ist
mit einem Klick zu sehen.

## 4. Vorschlag je Fall

| Fall | Vorschlag | Heute |
|---|---|---|
| Geburten vor Christus, sagenhafte Linien | Zeitfenster (Abschnitt 5) | Achsen lesbar (D48), sonst nichts |
| Jahre in der Zukunft | nicht zählen, melden | umgesetzt (T110): datiert nichts, Befund „Jahr in der Zukunft“ |
| Datum nur als Wort „deceased“, „dead“, „died“ | lesen: Person ist tot, ohne Datum (zählt nicht als „vielleicht lebend“) | gelesen (T109) |
| „young“, „infant“, „child“ als Sterbedatum | lesen: jung gestorben, ohne Jahr; zählt in der Kindersterblichkeit nur als Anzahl | gelesen (T109), Auswertung offen |
| „?“, „unknown“ als Datum | lesen: kein Datum (kein Befund „nur als Text“) | gelesen (T109) |
| „BET 12 AND 15 JAN 1800“, „1750 OR 1751“, „800 AD“ | lesen (Spanne; frühere Angabe mit Spanne bis zur späteren; „AD“ wie ohne) | gelesen (T109) |
| LDS-Verordnungen mit Tempelkürzel, „SUBMITTED“ | lesen: Datum ohne Kürzel, „SUBMITTED“ ohne Datum; ohne Befund | gelesen (T109) |
| Tod vor Geburt | wie heute | nicht zählen (D45) |
| Lebensspanne über 120 | wie heute | nicht zählen (D45) |
| Ohne Tod, geboren vor über 110 Jahren | zählt als verstorben, ohne Befund (für „lebt noch?“ und Lebende) | so schon vor T110: wer ohne Tod vor über 100 Jahren geboren ist, gilt als nicht lebend, ohne Sterbejahr und Alter (`living` in `src/data.ts`); bleibt bei 100 |
| Ohne Tod, geboren in den letzten 100 Jahren | kennzeichnen als „vielleicht lebend“ (für spätere Weitergabe, E6) | ist `living` (Kriterium „Lebend“) |
| Eltern unter 13 oder jünger als das Kind | nicht zählen in Elternalter-Diagrammen, melden | umgesetzt (T110) |
| Mutter über 55, Vater über 75 | nicht zählen in Elternalter-Diagrammen, melden | umgesetzt (T110) |
| Mutter 47 bis 55, Mutter 13 bis 14, Vater 61 bis 75 | melden, zählen | umgesetzt (T110) |
| Heirat vor der eigenen Geburt, unter 12 | nicht zählen im Heiratsalter, melden | umgesetzt (T110), Fußzeile in Statistik und Verlauf |
| Heirat 12 bis 14 | melden, zählen | umgesetzt (T110) |
| Heirat über ein Jahr nach dem eigenen Tod | melden | umgesetzt (T110) |
| Platzhalter als Name | lesen: Name fehlt; zählt nicht in Namensauswertungen | umgesetzt (T110): Vor- oder Nachname leer, ohne beides „(ohne Namen)“ |
| Nur Vorname bei Titel oder vor 1500 | zeigen: Eigenart der Datei, kein Befund | nichts |
| Titel im Namen | zeigen (Steckbrief „Adel“, Kriterium) | nichts |
| Gleicher Name und Geburtsjahr | melden als „vielleicht doppelt“ (T62), nachbenannte Kinder (früh gestorbenes Geschwister) ausgenommen | nichts |
| Gleichgeschlechtliches Paar | kein Befund; vor 1900 ein Hinweis „Geschlecht vertauscht?“ | nichts |
| Ahnenschwund, Paare mit gemeinsamen Vorfahren | zeigen: Steckbrief und Kriterium („Ahnenschwund“, „Paar ist verwandt“) | im Baum als zweiter Platz (D27) |
| Große Tiefe | zeigen im Steckbrief; Grenzen wie in E13 | nichts |
| Verweise auf fehlende Datensätze | wie heute | Bericht des Imports |

Alle Grenzen stehen in `src/age.ts` (`MARRY_HARD`, `MARRY_SOFT`, `PARENT`, `placeholder`); Heirats- und
Elternalter lesen die Auswertungen und Kriterien über `marriageAge` und `parentAge`, die Prüfregeln über
`parentAgeIs` (`src/review.ts`). Ein Wort „young“ statt des Sterbedatums macht `young` (Kriterium „Als Kind
gestorben“). Schwellen der Elternalter gelten mit dem Datum, das die Datei hat; „um“ und „zwischen“ prüfen mit dem
günstigsten Tag der Spanne, damit ungefähre Daten keinen Fehlalarm geben (wie die übrigen Regeln).

## 5. Zeitfenster (T102)

### 5.1 Was es ist

Eine Untergrenze je Projekt: Wer vor diesem Jahr geboren ist, bleibt in allen Ansichten außen vor, wie
eine feste Eingrenzung, die vor allen anderen gilt. Gespeichert in `usr_*` (D2), gilt nach einem Re-Import
weiter. Ohne Grenze ist alles da wie heute.

- **Wer fällt heraus:** Personen mit einem Geburtsjahr (ersatzweise Taufe) vor der Grenze. Personen ohne
  eigenes Datum fallen heraus, wenn ihr nächster datierter Elternteil oder Großelternteil vor der Grenze
  geboren ist; sonst bleiben sie. Ereignisse einer Familie folgen den Partnern.
- **Sichtbar, nicht still:** In der Kopfleiste steht rechts neben der Auswahl ein fester Chip „ab 1000“
  mit der Zahl der ausgeblendeten Personen; ein Klick öffnet den Dialog zum Ändern. Im Steckbrief steht
  unter „Wann“ ein Satz („1.162 Personen vor 1000 sind ausgeblendet“). Später: Die Personenliste kann
  sie mit einem Schalter zeigen (grau); noch nicht gebaut.
- **Prüfen** prüft alle Personen, auch die ausgeblendeten, und nennt sie getrennt.

### 5.2 Wann FamilyDeck es anbietet und mit welchem Wert

Der Dialog nach dem Import (D42, `QualityDlg`) bekommt einen Abschnitt „Frühe Daten“, wenn eines gilt:

- es gibt Geburten vor Christus, oder
- das früheste 1 % der Geburten belegt mehr als ein Viertel der Zeitachse (F, G, H; nicht A bis E).

Er zeigt die Geburten je Jahrhundert als kleinen Balken, darunter feste Stufen mit der Zahl, die jede
ausblendet:

| Stufe | F | G | H |
|---|--:|--:|--:|
| alles zeigen | 0 | 0 | 0 |
| ab Jahr 1 (nichts vor Christus) | 210 | 144 | 4 |
| ab 500 | 356 | 333 | 16 |
| ab 1000 | 1.162 | 965 | 125 |
| ab 1500 | 5.129 | 2.145 | 153.537 |

Nichts ist vorgewählt, und nichts wird ausgeblendet, bevor der Nutzer eine Stufe mit „Bestätigen“
gewählt hat. Der Dialog ist dann zweispaltig (links die Zusammenfassung, rechts die Entscheidung).
Wer ihn schließt, sieht alle Personen und wird beim nächsten Öffnen wieder gefragt.

Ohne diese Bedingungen erscheint der Abschnitt nicht; das Zeitfenster bleibt über das Menü
(„Zeitfenster …“) erreichbar.

### 5.3 Umsetzung (T111)

- `src/window.ts` (rein): wer vor der Grenze liegt (`hiddenBefore`), die ausgedünnten Daten (`windowed`),
  Stufen mit Anzahlen, Bedingung (`offer`); Test `src/window.test.ts`.
- `src/data.ts`: `fromCore` wendet das Fenster auf die Daten des Kerns an, bevor etwas daraus gerechnet
  wird; `timeWindow()` sagt Grenze und Zahl, `fullData()` rechnet die Daten ohne Fenster nur für „Prüfen“.
- Gespeichert als Projektwerte `fromYear` und `windowAsked` (`usr_view`, Art `project`), erst mit der
  Bestätigung. Nach einem frischen Import fragt der Dialog nach dem Import, bei einem schon importierten
  Projekt öffnet sich der Dialog „Zeitfenster“.
- `src/components/TimeWindow.tsx`: Wahl mit Geburten je Jahrhundert (Höhe nach der Wurzel, damit die
  wenigen frühen sichtbar bleiben), Abschnitt „Frühe Daten“, Dialog, Chip in der Kopfleiste.
- „Prüfen“ zeigt die Befunde der ausgeblendeten Personen in einer eigenen Karte „Vor {Jahr}
  (ausgeblendet)“; ihre Namen führen nirgends hin, weil sie in keiner Ansicht sind.

## 6. Eigenarten einer Datei erkennen

Der Steckbrief und der Dialog nach dem Import sagen in einem Satz, was für eine Datei es ist, wenn sie
vom gewöhnlichen Familienbaum abweicht; die Ansichten richten sich danach:

| Eigenart | Erkannt an | Folge |
|---|---|---|
| Frühe Linien | Abschnitt 5.2 | Zeitfenster anbieten |
| Adel | Titel im Namen bei mehr als 5 % der Personen, oder mehr als ein Viertel der vor 1500 Geborenen ohne Nachnamen | Satz im Steckbrief; Nachnamen-Auswertungen (häufige Namen, Linien D39) sagen, dass Nachnamen fehlen, statt wenig zu zeigen |
| Starker Ahnenschwund | mehr als 10 % der Personen mit Ahnenschwund in 6 Generationen | Satz im Steckbrief; Kriterien „Ahnenschwund“ und „Paar ist verwandt“ |
| Sehr tief | über 30 Generationen | Satz im Steckbrief; Baum und Verlauf wie E13 |
| Sehr groß | über 100.000 Personen | E13 |

Die Werte sind Vorgaben; beim Bau an den acht Dateien prüfen, dass A bis E keine Eigenart melden (B hat
Ahnenschwund bei 87 Personen, 6 %: kein Satz).

### 6.1 Steckbrief

Ein Modul „Eigenart“ im Steckbrief (`src/overview/modules/`), nur wenn mindestens eine Eigenart gilt,
sonst fehlt es. Je Eigenart ein Satz mit Zahl, die Zahl grenzt ein (wie überall):

- „Die Datei reicht bis {Jahr} zurück; {n} Personen vor {Grenze} sind ausgeblendet.“ (Klick: Zeitfenster)
- „{n} Personen tragen einen Titel; Nachnamen fehlen bei {m}.“ (Klick: Kriterium „Titel“)
- „Bei {n} Personen kommen Vorfahren mehrfach vor, im stärksten Fall sind von {s} Plätzen in sechs
  Generationen nur {d} verschiedene Menschen.“ (Klick: Kriterium „Ahnenschwund“)
- „{n} Paare haben gemeinsame Vorfahren in vier Generationen.“ (Klick: Kriterium „Paar ist verwandt“)
- „Die längste Ahnenlinie reicht {g} Generationen weit.“

### 6.2 Kriterien

Drei neue Kriterien in `src/criteria/list.ts` (D28), damit Baum, Karte und Listen einfärben und filtern
können:

| Kriterium | Wert je Person | Art |
|---|---|---|
| Titel | ja/nein (Titel im Namen) | Schalter |
| Ahnenschwund | Anteil doppelt besetzter Plätze in 6 Generationen, 0 bis 100 % | Zahl mit Stufen |
| Paar ist verwandt | Generationen bis zum nächsten gemeinsamen Vorfahren eines Partners, 1 bis 4, sonst leer | Zahl |

Die Erkennung der Titel steht an einer Stelle (Liste der Wörter je Sprache), nicht im Dialekt-Modul.

## 7. Entscheidungen

Am 2026-12-19 vom Nutzer entschieden (D49):

1. **Das Zeitfenster gilt überall** (Personen, Baum, Karte, Auswertungen), sichtbar als Chip; nur
   „Prüfen“ sieht alle.
2. **Vorgewählt wie in 5.2:** nichts vor Christus, dann die späteste Stufe mit höchstens 2 %.
3. **Harte Grenzen fallen aus den Diagrammen** wie D45: Mutter unter 13 oder über 55, Vater unter 13
   oder über 75, Heirat unter 12 oder vor der eigenen Geburt. Sie sind Befunde in „Prüfen“; die
   Fußzeile nennt ihre Zahl. Die weichen Grenzen (Mutter 13 bis 14 und 47 bis 55, Vater 61 bis 75, Heirat
   12 bis 14) bleiben Hinweise und zählen mit.
4. **Ohne Tod und vor über 110 Jahren geboren gilt als verstorben**, aber ohne Sterbejahr und ohne
   erreichtes Alter: Solche Personen zählen nicht als „vielleicht lebend“ und in keiner Lebensspanne,
   keinem Sterbealter und keinem Sterbejahrzehnt. Dasselbe gilt für „deceased“, „dead“, „died“ ohne Datum.
5. **Eigenarten werden mitgeplant** (Abschnitt 6).

## 8. Schritte

In `TODO.md` unter E14:

1. T109 Datumsleser: Wörter und weitere Formen (Abschnitt 2.2 und 4), mit erfundenen Testdateien; dazu
   der Nebenbefund unten.
2. T110 Grenzen für Eltern- und Heiratsalter, Zukunft, Platzhalter und „vermutlich verstorben“ an einer
   Stelle (`src/age.ts`), Prüfregeln und Fußzeilen.
3. T111 Zeitfenster für frühe Daten: Speicherung, Filter vor allen Ansichten in `src/data.ts`, Chip,
   Dialog nach dem Import.
4. T112 Eigenarten einer Datei im Steckbrief und als Kriterien.

Nebenbefund, erledigt mit T109: `_FREL`/`_MREL` „Natural“ (Family Tree Maker) gilt in `query.rs` wie
`PEDI birth` als leiblich.
