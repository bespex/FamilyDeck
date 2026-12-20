# Leinwände: welche Eigenschaften wo angeboten werden

Stand 2026-12-20, Entwurf zur Freigabe (I25), mit Farbskalen (Abschnitt 6). Baut auf den zwei Tafeln auf (D53,
`docs/leinwand-leisten.md`).

## 1. Warum

Beide Tafeln bieten auf Karte und Baum dieselbe volle Liste an: 67 Eigenschaften der Personen nach acht
Fragen, auf der Karte dazu 11 Angaben zum Ort. Vieles davon zeigt auf der jeweiligen Leinwand nichts,
was man nicht schon sieht, oder taugt nur für die Statistik. Die lange Liste verdeckt die wenigen
Eigenschaften, für die man die Tafel öffnet.

Aus einer Liste werden vier, jede nur mit dem, was für ihren Zweck auf dieser Leinwand etwas zeigt:

| | Karte | Baum |
|---|---|---|
| **Filtern** | Liste FK | Liste FB |
| **Einfärben** | Liste EK | Liste EB |

## 2. Maßstäbe

**Einfärben** muss etwas sichtbar machen, das die Leinwand nicht schon zeigt.

- Im **Baum** zeigt die Lage bereits Generation, Vorfahren und Nachkommen, die Seiten der Bezugsperson,
  den Stammbaum, Kinder und Ehen. Wer danach färbt, sieht dasselbe zweimal. Lohnend ist, was quer zur
  Lage liegt: Herkunft, Nachname, Beruf, Lebensdauer, Stand der Forschung, Befunde, Aufbau des Baums.
- Auf der **Karte** zeigt der Ort, *wo* etwas geschah, die Größe des Kreises, *wie viel*, und der
  Zeitschieber, *wann*. Lohnend ist, *wer* an einem Ort war: woher die Leute kamen, welche Seite der
  Familie, welcher Name, welcher Stammbaum.
- **Viele Werte ohne Schwerpunkt** (Vornamen, Geburtsorte, Sterbeorte) färben fast alles als „andere
  Werte“ grau und entfallen beim Färben überall.
- **Zahlen der Statistik** (Heiratsalter, Altersabstand, Alter beim ersten Kind …) sind als Verlauf auf
  einer Leinwand kaum zu lesen; sie gehören in die Statistik und den Vergleich.
- Zwei Eigenschaften, die fast dasselbe sagen, behalten die deutlichere.

**Filtern** muss eine Gruppe ergeben, mit der man *von dieser Leinwand aus* weiterarbeiten will. Weil der
Filter überall gilt und „+ Eingrenzen“ in der Kopfleiste weiter alle 67 Eigenschaften anbietet, geht
beim Filtern nichts verloren: Die Tafel einer Leinwand darf knapp sein. Auf der Karte ist ein Ort selbst
schon ein Filter (Klick auf den Kreis, „Als Filter“, „Gebiet aufziehen“); Ortseigenschaften als Liste
braucht es dafür nicht.

Was beim Färben wegfällt, ist auf dieser Leinwand nicht mehr zu haben. Darum ist die Färbe-Liste mit
Bedacht gekürzt, die Filter-Liste kräftiger.

## 3. Bewertung

✓ angeboten · nicht angeboten (beim Filtern: weiter über die Kopfleiste)

### Wer?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Nachname | ✓ | ✓ | ✓ | ✓ | Die Hauptfrage auf beiden Leinwänden: wo lebte der Name, wo steht er im Baum. Ortsangabe „Häufigster Nachname hier“ entfällt dafür (Abschnitt 4). |
| Vorname | · | · | · | · | Zu viele Werte, kein Muster; für Suche und Statistik. |
| Geschlecht | · | · | · | · | Jeder Ort und jede Zeile ist etwa halb und halb; Thema des Vergleichs. |
| Beruf | ✓ | · | · | ✓ | Karte: wo die Bergleute, Bauern lebten. Baum: Berufe, die in Linien weitergehen. Auf der Karte als Färbung zu zersplittert. |
| Forschungsstand | · | ✓ | · | ✓ | Arbeitsmittel im Baum: wo ist offen, wo belegt. Auf der Karte ohne Aussage. |
| Lebend | · | · | · | · | Im Baum unten von selbst; für Datenschutz und Liste, nicht für die Leinwand. |

