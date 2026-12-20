# Leinwände: welche Eigenschaften wo angeboten werden

Stand 2026-12-20, umgesetzt (D54). Abschnitt 9 sagt, wo der Bau vom Entwurf abweicht. Baut auf den zwei Tafeln auf (D53,
`docs/leinwand-leisten.md`).

## 1. Warum

Beide Tafeln bieten auf Karte und Baum dieselbe volle Liste an: 68 Eigenschaften der Personen nach acht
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
  welcher Name, welcher Beruf, wie alt sie wurden, wie früh sie heirateten, wo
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

**Filtern** (Nutzer, 2026-12-20): Was die Kopfleiste 1:1 anbietet, steht nicht in der Filter-Tafel;
ein Hinweis in der Tafel nennt es. Was sich in der Tafel als eigene Frage liest und in der Kopfleiste
nicht oder nur mit mehr als einer Bedingung zu fassen ist, steht in der Tafel.

„+ Eingrenzen“ in der Kopfleiste bietet zwölf Arten an: Nachname, Geboren (Jahre), Gelebt (Zeitraum),
Ort, Region, Geschlecht, Nachkommen von, Beruf, Markierung, Forschungsstand, Lücken (ohne Geburtsdatum,
ohne Geburtsort), Im Baum (mehrfach). 1:1 decken sie neun Eigenschaften (**K** in den Tabellen):
Nachname, Geschlecht, Beruf, Forschungsstand, Geburtsjahr, Nachkommen von, Ohne Geburtsdatum, Ohne
Geburtsort, Mehrfach im Baum. Das Register kennt sie schon: Es sind die Eigenschaften mit `fixed` (sie
setzen dieselbe Bedingung wie die Kopfleiste) und „Nachkommen von“. Nicht 1:1 sind etwa Geburtsregion
und Geburtsort: Region und Ort der Kopfleiste meinen *irgendeine* Station des Lebens, nicht die Geburt.

Weil der Filter überall gilt, bieten Karte und Baum dieselben Eigenschaften zum Filtern an; die Karte
dazu „Gebiet aufziehen“ und die Angaben zum Ort. Fast alle übrigen 59 Eigenschaften sind eine sinnvolle
Frage. Entfallen nur:

- Kehrseiten eines Ja/Nein, weil jede Bedingung sich mit „nicht“ umkehren lässt: Angeheiratet (= nicht
  blutsverwandt).
- Was eine andere Eigenschaft genauer fragt: Ohne Vater, Ohne Mutter (in „Vater oder Mutter fehlt“),
  Zahl der Medien (in „Mit Medien“).

Was beim Färben wegfällt, ist auf dieser Leinwand nicht mehr zu haben; die Kopfleiste färbt nicht.

## 3. Bewertung

✓ angeboten · nicht angeboten **K** nicht in der Tafel, weil die Kopfleiste es 1:1 anbietet

### Wer?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Nachname | K | K | ✓ | ✓ | Die Hauptfrage auf beiden Leinwänden: wo lebte der Name, wo steht er im Baum. Ortsangabe „Häufigster Nachname hier“ entfällt dafür (Abschnitt 4). |
| Vorname | ✓ | ✓ | · | ✓ | Baum: Namenstraditionen, der älteste Sohn heißt wie der Großvater. Auf der Karte zu viele Werte je Ort. |
| Geschlecht | K | K | · | ✓ | Karte: jeder Ort etwa halb und halb. Baum: angeboten (Nutzer), hilft beim Lesen der Paare. |
| Beruf | K | K | ✓ | ✓ | Karte: Berufe einer Gegend (Bergleute, Weber). Baum: Berufe, die in Linien weitergehen. |
| Forschungsstand | K | K | ✓ | ✓ | Baum: wo ist offen, wo belegt. Karte: an welchen Orten die Forschung dünn ist. Skala Bewertung. |
| Lebend | ✓ | ✓ | ✓ | · | Karte: wo heute noch Verwandte leben. Im Baum stehen die Lebenden ohnehin unten. |

