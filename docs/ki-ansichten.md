# KI in den Ansichten

Stand 2026-12-23, **vom Nutzer freigegeben (D63)**; gebaut sind V1, V2 und V4. Vorgabe für E24 und E21. Ergänzt `ki.md` (Abschnitte 2, 3 und Etappe K4). Klickbares Mock-up:
`.scratch/ki-ansichten/index.html` (nicht im Repo).

## 1. Befund (vor V1)

| Was stört | Woran es liegt |
|---|---|
| Alles beginnt am Knopf neben dem Filter | Das Fenster kennt nur die eingetippten Worte, nicht die Ansicht, das Gewählte oder den Befund |
| Man sieht Antwort und Ansicht nie zugleich | `AiWindow` ist ein Dialog; ein Klick auf eine Person oder „Als Filter setzen“ schließt ihn |
| Das Ergebnis sind immer Personen | Die Antwort kennt nur `people`. Ob Karte, Graph oder Verlauf den Umstand besser zeigt, muss man selbst wissen und einstellen |
| In Karte, Baum, Prüfen und Konsolidieren hilft nichts Eigenes | K4 ist noch nicht gebaut |

## 2. Grundgedanke

**Fragen, sehen, weitergehen, ohne die Antwort zu verlieren.** Drei Bausteine:

1. **Die KI-Spalte:** Frage und Antwort stehen neben der Ansicht statt darüber.
2. **Blicke:** Zur Antwort gehören bis zu drei fertig eingestellte Ansichten, die passendste zuerst.
3. **Die Brille am Ort:** Sie meint, woran sie steht, und bietet an, was dort hilft.

Es bleibt dabei (D59): FamilyDeck rechnet, die KI liest nur und fängt nie von selbst an, ohne Zugang ist nichts zu sehen, jede Anfrage
geht durch `src/ai/send.ts`.

## 3. Die KI-Spalte

- **Ort:** oben in der rechten Seitenleiste, die Details darunter. Bei Karte und Baum liegt sie wie die Details über dem Rand.
- **Aufbau:** Titel (die Frage), Bezug, Antwort mit Belegen, Blicke, Zeile zum Weiterfragen (T141). Wohin es geht, was gesendet wird und
  der Hinweis auf Lebende stehen wie heute vor dem Senden.
- **Klick auf Person oder Ort in der Antwort:** Die Antwort klappt auf Titel und Blicke zusammen, darunter erscheinen die Details; Karte
  und Baum gehen dorthin. Ein Klick auf den Titel klappt sie wieder auf.
- **Ansicht wechseln:** Die Spalte bleibt. Sie schließt nur mit × oder mit dem Projekt.
- **Ein Feld statt zweier Reiter:** Filtern, Fragen und Zeigen beginnen mit denselben Worten. Eine Umschaltung am Feld bleibt, weil Filtern
  und Zeigen ohne Freigabe gehen (Stufe 0), Fragen nicht (Stufe 2). FamilyDeck wechselt die Stufe nie selbst.
- **Eingänge:** die Brille in der Kopfleiste, die Zeilen in Strg+K, die Brille am Befund, an der Person und am Ort. Keine an Listenzeilen.
- **Bezug:** kleine Schilder zeigen, was die Frage mitnimmt („45 im Filter“, „1850–1890“); × nimmt eines weg. Der Bezug geht mit hinaus
  und unterliegt derselben Freigabe.

**So ist sie gebaut (T142, `src/components/AiColumn.tsx`):**

- `openAi` im Store öffnet sie, `aiFold` klappt sie zu; `openPerson` und `openPlace` klappen sie zu, weil dann die Details den Platz
  brauchen. Zugeklappt läuft eine Anfrage weiter. Esc klappt zu, × schließt und vergisst die Antwort.