### Wo?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Geburtsregion | ✓ | · | ✓ | ✓ | Stärkste Färbung der Karte: wer an einem Ort zugezogen ist. Im Baum: Herkunft je Zweig. Filtern im Baum zeigt dasselbe schwächer als Färben. |
| Geburtsort | · | · | · | · | Hunderte Werte. Auf der Karte filtert man einen Ort mit einem Klick auf ihn. |
| Sterbeort | · | · | · | · | wie Geburtsort |
| Weiteste Station vom Geburtsort (km) | ✓ | · | · | ✓ | Das Maß für Beweglichkeit. Karte: wo lebten die Weitgereisten. Baum: welche Zweige wanderten. |
| Kilometer zwischen Geburt und Tod | · | · | · | · | Sagt fast dasselbe wie die weiteste Station. |
| Zahl der Orte im Leben | · | · | · | · | Hängt mehr an der Erfassung als am Leben. |
| Gestorben, wo geboren | · | · | ✓ | · | Karte: an welchen Orten blieben die Leute, wohin kam man nur. Im Baum sagt die weiteste Station mehr. |
| Geboren, wo ein Elternteil geboren wurde | · | · | · | · | Ähnlich „Gestorben, wo geboren“, schwächer. |
| Richtung der weitesten Station | · | · | · | ✓ | Baum: welche Zweige nach Westen gingen. Auf der Karte zeigen das die Bögen. |
| Staaten im Leben | · | · | · | · | Oft leer, weil der Staat fehlt; Auswandern sagt es klarer. |
| Ein Ort ohne Koordinaten | · | · | · | · | Auf der Karte unsichtbar; Sache von „Prüfen“ und „Konsolidieren“. |

### Wann und wie viel?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Geburtsjahr | · | · | · | · | Karte: der Zeitschieber. Baum: die Zeilen. |
| Sterbejahr | · | · | · | · | wie Geburtsjahr |
| Erstes erfasstes Jahr | · | · | · | · | wie Geburtsjahr |
| Erreichtes Alter | · | · | · | ✓ | Baum: früh Gestorbene häufen sich in Familien und Zeiten. Auf der Karte ein unlesbarer Verlauf in Tortenstücken. |
| Zahl der Kinder | · | · | · | ✓ | Baum: große Familien auf einen Blick, auch wo die Kinder nicht erfasst sind. |
| Zahl der Ehen | · | · | · | · | Der Baum zeigt die Partner; „Mehrfach verheiratet“ sagt es kürzer. |
| Zahl der Geschwister | · | · | · | · | Der Baum zeigt die Geschwister nebeneinander. |
| Heiratsalter | · | · | · | · | Statistik |
| Alter beim ersten Kind | · | · | · | · | Statistik |
| Alter beim letzten Kind | · | · | · | · | Statistik |
| Altersabstand der Partner | · | · | · | · | Statistik |
| Alter beim Tod eines Elternteils | · | · | · | · | Statistik |
| Zahl der Belege | · | · | · | ✓ | Baum: gut und schlecht belegte Zweige als Verlauf, besser als Ja/Nein. |
| Zahl der Medien | · | · | · | · | Selten mehr als null; „Mit Medien“ reicht für die Kopfleiste. |
| Erfasste Vorfahren | · | · | · | · | Der Baum zeigt sie über der Person. |
| Erfasste Nachkommen | · | · | · | · | Der Baum zeigt sie unter der Person. |

### Wie verwandt? (bezogen auf die Bezugsperson)

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Vorfahren von | ✓ | ✓ | · | · | Karte: „Wo lebten meine Vorfahren?“, die Kernfrage. Baum: die direkte Linie aus dem Gewirr der Seitenlinien heben. Färben sagt dasselbe schwächer. |
| Nachkommen von | ✓ | ✓ | · | · | wie Vorfahren |
| Blutsverwandte von | · | · | · | ✓ | Baum: die Angeheirateten treten zurück. |
| Angeheiratet in die Familie von | · | · | · | · | Kehrseite von „Blutsverwandte“. |
| Vater- und Mutterseite von | · | · | ✓ | · | Karte: woher die Seite des Vaters, woher die der Mutter kommt. Im Baum liegen die Seiten schon nebeneinander. |
| Verwandtschaftsschritte zu | · | · | · | · | Baum: der Abstand. Karte: keine Aussage. |
| Weg zwischen | · | · | · | · | Der Baum zeichnet den Weg als Linie. |
| Gemeinsame Vorfahren von | · | · | · | · | Selten gebraucht; über die Kopfleiste. |
| Stammbaum | ✓ | · | ✓ | · | Karte: wo jeder Stammbaum lebte, die Herkunft der Familien. Im Baum macht das die Gruppe „Stammbäume“. |
| Generation im Baum | · | · | · | · | Baum: die Zeilen. Karte: der Zeitschieber sagt es genauer. |

