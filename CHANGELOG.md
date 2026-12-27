# Changelog

## 0.7.1 (2026-12-27)

- **Mini-GOV herunterladen:** Ein Knopf lässt den Browser die neueste Gesamtdatei direkt laden, statt auf eine
  Seite mit rund 300 Dateien zu verweisen.
- **Meldungen beim Start:** Mini-GOV, Einlesebericht, Zeitfenster und erste Wahl der Bezugsperson verschwinden
  nicht mehr durch einen Klick daneben. Die Einführungskarten von Karte, Baum und Prüfen stehen mittig.
- **Bezugsperson:** Nach dem ersten Import fragt FamilyDeck nach ihr; oben rechts ist sie deutlicher zu erkennen
  (auch, ob sie automatisch gewählt ist).

## 0.7.0 (2026-12-26)

- **Einstieg, Einführung und Projektverwaltung:** „GEDCOM-Datei öffnen“ steht auf der Startseite und in den Menüs an
  erster Stelle und erklärt klar, dass dafür ein eigener Projektordner entsteht und die Originaldatei unverändert
  bleibt. Ein Klick auf das offene Projekt in der Seitenleiste öffnet ein eigenes Projekt-Menü (Öffnen, Wechseln,
  Zuletzt geöffnet, Projektinfo, Schließen); die Seitenleiste hat ein eigenes Ein-/Ausklapp-Symbol.
- **Kurze Einführung & Erstbesuch-Hinweise:** Eine freiwillige 7-Schritte-Einführung erklärt Idee, Filter,
  Bezugsperson, Seitenleiste, Karte, Baum, Prüfen/Konsolidieren und Grenzen. Beim ersten Besuch von Karte, Baum und
  Prüfen erscheint zusätzlich eine kleine, einmalige Einführungskarte; in den Einstellungen lassen sich alle
  Einführungshinweise jederzeit wieder aktivieren.
- **Optionale KI-Hilfen (nur nach eigener Einrichtung):** Ohne Einrichtung bleibt KI unsichtbar. Wer einen eigenen
  Zugang einrichtet und Projektdaten ausdrücklich freigibt (Lebende nur mit eigener zweiter Freigabe), kann in der
  KI-Spalte neben den Ansichten in eigenen Worten filtern, Fragen an den Stammbaum stellen (mit passenden „Blicken“),
  Befunde in „Prüfen“ erklären lassen und in der Werkstatt Berichte mit Satzprüfung gegen die Belege entwerfen.
- **Automatische Updates:** AppImage und die Windows-Installation prüfen beim Start auf neue Versionen und bieten
  Updates direkt an.
- **Kleinere Verbesserungen:** Personenliste scrollt unbegrenzt und per Tastatur; echte Versionsnummer und
  Projekt-Link im „Über“-Dialog; interne Meilenstein-Kürzel in Hinweisen durch „geplant“ ersetzt; langsamere Medien-
  und Berichtigungs-Aufgaben blockieren das Fenster nicht mehr.

## 0.6.3 (2026-12-22)

- **Windows-Installer in der Release:** `FamilyDeck_<Version>_x64-setup.exe` für Windows 10 und 11,
  je Nutzer, ohne Administratorrechte, unsigniert (SmartScreen warnt beim ersten Start, D57). Die
  Prüfsummen umfassen ihn mit; der Release-Text erklärt die Installation unter Windows.

## 0.5.0 (2026-12-20)

- **Karte und Baum: kürzere Listen, deutlichere Farben.** Die Färbe-Tafel bietet nur noch an, was auf
  der Leinwand etwas zeigt (Karte 32, Baum 38 statt aller 69 Eigenschaften); die Filter-Tafel lässt aus, was
  die Kopfleiste genauso filtert, und verweist dorthin. Zahlen färben in zwei Tönen von gedämpft nach
  hell, Bewertungen rot, orange, grün (Zahl der Belege, Forschungsstand, Güte des Geburtsdatums). Neu:
  „Schwere der Befunde“ (sicher falsch, wohl falsch, auffällig) und auf der Karte „Lage fraglich“.
- **Einfärben: „ohne Angabe“ zurücktreten lassen.** Das Auge an der Zeile „ohne Angabe“ der Legende nimmt
  die fehlenden Angaben aus den Tortenstücken der Karte und lässt sie im Baum zurücktreten, damit die
  bekannten Werte ihre Anteile zeigen. „Trifft nicht zu“ bleibt ein Wert. Leere Fragen stehen nicht
  mehr in der Tafel; auf der Karte färben „Als Kind gestorben“ und „Mutter um eine Geburt gestorben“
  nicht mehr (zu selten je Ort), „Zahl der Geschwister“ entfällt.
