# Statistik: ehrliche Zahlen aus einem Stammbaum

Stand 2026-12-11. Gilt für die Ansicht Statistik, die Module der Übersicht und die Zeitleiste.
Ergänzt P6 („Unsicheres ist ausgewiesen“) in `docs/konzept.md` und die Mindestzahlen in
`docs/uebersicht.md` Abschnitt 4.

## 1. Problem

Ein Stammbaum ist keine Stichprobe einer Bevölkerung. Er enthält, wer erforscht wurde und in Quellen
steht. Zahlen über die Zeit messen deshalb zuerst die **Erfassung**:

- **Geburten und Todesfälle je Jahrzehnt** steigen und fallen mit der Zahl der Vorfahren je Generation,
  mit erhaltenen Kirchenbüchern und mit dem Fleiß der Forschung, nicht mit Geburten- oder Sterberaten.
  Eine Verlaufslinie legt aber einen demografischen Verlauf nahe.
- **Ø Lebensdauer der Vorfahren** ist nach oben verzerrt: Wer Vorfahr ist, hat mindestens bis zur Geburt
  eines Kindes gelebt.
- **Kindersterblichkeit und Kinder je Familie** sind nach unten verzerrt: Früh gestorbene Kinder fehlen
  in vielen Bäumen, und Nebenlinien sind oft nur angerissen.
- **Kleine Zahlen:** Ein Balken aus 4 Personen sieht genauso fest aus wie einer aus 400.

## 2. Grundsatz: drei Arten von Aussagen

Jede Zahl gehört zu genau einer Art und sagt, zu welcher.

| Art | Frage | Beispiel | Erlaubt |
|---|---|---|---|
| **Erfassung** | Was steht in der Datei? | erfasste Personen je Jahrzehnt, Anteil mit Sterbedatum | immer, beschriftet als „erfasst“ |
| **Unter den Erfassten** | Wie verteilt sich etwas bei denen, für die es bekannt ist? | Heiratsalter, Lebensdauer, Berufe | mit Nenner, Mindestzahl und Hinweis auf Verzerrung |
| **Bevölkerung** | Wie war es damals wirklich? | Geburtenrate, Sterberate, Lebenserwartung | **nie**: ein Stammbaum hat keinen Nenner für eine Bevölkerung |

Daraus folgen die Regeln:

1. **Keine Raten ohne Nenner.** Ein Anteil nennt, wovon er ein Anteil ist („von 212 Kindern mit
   bekanntem Verbleib“). Gibt es keinen sinnvollen Nenner, gibt es keinen Anteil.
2. **Zählungen über die Zeit als Balken, nie als Linie.** Eine Linie behauptet einen stetigen Verlauf.
   Die Beschriftung heißt „erfasst“ („Erfasste Geburten je Jahrzehnt“).
3. **Mittelwerte zeigen ihre Streuung.** Median mit dem mittleren Bereich (25–75 %) statt eines
   nackten Ø; der Median hält einzelne Ausreißer und Tippfehler aus.
4. **Wo Verzerrung bekannt ist, steht sie unter der Karte**, als ein Satz in der Fußzeile, nicht als
   Fußnote im Handbuch (heute schon angelegt: „ohne unsichere Sterbedaten“).
5. **Vergleiche nur bei gleicher Erfassung.** Zwei Zeiträume oder Gruppen werden verglichen, wenn beide
   die Mindestzahl erreichen. Sonst sagt die Karte, welche Seite zu dünn ist.

## 3. Zu wenige Fälle: sagen, nicht zeichnen

Mindestzahlen stehen als benannte Konstanten an einer Stelle (wie in `src/overview/model.ts`) und
gelten für Statistik, Übersicht und Vergleich gleich.

| Stufe | Fälle je Balken oder Abschnitt | Darstellung |
|---|---|---|
| tragfähig | ab 20 | Balken in Farbe, Median und Bereich |
| dünn | 5 bis 19 | Balken nur als Umriss, Zahl der Fälle darunter, nicht im Satz der Übersicht |
| zu wenig | unter 5 | kein Balken, nur „n = 3“; ein Klick zeigt die Personen |

- **Die ganze Karte**: Erreicht kein Abschnitt die Stufe tragfähig, zeigt die Karte statt des Diagramms
  einen Satz: „Zu wenige Fälle für eine Aussage: 12 Heiraten mit Alter beider Partner. Die Fälle
  einzeln:“, darunter die Fälle als Punkte auf der Zeitachse (je Person ein Punkt, anklickbar).
  Einzelfälle sind bei kleinen Zahlen ehrlicher als ein Durchschnitt.
- **Die Zahl der Fälle steht immer da**, klein unter jedem Balken oder im Tooltip, auch bei tragfähigen.
- **Die Auswahl verkleinert die Zahlen.** Grenzt der Nutzer auf eine Linie ein, rutschen Balken in
  „dünn“ oder „zu wenig“; die Karte sagt das, statt leer zu werden.

## 4. Die Karten im Einzelnen

Umgesetzt: Stufen in `components/Charts.tsx` (`tier`, Mindestzahlen
`MIN_GROUP` und `MIN_THIN` in `overview/model.ts`), Rechnungen in `stats/model.ts`, Karten in `views/demo/Stats.tsx`.