### Was ist besonders?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Ausgewandert | ✓ | · | · | ✓ | Karte: woher die Auswanderer kamen. Baum: welche Zweige gingen. |
| Als Kind gestorben | · | · | · | · | „Erreichtes Alter“ zeigt es im Baum mit. |
| Keine Kinder erfasst | · | · | · | · | Der Baum zeigt es: nichts darunter. |
| Mehrfach verheiratet | · | · | · | · | Der Baum zeigt die Partner. |
| Hat Halbgeschwister | · | · | · | · | Statistik und Liste |
| An einem Ort geblieben | · | · | · | · | Ähnlich „Gestorben, wo geboren“; das sagt es auf der Karte klarer. |
| Mehrlinge | · | · | · | · | Selten; Liste |
| Mutter um eine Geburt gestorben | · | · | · | · | Selten; Liste |
| Vor der Heirat der Eltern geboren | · | · | · | · | Selten; Liste |

### Was fehlt?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Enden der Forschung unter den Vorfahren von | ✓ | ✓ | · | ✓ | Die Forschungsfront. Karte: wo weitersuchen. Baum: wo die Linien abbrechen. |
| Ohne Beleg | · | ✓ | · | · | Baum: die Unbelegten herausheben. Zum Färben die Zahl der Belege. |
| Güte des Geburtsdatums | · | · | · | ✓ | Baum: geschätzte und fehlende Daten je Zweig in einer Färbung; ersetzt „Ohne Geburtsdatum“. |
| Ohne Geburtsdatum | · | · | · | · | in „Güte des Geburtsdatums“ |
| Ohne Geburtsort | · | · | · | · | Auf der Karte unsichtbar; Liste |
| Ohne Sterbedatum | · | · | · | · | Liste |
| Ohne Vater, Ohne Mutter, Vater oder Mutter fehlt | · | · | · | · | Der Baum zeigt die Lücke; die Forschungsfront sagt es gezielter. |
| Mit Medien | · | · | · | · | Liste und Medien |

### Was stimmt nicht?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Befunde der Prüfung | · | ✓ | · | ✓ | Baum: wo sich Fehler häufen. Auf der Karte prüft man die Lage der Orte (Abschnitt 4). |

### Wie ist der Baum gebaut?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Mehrfach im Baum | · | · | · | ✓ | Der Baum zieht dann Linien zwischen den Plätzen. |
| Verbindet zwei Stammbäume | · | · | · | ✓ | Baum: die Brücken. |
| Vorfahr auf mehr als einem Weg von | · | · | · | ✓ | Ahnenschwund im Baum. |
| Mit Verwandten verheiratet | · | · | · | ✓ | Baum: wo sich Linien schließen. |
| Teile ohne Verbindung | · | ✓ | · | ✓ | Baum: Inseln zeigen oder sie allein ansehen. |

## 4. Angaben zum Ort (nur Karte)

Sie färben den ganzen Kreis statt der Anteile der Personen. Beim Filtern grenzen sie auf die Personen
mit einem Ereignis an diesen Orten ein.

| Angabe | FK | EK | Begründung |
|---|---|---|---|
| Zuzug gegen Wegzug | · | ✓ | Wohin man zog, woher man ging. |
| Erstes erfasstes Jahr | · | ✓ | Wo die Familie zuerst war. |
| Letztes erfasstes Jahr | · | ✓ | Wo sie verschwand. |
| Jahre der Familie hier | ✓ | ✓ | Die Stammorte; als Filter „wer lebte an den Stammorten“. |
| Personen mit einem Ereignis hier | · | · | Das zeigt die Größe des Kreises. |
| Nachnamen hier | · | · | Schwach; der Nachname der Personen sagt mehr. |
| Häufigster Nachname hier | · | · | Die Färbung nach Nachname zeigt dasselbe genauer, mit allen Namen eines Ortes. |
| Kilometer zum nächsten Ort | · | · | Technisch; für „Prüfen“. |
| Der Name steht an einer zweiten Stelle | · | · | Technisch; für „Prüfen“. |
| Ein Befund zweifelt die Lage an, Lage nicht gesichert | ✓ | ✓ | Zu **einer** Angabe „Lage fraglich“ zusammenlegen: die Orte, die man prüfen sollte, und wer dort war. |