- **Einfärben erst mit dem Klick:** Der Zeiger auf einer Eigenschaft färbt die Leinwand nicht mehr vorab;
  Färbung und Legende erscheinen zusammen.
- **Einfärben: sinnvolle Stufen.** Alter, Kinderzahl, Belege und Entfernungen färben in festen Stufen, die
  alle sinnvollen Werte abdecken (Heiratsalter „unter 18“ bis „ab 40“); Jahre und andere Zahlen in runden
  Stufen wie 1600–1699 statt fünf gleicher Teile zwischen kleinstem und größtem Wert.
- **Behoben:** Die Liste unter „+ Filter“ in der Kopfleiste blieb unsichtbar, solange die Detailspalte
  zu war.
- **Karte und Baum: Filtern links, Einfärben rechts.** Statt einer Tafel für beides gibt es zwei: links „Filtern“
  mit dem, was gilt, und den Eigenschaften zum Eingrenzen, rechts „Einfärben“ mit Legende und den
  Eigenschaften zum Einfärben. Die Leiste ist dreigeteilt; „Gebiet aufziehen“ steht beim Filtern, die
  Angaben zum Ort („zuerst erfasst“, „Zuzug gegen Wegzug“ …) stehen als „Der Ort selbst“ in beiden Tafeln,
  „Ereignisse“ ist ein Menü. Taste `E` blendet die Färbe-Tafel ein und aus.
- **Karte: Wanderungen aus den Stationen eines Lebens.** Die Bögen zeigen jetzt jeden Ortswechsel einer Person,
  ohne den Weg zur Hochzeit; so erscheinen auch Flucht und Vertreibung, die bei den Umzügen der Generationen
  oft fehlten. Der Schalter dafür entfällt. Ändert man den Filter, bleibt der Kartenausschnitt stehen.
- **Rückmeldung beim Filtern:** Wer etwa auf der Karte „Eingrenzen“ wählt, sieht das Zeichen der Bedingung in
  den Filter oben fliegen und die Zahl sich ändern. Eine kurze Meldung sagt, was gefiltert ist, und bietet
  „Als Liste zeigen“, „Wo wirkt das?“ und „Zurück“. In der Navigation leuchten dabei die Ansichten auf,
  die dem Filter folgen; die Ausnahmen tragen einen durchgestrichenen Trichter. Jede Ansicht sagt oben, wie sie ihm folgt, „Prüfen“ und „Konsolidieren“,
  dass sie alle zeigen. Beim ersten Filter erklärt eine Blase, was der Filter ist.
- **Wanderungen zusammenfassen:** Auf der Karte verbinden die Bögen wahlweise Orte, Räume, Provinzen oder
  Länder (Menü „Wanderungen“, Vorgabe Räume). Viele einzelne Wege werden so zu wenigen Strömen, etwa
  „Deutschland → USA“; ein Klick auf einen Bogen filtert seine Personen. Ziele, die nur Provinz oder Land
  nennen, sind jetzt auf der Karte. Die Fußzeile nennt, was nicht als Pfeil gezeichnet ist.
- **„Was als Region zählt“** steht nicht mehr im Kartenmenü, wo es nichts änderte, sondern bei
  „Geburtsregion“ in der Tafel.
- **Orte:** Landschaften, die das Ortsverzeichnis nicht kannte, werden erkannt und nicht mehr in eine Stadt
  gelegt, die der Text daneben nennt. Gleichnamige Orte in verschiedenen Bundesländern bleiben zwei Orte. Die Gegend eines Ortes ist der
  Landkreis, in dem er liegt, vor einer genannten Landschaft, und sie wechselt nicht mehr zwischen zwei
  Importen derselben Datei. Ein Dorf in einer Landschaft und eines gleichen Namens in einem fernen Kreis
  desselben Bundeslandes bleiben zwei Orte; wie weit die Landschaft reicht, liest FamilyDeck aus der Datei.

## 0.4.0 (2026-12-19)

- **Zeitfenster für frühe Daten:** Reicht eine Datei weit zurück (Adels- und Sagenlinien), bietet FamilyDeck
  nach dem Einlesen an, wer vor einem gewählten Jahr geboren ist, auszublenden. Alle Ansichten außer „Prüfen“
  rechnen dann ohne diese Personen; ein Chip in der Kopfleiste zeigt das Zeitfenster und ändert es.
- **Ungewöhnliche Daten:** Wörter statt eines Datums („verstorben“, „jung gestorben“, „unbekannt“) werden
  gelesen und verstanden, ebenso kurze Spannen, „1750 oder 51“, „1700/1“, „n. Chr.“ und „v. Chr.“.
