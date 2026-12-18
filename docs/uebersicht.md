# Übersicht: Kompakt und Steckbrief

Stand 2026-12-11, vom Nutzer freigegeben (D16, D17) und in E4 so gebaut; Abweichungen vom ersten Entwurf
sind eingearbeitet. Entwurf mit
erfundenen Daten: `.scratch/dashboard-ideen/e-beides.html` (nicht im Repo; Analyse und verworfene
Varianten in `index.html` daneben).

## 1. Grundsatz

Die Übersicht ist das Inhaltsverzeichnis von FamilyDeck mit Daten: **jede Ansicht ist mit genau einem Modul
vertreten**, das ihre wichtigste Aussage in Worten und einem eigenen Bild zeigt und in die Ansicht
hineinführt. Sie ist **fest gestaltet**: keine Kacheln zum Anordnen, Ein- oder Ausblenden, kein
„+ Karte“. Was wichtig ist, entscheidet der Entwurf, nicht der Nutzer.

Es gibt zwei Darstellungen desselben Inhalts, umschaltbar im Kopf der Übersicht:

| Darstellung | Zweck | Form |
|---|---|---|
| **Kompakt** | überblicken | ein Bildschirm ohne Scrollen (ab 1280 × 760), feste ungleiche Aufteilung, je Modul Überschrift und kleines Bild |
| **Steckbrief** | lesen | ein Bericht zum Scrollen: Kopf mit Einleitungssatz und Kennzahlen, dann ein Kapitel je Modul mit Überschrift, erklärendem Satz und großem Bild |

Beide rechnen auf der gemeinsamen Auswahl (P2) und folgen ihr. Die gewählte Darstellung wird **je Projekt
gemerkt** (`overviewLayout` in den eigenen Daten des Projekts, Vorgabe Kompakt; D17): Ein Projekt öffnet
so, wie es zuletzt gezeigt wurde. Das Demo-Projekt merkt sie nur, solange es offen ist.

## 2. Inhaltsmodell

Ein Modul wird einmal beschrieben und von beiden Darstellungen gezeichnet. Es gibt keine zweite
Übersicht, sondern zwei Layouts über derselben Liste.

| Feld | Inhalt |
|---|---|
| `id` | `who`, `when`, `where`, `kin`, `check`, `life`, `cmp`, `media` |
| `view` | die Ansicht, in die das Modul führt |
| `label`, `question` | Kurzname („Wann“) und Frage der Ansicht („Wann lebten sie?“) |
| `head` | Überschrift: Satzvorlage mit Werten (Abschnitt 4); in beiden Darstellungen |
| `say` | ein bis zwei erklärende Sätze; nur im Steckbrief |
| `small`, `large` | Bild für Kompakt und für den Steckbrief |
| `figures` | anklickbare Elemente des Bildes, jedes mit seiner Eingrenzung (Abschnitt 5) |
| `basis` | worauf die Aussage beruht und was nicht mitgezählt ist (P6), als Fußzeile im Steckbrief und als Tooltip in Kompakt; im Steckbrief steht nur der erste Satz (was gezählt ist), die übrigen (wie gezählt wird) klappen unter „Wie gezählt wird“ auf (D47) |

Im Code (`src/overview/model.ts`) trägt ein Modul `head`, `say`, `basis` und `pic` (die Daten seines Bildes);
`label`, `question` und `view` stehen in der Liste `MODULES`, das kleine und das große Bild zeichnet eine
Komponente je Modul (`figures/`), und die Elemente tragen ihr Ziel als `Target`.

Die Module rechnen als reine Funktionen auf dem Datensatz der Ansichten (`src/data.ts`, D15). Sie liefern
Werte, keine fertigen Texte; Texte entstehen erst beim Zeichnen über `t()`.

## 3. Die Module

Reihenfolge im Steckbrief wie in der Tabelle. Aufteilung in Kompakt (12 Spalten):