### Wo?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Geburtsregion | ✓ | ✓ | ✓ | ✓ | Stärkste Färbung der Karte: wer an einem Ort zugezogen ist. Im Baum: Herkunft je Zweig. Filtern im Baum zeigt dasselbe schwächer als Färben. |
| Geburtsort | ✓ | ✓ | · | · | Hunderte Werte. Auf der Karte filtert man einen Ort mit einem Klick auf ihn. |
| Sterbeort | ✓ | ✓ | · | · | wie Geburtsort |
| Weiteste Station vom Geburtsort (km) | ✓ | ✓ | ✓ | ✓ | Das Maß für Beweglichkeit. Karte: ob die Leute eines Ortes weit herumkamen. Baum: welche Zweige wanderten. |
| Kilometer zwischen Geburt und Tod | ✓ | ✓ | · | · | Sagt fast dasselbe wie die weiteste Station. |
| Zahl der Orte im Leben | ✓ | ✓ | · | · | Hängt mehr an der Erfassung als am Leben. |
| Gestorben, wo geboren | ✓ | ✓ | ✓ | ✓ | Karte: an welchen Orten blieben die Leute, wohin kam man nur. Baum: sesshafte Zweige und Zeiten. |
| Geboren, wo ein Elternteil geboren wurde | ✓ | ✓ | ✓ | ✓ | Karte: Orte, an denen Familien über Generationen wurzeln. Baum: wann eine Linie ihren Ort verließ. |
| Richtung der weitesten Station | ✓ | ✓ | ✓ | ✓ | Karte: wohin die Leute eines Ortes gingen, auch wo die Bögen sich überdecken. Baum: welche Zweige nach Westen gingen. |
| Staaten im Leben | ✓ | ✓ | · | · | Oft leer, weil der Staat fehlt; Auswandern sagt es klarer. |
| Ein Ort ohne Koordinaten | ✓ | ✓ | · | · | Auf der Karte unsichtbar; Sache von „Prüfen“ und „Konsolidieren“. |

### Wann und wie viel?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Geburtsjahr | K | K | · | ✓ | Karte: der Zeitschieber. Baum: Die Zeilen sind Generationen, nicht Jahre; der Verlauf zeigt, wo sie zeitlich auseinanderlaufen. |
| Sterbejahr | ✓ | ✓ | · | · | wie Geburtsjahr |
| Erstes erfasstes Jahr | ✓ | ✓ | · | · | wie Geburtsjahr |
| Erreichtes Alter | ✓ | ✓ | ✓ | ✓ | Karte: wo man früh starb (Städte, Seuchen). Baum: früh Gestorbene häufen sich in Familien und Zeiten. |
| Zahl der Kinder | ✓ | ✓ | ✓ | ✓ | Karte: kinderreiche Gegenden. Baum: große Familien auf einen Blick. |
| Zahl der Ehen | ✓ | ✓ | · | · | „Mehrfach verheiratet“ sagt es kürzer. |
| Zahl der Geschwister | · | · | · | · | Deckt sich fast mit der Zahl der Kinder der Eltern (Nutzer); der Baum zeigt die Geschwister nebeneinander. |
| Heiratsalter | ✓ | ✓ | ✓ | ✓ | Klassische Frage der historischen Bevölkerungskunde: je Gegend und je Zeit verschieden. |
| Alter beim ersten Kind | ✓ | ✓ | ✓ | ✓ | wie Heiratsalter |
| Alter beim letzten Kind | ✓ | ✓ | · | ✓ | Baum: wie lange Familien wuchsen. Auf der Karte sagt das Heiratsalter mehr. |
| Altersabstand der Partner | ✓ | ✓ | ✓ | ✓ | Karte: Sitten einer Gegend. Baum: Wandel über die Zeit, Witwer mit junger zweiter Frau. |
| Alter beim Tod eines Elternteils | ✓ | ✓ | · | ✓ | Baum: Waisen häufen sich in Zeiten (Kriege, Seuchen) und Familien. |
| Zahl der Belege | ✓ | ✓ | ✓ | ✓ | Baum: gut und schlecht belegte Zweige. Karte: Orte, an denen die Belege dünn sind, oft eine Frage der Archive. Skala Bewertung. |
| Zahl der Medien | · | · | · | ✓ | Baum: wo Bilder und Dokumente liegen. Auf der Karte ohne Aussage. |
| Erfasste Vorfahren | ✓ | ✓ | · | · | Der Baum zeigt sie über der Person. |
| Erfasste Nachkommen | ✓ | ✓ | · | · | Der Baum zeigt sie unter der Person. |

