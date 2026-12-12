# Abschnitte und Überschriften

Stand 2026-12-12, zweite Fassung nach Rückmeldung des Nutzers. Umgesetzt für Details (Person, Ort, Medium,
Anmerkung), das Ortsblatt, Dialoge samt Einstellungen, die Tafel und die Menüs der Leinwände. Bild dazu: `.scratch/abschnitte/index.html`
(erfundene Daten, hell und dunkel).

Ziel: Jede Fläche mit Überschriften sieht gleich aus und liest sich gleich, ob Details zu Person oder Ort,
Blatt, Dialog, Einstellungen oder Menü. Man erkennt auf einen Blick, was Überschrift ist, was man tun
kann, was wichtig ist und was Beiwerk.

## 1. Befund

Heute gibt es nebeneinander:

| Was | Formen heute |
|---|---|
| Überschrift eines Abschnitts | kleine graue Großbuchstaben (`.cap`, 47 Stellen); kräftig in normaler Schreibweise (Menüs der Leinwände); `h3` mit eigenem Abstand je Stelle (Dialoge); Kartenkopf (`.card > h3`); Kapitel im Steckbrief |
| Trennung von Abschnitten | nur Abstand (Details); Linie (Menüs); Karte mit Rahmen (Übersicht); farbiger Rand (eigene Daten) |
| Aktionen | `.act` (Text mit Zeichen, zwischen Titel und Angaben), `.btn`, `.lnk` (Text), `.olink` (Pille), `.ib` (nur Zeichen); dieselbe Art Aktion sieht je Fläche anders aus |
| Erläuterung | `.unc`, `p.note`, `em` in Menüzeilen, je eigene Größe |

Die kleinen grauen Großbuchstaben sind das schwächste Glied: Sie sind die leiseste Schrift der Fläche und
sollen doch gliedern. Aktionen stehen teils mitten zwischen Angaben.

## 2. Sechs Bausteine

1. **Kopfzeile:** eine je Fläche, farblich leicht vom Inhalt abgesetzt. Darin die Art des Gegenstands als
   kleine Marke in Akzentfarbe („Person“, „Ort“) mit dem Zustand daneben, der Name groß, darunter eine
   Zeile mit der Kernangabe.
2. **Aktionsleiste:** was man mit dem Gegenstand tun kann, als eigene Zeile direkt unter der Kopfzeile.
   Farbiges Zeichen, Text in Tinte (`.act`). Aktionen stehen nie zwischen den Angaben.
3. **Abschnitt:** Überschrift in normaler Schreibweise, 13,5 px, kräftig, in Tinte. Dahinter optional die
   Anzahl in Grau. Eine Aktion, die nur diesen Abschnitt betrifft, steht rechts in der Zeile der
   Überschrift. Die Erläuterung steht direkt unter der Überschrift, klein und grau, vor dem Inhalt.
   Zwischen zwei Abschnitten liegt genau eine Linie, eine Stufe kräftiger als die übrigen Linien, mit
   gut 15 px Luft darüber und darunter; sonst kein Rahmen, kein Kasten.
4. **Angaben:** Bezeichnung grau, Wert in Tinte, als Raster. Die eine Angabe, auf die es ankommt, kräftig
   (`.key`); Nebensächliches klein und grau (`.minor`). Kleine Großbuchstaben bleiben nur als **Etikett**
   innerhalb eines Abschnitts („Eltern“, „Kinder“), nie als Überschrift.
5. **Verweise:** ruhig wie die Aktionen: ein farbiges Zeichen sagt, wohin es geht (in der App, Seite
   außen, Suche außen), der Text bleibt in Tinte. Der Hover liegt über dem ganzen Text; Innenabstand und
   gleich großer negativer Außenabstand halten alles an seinem Platz. Keine Pillen, keine Akzentschrift.
6. **Fußzeile:** wo es Knöpfe oder Status gibt, abgesetzt wie die Kopfzeile. Status und Hinweise links,
   Knöpfe rechts, höchstens ein Hauptknopf (`.btn.pri`). Knöpfe nur aus Zeichen (`.ib`) nur in Leisten
   und in der Zeile einer Überschrift.

In der Kopfzeile steht nur, was den Gegenstand benennt: Art, Name, eine Kernangabe (Lebensdaten,
Koordinaten). Herkunft, vollständige Schreibweise und Kennungen stehen in einem Abschnitt oder der Fußzeile.

Unverändert: der farbige Rand für eigene Daten, das Kennzeichen „geplant“, die Karten der Übersicht (ihr
Kopf ist eine Kopfzeile, Baustein 1, ihr Inneres folgt den Bausteinen 3 bis 5).

## 3. Wo was gilt

