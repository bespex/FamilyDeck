# Abschnitte und Überschriften

Stand 2026-12-12. Entwurf, noch nicht umgesetzt (T75). Bild dazu: `.scratch/abschnitte/index.html`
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

1. **Titel:** einer je Fläche. Art des Gegenstands klein darüber („Person · belegt“), Name groß, darunter
   eine Zeile mit der Kernangabe.
2. **Aktionsleiste:** was man mit dem Gegenstand tun kann, als eigene Zeile direkt unter dem Titel, mit
   einer Linie darüber und darunter und leicht abgesetztem Grund. Text mit Zeichen (`.act`). Aktionen
   stehen nie zwischen den Angaben.
3. **Abschnitt:** Überschrift in normaler Schreibweise, 13,5 px, kräftig, in Tinte. Dahinter optional die
   Anzahl in Grau. Eine Aktion, die nur diesen Abschnitt betrifft, steht rechts in der Zeile der
   Überschrift. Die Erläuterung steht direkt unter der Überschrift, klein und grau, vor dem Inhalt.
   Zwischen zwei Abschnitten liegt genau eine Linie; sonst kein Rahmen, kein Kasten.
4. **Angaben:** Bezeichnung grau, Wert in Tinte, als Raster. Die eine Angabe, auf die es ankommt, kräftig
   (`.key`); Nebensächliches klein und grau (`.minor`). Kleine Großbuchstaben bleiben nur als **Etikett**
   innerhalb eines Abschnitts („Eltern“, „Kinder“), nie als Überschrift.
5. **Verweise:** in der App Text in Akzentfarbe ohne Rahmen (`.lnk`); nach außen eine Pille mit Zeichen,
   Pfeil für eine Seite, Lupe für eine Suche (`.olink`).
6. **Knöpfe:** höchstens ein Hauptknopf je Fläche (`.btn.pri`), im Fuß eines Dialogs; alle anderen ruhig.
   Knöpfe nur aus Zeichen (`.ib`) nur in Leisten und in der Zeile einer Überschrift.

Unverändert: der farbige Rand für eigene Daten, das Kennzeichen „geplant“, die Karten der Übersicht (ihr
Kopf ist ein Titel, Baustein 1, ihr Inneres folgt den Bausteinen 3 bis 5).

## 3. Wo was gilt

| Fläche | Titel | Aktionsleiste | Abschnitte |
|---|---|---|---|
| Details zu Person, Ort, Familie, Medium (Seitenleiste) | ja | ja | ja |
| Blatt (Über diesen Ort) | ja | ja, sobald es Handgriffe hat | ja |
| Dialog (Einstellungen, Medienordner, Mini-GOV) | Kopf des Dialogs | nein, Hauptknopf im Fuß | ja |
| Menü der Leinwände, Tafel „Einfärben und Filtern“ | nein | nein | ja (ist schon so) |
| Rechtsklick-Menü | Kopfzeile wie ein Etikett | – | Linie zwischen Gruppen |
| Karten der Übersicht, Kapitel des Steckbriefs | eigener Kopf, bleibt | – | innen ja |

## 4. Umsetzung

Ein Satz Bauteile statt Klassen je Stelle, in `src/components/Section.tsx`: `Section` (Überschrift,
Anzahl, Aktion, Erläuterung), `Facts`, `ActionBar`, `Label`; `QGroup` der Leinwand-Menüs geht darin auf.
Reihenfolge: Bauteile und Stil; Details zu Person und Ort; Blatt und Dialoge; Tafel und Menüs; zuletzt
die alten Klassen entfernen (`.sec`, `.cap` als Überschrift, die Abstände je Stelle).

Zu prüfen beim Bau: schmale Seitenleiste (350 px) mit Aktionsleiste und langen Namen; helles Thema;
Tastaturfokus der Aktionen.