- **Bezug** gibt es für „Fragen“: der Filter und die Person der Details, wer vielleicht lebt nur mit Freigabe. Die KI erfährt eine Anzahl,
  keine Bedingung und keinen Namen. Beides sind für sie schon gegangene Schritte mit den Nummern 101 und 102: Mit 1 und 2 verwechselte
  sie sie mit ihren eigenen und gab einmal eine falsche Antwort.
- Geprüft mit Claude Haiku und acht erfundenen Fragen, vier zum Bezug und vier zum ganzen Baum: alle bezogen sich auf die Richtigen.
- In Fenstern unter 1000 px liegt die Leiste über dem Rand, solange die KI offen ist; sonst ist sie dort nur ein Streifen.
- **Weiterfragen (T141).** Unter der Antwort steht ein Feld dafür, bei Fragen und beim Filtern. Die frühere Frage rückt zugeklappt nach
  oben („Bisher“), „Neue Frage“ beginnt von vorn. Das Gespräch wird nicht gespeichert und endet mit der Spalte oder dem Wechsel des Reiters.
  - Fragen: Mit gehen die letzten vier Fragen und Antworten (Namen als Platzhalter, Personen als Nummern) und die Angaben zu höchstens 40
    Personen daraus. Die Personen der letzten Antwort sind der Schritt 101. Vielleicht Lebende werden bei jeder Frage neu genannt; ist
    ihre Freigabe zurückgenommen, geht vom Gespräch nichts mehr mit.
  - Filtern: Mit gehen nur die früheren Fragen und die Schritte daraus, weiterhin nichts aus dem Projekt.
- Offen aus diesem Abschnitt: Orte als Verweise (T144), Brille an Befund, Person und Ort. Statt des einen Felds mit
  Umschaltung stehen die zwei Reiter weiter über dem Feld; Zeitraum der Karte als Bezug fehlt noch.

Verworfen: ein Dialog, der sich verschieben lässt (verdeckt weiter), eine Leiste unter dem Kopf (kostet Höhe, zu flach für Belege), eine
eigene KI-Ansicht (dann navigiert man wieder vom Ergebnis weg).

## 4. Blicke

Ein **Blick** ist eine Ansicht mit allem, was man sonst selbst einstellen müsste, und einem Halbsatz, was man dort sieht:
„Karte & Zeit: die Wege nach Amerika, 1816–1900“.

### 4.1 Bedienung

- **Klick** öffnet ihn. Nie öffnet er sich von selbst.
- **Ein Schritt zurück** nimmt Ansicht, Filter und Einstellungen gemeinsam zurück.
- Setzt ein Blick den Filter, sagt es die Kopfleiste wie bei jeder Änderung (D51). Baum und Graph heben nur hervor.
- Orte und Personen in der Antwort sind Verweise, Jahre nicht.
- „Als Filter setzen“ bleibt als eigene Handlung.

### 4.2 Welcher Blick passt

| Die Antwort handelt von | Blick | Eingestellt wird |
|---|---|---|
| Orten, Umzügen, Auswanderung | Karte & Zeit | Zeitraum, Ausschnitt, Bögen, Bündelung, Ereignisart |
| dem Weg zwischen zweien | Graph, Modus Verbindung | beide Personen |
| Vor- oder Nachfahren einer Person | Graph | Person, Modus, Tiefe |
| Verteilung im ganzen Baum, Lücken, Zweigen | Baum | Einfärbung, Hervorhebung, Person in der Mitte |
| Veränderung über die Zeit | Verlauf | Jahrzehnt, Diagramm |
| Zahlen im Vergleich | Statistik | Karte der Statistik |
| höchstem oder niedrigstem Wert, einer Liste | Personen | Sortierung |
| Bildern und Urkunden | Medien | Reiter, Jahre |
| Widersprüchen | Prüfen | Bereich, Regel, Treffer |
| Schreibweisen | Konsolidieren | Bereich, Ort |

### 4.3 Wer entscheidet

**FamilyDeck schlägt vor, die KI ordnet.**