- **Alter, die nicht stimmen können,** zählen in keiner Zahl mehr: Heirat vor 12 oder vor der Geburt, Eltern
  zu jung oder zu alt, Jahre in der Zukunft. „Prüfen“ nennt sie; Platzhalter wie „NN“ oder „Unbekannt“ gelten
  nicht als Name.
- **Baum:** Fürstenhäuser mit vielen Ehen unter Verwandten zerreißen nicht mehr in weit getrennte Teile, und
  die Anordnung ist dort doppelt so schnell. Über 10.000 Personen ist der Baum ausgegraut und sagt warum.
- **Ladeanzeige** beim Wechsel der Ansicht nur noch, wo eine Ansicht länger als eine Sekunde braucht.
- **Steckbrief „Wo“ lesbarer:** Jeder Satz hat höchstens einen Verweis, auf der Zahl. Lange Wege einer Linie
  stehen kurz da („erster → 5 weitere → letzter“), der ganze Weg im Tooltip. Das Band der Regionen beschriftet
  nur breite Abschnitte. Unter jedem Bild steht nur noch, was gezählt ist; wie gezählt wird, klappt auf.
- **Tooltips überall nach einem Muster:** erst was das Element ist, dann in eigener Zeile einmal, was der Klick
  tut. Nichts steht mehr doppelt.
- **Lange Zeitspannen:** Achsen beschriften nur so dicht, wie Platz ist, auch bei Dateien, die vor Christus
  beginnen; in der Statistik überlagern sich Jahreszahlen und Fallzahlen nicht mehr. Jahre vor Christus heißen
  „320 v. Chr.“ statt „-320“.
- **Große Dateien schneller:** Das erste Öffnen einer Datei mit vielen Ortsnamen dauert einen Bruchteil der
  Zeit (bei 200.000 Personen rund 1 Minute statt über 6). Der Verlauf rechnet seine Karten je Jahrzehnt in
  einem Durchgang, und die Umzüge rechnen jeden Lebensmittelpunkt nur einmal.

## 0.3.4 (2026-12-18)

- **Farbthemen, zweite Runde:** Sonne und Venus sind neu, „Automatisch“ zeigt Sonne im hellen und Venus im dunklen
  System. Schiefer ersetzt Vulkan und bleibt die Vorgabe, Dämmerung ersetzt Fjord. Klippe ist ruhiger, Wald weniger
  grün mit goldgelbem Akzent, die Schrift von Mond weicher. Düne, Bernstein und Fjord entfallen; wer eines davon
  gewählt hatte, folgt wieder hell oder dunkel des Systems.

## 0.3.3 (2026-12-14)

- **Vollständigkeit der Erfassung:** Eine neue Karte in der Statistik zeigt je Jahrzehnt, wie viele Personen
  Geburtsdatum, Sterbedatum, beide Eltern und eine Quelle haben; ein Klick zeigt, wem es fehlt. Dasselbe Bild
  steht im Steckbrief unter „Wann“.
- **Lebensspannen über 120 Jahre** sind ein eigener Befund in „Prüfen“ und zählen in keinem Diagramm und keinem
  Mittelwert mehr.
- **Räume** heißen überall kurz „~ Bremen“ statt „Raum um Bremen“; englisch heißt die Ebene „Area“.
- **Verlauf:** Die Ziele der Auswanderer stehen hinter den Bändern ihrer Linie statt darüber.
- **GEDCOM 7.0:** Notizen, Datumsbemerkungen, Medien und Kennungen der neuen Fassung werden gelesen wie in 5.5.1;
  ein doppeltes `@@` im Text wird zu `@`.

## 0.3.2 (2026-12-13)

- **Verlorene Umlaute:** Schreibt eine Datei selbst „�“, weil ein Programm Umlaute und Akzente vorher
  verloren hat, sagt der Einlesebericht das. Ortsnamen werden aus den Ortsverzeichnissen ergänzt
  („M�nchen“ wird München), die Datei bleibt unverändert.
- **Orte ohne weitere Angaben:** Ein bloßer Name wie „Essex“ oder „Herefordshire“ landet nicht mehr in
  Amerika, nur weil das Mini-GOV dort einen Ort dieses Namens kennt: Liegt er weit weg von der Familie,
  bleibt er ohne Lage und wartet in „Prüfen“.
