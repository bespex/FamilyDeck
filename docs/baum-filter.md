# Zeigen und Filtern in der Baum-Leinwand

Nachtrag 2026-12-12: Die Bedingungen von „Eingrenzen“ stehen nicht mehr in der Tafel, sondern in der Kopfleiste
jeder Ansicht (`docs/abschnitte.md` Abschnitt 5); die Tafel färbt ein und fügt über den Trichter Bedingungen hinzu.

Stand: 2026-12-12 (D28). Vorgabe für die Etappe E8; Grundlage ist die Sammlung in
`docs/baum-leinwand.md` Abschnitt 7 und die Idee I11.

**Gebaut:** das Register (`src/criteria/`, 58 Kriterien), die Erweiterung der gemeinsamen Auswahl
(`Sel.crit`), die Tafel „Zeigen“ mit Suche, Stöbern, Vorschau beim Überfahren, Legende und Schieber
(`src/canvas/Panel.tsx`, `src/canvas/show.ts`), Marken im Renderer, das Rechtsklick-Menü an der Person, von
Treffer zu Treffer (`N`, Umschalt+`N`), Treffer je Stammbaum in der Leiste unten. Dazu:

- **Linien als Darstellung:** Kriterien mit `lines` (Vorfahren, Nachkommen, Weg zwischen zwei) ziehen die
  Linien zwischen den Betroffenen in der Akzentfarbe, alle anderen treten zurück (`TreeRenderer.trace`).
  Dieselbe Technik hebt die Verwandten der gewählten Person hervor, bis zu einer wählbaren Tiefe
  (`treeKin`: aus, 1, 2, 3, 4, 6 Schritte, alle verbundenen; ein Schritt führt in die eigenen Familien:
  Eltern, Geschwister, Partner, Kinder).
- **Zwei Personen:** „Weg zwischen“ und „Gemeinsame Vorfahren von“ fragt man im Rechtsklick-Menü der
  zweiten Person; die gewählte ist die erste (`Show.ref2`, `CritCond.ref2`).
- **Verwandtschaftsschritte** zu einer Person als Zahl: Der Schieber grenzt auf „bis Grad n“ ein.
- **Stammbaum und Generation** als Kriterien; die Namen der Stammbäume rechnet `src/tree/parts.ts`.
- **Struktur:** verbindet zwei Stammbäume, Vorfahr auf mehr als einem Weg, mit Verwandten verheiratet,
  Teile ohne Verbindung. Bei „mehrfach im Baum“ und „verbindet zwei Stammbäume“ zieht der Baum einen
  gestrichelten Bogen zwischen den Plätzen jeder Person, sonst nur für die gewählte.
- **Schieber:** Abspielen lässt ein Fenster durch die Werte laufen; „mit n ohne Angabe“ nimmt die mit,
  denen die Zahl fehlt (`CritCond.blank`).

**Zwei Tafeln (D53, `docs/leinwand-leisten.md`):** Filtern und Einfärben haben je eine eigene Tafel,
mit denselben Eigenschaften nach Fragen. Links **„Filtern“**: oben, was gilt (die Bedingungen wie in der
Kopfleiste, „Gefiltert: n von m“), darunter „Eingrenzen nach“. Ein Klick auf eine Eigenschaft öffnet ihre
Werte (alle Werte mit Anzahl, bei Zahlen der Schieber), ein Ja/Nein grenzt sofort ein; der Zeiger auf
einem Wert zeigt vorab, wer bleibt. Rechts **„Einfärben“**: oben „Eingefärbt nach“ mit Legende, Schieber
und einem Trichter je Wert („nur diese“), darunter „Einfärben nach“; erst ein Klick färbt (D55: unter
dem Zeiger färbte die Leinwand ohne Legende um, das verwirrte). Im Text dieses Dokuments heißen die beiden Plätze „Eingrenzen“ und „Zeigen“. Jede Zeile ist
einzeilig; unter dem Zeiger ändert nichts seine Größe. `K` blendet die Filter-Tafel aus und ein, `E` die
Färbe-Tafel, `B` alle Bedienelemente der Leinwand (zurück mit `B`, Esc oder dem Auge oben links). Welche
Eigenschaften jede Tafel auf Karte und Baum anbietet und in welcher Farbskala sie färben, steht in
`docs/leinwand-kriterien.md` (D54).