| Karte heute | Problem | Künftig |
|---|---|---|
| Zeitleiste: Geburten je Jahrzehnt | Navigation, kein Befund; Beschriftung fehlt | bleibt; Titel „Erfasste Geburten“ |
| Übersicht `when`: Geburten und Todesfälle je Jahrzehnt | Todeslinie legt Sterberate nahe | Todesfälle entfallen; dafür **Vollständigkeit** je Jahrzehnt: Anteil mit Geburts-, Sterbedatum, Eltern (Art Erfassung, siehe unten) |
| Ø Lebensdauer (ab 5 Jahren) | Ø ohne Streuung; Vorfahren verzerrt | Median mit Bereich; Schalter „alle / ohne direkte Vorfahren der Bezugsperson“; Fußzeile nennt die Verzerrung |
| Kindersterblichkeit unter 5 | unterschätzt, Nenner unklar | umgesetzt (D35): kein Diagramm, sondern das Sterbealter nach Jahrhundert der Geburt; der Anteil nur als Satz, wo Familien vor 1900 im Schnitt mindestens 4 Kinder haben |
| Ø Heiratsalter | Ø ohne Streuung | Median mit Bereich je Geschlecht, Fälle je Balken |
| Ø Kinder je Familie | Nebenlinien unvollständig | nur Familien, deren Frau das 45. Jahr erreicht hat oder deren Ehe so lange bestand; Verteilung (0, 1–2, 3–5, 6+) statt Ø |
| Wanderungen zwischen Regionen | zählt Stationen, Regionen falsch (siehe `docs/orte.md`) | bleibt Erfassung; Regionen nach `docs/orte.md`; Mindestzahl 5 je Wanderung |
| Berufe nach Epoche | Spalten unterschiedlich voll, Zahlen nicht vergleichbar | Anteil innerhalb der Spalte (von Personen mit Beruf in der Epoche), Fälle im Spaltenkopf |
| Vornamen je Jahrhundert | gut, Größe unklar | Fälle je Jahrhundert im Kopf; unter 20 Namen nur „dünn“ |

### Neue Karte: Vollständigkeit der Erfassung

Was heute fälschlich als Verlauf erscheint, wird als das gezeigt, was es ist: wie gut jede Zeit erfasst
ist. Je Jahrzehnt oder Generation gestapelt in Prozent: mit Geburtsdatum, mit Sterbedatum, mit beiden
Eltern, mit Quelle. Das ist ein echter Befund für die Forschung („vor 1750 fehlen bei 80 % die Eltern“)
und erklärt, warum andere Karten dort dünn werden. Klick auf ein Segment wählt die Personen, bei denen
das Merkmal fehlt, und öffnet „Personen“.

So gebaut (`stats/complete.ts`, `components/Complete.tsx`):

- Die Merkmale überschneiden sich (wer eine Quelle hat, kann ohne Eltern sein). Sie stehen deshalb als vier
  Bänder übereinander, jedes von 0 bis 100 % gefüllt, statt sich zu einer Säule zu addieren.
- Eine Person zählt im Jahrzehnt ihrer Geburt, ohne Geburtsjahr in dem ihres ersten datierten Ereignisses;
  sonst wäre das Geburtsdatum immer zu 100 % erfasst. Wer gar kein Jahr hat, steht in der Fußzeile.
- Ein Sterbedatum fehlt nur, wer nicht mehr leben kann. Unter 5 Personen ist ein Feld blass.
- Über rund fünf Jahrhunderte hinaus werden die Schritte größer (20, 50, 100 Jahre).
- In der Übersicht steht dasselbe Bild im Steckbrief unter „Wann“; Kompakt bleibt, wie es ist (D16).

**Lebensspannen über 120 Jahre** zählen in keiner Karte (D45, `src/age.ts`); die Fußzeile nennt ihre Zahl.

**Berufe zählen nach der Bezeichnung** (`jobTitles` in `src/data.ts`): Dateien tragen im Text des Berufs
oft Zusätze (Schätzung des Jahres, Alter, Arbeitgeber, Ort mit Hausnummer). Gezählt wird nur, was vor dem
ersten Komma, der ersten Klammer und „ in “ steht; ein Schrägstrich nennt zwei Berufe, beide zählen. Der
volle Text bleibt am Ereignis. Gemessen an einer echten Datei: von 50 Berufen trugen 27 ein Komma und 22
eine Klammer. Fehlschnitte („Bauer, Gastwirt“) berichtigt später das Konsolidieren (E10).

## 5. Was Statistik nicht tut

- keine Glättung, keine Trendlinien, keine Vorhersage
- keine Vergleichswerte aus fremden Quellen (Bevölkerungsstatistik): eine andere Grundgesamtheit
- keine Signifikanztests; die Stufen aus Abschnitt 3 sind die ehrliche, verständliche Form davon

## 6. Festlegungen (D20)

1. Die Schwellen aus der Übersicht gelten auch hier: tragfähig ab 20 Fällen, dünn ab 5.
2. Kinder je Familie zählt nur Familien, deren Frau das 45. Jahr erreicht hat oder deren Ehe so lange
   bestand; die Fußzeile nennt, wie viele Familien dadurch wegfallen.
3. Die Lebensdauer hat einen Schalter „alle / ohne direkte Vorfahren der Bezugsperson“, Vorgabe „alle“,
   und nennt die Verzerrung in der Fußzeile.