### Wie verwandt? (bezogen auf die Bezugsperson)

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Vorfahren von | ✓ | ✓ | ✓ | · | Karte: welcher Anteil eines Ortes direkte Vorfahren sind, neben dem Filter. Im Baum zeigt es die Lage; dort filtern. |
| Nachkommen von | K | K | ✓ | · | wie Vorfahren |
| Blutsverwandte von | ✓ | ✓ | ✓ | ✓ | Karte: woher die Angeheirateten kamen. Baum: die Angeheirateten treten zurück. |
| Angeheiratet in die Familie von | · | · | · | · | Kehrseite von „Blutsverwandte“. |
| Vater- und Mutterseite von | ✓ | ✓ | ✓ | · | Karte: woher die Seite des Vaters, woher die der Mutter kommt. Im Baum liegen die Seiten schon nebeneinander. |
| Verwandtschaftsschritte zu | ✓ | ✓ | ✓ | · | Karte: wo die nahe, wo die ferne Verwandtschaft lebte. Im Baum zeigt es die Lage. |
| Weg zwischen | ✓ | ✓ | · | · | Der Baum zeichnet den Weg als Linie. |
| Gemeinsame Vorfahren von | ✓ | ✓ | · | · | Selten gebraucht; über die Kopfleiste. |
| Stammbaum | ✓ | ✓ | ✓ | · | Karte: wo jeder Stammbaum lebte, die Herkunft der Familien. Im Baum macht das die Gruppe „Stammbäume“. |
| Generation im Baum | ✓ | ✓ | · | · | Baum: die Zeilen. Karte: der Zeitschieber sagt es genauer. |

### Was ist besonders?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Ausgewandert | ✓ | ✓ | ✓ | ✓ | Karte: woher die Auswanderer kamen und wo sie ankamen. Baum: welche Zweige gingen. |
| Als Kind gestorben | ✓ | ✓ | · | ✓ | Baum: Kindersterblichkeit je Familie und Zeit. Karte: der Anteil ist so klein, dass man ihn im Tortenstück nicht sieht, und je Ort zu selten für eine Aussage (Nutzer). |
| Keine Kinder erfasst | ✓ | ✓ | · | · | Der Baum zeigt es: nichts darunter. |
| Mehrfach verheiratet | ✓ | ✓ | · | ✓ | Baum: Zeiten und Familien mit vielen zweiten Ehen. Auf der Karte ohne Aussage. |
| Hat Halbgeschwister | ✓ | ✓ | · | ✓ | Baum: Patchwork-Familien früher Zeiten. |
| An einem Ort geblieben | ✓ | ✓ | · | · | Ähnlich „Gestorben, wo geboren“; das sagt es auf der Karte klarer. |
| Mehrlinge | ✓ | ✓ | · | ✓ | Baum: Mehrlinge häufen sich in Familien. |
| Mutter um eine Geburt gestorben | ✓ | ✓ | · | ✓ | wie „Als Kind gestorben“ |
| Vor der Heirat der Eltern geboren | ✓ | ✓ | ✓ | ✓ | Sitten einer Gegend und einer Zeit. |

### Was fehlt?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Enden der Forschung unter den Vorfahren von | ✓ | ✓ | ✓ | ✓ | Die Forschungsfront. Karte: an welchen Orten weitersuchen. Baum: wo die Linien abbrechen. |
| Ohne Beleg | ✓ | ✓ | · | · | Baum: die Unbelegten herausheben. Zum Färben die Zahl der Belege. |
| Güte des Geburtsdatums | ✓ | ✓ | · | ✓ | Baum: geschätzte und fehlende Daten je Zweig in einer Färbung; ersetzt „Ohne Geburtsdatum“. |
| Ohne Geburtsdatum | K | K | · | · | in „Güte des Geburtsdatums“ |
| Ohne Geburtsort | K | K | · | ✓ | Baum: Zweige, in denen die Orte fehlen. Auf der Karte unsichtbar. |
| Ohne Sterbedatum | ✓ | ✓ | · | · | Liste |
| Ohne Vater, Ohne Mutter, Vater oder Mutter fehlt | ✓ | ✓ | · | · | Filtern: nur „Vater oder Mutter fehlt“, die beiden einzelnen fragt man selten. Färben: Der Baum zeigt die Lücke; die Forschungsfront sagt es gezielter. |
| Mit Medien | ✓ | ✓ | · | · | Liste und Medien |