**Offen:** die Verwandtschaftsbezeichnung am Weg zwischen zwei Personen (Sache der Sprache, D4), eine
Zeitleiste „lebte in diesen Jahren“ (heute: Geburtsjahr oder Sterbejahr abspielen), weitere Regeln aus
„Prüfen“, alles, was der Kern erst liefern muss. In den Tabellen von Abschnitt 2 steht die Sammlung;
was es als Kriterium gibt, steht im Register.

## 1. Grundgedanke

Ein **Kriterium** ist ein Feld mit einem Wert je Person, einmal je Projekt gerechnet: eine Kategorie
(Nachname), eine Zahl (erreichtes Alter), ein Ja/Nein (ausgewandert) oder ein Bezug (Vorfahr von X).
Jedes Kriterium kann dasselbe:

| Wirkung | Was passiert | Bleibt es? |
|---|---|---|
| Hervorheben | alle anderen grauen aus | ja, Teil der gemeinsamen Auswahl (P2) |
| Färben | Personen tragen die Farbe ihres Werts, Legende mit Anzahl | ein Blick: immer nur ein Kriterium |
| Hingehen | Ausschnitt auf die Treffer, von Treffer zu Treffer | einmalige Bewegung |
| Linien zeigen | Beziehungen einblenden, die der Baum nicht zieht (I11) | solange das Kriterium gilt |

Trennung wie bei den Stammbäumen (D27): **Hervorheben ist Arbeit** (bleibt, lässt sich speichern, gilt in
allen Ansichten), **Färben ist ein Blick** (gehört zur Ansicht, übersteuert nichts dauerhaft).

## 2. Die Kriterien, nach der Frage geordnet, die sie beantworten

„Jetzt“ heißt: Die Daten liegen in der Oberfläche schon vor. „Kern“ heißt: Der Import muss mehr liefern.

### A. Wer? (Merkmale)

| Kriterium | Art | Daten |
|---|---|---|
| Nachname, auch ähnliche Schreibweisen zusammen | Kategorie | jetzt (Ähnlichkeit neu) |
| Vorname, Leitnamen (Vorname, der sich in der Linie vererbt) | Kategorie | jetzt *(neu)* |
| Geschlecht | Kategorie | jetzt |
| Region und Ort: Geburt, Tod, irgendeine Station | Kategorie | jetzt |
| Beruf | Kategorie | jetzt |
| Tags, Forschungsstand | Kategorie | jetzt (eigene Daten ab E3) |
| Stammbaum (Teilbaum der Leinwand) | Kategorie | jetzt *(neu, aus D27)* |
| lebend | Ja/Nein | jetzt |

### B. Wann und wie viel? (Wertebereiche, mit Schieber)

| Kriterium | Daten |
|---|---|
| lebte in den Jahren … (Zeitleiste der App) | jetzt |
| Geburtsjahr, Sterbejahr | jetzt |
| erreichtes Alter | jetzt |
| Generation (Zeile im Baum, Abstand zur Bezugsperson) | jetzt |
| Zahl der Kinder, der Ehen, der Geschwister | jetzt |
| Heiratsalter, Alter bei erstem und letztem Kind, Altersabstand der Partner | jetzt (Heiratsjahr je Familie) |
| Zahl der Belege, Zahl der Medien | jetzt |
| Zahl erfasster Vorfahren und Nachkommen | jetzt |
| Entfernung Geburtsort–Sterbeort | Koordinaten (Orte Stufe 3) |
| Alter beim Tod von Vater oder Mutter (früh verwaist) | jetzt *(neu)* |

### C. Wie verwandt? (Bezug zu einer oder zwei Personen)

| Kriterium | Daten |
|---|---|
| Vorfahren, Nachkommen, beides | jetzt (Vorfahren und Nachkommen gibt es schon) |
| direkte Linie der Bezugsperson | jetzt *(neu)* |
| Blutsverwandte, Verwandtschaft bis Grad n | jetzt |
| Vaterlinie (Namenslinie), Mutterlinie | jetzt |
| Vaterseite und Mutterseite als zwei Farben | jetzt |
| Pfad zwischen zwei Personen, mit Verwandtschaftsbezeichnung (D4) | jetzt |
| gemeinsame Vorfahren zweier Personen | jetzt |
| angeheiratet (kein Blutsverwandter der Bezugsperson) | jetzt *(neu)* |