- **Wanderungen der Generationen:** Die Bögen der Karte führen vom Lebensmittelpunkt der Eltern zum
  eigenen. Lebensmittelpunkt ist, wo die Kinder geboren wurden, sonst wo jemand wohnte oder starb. Eine
  Heirat in einem anderen Ort ist keine Wanderung mehr; sie verortet nur noch, wer sonst keinen Ort hat.
  Übersicht, Verlauf und der Filter „Umzug“ zählen nach denselben Regeln. Die Stationen eines Lebens
  lassen sich auf der Karte zuschalten.
- **Konsolidieren:** ein eigener Bereich neben „Prüfen“. Die Bereiche für Orte, Namen, Daten und Dubletten
  sind angedeutet (E10); „Ausgabe“ schreibt schon eine Kopie der GEDCOM-Datei mit den ergänzten
  Ortsnamen. Unter dem Knopf steht genau, was die Kopie ändert und was sie lässt.
- **Güte:** Der Ladebildschirm zeigt laufend, wie viele Orte sicher, offen und ohne Lage sind. Nach dem
  Import einer neuen Datei fasst ein Dialog zusammen, wie gut Zeichen, Aufbau, Daten, Orte und Medien sind;
  dieselbe Bewertung steht im Steckbrief unter „Güte“.

## 0.3.1 (2026-12-13)

- **Laden:** Der Ladebildschirm sagt, was gerade geschieht, beim Verorten mit „n von m“ und Balken; dazu
  ein Satz im Ton des Themas („Staubige Kirchenbücher aufschlagen …“), darunter klein der nüchterne Schritt.
- **Webseite statt Datei:** Eine heruntergeladene Seite, die nur auf `.ged` endet, wird als solche erkannt,
  mit dem Hinweis, wie man an die Datei selbst kommt.
- **Dateiwahl:** Der Dialog öffnet im Ordner, aus dem zuletzt eine GEDCOM-Datei gewählt wurde.

## 0.3.0 (2026-12-13)

- **Verlauf:** eine Achse aus Jahrzehnten mit Karte je Jahrzehnt, Kennzahlen und Diagrammen unter einem
  gemeinsamen Zeitcursor.
- **Umzüge und Linien:** Umzüge nach Art (Auswanderung, Zuzug, weit, Nähe), Linien einer Abstammung mit ihrem
  Weg je Generation; beide auch als Filter.
- **Räume:** Orte geografisch gebündelt als „Raum um X“, die neue Vorgabe-Ebene neben Gegend und Provinz.
- **Ortsauskunft:** ein Blatt mit allem, was über einen Ort bekannt ist.
- **Orte nach einem Regelsatz:** Nachbarn im Text zuerst, dann Kreis, dann die übrigen Orte der Familie;
  ein genannter Staat entscheidet, was ein Name meint, auch für frühere Staaten und ihre Länder; Landschaften
  liegen, wo ihre Orte liegen; „Gemeinde X“ und „X“ sind ein Ort. Mit Mini-GOV auch Orte in den USA und
  anderen Ländern.
- **Prüfen:** Befunde zu Orten (Text widerspricht dem Verzeichnis, weit weg von der eigenen Landschaft, nur
  beim Nachbarn oder im Kreis verortet) und ein Hinweis auf das Mini-GOV, wenn Orte fehlen.
- **Statistik ehrlich:** Median und mittlere Hälfte statt Durchschnitt, Fallzahl unter jedem Balken, dünne
  Gruppen blass, zu kleine als einzelne Fälle; Lebensspanne auch ohne direkte Vorfahren; Kinderzahl als
  Anteile je Familiengröße. Keine Sterbekurve mehr in der Übersicht: Sie las sich wie eine Sterberate.
- **Karte:** Pfeile in vier Stärken nach der Zahl der Personen, mit Legende.
- **Oberfläche:** einheitliche Abschnitte und Überschriften, die Auswahl in der Kopfleiste, einklappbare
  Seitenleisten.

## 0.2.0 (2026-12-12)

- **Karte & Zeit** für echte Projekte: Umrisse ohne Netzzugriff, Flüsse, Kacheln auf Wunsch, Kreise
  eingefärbt nach Eigenschaften der Orte, Filter nach Ort, Umkreis und Gebiet.
- **Baum-Leinwand:** der ganze Baum stufenlos zoombar, Stammbäume als Flächen, Einfärben und Filtern.
- Orte nach dem, was ihr Text sagt, mit Kreisen und Kreisstädten; Konzept für das Konsolidieren.
- Vorbereitung für Windows.

## 0.1.0 (2026-12-12)

- Erste Vorabversion: Projekt öffnen, Import in `project.db`, Übersicht, Personen, Statistik, Vergleich,
  Graph, Prüfen und Medien mit Betrachter; Demo-Projekt; Pakete `.deb` und AppImage.