1. FamilyDeck leitet mögliche Blicke aus den Schritten ab, die es ohnehin gegangen ist: „wie verwandt“ ergibt den Graphen, eine Bedingung
   zu Ort oder Umzug die Karte, „zähle nach Jahrzehnt“ den Verlauf. Das geht ohne weitere Anfrage und auch beim Filtern.
2. Es wirft weg, was nichts zeigt: die Karte ohne Orte mit Lage, die Statistik unter der Mindestzahl, den Baum bei zu großen Dateien.
3. Die KI darf in ihrer Antwort aus diesem Register wählen, ordnen und den Halbsatz schreiben. Was nicht im Register steht, gilt nicht.
4. Zahlen im Halbsatz setzt FamilyDeck ein.

### 4.4 Technik

- `src/looks/`: ein Register wie `src/criteria/`, je Ansicht eine Datei: `fits`, `open`, `label`. Rein, mit Tests; ohne KI nutzbar, später
  auch für Entdeckungen (K6), Anmerkungen und Berichte.
- Schon im Store: Filter, Karte (`map`), Graph (`graphMode`, `focus`, `graphTarget`, `depth`), Färbung (`show`), Sortierung, Prüfen
  (`reviewArea`, `reviewRuleId`, `reviewHitId`), Konsolidieren (`consolidateTab`, `consolidatePlace`).
- Fehlt noch: Kartenausschnitt von außen, Jahrzehnt des Verlaufs (heute `useState` in `Trend.tsx`), Sprungziele in Verlauf und Statistik.
- `Step` (Zurück) merkt sich heute Filter und Ansicht; er muss auch die Einstellungen des Blicks behalten.

**So sind sie gebaut (T143, `src/looks/`, `src/components/Looks.tsx`):**

- Statt eines Registers je Ansicht leitet eine Funktion (`looksFor` in `model.ts`) aus den Schritten bis zu drei Blicke ab, höchstens einen
  je Ansicht. Sie gelten für „Fragen stellen“ und „Personen filtern“, ohne weitere Anfrage.
- Es gibt Blicke für Karte, Graph, Baum, Personen, Statistik und Verlauf. Medien, Prüfen, Konsolidieren, das Jahrzehnt des Verlaufs sowie
  Zeitraum und Bündelung der Karte fehlen noch.
- Der höchste oder niedrigste Wert öffnet den Baum, eingefärbt nach diesem Wert über alle Verglichenen (5 bis 200), nicht die Liste:
  So sieht man den Abstand zu den anderen.
- **Die längste Linie:** Fragt jemand nach der längsten Kette von Eltern zu Kindern oder wie weit eine Familie reicht, nimmt die KI einen
  eigenen Schritt (`line`, `longestLines` in `graph/model.ts`). Die Blicke sind dann der Weg vom letzten bis zum ersten im Graphen
  (senkrecht, lesbar groß), alle Personen der Linie markiert im Baum und als Liste. Wenige gleich lange Linien (zusammen bis 40
  Personen) gehören dazu, von mehr wird nur die Zahl genannt.
- Für mehrere Personen kommt der Baum vor der Karte; die Karte steht nur bei Fragen nach Orten vorn.
- Der Graph lässt den Filter stehen. Karte, Baum, Personen, Statistik und Verlauf setzen ihn; Karte und Baum holen alle Gezeigten ins Bild.
- Ein Blick räumt weg, was ein früherer hinterließ: Karte und Baum die gewählte Person, wenn es um mehrere geht, die Karte auch die Einfärbung.
- Strg+Z und Alt+Links nehmen einen Blick ganz zurück, auch abwechselnd: Was der eine Weg zurücknahm, steht im anderen nicht noch einmal.
- Bei 29 der 30 aufgezeichneten Fragen steht der festgelegte Blick an erster Stelle. Die Regeln entstanden mit Kenntnis dieser Fragen; bei
  neuen Fragen kann es schlechter sein. Der offene Fall: Urgroßeltern an einem Ort (Graph zuerst, Karte an dritter Stelle).

