# Übersicht: Kompakt und Steckbrief

Stand 2026-12-11, vom Nutzer freigegeben (D16). Vorgabe für den Umbau der Übersicht in E4. Entwurf mit
erfundenen Daten: `.scratch/dashboard-ideen/e-beides.html` (nicht im Repo; Analyse und verworfene
Varianten in `index.html` daneben).

## 1. Grundsatz

Die Übersicht ist das Inhaltsverzeichnis von KinDeck mit Daten: **jede Ansicht ist mit genau einem Modul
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
| `basis` | worauf die Aussage beruht und was nicht mitgezählt ist (P6), als Fußzeile im Steckbrief und als Tooltip in Kompakt |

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
| `when` Wann | Statistik | Geburten je Jahrzehnt als Fläche, Sterbefälle als Linie | dasselbe, größer, mit Legende | Jahrzehnt → Lebenszeit im Jahrzehnt |
| `where` Wo | Karte & Zeit | Orte als Kreise, Wanderungen als Bögen (D12), darunter die Regionenfolge als Band | dasselbe, größer | Ort → Ort; Bogen → Wanderung; Band-Abschnitt → Region und Zeitraum |
| `who` Wer | Personen | Personen, Familien, Nachnamen in Schriftgröße nach Häufigkeit | Nachnamen und Berufe als Balken | Zahl → Personen bzw. Familien; Name → Nachname; Beruf → Beruf |
| `life` Wie sie lebten | Statistik | Lebensspanne und Kindersterblichkeit je 50 Jahre als Linien | dasselbe, größer | Punkt → Geburt im Abschnitt |
| `kin` Zusammenhang | Graph | Ahnenfächer der Ausgangsperson, 7 Generationen, bekannte Vorfahren gefüllt | dasselbe, größer | Feld → Vorfahr (Seitenleiste); Lücke → Graph an dieser Stelle; Mitte → Ausgangsperson |
| `check` Offen | Prüfen | Ring „mit Datum und Ort der Geburt“, drei häufigste Prüfpunkte | alle Prüfarten mit Anzahl, dazu der Einlesebericht | Prüfart → Prüfen, auf diese Art gefiltert |
| `cmp` Vergleich | Vergleich | drei Kennzahlen A gegen B | dasselbe mit Zeitraum | Seite → Gruppe A bzw. B |
| `media` Überliefert | Medien | Anzahl, „ohne Datei“, Reihe von Vorschaubildern | Anzahl je Reiter (Personen, Ereignisse, Quellen, ohne Datei), Vorschauen | Vorschau → Betrachter; Anzahl → Medien im Reiter |

Festlegungen zu einzelnen Modulen:

- **`kin` Ausgangsperson:** Der Nutzer benennt eine Person als Ausgangspunkt des Projekts, in der
  Seitenleiste („Als Ausgangspunkt“), im Rechtsklick-Menü einer Person und im Fächer selbst („Andere
  Person …“ öffnet die Suche). Die Wahl gehört zu den eigenen Daten des Projekts, an der Identität gespeichert, und
  übersteht den Re-Import. Vorgabe, solange keine benannt ist: die **jüngste Person** (spätestes
  Geburtsdatum); hat sie keine bekannten Eltern, die jüngste mit mindestens einem Elternteil. Der Fächer
  nennt immer, von wem er ausgeht, und kennzeichnet die Vorgabe („jüngste Person, nicht gewählt“).
  Dieselbe Ausgangsperson ist die Vorgabe des Graphen: Er öffnet mit ihren Vorfahren, solange keine
  andere Person gewählt ist (`docs/konzept.md` Abschnitt 6).
- **`cmp` ohne gespeicherten Vergleich:** die zwei Regionen mit den meisten Personen in der Auswahl.
  Gibt es nur eine Region, zeigt das Modul den Hinweis „Vergleich: Gruppe wählen“ und führt in den
  Vergleich.