### Was stimmt nicht?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Befunde der Prüfung | ✓ | ✓ | ✓ | ✓ | Baum: wo sich Fehler häufen. Karte: Orte, deren Personen auffallen. |
| Schwere der Befunde (neu) | ✓ | ✓ | ✓ | ✓ | Wie Befunde, aber nach Schwere: rot sicher falsch, orange wohl falsch, grün auffällig. Zeigt auf einen Blick, wo sich wirklich Fehler häufen. |

### Wie ist der Baum gebaut?

| Eigenschaft | FK | FB | EK | EB | Begründung |
|---|---|---|---|---|---|
| Mehrfach im Baum | K | K | · | ✓ | Der Baum zieht dann Linien zwischen den Plätzen. |
| Verbindet zwei Stammbäume | ✓ | ✓ | · | ✓ | Baum: die Brücken. |
| Vorfahr auf mehr als einem Weg von | ✓ | ✓ | · | ✓ | Ahnenschwund im Baum. |
| Mit Verwandten verheiratet | ✓ | ✓ | · | ✓ | Baum: wo sich Linien schließen. |
| Teile ohne Verbindung | ✓ | ✓ | · | ✓ | Baum: Inseln zeigen oder sie allein ansehen. |

## 4. Angaben zum Ort (nur Karte)

Sie färben den ganzen Kreis statt der Anteile der Personen. Beim Filtern grenzen sie auf die Personen
mit einem Ereignis an diesen Orten ein; die Kopfleiste bietet sie nicht an.

| Angabe | FK | EK | Begründung |
|---|---|---|---|
| Zuzug gegen Wegzug | ✓ | ✓ | Wohin man zog, woher man ging. |
| Erstes erfasstes Jahr | ✓ | ✓ | Wo die Familie zuerst war. |
| Letztes erfasstes Jahr | ✓ | ✓ | Wo sie verschwand. |
| Jahre der Familie hier | ✓ | ✓ | Die Stammorte; als Filter „wer lebte an den Stammorten“. |
| Personen mit einem Ereignis hier | · | · | Das zeigt die Größe des Kreises. |
| Nachnamen hier | · | ✓ | Knotenpunkte mit vielen Familien gegen Orte einer einzigen. |
| Häufigster Nachname hier | · | · | Die Färbung nach Nachname zeigt dasselbe genauer, mit allen Namen eines Ortes. |
| Kilometer zum nächsten Ort | · | · | Technisch; für „Prüfen“. |
| Der Name steht an einer zweiten Stelle | · | · | Technisch; für „Prüfen“. |
| Ein Befund zweifelt die Lage an, Lage nicht gesichert | ✓ | ✓ | Zu **einer** Angabe „Lage fraglich“ zusammenlegen: die Orte, die man prüfen sollte, und wer dort war. |

## 5. Ergebnis

Gezählt mit der neuen Eigenschaft „Schwere der Befunde“ (Abschnitt 8, Punkt 5).

| Liste | vorher | danach | ganz entfallen |
|---|---|---|---|
| Filtern, Karte | 68 + 11 | 55 + 5, dazu „Gebiet aufziehen“ und der Hinweis auf die Kopfleiste | keine Frage ganz |
| Filtern, Baum | 68 | 55, dazu der Hinweis auf die Kopfleiste | keine Frage ganz |
| Einfärben, Karte | 68 + 11 | 26 + 6 | Wie ist der Baum gebaut? |
| Einfärben, Baum | 68 | 38 | keine Frage ganz |