## 5. Werkzeuge je Ansicht

Höchstens vier Vorschläge je Ort, nur solche, die gerade gehen. Stufen wie in `ki.md` 5.2.

### Karte & Zeit

| Werkzeug | Beispiel | Stufe |
|---|---|---|
| **Zeigen in eigenen Worten** | „nur die Wege vor 1880, nach Land gebündelt“ | 0 |
| Auffälliges im Ausschnitt | ein Ort, der nach 1870 plötzlich wächst | 1 |
| Einen Bogen oder Ort erklären | wer, wann; mögliche Gründe als „Hintergrund“ | 2 |
| Rundgang: Blicke nacheinander | der Weg einer Linie in fünf Stationen, mit „Weiter“ | 2 |

### Baum

| Werkzeug | Beispiel | Stufe |
|---|---|---|
| **Zeigen in eigenen Worten** | „färbe nach Alter, hebe früh Verstorbene hervor“ | 0 |
| **Was fällt auf?** | Auswanderung nur in zwei Zweigen; ein Beruf über Generationen; frühes Ende der Forschung | 2 |
| Zweige vergleichen, Verbindung erzählen | „Wie hängen diese beiden Zweige zusammen?“ | 2 |

Auffälligkeiten errechnet FamilyDeck; die KI wählt aus und formuliert. Jede ist ein Blick.

### Prüfen

| Werkzeug | Ergebnis | Stufe |
|---|---|---|
| **Befund erklären** | mögliche Ursachen mit dem, was dafür und dagegen spricht, und was man nachsehen sollte | 2 |
| Womit anfangen? | Befunde mit wahrscheinlich gemeinsamer Ursache; die Gruppen bildet FamilyDeck über Person und Familie | 2 |

„Berichtigen …“ öffnet den `FixDialog` mit eingetragenem Wert. Dafür braucht er eine Vorbelegung; die Sicherheit steht dann auf „Vermutung“
statt wie sonst auf „Belegt“.

**So ist „Befund erklären“ gebaut (T145, `src/ai/finding.ts`, `src/readings.ts`, `src/components/AiFinding.tsx`):**

- „Erklären …“ am Befund öffnet in der KI-Spalte einen dritten Reiter „Befund“. Gesendet wird erst dort, nach Ziel und Wortlaut. Eine
  Antwort bleibt für die Sitzung erhalten, solange Daten und Befund gleich bleiben.
- **Werte rechnet FamilyDeck, nicht die KI:** `readings.ts` probiert je Datum die Lesarten, die ein Fehler entfernt liegen (Zahlendreher,
  ähnliche Ziffer, Jahrhundert), und behält nur, womit der Befund verschwindet und kein neuer entsteht. Die KI darf auf eine zeigen; einen
  eigenen Wert übernimmt FamilyDeck nicht. Auch jedes Alter, das mit einer Lesart entstünde, steht schon ausgerechnet dabei.
- Der Reiter folgt dem gewählten Treffer; eine laufende Anfrage wird dabei abgebrochen.
- Die KI liest die Person, die anderen am Befund und die nächsten Verwandten (höchstens 40). Sie nennt bis zu drei Ursachen mit Für und Wider
  und bis zu drei Dinge zum Nachsehen. Jeder Satz geht durch die Satzprüfung (`claims.ts`); was nicht in den Daten steht, wird genannt.
- Die Vermutung der KI wird bei der Berichtigung als Begründung gespeichert, nicht als Beleg.
- Nicht erklärt werden „Eigener Vorfahr“ und „Verknüpfung ohne Quelle“, ebenso noch nicht die Ortsbefunde, die nicht an einer Person hängen.
- Wer vielleicht lebt, bleibt ohne Freigabe weg. Geht es im Befund selbst um so jemanden, wird erst nach der Freigabe gefragt.
- Gemessen an 13 erfundenen Befunden mit bekannter Ursache (`src/testdata/findings.ts`): Sonnet nennt sie immer, 12-mal zuerst, mit 7 von 7
  richtigen Werten und ohne falschen Beleg; Haiku nennt sie immer, 11-mal zuerst, mit 6 von 7 Werten. Benutzt wird das Modell für Berichte.