### D. Was ist besonders? (Lebenslagen)

| Kriterium | Daten |
|---|---|
| ausgewandert (wohin), sesshaft (alle Stationen in einem Ort) *(neu)* | jetzt |
| als Kind gestorben, kinderlos, Linie endet (keine erfassten Nachkommen) *(neu)* | jetzt |
| wieder verheiratet, Halbgeschwister | jetzt |
| Mutter kurz nach einer Geburt gestorben | jetzt |
| Geburt vor der Heirat der Eltern | jetzt |
| Mehrlinge | jetzt, wo Geburtstage genau sind |
| angenommen, Pflegekind, Geburt ohne Vater | Kern |

### E. Was fehlt? (Datenlage)

| Kriterium | Daten |
|---|---|
| fehlt: Geburtsdatum, Geburtsort, Sterbedatum, Sterbeort, Heirat, Vater, Mutter | jetzt |
| ohne Beleg, ohne Medien, mit Bild *(neu)* | jetzt |
| Güte des Datums: genau, um, vor, nach | jetzt |
| Enden der Forschung: Vorfahren der Bezugsperson ohne Eltern | jetzt |
| neu oder geändert seit dem letzten Import *(neu)* | Kern (Re-Import) |

### F. Was stimmt nicht? (führt nach „Prüfen“)

Tod vor Geburt, Eltern bei der Geburt zu jung oder zu alt, Geburt nach dem Tod der Mutter oder lange nach
dem des Vaters, Heirat als Kind oder nach dem Tod, Person als eigener Vorfahr, zwei Elternpaare, Verdacht
auf doppelte Person. Die Regeln gehören der Ansicht „Prüfen“; die Leinwand zeigt nur, wo sie zutreffen.

### G. Wie ist der Baum gebaut? (Struktur und Linien)

| Kriterium | Wirkung |
|---|---|
| mehrfach im Baum (gibt es) | hervorheben |
| Rauten: mehrfach Vorfahr, Paare mit gemeinsamen Vorfahren | hervorheben, Linien zeigen |
| Brücken: Personen, die zwei Stammbäume verbinden | hervorheben (aus D27 fast geschenkt) |
| Inseln: unverbundene Teile | färben |
| Ehe über Generationen | hervorheben |
| Beziehungslinien (I11): beide Plätze einer Person, Adoption und Stiefeltern, Ehen unter Verwandten | Linien zeigen |

## 3. Bedienung

**Eine Tafel „Zeigen“** links, wo früher die Legende schwebte. Sie ersetzt Legende und Farbauswahl der
Leiste.

1. **Suchen statt blättern.** Oben ein Feld: „ausgew“ findet „ausgewandert“, „alter“ findet „erreichtes
   Alter“, „Heiratsalter“, „Alter beim ersten Kind“. Darunter, zugeklappt, die sieben Fragen A–G zum
   Stöbern. Rund 70 Kriterien passen in kein Menü; ein Suchfeld mit Gruppen schon.
2. **Vorschau beim Überfahren.** Steht der Zeiger auf einem Wert der Legende, zeigt der Baum es sofort,
   nur solange der Zeiger dort ist (wie bei den Titeln der Stammbäume). Ein Kriterium färbt erst mit dem
   Klick (D55): Die Vorschau unter dem Zeiger kam ohne ihre Legende und verwirrte.
3. **Zwei Plätze** in der Tafel (Abschnitt 3b): „Eingrenzen“ mit Zeilen (Zeichen der Art, Text, Zahl der
   Treffer, „nicht“, entfernen; verbunden mit „und“, P2) und „Zeigen“ mit genau einem Kriterium.
4. **„Zeigen“ trägt die Legende:** Werte mit Farbe und Anzahl, jeder anklickbar (grenzt ein). Ein Klick
   auf ein Kriterium in der Liste zeigt es, Umschalt+Klick grenzt darauf ein.
5. **Schieber** für Wertebereiche: zwei Griffe, dahinter die Verteilung als kleine Balken, „ohne Angabe“
   als eigener Schalter; der Baum folgt, während man zieht.