Beim Filtern fallen die neun Eigenschaften der Kopfleiste weg und drei, die eine andere schon fragt.
Die Liste bleibt lang; kurz wird sie durch die Gruppen nach Fragen, die zugeklappt sind, und die Suche.
Beim Einfärben fallen nach dem gelockerten Maßstab vor allem weg: was Ort, Kreisgröße, Zeitschieber
oder die Lage im Baum schon zeigen; Geburts- und Sterbeort (zu viele Werte); Geschlecht auf der Karte; Doppeltes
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
| **Verlauf** (zwei Töne) | von einem gedämpften kühlen Ton (`series-1`, halb in den Grund gemischt) zu einem hellen warmen (`warn`), die Helligkeit steigt mit | Zahlen ohne Wertung: mehr ist nicht besser | Geburtsjahr, weiteste Station, erreichtes Alter, Heiratsalter, Altersabstand, Zahl der Kinder; Ort: erstes und letztes Jahr, Jahre der Familie hier, Nachnamen hier |
| **Zweiseitig** (zwei Töne, Mitte grau) | `info` nach unten, `accent` nach oben, die Null neutral | Zahlen mit einer Mitte, ohne Wertung | Ort: Zuzug gegen Wegzug |
| **Bewertung** (drei Töne) | rot, orange, grün (`danger`, `warn`, `ok`); die Legende von schlecht nach gut | Werte, bei denen ein Ende gut, das andere schlecht ist | Zahl der Belege (mehr ist besser), Forschungsstand (belegt, offen, unklar), Güte des Geburtsdatums (genau; ungefähr, vor, nach; ohne), Schwere der Befunde (sicher falsch, wohl falsch, auffällig), Lage fraglich |
| **Markierung** | ein Ton gegen grau; bei wenigen dazu der Ring | Ja/Nein ohne Wertung | Ausgewandert, Als Kind gestorben, Mehrlinge, Enden der Forschung, Mehrfach im Baum, Gestorben, wo geboren |

- **Verlauf mit zwei Tönen:** Der Farbton wandert *und* die Helligkeit steigt. So bleiben die Stufen auch
  in Graustufen und für Farbfehlsichtige in der richtigen Reihenfolge. Fünf Stufen bleiben.
- **Bewertung mit drei Tönen:** Je Eigenschaft steht fest, welches Ende gut ist (`better: "high"` oder
  `"low"`), bei Kategorien die Wertung je Wert (`rate: { documented: "good", open: "mid", unclear:
  "bad" }`). Zahlen laufen über fünf Stufen rot, orange, gelb, gelbgrün, grün (Mischungen der drei
  Rollen); Kategorien und Ja/Nein nehmen die drei Rollen selbst. Ein Ja/Nein mit Wertung ist rot gegen
  grau („Lage fraglich“), nicht rot gegen grün, damit das Unauffällige ruhig bleibt.
- **Rot und Grün** unterscheiden etwa acht von hundert Männern schlecht. Die Legende nennt darum die
  Wertung in Worten: bei Kategorien jeder Wert („sicher falsch“, „belegt“), bei Zahlen das Band mit
  „schlechter“ und „besser“ an den Enden. Wie hell die drei Töne sind, bestimmt das Thema.
- **Legende:** Bei einer Zahl (Verlauf oder Bewertung) zeigt sie unter den Stufen ein Band mit den Enden
  in Worten („weniger“, „mehr“ oder „schlechter“, „besser“).
- **Die Farben** kommen aus den Rollen des Themas (`useRoles`), gemischt in `canvas/scale.ts`. Der
  Akzent taugt nicht als warmes Ende, weil manche Themen ihn kühl machen (im Standardthema ist er
  türkis); darum endet der Verlauf in `warn`. Das be spex kit bleibt unverändert (Abschnitt 8).
- **Das Hohe fällt auf:** Bei Verlauf und Bewertung ist das obere Ende das hellere und kräftigere (beim
  Verlauf `warn`, das untere halb im Grund); „Jahre der Familie hier“ zeigt die alten Stammorte am
  deutlichsten (Nutzer).