```
who  who  who  who  when when when when when when when when
where where where where where kin kin kin kin check check check
where where where where where life life life life cmp cmp cmp
media (ganze Breite, niedrig)
```

| Modul | Ansicht | Bild Kompakt | Bild Steckbrief | Elemente und ihre Eingrenzung |
|---|---|---|---|---|
| `when` Wann | Verlauf | Geburten je Jahrzehnt als Fläche, Sterbefälle als Linie | dasselbe, größer, mit Legende; darunter die Vollständigkeit der Erfassung (`docs/statistik.md`) | Jahrzehnt → Lebenszeit im Jahrzehnt |
| `where` Wo | Karte & Zeit | Orte als Kreise, Wanderungen als Bögen (D12), darunter die Regionenfolge als Band | dasselbe, größer | Ort → Details des Ortes in der Seitenleiste (von dort „Personen“, „Auf der Karte“); Bogen → Wanderung; Band-Abschnitt → Region und Zeitraum |
| `who` Wer | Personen | Personen, Familien, Nachnamen in Schriftgröße nach Häufigkeit | Nachnamen und Berufe als Balken | Zahl → Personen bzw. Familien; Name → Nachname; Beruf → Beruf |
| `life` Wie sie lebten | Statistik | Lebensspanne ab 5 Jahren je 50 Jahre als Linie; daneben das Sterbealter (0–4, 5–9, dann je zehn Jahre, 90+) als Balken, gestapelt nach Jahrhundert der Geburt (älter heller). Keine Kindersterblichkeit als Bild: Stammbäume erfassen früh gestorbene Kinder selten (in den Beispieldateien 2 bis 3 Kinder je Familie statt 5 bis 7) | dasselbe, größer, mit Legende der Jahrhunderte | Punkt → Geburt im Abschnitt; Balken → Personen dieses Sterbealters |
| `kin` Zusammenhang | Graph | Ahnenfächer der Bezugsperson, 7 Generationen, bekannte Vorfahren gefüllt | dasselbe, größer | Feld → Vorfahr (Seitenleiste); Lücke → Graph an dieser Stelle; Mitte → Bezugsperson |
| `check` Offen | Prüfen | immer drei Kennzahlen der Erfassung als große Zahl mit dünner Linie darunter: Geburt mit Datum und Ort, Verstorbene mit Sterbedatum, mindestens eine Quelle (Farbe der Linie nach Wert: ab 80 % gut, ab 50 % mittel); drei häufigste Prüfpunkte | alle Prüfarten mit Anzahl, dazu der Einlesebericht | Kennzahl → Personen, denen es fehlt; Prüfart → Prüfen, auf diese Art gefiltert, die Karte „Unplausibel“ rollt ins Bild und leuchtet kurz auf; der Tooltip sagt „Klick für mehr Details“ und was die Regel sucht |
| `cmp` Vergleich | Vergleich | Namen beider Seiten, drei Kennzahlen A gegen B und die Personen je Seite als Zahl und geteilter Balken; unterscheiden sich die Gruppen nur in der Region einer Ebene, heißen sie nur nach der Region, die Ebene steht einmal in der Mitte | dasselbe, größer | Seite → Gruppe A bzw. B |
| `media` Überliefert | Medien | Anzahl, „ohne Datei“, Reihe von Vorschaubildern | Anzahl je Reiter (Personen, Ereignisse, Quellen, ohne Datei), Vorschauen | Vorschau → Betrachter; Anzahl → Medien im Reiter |

Festlegungen zu einzelnen Modulen:

- **`kin` Bezugsperson:** Der Nutzer benennt eine Person als Bezugsperson, in der
  Seitenleiste („Als Bezugsperson“), im Rechtsklick-Menü einer Person und im Fächer selbst (der Name
  steht mittig unter dem Fächer, der Stift dahinter öffnet die Suche; über dem Fächer rechts steht „Folgt der
  Bezugsperson, nicht der Auswahl“, ebenfalls mit Klick zur Suche). Zeichen der Bezugsperson ist überall
  das Fähnchen. Die Wahl gehört zu den eigenen Daten des Projekts, an der Identität gespeichert, und
  übersteht den Re-Import. Vorgabe, solange keine benannt ist: der **Mittelpunkt des Stammbaums**.
  Wer von sich aus forscht, erfasst die Ahnen beider Eltern breit; Kinder und Enkel haben auf der Seite
  des eingeheirateten Partners kaum Ahnen, die Eltern auf jeder Seite nur etwa halb so viele. Gemessen
  wird daher die kleinere der beiden Seiten (Ahnen über den Vater, Ahnen über die Mutter), bei Gleichstand
  unter Geschwistern zählen die erfassten Nachkommen. Hat keine Person auf beiden Seiten mindestens drei
  Ahnen, gilt die jüngste Person mit mindestens einem Elternteil. Der Fächer nennt immer, von wem er
  ausgeht, und kennzeichnet die Vorgabe („Mittelpunkt des Stammbaums, nicht gewählt“).
  Dieselbe Bezugsperson ist die Vorgabe des Graphen: Er öffnet mit ihren Vorfahren, solange keine
  andere Person gewählt ist (`docs/konzept.md` Abschnitt 6).
- **`cmp`:** Ist die Auswahl eingegrenzt und im Vergleich eine andere Gruppe B gewählt, zeigt das Modul
  diesen Vergleich (Auswahl gegen B). Sonst die zwei Regionen mit den meisten Personen in der Auswahl.
  Gibt es nur eine Region, oder ist die Auswahl selbst schon eine Region, zeigt es den Hinweis
  „Vergleich: Gruppe wählen“ und führt in den Vergleich.
- **`where`:** die Karte der Ansicht „Karte & Zeit“ im Kleinen (`src/map/Mini.tsx`: eigene Umrisse,
  Kreise je Ort, Bögen der Wanderungen, eingepasst auf die gefilterten Personen, ohne Verschieben; ein
  Klick öffnet die Karte), sobald Orte Koordinaten haben (Demo-Projekt, echte Projekte über das
  mitgelieferte Ortsverzeichnis). Kacheln lädt die kleine Karte nie. Ohne Koordinaten stehen die häufigsten Orte als Balken und das
  Regionenband, und ein Klick auf Ort, Wanderung oder Band-Abschnitt führt zu den Personen. Der
  Ausschnitt der Zeichnung richtet sich nach den Orten mit den meisten Ereignissen; ein weit entfernter
  Ort liegt gestrichelt am Rand.
- **`who` Familien:** Die Zahl der Familien ist kein Einstieg, solange es keine Familienliste gibt.
- **`kin`:** Der Fächer folgt nicht der Auswahl, er gehört zur Bezugsperson.
- **`check`:** Prüfarten sind Tod vor der Geburt, vor der Mutter geboren, Alter der Mutter bei der Geburt
  (unter 15, über 46), älter als 100 Jahre und weitere; alle mit einem Satz, was sie suchen, in
  `REVIEW_HELP` (`src/review.ts`). Gezählt werden die Punkte der Auswahl. „Prüfen“ lässt sich nach
  Prüfart filtern.
- **`media` ohne Medien:** ein flaches Modul „Die Datei nennt keine Medien“, nicht ausgeblendet.
- **Datei und Einlesebericht** (heute Karten „Die Datei“ und „Einlesen“ in `Overview.tsx`): im Kopf des
  Steckbriefs („eingelesen am …, aus …“, Klick öffnet den Bericht) und als letztes Kapitel „Die Datei“;
  in Kompakt als Zeile im Modul `check`, sobald der Bericht Probleme nennt.
- **Demo-Projekt:** dieselben Module. Anmerkungen (✎) und Forschungsstand erscheinen im echten Projekt
  bis E3 als geplant, wie heute.

## 4. Texte aus Satzvorlagen