6. **Vom Baum aus.** Rechtsklick auf eine Person: Vorfahren, Nachkommen, Verwandte bis Grad …, „Pfad von
   hier zu …“ (dann zweite Person anklicken), und „wie diese Person“: gleicher Name, Ort, Beruf,
   Stammbaum. Klick auf den Titel eines Stammbaums in der Leiste unten: dieser Stammbaum als Bedingung.
7. **Treffer finden.** Fußzeile mit Zahl (gibt es), `T` zeigt alle (gibt es), neu `N` und Umschalt+`N` zum
   nächsten und vorigen Treffer; in der Leiste unten je Stammbaum die Zahl seiner Treffer.
8. **Zeit.** Die Zeitleiste der App als schwebender Schieber „lebte in diesen Jahren“, mit Abspielen: Der
   Baum füllt sich Jahrzehnt für Jahrzehnt.
9. **Behalten.** Die Bedingungen sind die gemeinsame Auswahl: als Gruppe speichern, in Personen, Statistik
   und Vergleich ansehen. Die Farbe wird nicht gespeichert, sie ist ein Blick.

Regeln, die schon gelten und bleiben: Farbige Stammbäume übersteuern jede Färbung, solange sie an sind
(D27). Die Personensuche wählt und fährt hin, sie filtert nicht.

## 3a. Welche Darstellung zu welchem Kriterium

Die Darstellung wählt nicht der Nutzer, sie folgt aus der Art des Kriteriums. In der Liste steht sie als
kleines Wort dabei („Farben“, „Verlauf“, „Marke“, „Linien“), damit man weiß, was kommt.

| Darstellung | Wofür | Warum |
|---|---|---|
| Ausgrauen der anderen | jede Eingrenzung | trägt beliebig viele Bedingungen und jede Zoomstufe |
| Farben mit Legende | Kategorien mit wenigen Werten: Name, Region, Geschlecht, Beruf, Güte des Datums, Vater-/Mutterseite | bis sechs Werte plus „andere“; mehr kann niemand unterscheiden |
| Verlauf hell → kräftig | Zahlen: Alter, Geburtsjahr, Zahl der Kinder, Heiratsalter | Reihenfolge ist die Aussage; „ohne Angabe“ bleibt grau |
| Marke (Ring, auch in der Ferne sichtbar) | Seltenes und Ja/Nein: als Kind gestorben, ausgewandert, Enden der Forschung, Unstimmiges, Mehrlinge | fünf Treffer unter 1 500 findet man mit Farbe nicht; die Marke hat eine Mindestgröße |
| Linien in der Akzentfarbe | Bezüge: Vorfahren, Nachkommen, Pfad zwischen zwei, Rauten, Beziehungslinien (I11) | Verwandtschaft ist eine Linie, keine Eigenschaft |
| Fläche dahinter | Stammbäume (D27) | gibt es |
| Zahl an der Leiste unten | Treffer je Stammbaum | zeigt, wo es sich lohnt hinzufahren |

Faustregel im Code: Trifft ein Ja/Nein-Kriterium mehr als ein Drittel, wird es als zwei Farben gezeigt,
sonst als Marke.

## 3b. Kombinieren: zwei Plätze statt beliebig vieler Filter

Nur ein Filter zur Zeit wäre zu wenig: Die guten Fragen haben zwei Teile („die Nachkommen von X, gefärbt
nach Geburtsort“; „wer 1800–1850 lebte: wer davon ist ausgewandert?“). Beliebig viele gleichberechtigte
Filter wären zu viel: Dann müsste man je Filter eine Darstellung wählen. Der Vorschlag sind zwei Plätze
mit festen Rollen:

| Platz | Frage | Wie viele | Darstellung |
|---|---|---|---|
| **Eingrenzen** | Um wen geht es? | mehrere, verbunden mit „und“ | immer Ausgrauen |
| **Zeigen** | Was will ich an ihnen sehen? | genau eines | Farben, Verlauf, Marke oder Linien, je nach Kriterium |

Was dadurch von selbst nicht geht oder nicht stört:

- Zwei Färbungen übereinander: Es gibt nur einen Platz „Zeigen“. Ein neues Kriterium ersetzt das alte.
- Widersprüche („männlich und weiblich“): Dasselbe Kriterium steht nur einmal in „Eingrenzen“; ein neuer
  Wert ersetzt den alten.