## 5. Ergebnis

| Liste | heute | danach | ganz entfallen |
|---|---|---|---|
| Filtern, Karte | 67 + 11 | 9 + 2 | Wann und wie viel?, Was ist besonders? bis auf Auswandern, Was stimmt nicht?, Wie ist der Baum gebaut? |
| Filtern, Baum | 67 | 8 | Wo?, Wann und wie viel?, Was ist besonders? |
| Einfärben, Karte | 67 + 11 | 5 + 5 | Wann und wie viel?, Was ist besonders?, Was fehlt?, Was stimmt nicht?, Wie ist der Baum gebaut? |
| Einfärben, Baum | 67 | 19 | keine Frage ganz |

Gezählt aus Abschnitt 3 und 4: FK Nachname, Beruf, Geburtsregion, weiteste Station, Vorfahren,
Nachkommen, Stammbaum, Ausgewandert, Enden der Forschung; dazu Jahre der Familie hier, Lage fraglich.
FB Nachname, Forschungsstand, Vorfahren, Nachkommen, Enden der Forschung, Ohne Beleg, Befunde, Teile ohne
Verbindung. EK Nachname, Geburtsregion, Gestorben wo geboren, Vater- und Mutterseite, Stammbaum; dazu
fünf Ortsangaben. EB 19: Nachname, Beruf, Forschungsstand, Geburtsregion, weiteste Station,
Richtung, Erreichtes Alter, Zahl der Kinder, Zahl der Belege, Blutsverwandte, Ausgewandert, Enden der
Forschung, Güte des Geburtsdatums, Befunde, Mehrfach im Baum, Verbindet zwei Stammbäume, Vorfahr auf
mehr als einem Weg, Mit Verwandten verheiratet, Teile ohne Verbindung.

## 6. Farbskalen beim Einfärben

Heute färbt eine Zahl in einem einzigen Farbton, von blass bis kräftig (`series-1`, `canvas/show.ts`).
Auf dunklem Grund und in kleinen Marken oder Tortenstücken unterscheidet man fünf Stufen eines Tons
schlecht; ein Ja/Nein ist immer gelb gegen grau. Ob eine Stufe gut oder schlecht ist, sagt die Farbe
nicht. Künftig hat jede Färbung eine von fünf Skalen:

| Skala | Farben | Wofür | Beispiele |
|---|---|---|---|
| **Kategorien** | ein Ton je Wert (`series-1` … `series-6`), andere grau | Werte ohne Reihenfolge | Nachname, Geburtsregion, Seite, Stammbaum, Beruf, Befunde der Prüfung |
| **Verlauf** (zwei Töne) | von einem dunklen kühlen Ton zu einem hellen warmen, die Helligkeit steigt mit | Zahlen ohne Wertung: mehr ist nicht besser | weiteste Station, erreichtes Alter, Zahl der Kinder; Ort: erstes und letztes Jahr, Jahre der Familie hier |
| **Zweiseitig** (zwei Töne, Mitte grau) | ein Ton nach unten, ein anderer nach oben, die Null neutral | Zahlen mit einer Mitte, ohne Wertung | Ort: Zuzug gegen Wegzug |
| **Bewertung** (drei Töne) | rot, gelb, grün (`danger`, `warn`, `ok`) | Werte, bei denen ein Ende gut, das andere schlecht ist | Zahl der Belege (mehr ist besser), Forschungsstand (belegt, offen, unklar), Güte des Geburtsdatums (genau; ungefähr, vor, nach; ohne), Lage fraglich |
| **Markierung** | ein Ton gegen grau; bei wenigen dazu der Ring | Ja/Nein ohne Wertung | Ausgewandert, Enden der Forschung, Mehrfach im Baum, Gestorben, wo geboren |

- **Verlauf mit zwei Tönen:** Der Farbton wandert *und* die Helligkeit steigt. So bleiben die Stufen auch
  in Graustufen und für Farbfehlsichtige in der richtigen Reihenfolge. Fünf Stufen bleiben.