Texte entstehen aus festen Vorlagen, nicht aus einer KI und nicht aus einer Suche nach Auffälligkeiten.
Jede Vorlage ist ein ganzer Satz mit Platzhaltern, steht als Schlüssel in `t()` und hat eine deutsche und
eine englische Fassung (D4).

**Regeln für Vorlagen:**

1. **Bedingung und Ersatz:** Jede Vorlage hat eine Bedingung. Trifft sie nicht zu, gilt ein Ersatzsatz
   oder der Satz entfällt; nie ein halber Satz.
2. **Mindestzahl:** Eine Aussage über einen Abschnitt braucht mindestens 20 Personen darin, eine
   Wanderung mindestens 5. Darunter kein Satz, der fest klingt (P6).
3. **Namen stehen frei:** Orts-, Regions- und Personennamen nur nach Doppelpunkt, Pfeil oder als Subjekt,
   nie hinter einer Präposition mit Artikel („ins Ruhrgebiet“, „in der Pfalz“). So passt jede Vorlage zu
   jedem Namen.
4. **Mehrzahl** über `plural()`, Zahlen und Daten über das Gebietsschema; nie aus Bruchstücken
   zusammengesetzt.
5. **Richtung als Wort aus einer festen Liste:** „stieg“, „fiel“, „blieb gleich“ (Schwelle 5 %), keine
   Steigerungen wie „dramatisch“.
6. Werte im Satz sind anklickbar wie die Zahlen im Bild und grenzen gleich ein.

**Vorlagen** (deutsch; `{…}` sind Werte):