- Abweichung von V4: kein Knopf „Namensgleiche vergleichen“ und keine Rückfrage (T141).

### Konsolidieren

| Werkzeug | Ergebnis | Stufe |
|---|---|---|
| **Offene Orte sichten** | je Ort einer der Kandidaten, die FamilyDeck kennt, mit Grund, oder „weiß nicht“ | 1, Einzelfälle 2 |
| Datumstext lesen | „am Tage Mariä Lichtmess 1743“ wird 2. Februar 1743 | 3 |
| Namensgruppen beurteilen | gleicher Name in anderer Schreibweise oder zwei Namen? | 1 |
| Dublette abwägen | was dafür und was dagegen spricht, ohne Empfehlung zum Zusammenführen | 2 |

Es gilt weiter: Vorschläge der KI sind höchstens „vermutet“, werden einzeln entschieden und kommen nie in den Stapel (`pruefen-konsolidieren.md` Abschnitt 6).
Ortsgruppen unter fünf Ereignissen verraten einzelne Personen und zählen deshalb als Stufe 2.

### Übrige

Person: altes Wort oder alter Beruf erklärt. Verlauf und Statistik: ein Knick erklärt, mit Hinweis auf dünne Zahlen. Die Übersicht bleibt
ohne KI (D16).

## 6. Reihenfolge

| Schritt | Umfang | Fertig, wenn |
|---|---|---|
| **V1 Spalte** | `AiWindow` wird Teil der rechten Leiste, Bezug als Schilder, Zusammenklappen | Antwort, Ansicht und Details sind zugleich zu sehen; Freigaben und Hinweise wie vorher |
| **V2 Blicke aus Regeln** | `src/looks/`, Karte, Graph, Baum, Personen, Verlauf; Zurück in einem Schritt | zu den 30 aufgezeichneten Fragen steht bei mindestens 26 der vorher festgelegte Blick an erster Stelle |
| **V3 KI ordnet, Weiterfragen** | Halbsatz und Reihenfolge von der KI, Orte als Verweise, T141 | mindestens so gut wie V2, sonst bleibt es bei den Regeln |
| **V4 Befund erklären** | Brille am Befund, `FixDialog` mit Vorbelegung | erfundene Befunde mit bekannter Ursache: die richtige ist unter den genannten, kein falscher Beleg |
| **V5 Zeigen in eigenen Worten** | Karte und Baum | 20 erfundene Wünsche, mindestens 17 richtig eingestellt |
| **V6 Offene Orte sichten** | Konsolidieren | nie ein Ort außerhalb der Kandidaten; „weiß nicht“ statt Raten bei gleichwertigen |
| **V7 Was fällt auf?** | Baum, dann Karte; Rundgang | höchstens zwei von zehn belanglos (wie K6) |

- **V1 und V2 zuerst**, weil alle Werkzeuge ihre Ergebnisse dort zeigen. Danach ist jedes Werkzeug eine Datei in `src/ai/tasks/`.
- **V4 ist das einzige Werkzeug, das jetzt gebaut wird** (D63); V5 bis V7 folgen später.
- **V4 vor V5**, weil beim Prüfen am ehesten Wissen fehlt; auf Karte und Baum kommt man auch mit den Tafeln ans Ziel.
- Nach jedem Werkzeug entscheiden, ob es im Alltag benutzt wird (K4).

## 7. Entschieden (D63)

1. Die Antwort steht oben in der rechten Leiste.
2. Ein Blick öffnet sich erst nach Klick.
3. Das erste Werkzeug ist „Befund erklären“ in Prüfen, die übrigen folgen danach.