- **„ohne Angabe“ zurücktreten lassen:** Bei manchen Eigenschaften überwiegt „ohne Angabe“ so, dass die
  bekannten Werte kaum zu sehen sind. Ein Schalter am Auge der Zeile „ohne Angabe“ in der Legende lässt
  sie zurücktreten, für jede Eigenschaft (`hideBlank`): Auf der Karte fallen sie aus den Tortenstücken
  (die bekannten Werte teilen den Kreis), im Baum werden sie fast so dunkel wie der Grund. Die Zahl in der
  Legende bleibt. Nicht betroffen ist „trifft nicht zu“: „die anderen“ bei Ja/Nein und was eine
  Eigenschaft eigens benennt („ohne Befund“, „der verbundene Baum“) sind Werte, keine fehlenden Angaben.
- **Stufen einer Zahl** (`canvas/steps.ts`): Alter, Kinderzahl, Belege, Medien und Entfernungen haben
  feste Stufen (`breaks` am Kriterium), die alle sinnvollen Werte abdecken, auch wenn die Daten nur
  einen Teil enthalten: das Heiratsalter „unter 18“, 18–21, 22–25, 26–29, 30–39, „ab 40“; das erreichte
  Alter 0, 1–4, 5–14, 15–39, 40–59, 60–79, „ab 80“. Leere Stufen stehen mit 0 in der Legende. Alle übrigen
  Zahlen (Jahre, Jahre der Familie hier …) bekommen gleich breite Stufen mit runder Breite (1, 2, 5, 10,
  20, 25, 50, 100 …) ab einer runden Zahl, etwa 1600–1699. Vorher teilte die Legende den Bereich der
  Daten in fünf gleiche Teile; sie begann beim kleinsten Wert, und ein Ausreißer verschob alle Stufen
  (Nutzer).
- **Leere Fragen** stehen nicht in der Tafel (auf der Karte etwa „Wie ist der Baum gebaut?“ beim Färben).
- **Gilt für beide Leinwände** und für die Ortsangaben der Karte (`diverging` in `map/facts.ts` ist die
  Skala „Zweiseitig“).

## 7. Wie es gebaut ist

- **Wo angeboten:** die Tabelle `OFFER` in `criteria/list.ts` (je Eigenschaft `f` Filtern, `m` Färben
  auf der Karte, `t` Färben im Baum), daraus `Criterion.offer`. Die Filter-Tafel lässt dazu alles mit
  `fixed` oder `bar` („Nachkommen von“) aus. `CritList` in `canvas/Panel.tsx` liest es. Die Ortsangaben
  tragen `offer` in `map/facts.ts`. „+ Eingrenzen“ der Kopfleiste und die übrigen Ansichten bleiben wie
  sie sind.
- **Hinweis in der Filter-Tafel**, unter „Eingrenzen nach“: „Nachname, Geschlecht, Beruf, Geburtsjahr,
  Nachkommen, Forschungsstand, Lücken und „mehrfach im Baum“ filtert die Kopfleiste oben.“ Ein Klick
  öffnet dort gleich das Eingrenzen (Ereignis `familydeck:open-filter` mit `add`).
- Ist nach etwas gefärbt oder gefiltert, das die Tafel nicht anbietet, steht es oben unter „Eingefärbt
  nach“ oder „Gilt jetzt“, abwählbar.
- **Lage fraglich** (`doubtful`) ersetzt die beiden Ortsangaben zur Lage, Skala Bewertung (rot gegen
  grau).
- **Skalen:** `better` (Zahl mit Wertung), `rate` (Kategorie mit Wertung je Wert, 0 schlecht bis 1 gut),
  `bad` (Ja/Nein, das schlecht ist) am Kriterium; ohne Angabe Kategorien, Verlauf oder Markierung nach
  der Art. `canvas/scale.ts` mischt (`runColour`, `rateColour`, `splitColour`), `canvas/show.ts` und die
  Ortsangaben in `views/Map.tsx` nutzen dieselben Funktionen.
- **Schwere der Befunde:** Jeder Befund trägt `sev` (`wrong`, `likely`, `odd`), bestimmt in
  `severityOf` (`review.ts`): sicher falsch sind die Arten, die nie stimmen können, und „vor der eigenen
  Geburt geheiratet“; wohl falsch Lebensdauer über 120, Geburten zu kurz nacheinander, Geschlecht passt
  nicht zur Rolle und jeder Satz „ein Datum falsch?“; alles andere auffällig. Die Eigenschaft „Schwere
  der Befunde“ nimmt je Person den schwersten. Eine Stelle statt 25: Die Sätze sagen die Schwere schon.