| Fläche | Kopfzeile | Aktionsleiste | Abschnitte |
|---|---|---|---|
| Details zu Person, Ort, Familie, Medium (Seitenleiste) | ja | ja | ja |
| Blatt (Über diesen Ort) | ja | ja, sobald es Handgriffe hat | ja |
| Dialog (Einstellungen, Medienordner, Mini-GOV) | Kopf des Dialogs | nein, Knöpfe in der Fußzeile | ja |
| Menü der Leinwände, Tafel „Einfärben und Filtern“ | nein | nein | ja (ist schon so) |
| Rechtsklick-Menü | Kopfzeile wie ein Etikett | – | Linie zwischen Gruppen |
| Karten der Übersicht, Kapitel des Steckbriefs | eigener Kopf, bleibt | – | innen ja |

## 4. Umsetzung

Die Bausteine sind Klassen in `src/index.css` (Block „Sections and headings“), keine eigenen Bauteile: Die
Flächen hatten die Struktur schon, nur jede mit eigenem Aussehen.

| Baustein | Klasse |
|---|---|
| Kopfzeile | `.ih`, darin `.kind` mit der Marke `<b>`; im Dialog `.dh` |
| Aktionsleiste | `.acts` mit `.act`; was schreibt (zusammenlegen, korrigieren, anmerken), steht am Ende abgesetzt in `.wr`, nur als Zeichen mit Tooltip (`.act.ico`) |
| Abschnitt | `.sec` (eigene Daten `.own`) mit `.cap` als Überschrift, Anzahl `.n`, Erläuterung `.sec-note`; im Dialog `.db > .cap`, in den Einstellungen `.setc > .cap`, in Menüs `QGroup` |
| Angaben | `.kv`; Paare aus einer Liste als `.kvp` |
| Verweise | `.lnk` innerhalb eines Abschnitts (Zeichen davor per CSS), nach außen `.olink` mit Zeichen |
| Aufklappbares | `details.fold`: eine Liste, die nur manche lesen wollen (Schreibweisen eines Ortes) |
| Fußzeile | `.ifoot` in den Details, `.df` im Dialog, Hinweise darin als `.info` |

Farben: `--kd-band` (Kopf- und Fußzeile), `--kd-sep` (Linie zwischen Abschnitten).

`.cap` außerhalb eines Abschnitts bleibt das kleine Etikett in Großbuchstaben (Kopf der Seitenleisten,
Rechtsklick-Menü, Übersicht). Nicht angefasst: Karten der Übersicht, Kapitel des Steckbriefs, Ansicht
„Prüfen“.

Noch anzusehen: schmale Seitenleiste mit vielen Aktionen, helles Thema, Tastaturfokus.

## 5. Kopfleisten des Fensters

Jede Spalte hat eine Kopfleiste gleicher Höhe, um den Inhalt liegt kein Rahmen mehr.

| Spalte | Kopfleiste |
|---|---|
| links | App-Name (Sprung zur Übersicht), Zuklappen, Schnelleinstellungen, Menü |
| Mitte | Name der Ansicht, ihre Umschalter, in der Mitte die Auswahl, rechts die Frage der Ansicht |
| rechts | Ausgangsperson (Klick: ihre Details) mit „andere wählen“, Zuklappen |

Die Auswahl steht als Zusammenfassung (Zeichen der Bedingungen, Zahl der Personen) mit Zurücksetzen daneben;
ein Klick klappt die Bedingungen auf („+ Bedingung“, „nicht“, Zurück, als Gruppe speichern). Ohne Bedingung
steht dort nur „+ Filter“. Zugeklappt zeigt die rechte Leiste ein Zeichen für die Ausgangsperson.

Die Navigation hat vier Gruppen, getrennt durch Linien und je mit eigener Farbe der Zeichen: Übersicht;
Personen, Medien, Statistik, Vergleich, Graph; Karte & Zeit, Baum; Prüfen, Konsolidieren, Anmerkungen
(`NAV_GROUPS` in `Frame.tsx`). Das Logo klappt sie auf und zu, der Name führt zur Übersicht.

Beide Seitenleisten klappen ein, überall gleich: die Navigation auf einen Streifen mit den Zeichen der
Ansichten (ein Klick wechselt weiter die Ansicht), die rechte Leiste auf einen Streifen mit Aufklappen, der
Fahne der Ausgangsperson und dem Namen dessen, was die Details zeigen.

Baum und Karte sind Ansichten wie alle anderen, mit derselben Kopfleiste und denselben Leisten. Zwei
Unterschiede: Der Zustand der Leisten wird für die Leinwände getrennt gemerkt (dort anfangs zugeklappt,
sonst offen), und die aufgeklappten Details liegen dort über dem rechten Rand, statt die Leinwand schmaler
zu machen, damit der Baum nicht bei jedem Klick auf eine Person rückt. „Alle Bedienelemente weg“ (B) nimmt
auch Kopfleiste und Leisten.

Das Projekt merkt sich, wessen Details zuletzt offen waren (`lastPerson` in den Projektwerten); der Baum
öffnet mit dieser Person, sonst mit der Ausgangsperson.
