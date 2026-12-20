# Leinwände: welche Eigenschaften wo angeboten werden

Stand 2026-12-20, Entwurf zur Freigabe (I25), mit Farbskalen (Abschnitt 6); Maßstab fürs Einfärben
nach Rückmeldung gelockert. Baut auf den zwei Tafeln auf (D53,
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

**Einfärben** zählt, wenn die Färbung auf dieser Leinwand etwas Sinnvolles ergibt (Nutzer,
2026-12-20). Dass dieselbe Angabe auch in der Statistik steht, spricht nicht dagegen: Eine Verteilung im
Baum oder auf der Karte zu sehen, ist ein Mehrwert gegenüber der Zahl.

- **Karte:** Die Färbung muss *für einen Ort* etwas sagen. Jeder Kreis teilt sich nach den Personen
  seiner Ereignisse; sinnvoll ist, was sich von Ort zu Ort unterscheiden kann: woher die Leute kamen,
  welcher Name, welcher Beruf, wie alt sie wurden, wie früh sie heirateten, ob Kinder früh starben, wo
  heute noch jemand lebt. Nicht sinnvoll ist, was der Ort, die Größe des Kreises (*wie viel*) oder der
  Zeitschieber (*wann*) schon zeigen, und was überall gleich verteilt ist (Geschlecht).
- **Baum:** Die Färbung muss *eine Verteilung über Familien und Zeit* zeigen: Häufen sich die Werte in
  einem Zweig, ändern sie sich über die Generationen? Sinnvoll sind Herkunft, Namen und Vornamen
  (Namenstraditionen), Lebensdauer, Heiratsalter, Kindersterblichkeit, Mehrlinge, Stand der Forschung,
  Aufbau des Baums. Nicht sinnvoll ist, was die Lage schon zeigt: Generation, Vorfahren und Nachkommen,
  Seiten, Stammbaum, Geschwister, keine Kinder.
- **Viele Werte ohne Schwerpunkt** (Geburtsorte, Sterbeorte) färben fast alles als „andere Werte“ grau.
  Vornamen bleiben im Baum, weil sich die häufigsten in Familien wiederholen.
- Zwei Eigenschaften, die fast dasselbe sagen, behalten die deutlichere.

**Filtern** muss eine Gruppe ergeben, mit der man *von dieser Leinwand aus* weiterarbeiten will. Weil der
Filter überall gilt und „+ Eingrenzen“ in der Kopfleiste weiter alle 67 Eigenschaften anbietet, geht
beim Filtern nichts verloren: Die Tafel einer Leinwand darf knapp sein. Auf der Karte ist ein Ort selbst
schon ein Filter (Klick auf den Kreis, „Als Filter“, „Gebiet aufziehen“); Ortseigenschaften als Liste
braucht es dafür nicht.

Was beim Färben wegfällt, ist auf dieser Leinwand nicht mehr zu haben. Darum ist die Färbe-Liste
großzügig, die Filter-Liste knapp.

## 3. Bewertung

✓ angeboten · nicht angeboten (beim Filtern: weiter über die Kopfleiste)

### Wer?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Nachname | ✓ | ✓ | ✓ | ✓ | Die Hauptfrage auf beiden Leinwänden: wo lebte der Name, wo steht er im Baum. Ortsangabe „Häufigster Nachname hier“ entfällt dafür (Abschnitt 4). |
| Vorname | · | · | · | ✓ | Baum: Namenstraditionen, der älteste Sohn heißt wie der Großvater. Auf der Karte zu viele Werte je Ort. |
| Geschlecht | · | · | · | · | Jeder Ort und jede Zeile ist etwa halb und halb; Thema des Vergleichs. |
| Beruf | ✓ | · | ✓ | ✓ | Karte: Berufe einer Gegend (Bergleute, Weber). Baum: Berufe, die in Linien weitergehen. |
| Forschungsstand | · | ✓ | ✓ | ✓ | Baum: wo ist offen, wo belegt. Karte: an welchen Orten die Forschung dünn ist. Skala Bewertung. |
| Lebend | · | · | ✓ | · | Karte: wo heute noch Verwandte leben. Im Baum stehen die Lebenden ohnehin unten. |

### Wo?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Geburtsregion | ✓ | · | ✓ | ✓ | Stärkste Färbung der Karte: wer an einem Ort zugezogen ist. Im Baum: Herkunft je Zweig. Filtern im Baum zeigt dasselbe schwächer als Färben. |
| Geburtsort | · | · | · | · | Hunderte Werte. Auf der Karte filtert man einen Ort mit einem Klick auf ihn. |
| Sterbeort | · | · | · | · | wie Geburtsort |
| Weiteste Station vom Geburtsort (km) | ✓ | · | ✓ | ✓ | Das Maß für Beweglichkeit. Karte: ob die Leute eines Ortes weit herumkamen. Baum: welche Zweige wanderten. |
| Kilometer zwischen Geburt und Tod | · | · | · | · | Sagt fast dasselbe wie die weiteste Station. |
| Zahl der Orte im Leben | · | · | · | · | Hängt mehr an der Erfassung als am Leben. |
| Gestorben, wo geboren | · | · | ✓ | ✓ | Karte: an welchen Orten blieben die Leute, wohin kam man nur. Baum: sesshafte Zweige und Zeiten. |
| Geboren, wo ein Elternteil geboren wurde | · | · | ✓ | ✓ | Karte: Orte, an denen Familien über Generationen wurzeln. Baum: wann eine Linie ihren Ort verließ. |
| Richtung der weitesten Station | · | · | ✓ | ✓ | Karte: wohin die Leute eines Ortes gingen, auch wo die Bögen sich überdecken. Baum: welche Zweige nach Westen gingen. |
| Staaten im Leben | · | · | · | · | Oft leer, weil der Staat fehlt; Auswandern sagt es klarer. |
| Ein Ort ohne Koordinaten | · | · | · | · | Auf der Karte unsichtbar; Sache von „Prüfen“ und „Konsolidieren“. |

### Wann und wie viel?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Geburtsjahr | · | · | · | ✓ | Karte: der Zeitschieber. Baum: Die Zeilen sind Generationen, nicht Jahre; der Verlauf zeigt, wo sie zeitlich auseinanderlaufen. |
| Sterbejahr | · | · | · | · | wie Geburtsjahr |
| Erstes erfasstes Jahr | · | · | · | · | wie Geburtsjahr |
| Erreichtes Alter | · | · | ✓ | ✓ | Karte: wo man früh starb (Städte, Seuchen). Baum: früh Gestorbene häufen sich in Familien und Zeiten. |
| Zahl der Kinder | · | · | ✓ | ✓ | Karte: kinderreiche Gegenden. Baum: große Familien auf einen Blick. |
| Zahl der Ehen | · | · | · | · | „Mehrfach verheiratet“ sagt es kürzer. |
| Zahl der Geschwister | · | · | · | · | Der Baum zeigt die Geschwister nebeneinander. |
| Heiratsalter | · | · | ✓ | ✓ | Klassische Frage der historischen Bevölkerungskunde: je Gegend und je Zeit verschieden. |
| Alter beim ersten Kind | · | · | ✓ | ✓ | wie Heiratsalter |
| Alter beim letzten Kind | · | · | · | ✓ | Baum: wie lange Familien wuchsen. Auf der Karte sagt das Heiratsalter mehr. |
| Altersabstand der Partner | · | · | ✓ | ✓ | Karte: Sitten einer Gegend. Baum: Wandel über die Zeit, Witwer mit junger zweiter Frau. |
| Alter beim Tod eines Elternteils | · | · | · | ✓ | Baum: Waisen häufen sich in Zeiten (Kriege, Seuchen) und Familien. |
| Zahl der Belege | · | · | ✓ | ✓ | Baum: gut und schlecht belegte Zweige. Karte: Orte, an denen die Belege dünn sind, oft eine Frage der Archive. Skala Bewertung. |
| Zahl der Medien | · | · | · | ✓ | Baum: wo Bilder und Dokumente liegen. Auf der Karte ohne Aussage. |
| Erfasste Vorfahren | · | · | · | · | Der Baum zeigt sie über der Person. |
| Erfasste Nachkommen | · | · | · | · | Der Baum zeigt sie unter der Person. |

### Wie verwandt? (bezogen auf die Bezugsperson)

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Vorfahren von | ✓ | ✓ | ✓ | · | Karte: welcher Anteil eines Ortes direkte Vorfahren sind, neben dem Filter. Im Baum zeigt es die Lage; dort filtern. |
| Nachkommen von | ✓ | ✓ | ✓ | · | wie Vorfahren |
| Blutsverwandte von | · | · | ✓ | ✓ | Karte: woher die Angeheirateten kamen. Baum: die Angeheirateten treten zurück. |
| Angeheiratet in die Familie von | · | · | · | · | Kehrseite von „Blutsverwandte“. |
| Vater- und Mutterseite von | · | · | ✓ | · | Karte: woher die Seite des Vaters, woher die der Mutter kommt. Im Baum liegen die Seiten schon nebeneinander. |
| Verwandtschaftsschritte zu | · | · | ✓ | · | Karte: wo die nahe, wo die ferne Verwandtschaft lebte. Im Baum zeigt es die Lage. |
| Weg zwischen | · | · | · | · | Der Baum zeichnet den Weg als Linie. |
| Gemeinsame Vorfahren von | · | · | · | · | Selten gebraucht; über die Kopfleiste. |
| Stammbaum | ✓ | · | ✓ | · | Karte: wo jeder Stammbaum lebte, die Herkunft der Familien. Im Baum macht das die Gruppe „Stammbäume“. |
| Generation im Baum | · | · | · | · | Baum: die Zeilen. Karte: der Zeitschieber sagt es genauer. |

### Was ist besonders?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Ausgewandert | ✓ | · | ✓ | ✓ | Karte: woher die Auswanderer kamen und wo sie ankamen. Baum: welche Zweige gingen. |
| Als Kind gestorben | · | · | ✓ | ✓ | Kindersterblichkeit je Ort und je Familie und Zeit; deutlicher als das erreichte Alter. |
| Keine Kinder erfasst | · | · | · | · | Der Baum zeigt es: nichts darunter. |
| Mehrfach verheiratet | · | · | · | ✓ | Baum: Zeiten und Familien mit vielen zweiten Ehen. Auf der Karte ohne Aussage. |
| Hat Halbgeschwister | · | · | · | ✓ | Baum: Patchwork-Familien früher Zeiten. |
| An einem Ort geblieben | · | · | · | · | Ähnlich „Gestorben, wo geboren“; das sagt es auf der Karte klarer. |
| Mehrlinge | · | · | · | ✓ | Baum: Mehrlinge häufen sich in Familien. |
| Mutter um eine Geburt gestorben | · | · | ✓ | ✓ | Müttersterblichkeit je Ort und je Familie und Zeit. |
| Vor der Heirat der Eltern geboren | · | · | ✓ | ✓ | Sitten einer Gegend und einer Zeit. |

### Was fehlt?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Enden der Forschung unter den Vorfahren von | ✓ | ✓ | ✓ | ✓ | Die Forschungsfront. Karte: an welchen Orten weitersuchen. Baum: wo die Linien abbrechen. |
| Ohne Beleg | · | ✓ | · | · | Baum: die Unbelegten herausheben. Zum Färben die Zahl der Belege. |
| Güte des Geburtsdatums | · | · | · | ✓ | Baum: geschätzte und fehlende Daten je Zweig in einer Färbung; ersetzt „Ohne Geburtsdatum“. |
| Ohne Geburtsdatum | · | · | · | · | in „Güte des Geburtsdatums“ |
| Ohne Geburtsort | · | · | · | ✓ | Baum: Zweige, in denen die Orte fehlen. Auf der Karte unsichtbar. |
| Ohne Sterbedatum | · | · | · | · | Liste |
| Ohne Vater, Ohne Mutter, Vater oder Mutter fehlt | · | · | · | · | Der Baum zeigt die Lücke; die Forschungsfront sagt es gezielter. |
| Mit Medien | · | · | · | · | Liste und Medien |

### Was stimmt nicht?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Befunde der Prüfung | · | ✓ | ✓ | ✓ | Baum: wo sich Fehler häufen. Karte: Orte, deren Personen auffallen. |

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
| Nachnamen hier | · | ✓ | Knotenpunkte mit vielen Familien gegen Orte einer einzigen. |
| Häufigster Nachname hier | · | · | Die Färbung nach Nachname zeigt dasselbe genauer, mit allen Namen eines Ortes. |
| Kilometer zum nächsten Ort | · | · | Technisch; für „Prüfen“. |
| Der Name steht an einer zweiten Stelle | · | · | Technisch; für „Prüfen“. |
| Ein Befund zweifelt die Lage an, Lage nicht gesichert | ✓ | ✓ | Zu **einer** Angabe „Lage fraglich“ zusammenlegen: die Orte, die man prüfen sollte, und wer dort war. |

## 5. Ergebnis

| Liste | heute | danach | ganz entfallen |
|---|---|---|---|
| Filtern, Karte | 67 + 11 | 9 + 2 | Wann und wie viel?, Was ist besonders? bis auf Auswandern, Was stimmt nicht?, Wie ist der Baum gebaut? |
| Filtern, Baum | 67 | 8 | Wo?, Wann und wie viel?, Was ist besonders? |
| Einfärben, Karte | 67 + 11 | 27 + 6 | Wie ist der Baum gebaut? |
| Einfärben, Baum | 67 | 36 | keine Frage ganz |

Beim Einfärben fallen nach dem gelockerten Maßstab vor allem weg: was Ort, Kreisgröße, Zeitschieber
oder die Lage im Baum schon zeigen; Geburts- und Sterbeort (zu viele Werte); Geschlecht; Doppeltes
(Kilometer zwischen Geburt und Tod, An einem Ort geblieben, Zahl der Ehen, Ohne Geburtsdatum);
Technisches (Ein Ort ohne Koordinaten, Kilometer zum nächsten Ort, Name an zweiter Stelle). Die Zählung
folgt den Tabellen in Abschnitt 3 und 4.

## 6. Farbskalen beim Einfärben

Heute färbt eine Zahl in einem einzigen Farbton, von blass bis kräftig (`series-1`, `canvas/show.ts`).
Auf dunklem Grund und in kleinen Marken oder Tortenstücken unterscheidet man fünf Stufen eines Tons
schlecht; ein Ja/Nein ist immer gelb gegen grau. Ob eine Stufe gut oder schlecht ist, sagt die Farbe
nicht. Künftig hat jede Färbung eine von fünf Skalen:

| Skala | Farben | Wofür | Beispiele |
|---|---|---|---|
| **Kategorien** | ein Ton je Wert (`series-1` … `series-6`), andere grau | Werte ohne Reihenfolge | Nachname, Geburtsregion, Seite, Stammbaum, Beruf, Befunde der Prüfung |
| **Verlauf** (zwei Töne) | von einem dunklen kühlen Ton zu einem hellen warmen, die Helligkeit steigt mit | Zahlen ohne Wertung: mehr ist nicht besser | Geburtsjahr, weiteste Station, erreichtes Alter, Heiratsalter, Altersabstand, Zahl der Kinder; Ort: erstes und letztes Jahr, Jahre der Familie hier, Nachnamen hier |
| **Zweiseitig** (zwei Töne, Mitte grau) | ein Ton nach unten, ein anderer nach oben, die Null neutral | Zahlen mit einer Mitte, ohne Wertung | Ort: Zuzug gegen Wegzug |
| **Bewertung** (drei Töne) | rot, gelb, grün (`danger`, `warn`, `ok`) | Werte, bei denen ein Ende gut, das andere schlecht ist | Zahl der Belege (mehr ist besser), Forschungsstand (belegt, offen, unklar), Güte des Geburtsdatums (genau; ungefähr, vor, nach; ohne), Lage fraglich |
| **Markierung** | ein Ton gegen grau; bei wenigen dazu der Ring | Ja/Nein ohne Wertung | Ausgewandert, Als Kind gestorben, Mehrlinge, Enden der Forschung, Mehrfach im Baum, Gestorben, wo geboren |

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
2. **Geschlecht im Baum färben:** gestrichen, weil es sich nicht über Familien und Zeit verteilt. Wer es
   gewohnt ist (viele Programme färben Männer und Frauen), vermisst es vielleicht.
3. ~~Geburtsjahr im Baum~~: nach dem gelockerten Maßstab angeboten.
4. **Töne des Verlaufs:** aus vorhandenen Rollen gemischt (`info` nach `warn`) oder zwei neue Rollen im
   be spex kit. Vorschlag: erst mischen und in den Themen ansehen, das kit nur ändern, wenn es nicht
   trägt.
5. **Befunde der Prüfung:** bleiben Kategorien (je Art des Befunds ein Ton). Als Bewertung bräuchten sie
   eine Schwere je Befund, die es noch nicht gibt.