## 8. Offene Punkte

1. ~~Volle Liste auf Wunsch~~: entfällt. Die Filter-Tafel bietet fast alles an, die Färbe-Listen sind
   großzügig.
2. ~~Geschlecht im Baum färben~~: entschieden, wird angeboten (Nutzer, 2026-12-20). Viele Programme färben
   Männer und Frauen; im Baum hilft es beim Lesen der Paare.
3. ~~Geburtsjahr im Baum~~: nach dem gelockerten Maßstab angeboten.
4. ~~Töne des Verlaufs~~: entschieden (Nutzer): erst aus vorhandenen Rollen mischen (`info` nach `warn`)
   und in den Themen ansehen; das be spex kit nur ändern, wenn es nicht trägt.
5. **Befunde der Prüfung: nach Art oder nach Schwere färben?**

   *Was es heute gibt:* „Prüfen“ kennt 19 Arten von Befunden, etwa „Tod vor der Geburt“, „Jahr in der
   Zukunft“, „Eigener Vorfahr“, „Heiratsalter“, „Älter als 100 Jahre“, „Geburten zu kurz nacheinander“,
   „Weit weg von den Geschwistern geboren“. Die Eigenschaft „Befunde der Prüfung“ färbt nach der *Art*:
   die sechs häufigsten Arten je ein Ton, der Rest „andere Werte“, wer keinen Befund hat, grau. Hat eine
   Person mehrere Befunde, zählt der erste.

   *Das Problem:* Die Arten sagen nicht, wie schlimm es ist. Manche Befunde sind sicher falsch (Tod vor
   der Geburt, Jahr in der Zukunft, eigener Vorfahr, Heirat nach dem Tod), andere nur ungewöhnlich (älter
   als 100, Mutter mit 45). Oft steckt beides in derselben Art: „Heiratsalter“ meldet „vor der eigenen
   Geburt geheiratet“ (unmöglich), „mit 12 geheiratet: ein Datum falsch?“ (wohl falsch) und „mit 15
   geheiratet“ (auffällig). Die Texte der Befunde unterscheiden das schon, eine Angabe dafür gibt es
   nicht. Rot, gelb, grün nach der Art wäre deshalb falsch.

   *Was zu entscheiden ist:*

   | Weg | Was man sieht | Aufwand |
   |---|---|---|
   | **A** Nur nach Art (wie heute) | Welche Art von Fehler wo liegt; bei mehr als sechs Arten verschwimmt der Rest in „andere“ | keiner |
   | **B** Nur nach Schwere | rot *sicher falsch*, gelb *wohl falsch*, grün *auffällig*, grau ohne Befund; bei mehreren Befunden zählt der schwerste | jeder Befund bekommt beim Erzeugen eine Schwere (in `review.ts`, etwa 25 Stellen); „Prüfen“ kann danach auch sortieren |
   | **C** Beides als zwei Eigenschaften | „Befunde der Prüfung“ nach Art und „Schwere der Befunde“ als Bewertung | wie B, eine Eigenschaft mehr |

   Vorschlag **C**: Die Schwere zeigt auf einen Blick, wo sich wirklich Fehler häufen; die Art hilft
   beim Abarbeiten einer Sorte. Die Schwere nützt auch in „Prüfen“ selbst.

## 9. Abweichungen vom Entwurf

- Die Schwere wird nicht an jeder der etwa 25 Stellen gesetzt, an denen ein Befund entsteht, sondern
  einmal aus Art und Satz (`severityOf`). Gleiche Wirkung, eine Stelle zum Pflegen.
- Die Bewertung nimmt `danger`, `warn`, `ok`; die Mitte ist orange, nicht gelb (so sind die Rollen).
- „Prüfen“ sortiert noch nicht nach Schwere; die Angabe steht dafür bereit.
- Nebenbei behoben: Die Liste unter „+ Filter“ der Kopfleiste blieb unsichtbar, solange die
  Detailspalte zu war (eine Regel für die alte Auswahl in der Seitenleiste traf sie mit).