| Modul | Teil | Vorlage | Bedingung, sonst |
|---|---|---|---|
| Kopf | Satz | {n} Personen in {g} Generationen, {y0} bis heute. Wohnorte nacheinander: {path}. | „bis {y1}“, wenn niemand mehr lebt; ohne Geburtsjahr „{n} Personen, keine mit Geburtsjahr.“ Regionenfolge: häufigste Region je Generation (30 Jahre, mindestens 20 Personen), gleiche nacheinander zusammengefasst, eine einzelne Generation zwischen zwei gleichen Regionen zählt nicht; zweiter Satz nur bei mindestens zwei Regionen |
| `when` | head | Die meisten Geburten in den {decade}ern | sonst „Keine Geburt mit Jahr“ |
| `when` | say | {peak} Geburten auf dem Höhepunkt. Vor {year} kennt die Datei nur {few} Personen. | zweiter Satz nur, wenn die ersten 10 % der Zeitspanne unter 3 % der Personen haben und die Spanne mindestens 100 Jahre misst |
| `where` | head | Auswanderung: {n} Personen nach {state} · Zuzug aus dem heutigen {state}: {n} · Weiter Umzug: {from} → {to} · Häufigster Umzug: {from} → {to} | die prägnanteste der vier Arten nach Personen mal Kilometer (`docs/raeume.md` Abschnitt 6a); Reiter über der kleinen Karte wählen die Art, die sie zeigt: einen Weg von Mitte zu Mitte, bei der Auswanderung die Herkunft der Ausgewanderten; sonst „Häufigster Ort: {place}“; ohne Orte „Die Datei nennt keine Orte“ |
| `where` | say | Jahre und Entfernung der Art der Überschrift, dann je ein Satz zu den anderen Arten mit einem Verweis auf der Zahl der Personen, dann die zwei bemerkenswertesten Linien („Linie N: …“): bis drei Abschnitte ganz, längere als „erster → n weitere → letzter“, Auswanderer als eine Zahl mit dem häufigsten Ziel; der ganze Weg im Tooltip des Namens (D47) | je ein Satz, wo es ihn gibt; ohne Umzug „{events} Ereignisse nennen ihn.“ |
| `who` | head | Häufigster Name: {name} | Nachname bei Geburt; sonst „Die Datei nennt keine Nachnamen“ |
| `who` | say | {share} % tragen ihn bei Geburt. Häufigster Beruf: {occ} ({n}). | zweiter Satz nur mit Berufsangaben |
| `life` | head | Lebensspanne ab 5 Jahren stieg von {a} auf {b} Jahre (geboren {from}–{to}) | „stieg“, „fiel“ oder „blieb gleich: {a} Jahre“ (Schwelle 5 %); der Satz nennt, was er misst und welche Geburtsjahre er umfasst: erster gegen letzten 50-Jahres-Abschnitt mit mindestens 20 Personen; Abschnitte, deren Menschen noch leben können (jünger als 100 Jahre), zählen nicht. Sonst „Lebensspanne Ø {v} Jahre“ ab 20 Personen insgesamt, sonst „Zu wenige Daten für eine Lebensspanne“ |
| `life` | say | Kindersterblichkeit: {c0} % vor {year}, {c1} % danach. | Jahr = größter Sprung zwischen zwei vollständig wirkenden Abschnitten: mindestens 20 Personen mit bekanntem Verbleib und mindestens 10 Familien (nach dem ersten bekannten Kind), die vor 1900 im Schnitt mindestens 4 Kinder haben; nur bei mindestens 5 Punkten Unterschied |
| `kin` | head | {p} % der {g}. Generation bekannt | tiefste Generation mit mindestens 50 %; ohne Vorfahren: „Keine Vorfahren bekannt: {person}“ |
| `kin` | say | Ausgang: {person}. Die Lücken liegen auf der Seite des Vaters. | ohne benannte Bezugsperson „Ausgang: {person}, Mittelpunkt des Stammbaums; gewählt ist keine.“ Seite (des Vaters, der Mutter) nur bei mindestens drei Lücken, von denen zwei Drittel auf einer Seite liegen; Lücke = unbekannter Elternteil einer bekannten Person |
| `check` | head | {n} Punkte zu prüfen | bei 0: „Nichts offen“ |
| `check` | say | {q} % der Personen haben Datum und Ort der Geburt. Beim Einlesen: {n} Probleme. | zweiter Satz nur, wenn der Einlesebericht Probleme nennt; „{k} davon kamen mit dem letzten Import“ folgt mit E3 |
| `cmp` | head | {a}: Lebensspanne {d} Jahre länger | nennt nur den Unterschied, die Zahlen stehen im Bild; unter 2 Jahren „{a} und {b}: Lebensspanne fast gleich“; beide Gruppen mit mindestens 20 Personen und bekannter Lebensspanne, sonst „Vergleich: Gruppe wählen“ |
| `cmp` | say | Verglichen nach {by}, geboren {from}–{to}. {a}: mehr Kinder je Familie (…). {a}: Heirat {d} Jahre später (…). | ein Satz je Kennzahl nur, wenn sie sich unterscheidet (Kinder um mehr als 15 %, Heiratsalter um 2 Jahre); sonst „Kinder je Familie und Heiratsalter fast gleich“; Kennzahlen der Familien nur mit mindestens 5 Familien je Gruppe |
| `media` | head | {n} Bilder und Dokumente | bei einem: „Ein Bild oder Dokument“; ohne Medien: „Die Datei nennt keine Medien“, in einer Auswahl ohne: „Keine Medien in dieser Auswahl“ |
| `media` | say | An Personen: {p}, an Ereignissen: {e}. Ohne Datei: {x}. | zweiter Satz nur, wenn Medien ohne Datei |

Die Vorlagen stehen als englische Schlüssel in den Modulen (`src/overview/modules/`) und deutsch in
`src/i18n.de.ts`; die Tabelle zeigt die deutsche Fassung. Zahlen mit Hauptwort („{n} Personen“) setzt
`plural()` zusammen, damit Einzahl und Mehrzahl stimmen.

Neue Vorlagen kommen nur mit Bedingung, Ersatz und beiden Sprachen dazu. Freie Befunde („38 Personen
zogen …“ als eigene Liste) sind ausdrücklich nicht Teil der Übersicht; sie wären eine eigene Funktion.