- **Bewertung mit drei Tönen:** Je Eigenschaft steht fest, welches Ende gut ist (`better: "high"` oder
  `"low"`), bei Kategorien die Wertung je Wert (`rate: { documented: "good", open: "mid", unclear:
  "bad" }`). Zahlen laufen über fünf Stufen rot, orange, gelb, gelbgrün, grün (Mischungen der drei
  Rollen); Kategorien und Ja/Nein nehmen die drei Rollen selbst. Ein Ja/Nein mit Wertung ist rot gegen
  grau („Lage fraglich“), nicht rot gegen grün, damit das Unauffällige ruhig bleibt.
- **Rot und Grün** unterscheiden etwa acht von hundert Männern schlecht. Darum unterscheiden sich die
  drei Töne auch in der Helligkeit (rot dunkel, gelb hell, grün mittel), und die Legende nennt die Wertung
  in Worten („gut belegt“, „dünn“, „ohne Beleg“).
- **Legende:** Bei Verlauf, Zweiseitig und Bewertung zeigt sie die Skala als Band mit den Stufen und
  ihren Anzahlen, bei der Bewertung mit „besser“ am grünen Ende.
- **Die Farben** kommen aus den Rollen des Themas, wie bisher (`useRoles`). Für den Verlauf reichen zwei
  vorhandene Rollen (etwa `info` dunkel nach `warn` hell gemischt); sieht das in einem Thema schlecht aus,
  bekommt das be spex kit zwei Rollen dafür (Abschnitt 8).
- **Gilt für beide Leinwände** und für die Ortsangaben der Karte (`map/facts.ts` kennt heute `diverging`;
  das wird die Skala „Zweiseitig“).

## 7. Wie es gebaut würde

- Jede Eigenschaft bekommt die Angabe, wo sie angeboten wird (`offer: { filter: ["map", "tree"],
  colour: ["tree"] }` im Register `criteria/list.ts`, die Ortsangaben ebenso in `map/facts.ts`). Die Tafeln
  lesen sie; „+ Eingrenzen“ der Kopfleiste und die übrigen Ansichten zeigen weiter alles.
- Eine Frage ohne Eintrag erscheint in der Tafel nicht. Ist nach etwas gefärbt oder gefiltert, das die
  Tafel nicht anbietet (etwa über die Kopfleiste oder aus dem Baum herübergebracht), steht es oben unter
  „Eingefärbt nach“ oder „Gilt jetzt“ wie jetzt, abwählbar.
- „Lage fraglich“ ersetzt die beiden Ortsangaben zur Lage.
- Die Skala steht im Register an der Eigenschaft (`scale: "run" | "split" | "rate"`, dazu `better` oder
  `rate`); ohne Angabe gilt wie heute Kategorien, Verlauf oder Markierung nach der Art. `canvas/show.ts`
  mischt die Farben je Skala, die Legende der Färbe-Tafel zeichnet das Band.
- Eine kleine Zeile am Ende jeder Liste, „Alle Eigenschaften …“, klappt die volle Liste auf, für den
  seltenen Fall. Offen, ob es sie braucht (Abschnitt 8).

## 8. Offene Punkte

1. **Volle Liste auf Wunsch:** Beim Filtern reicht die Kopfleiste. Beim Färben wäre ohne die Zeile
   „Alle Eigenschaften …“ alles Gestrichene auf dieser Leinwand weg. Vorschlag: die Zeile in der
   Färbe-Tafel anbieten, in der Filter-Tafel nicht.
2. **Geschlecht im Baum färben:** gestrichen, weil es kaum etwas zeigt. Wer es gewohnt ist (viele
   Programme färben Männer und Frauen), vermisst es vielleicht.
3. **Geburtsjahr im Baum färben:** gestrichen, weil die Zeilen die Zeit zeigen. Bei großen Bäumen laufen
   die Zeilen aber auseinander; der Verlauf zeigte das.
4. **Töne des Verlaufs:** aus vorhandenen Rollen gemischt (`info` nach `warn`) oder zwei neue Rollen im
   be spex kit. Vorschlag: erst mischen und in den Themen ansehen, das kit nur ändern, wenn es nicht
   trägt.
5. **Befunde der Prüfung:** bleiben Kategorien (je Art des Befunds ein Ton). Als Bewertung bräuchten sie
   eine Schwere je Befund, die es noch nicht gibt.