- **`where` vor E5:** Kreise und Bögen nur für Orte mit Koordinaten aus der Datei. Ohne Koordinaten
  stehen die häufigsten Orte als Balken und das Regionenband; die Karte ist als geplant (E5) markiert.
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
| Kopf | Satz | {n} Menschen in {g} Generationen, {y0} bis {y1}. Wohnorte nacheinander: {path}. | Regionenfolge: häufigste Region je Generation, gleiche nacheinander zusammengefasst; zweiter Satz nur bei mindestens zwei Regionen |
| `when` | head | Die meisten Geburten in den {decade} | immer |
| `when` | say | {peak} Geburten auf dem Höhepunkt. Vor {year} kennt die Datei nur {few} Menschen. | zweiter Satz nur, wenn die ersten 10 % der Zeitspanne unter 3 % der Personen haben |
| `where` | head | Größte Wanderung: {from} → {to} | mindestens 5 Personen mit belegten Stationen in beiden Regionen; sonst „Häufigster Ort: {place}“ |
| `where` | say | {n} Personen zwischen {a} und {b}. Häufigster Ort: {place} mit {events} Ereignissen. | erster Satz nur mit Wanderung |
| `who` | head | Häufigster Name: {name} | immer (Nachname bei Geburt) |
| `who` | say | {share} % tragen ihn bei Geburt. Häufigster Beruf: {occ} ({n}). | zweiter Satz nur mit Berufsangaben |
| `life` | head | Lebensspanne {dir} von {a} auf {b} Jahre | erster und letzter 50-Jahres-Abschnitt mit mindestens 20 Personen; sonst „Lebensspanne Ø {v} Jahre“ |
| `life` | say | Kindersterblichkeit: {c0} % vor {year}, {c1} % danach. | Jahr = größter Sprung zwischen zwei Abschnitten; nur mit mindestens 20 Kindern je Seite |
| `kin` | head | {p} % der {g}. Generation bekannt | tiefste Generation mit mindestens 50 %; ohne Vorfahren: „Keine Vorfahren von {person} bekannt“ |
| `kin` | say | Ausgang: {person}. Die Lücken liegen auf der Seite {side}. | Seite (des Vaters, der Mutter) nur, wenn zwei Drittel der Lücken auf einer Seite liegen |
| `check` | head | {n} Punkte zu prüfen | bei 0: „Nichts offen“ |
| `check` | say | {k} davon kamen mit dem letzten Import. {q} % der Personen haben Datum und Ort der Geburt. | erster Satz ab E3, nur wenn {k} > 0 |
| `cmp` | head | {a}: Lebensspanne {x} Jahre, {b}: {y} Jahre | beide Gruppen mit mindestens 20 Personen; sonst Hinweis „Vergleich: Gruppe wählen“ |
| `cmp` | say | Zeitraum {from}–{to}. Kinder je Familie {k1} gegen {k2}, Heiratsalter {h1} gegen {h2}. | je Kennzahl nur mit genug Werten |
| `media` | head | {n} Bilder und Dokumente | ohne Medien: „Die Datei nennt keine Medien“ |
| `media` | say | {p} hängen an Personen, {e} an Ereignissen. {x} ohne Datei. | dritter Satz nur, wenn Medien ohne Datei |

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
| Überfahren | Tooltip nennt Ziel und Eingrenzung („öffnet Statistik · lebte 1850–1859“) |
| Kompakt: „Im Steckbrief weiterlesen“ | schaltet auf Steckbrief und springt zum Kapitel |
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
| T33 Ausgangsperson und Projektwerte | „Als Ausgangspunkt“ in Seitenleiste und Rechtsklick; der Graph öffnet mit ihr | Kern, Tauri, Seitenleiste, Graph |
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
- **Projektwerte:** Ausgangsperson und `overviewLayout` stehen als eine Zeile `kind = 'project'` in
  `usr_view` (JSON, Ausgangsperson als Identität). Kein neues Schema; die Art `dashboard` entfällt.
- **Auswahl erweitern**, wo die Tabelle in Abschnitt 3 eine Eingrenzung nennt, die es noch nicht gibt:
  `born` (Geburt im Zeitraum, für `life`), `move` (Wanderung von Region nach Region, für `where`), jede
  mit Chip. Prüfpunkte bekommen eine Art, „Prüfen“ einen Filter danach (für `check`).
- **Zurück:** Ein Schritt im Verlauf merkt Auswahl und Ansicht. Zurück stellt beides wieder her; ein
  Schritt ohne Ansichtswechsel verhält sich wie heute.
- **Übergang:** Bis T29 stehen die Karten „Die Datei“ und „Einlesen“ unverändert unter der neuen
  Übersicht. Ein Projekt, dessen Import keine Personen ergab, zeigt danach nur das Kapitel „Die Datei“.
- **Bilder:** eigene SVG wie bisher (`Charts.tsx`), keine Diagramm-Bibliothek; nur Rollen `var(--sx-…)`.
  Ein Bild bekommt Breite und Höhe vom Layout und zeichnet danach, statt zwei Fassungen zu pflegen.