- Leere Ergebnisse: Jedes Kriterium zeigt in der Liste, wie viele es **innerhalb der Eingrenzung** träfe.
  Was null träfe, ist blass und lässt sich nicht festlegen.
- Zwei Bezugspersonen: „Vorfahren von A“ und „Nachkommen von B“ zugleich ist fast immer leer. Für die
  sinnvollen Fälle gibt es eigene Kriterien (Pfad zwischen zwei, gemeinsame Vorfahren). In „Eingrenzen“
  steht höchstens ein Bezug.
- Aus „Zeigen“ wird „Eingrenzen“ mit einem Klick: auf einen Wert der Legende, auf einen Bereich des
  Verlaufs, auf „nur die Markierten“. So entsteht eine Kette von Fragen, ohne dass man Filter stapelt.
- Farbige Stammbäume belegen den Platz „Zeigen“, solange sie an sind (D27).

## 4. Technik in einem Absatz

Ein Register der Kriterien wie bei den Modulen der Übersicht: je Kriterium eine Datei mit Kennung, Frage
(A–G), Art (Kategorie, Zahl, Ja/Nein, Bezug), Text über `t()` und einer reinen Funktion, die das Feld für
alle Personen rechnet (einmal je Projekt, bei Bezügen je Bezugsperson). Die gemeinsame Auswahl bekommt
neben den festen Bedingungen eine Liste „Kriterium + Wert oder Bereich“; die heutigen Bedingungen (Name,
Geschlecht, Region …) ziehen nach und nach ins Register um. Ein Filter ist ein Durchlauf über alle
Personen; bei 14 000 Personen unter einer Millisekunde je Kriterium, ein Schieber kann also live wirken.

## 5. Arbeitsschritte

| Schritt | Inhalt | Sichtbar danach |
|---|---|---|
| 1 Fundament | Register, Feld-Cache, Auswahl um Kriterien erweitert, drei vorhandene Kriterien umgezogen, Tests | nichts Neues, aber alles Weitere ist je Kriterium eine kleine Datei |
| 2 Tafel „Zeigen“ | Suche, Gruppen, aktive Bedingungen, ein Kriterium färbt, Legende, Vorschau beim Überfahren; Kriterien A, E und die einfachen aus D | der Kern der Bedienung, rund 30 Kriterien |
| 3 Wertebereiche | Schieber mit Verteilung, Färben als Verlauf, Zeitleiste mit Abspielen; Kriterien B | Zahlen und Zeit |
| 4 Verwandtschaft | Bezüge C, Rechtsklick-Menü, „wie diese Person“, Pfad zwischen zwei, Stammbaum als Bedingung | Fragen von einer Person aus |
| 5 Treffer | nächster und voriger Treffer, Treffer je Stammbaum in der Leiste, Gruppe speichern aus der Tafel | Hingehen |
| 6 Struktur und Linien | Kriterien G, Beziehungslinien (I11) | was der Baum nicht als Linie zieht |
| 7 Rest | F über die Regeln von „Prüfen“; Kriterien, die der Kern erst liefern muss (Adoption, Entfernung, Re-Import) | hängt an anderen Etappen |

Schritt 1 und 2 gehören zusammen (erst mit der Tafel sieht man etwas), 3 bis 6 sind einzeln lieferbar und
in der Reihenfolge tauschbar.

## 6. Entschieden (D28)

1. Ein Filtersystem: Die Kriterien erweitern die gemeinsame Auswahl. Wo die anderen Ansichten eine
   Bedingung schon kennen (Name, Geschlecht, Beruf, Vorfahren, Nachkommen, Geburtsjahr …), grenzt das
   Kriterium über diese ein (`Criterion.fixed`); die übrigen stehen in `Sel.crit` und erscheinen in der
   Kachel „Auswahl“ mit einem gemeinsamen Zeichen.
2. Die Tafel ersetzt Legende und Farbauswahl der Leiste.
3. Vorschau beim Überfahren: Wert in der Legende, Bereich am Schieber, Titel eines Stammbaums. Ein
   Kriterium der Liste färbt erst mit dem Klick (D55).
4. Zwei Plätze, „Eingrenzen“ und „Zeigen“ (Abschnitt 3b); die Darstellung folgt aus der Art des
   Kriteriums (Abschnitt 3a).