## 5. Bedienung

| Geste in der Übersicht | Wirkung |
|---|---|
| Klick auf den Kopf eines Moduls oder seinen Verweis („Statistik →“) | öffnet die Ansicht mit der Auswahl, wie sie ist |
| Klick auf ein Element (Jahrzehnt, Ort, Name, Lücke im Fächer) | **Absprung:** grenzt die Auswahl ein und öffnet die zuständige Ansicht |
| Umschalt+Klick | grenzt ein und zeigt die Personen (wie P3) |
| Rechtsklick | Menü wie P3, dazu „Nur eingrenzen“, das auf der Übersicht bleibt |
| Zurück (Strg+Z, Knopf) | nimmt Absprung und Eingrenzung in einem Schritt zurück und kehrt zur Übersicht zurück |
| Überfahren | Tooltip nach einem Muster (D47): erst was das Element ist („was · wann · wie viele“), in eigener Zeile einmal, was der Klick tut („Klick für mehr Details in Statistik“); nennt das Element sich selbst, entfällt die Eingrenzung, damit nichts doppelt steht (`tip`, `tipWith` in `src/select.ts`) |
| Kompakt: „Im Steckbrief weiterlesen“ (Symbol im Kopf des Moduls, beim Überfahren sichtbar) | schaltet auf Steckbrief und springt zum Kapitel |
| Steckbrief: Inhaltszeile | springt zum Kapitel; „Als Bericht exportieren“ als geplant (E6) |

Ein Klick in den übrigen Ansichten bleibt bei P3 (grenzt ein, die Ansicht bleibt).

## 6. Was entfällt

- Kacheln anordnen, ein- und ausblenden, groß öffnen; „+ Karte“ und „Karte hinzufügen“.
- Die Dashboard-Anordnung in `usr_view`.
- Die Kennzahlreihe aus sechs gleich großen Zahlen; ihre Werte stehen in `who`, im Kopf des Steckbriefs
  und in den Modulen.

## 7. Fertig, wenn

- Beide Darstellungen zeigen alle acht Module mit echten Daten beider Beispieldateien und im Demo-Projekt.
- Kompakt passt ohne Scrollen auf 1280 × 760.
- Jede Vorlage hat Bedingung und Ersatz; mit einer erfundenen Datei mit wenigen Personen entsteht kein
  Satz, der eine Mindestzahl unterschreitet.
- Jedes Element führt per Klick in die zuständige Ansicht mit der richtigen Eingrenzung, Zurück kehrt in
  einem Schritt zurück.
- Mit einer Auswahl ändern sich Bilder und Sätze; der Kopf des Steckbriefs nennt die Auswahl.

## 8. Umsetzung in Schritten

Sieben Schritte (E4 in `ROADMAP.md`, Einzelheiten je Schritt in `TODO.md`). Nach jedem läuft die App und
zeigt mehr als vorher; kein Schritt hinterlässt eine halbe Übersicht ohne Kennzeichnung.

| Schritt | Danach sichtbar | Fasst an |
|---|---|---|
| T32 Testlauf | `npm test` rechnet auf einem erfundenen Kleindatensatz | Werkzeug, `src/testdata/` |
| T33 Bezugsperson und Projektwerte | „Als Bezugsperson“ in Seitenleiste und Rechtsklick; der Graph öffnet mit ihr | Kern, Tauri, Seitenleiste, Graph |
| T30 Absprung und Zurück | die Elemente der heutigen Übersicht springen in ihre Ansicht, Zurück kehrt in einem Schritt zurück | `select.ts`, `store.ts` |
| T26 Gerüst mit `when` und `who` | Kompakt und Steckbrief mit Umschalter; zwei Module fertig, sechs als geplant markiert | `src/overview/`, ersetzt `Dash.tsx` |
| T27 `life`, `cmp`, `check` | drei weitere Module; Prüfen lässt sich nach Prüfart filtern | Module, `Review.tsx` |
| T28 `kin`, `where`, `media` | alle acht Module; Ahnenfächer, Regionenband, Vorschaureihe | Module, eigene Bilder |
| T29 Steckbrief fertig, Altes entfernt | Kopf mit Einleitungssatz, Inhaltszeile, Kapitel „Die Datei“; Abnahme nach Abschnitt 7 | Steckbrief, `Overview.tsx`, Doku |

Die Reihenfolge hat Gründe: Der Absprung (T30) kommt vor den Modulen, damit jedes Modul seine Elemente
gleich richtig verdrahtet. Die Module kommen in der Folge ihres Aufwands: erst die, deren Zahlen und
Diagramme es schon gibt (`when`, `who`, dann `life`, `cmp`, `check`), zuletzt die mit neuen Bildern.

**Festlegungen für den Bau:**

- **Ort:** `src/overview/`: `model.ts` (Typen, Mindestzahlen, Liste der Module), je Modul eine Datei
  `modules/<id>.ts` (rechnet) und `figures/<Id>.tsx` (zeichnet klein und groß), `Compact.tsx`,
  `Profile.tsx`. `src/views/Overview.tsx` wird der Rahmen mit Kopf und Umschalter.
- **Modul als Funktion:** `(data, selected, project) → Inhalt`, ohne Griff in den Zustand der App und
  ohne `t()`. Nur so lässt es sich mit dem Kleindatensatz prüfen.
- **Satz als Wert:** Ein Satz ist `{ key, values }` oder `null` (entfällt). `key` ist die englische
  Vorlage für `t()`, ein Wert kann seine Eingrenzung tragen (Regel 6). Die Bedingung steht in der
  Modulfunktion direkt neben dem Satz; der Test prüft Schlüssel und Werte, nicht übersetzten Text.
- **Mindestzahlen** (20 je Abschnitt, 5 je Wanderung) als benannte Konstanten in `model.ts`, nirgends
  als Zahl im Modul.
- **Projektwerte:** Bezugsperson und `overviewLayout` stehen als eine Zeile `kind = 'project'` in
  `usr_view` (JSON, Bezugsperson als Identität). Kein neues Schema; die Art `dashboard` entfällt.
- **Auswahl erweitern**, wo die Tabelle in Abschnitt 3 eine Eingrenzung nennt, die es noch nicht gibt:
  `born` (Geburt im Zeitraum, für `life`), `move` (Wanderung von Region nach Region, für `where`), jede
  mit Chip. Prüfpunkte bekommen eine Art, „Prüfen“ einen Filter danach (für `check`).
- **Zurück:** Ein Schritt im Verlauf merkt Auswahl und Ansicht. Zurück stellt beides wieder her; ein
  Schritt ohne Ansichtswechsel verhält sich wie heute.
- **Die Datei:** Die Karten „Die Datei“, „Medien“ und „Einlesen“ (`src/views/FileCards.tsx`) sind das letzte
  Kapitel des Steckbriefs. Ein Projekt, dessen Import keine Personen ergab, zeigt nur sie.
- **Schmale Fenster:** Kompakt ist für die Deck-Breite bei 1280 × 760 gebaut; ist ein Modul schmaler als
  190 px (Details offen), bleibt im Kopf nur der Pfeil in die Ansicht stehen.
- **Ansehen ohne App:** `npx vite` und `http://localhost:1450/?demo` öffnen das Demo-Projekt im Browser;
  `&state={…}` setzt Teile des Zustands (`{"overviewLayout":"profile"}`).
- **Bilder:** eigene SVG wie bisher (`Charts.tsx`), keine Diagramm-Bibliothek; nur Rollen `var(--sx-…)`.
  Ein Bild bekommt Breite und Höhe vom Layout und zeichnet danach, statt zwei Fassungen zu pflegen.
