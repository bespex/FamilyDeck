# GEDCOM: toleranter Import und Dialekte

Stand 2026-12-11.

## 1. Grundsatz (D6)

Eine GEDCOM-Datei wird nie wegen Abweichungen abgelehnt. Abgelehnt wird nur, was gar nicht als GEDCOM
lesbar ist. Alles andere wird **verstanden** (Standard oder Dialekt), **aufbewahrt** (unbekannte Tags in
`imp_raw`) oder **übersprungen** (kaputte Zeilen), und der Import-Bericht nennt es mit Zeilennummer.

## 2. Schichten des Lesers

| Schicht | Aufgabe | Toleranz |
|---|---|---|
| Zeichen | Kodierung erkennen (UTF-8, UTF-16, ANSEL, ANSI/CP1252), BOM | `CHAR` im Kopf ist ein Hinweis, kein Gesetz |
| Zeilen | Stufe, XREF, Tag, Wert | CRLF, LF und CR gemischt; Zeilen über 255 Zeichen; Leerzeilen; fehlende Stufe überspringen |
| Datensätze | Baum je `0`-Zeile, `CONT`/`CONC` zusammenfügen | Stufensprünge, verwaiste Zeilen |
| Bedeutung | Standard 5.5.1 und 7.0 auf das Modell abbilden | unbekannte Tags aufbewahren |
| Dialekt | herstellereigene Tags und Eigenheiten | erkannt an `HEAD.SOUR`, nur im Modul `dialect/<name>` |

## 3. Datumsleser

Gelesen wird zuerst die Standardform, dann tolerant:

- Monate englisch und **deutsch**, abgekürzt und ausgeschrieben, in jeder Schreibung (`MAR`, `Mar`,
  `March`, `Mär`, `März`, `Sept`, `Okt`, `Dez`);
- Zusätze englisch und deutsch: `ABT`/`Abt.`/`um`/`etwa`, `BEF`/`vor`, `AFT`/`nach`, `BET … AND …`/
  `zwischen … und …`, `FROM … TO …`/`von … bis …`, `EST`, `CAL`;
- Zahlenformen `14.3.1852`, `1852-03-14`;
- alles andere bleibt Text: Art „nur Text“, das Jahr wird herausgelesen, wenn es eindeutig ist, sonst
  zählt das Ereignis als undatiert. Der Bericht listet solche Fälle.

Jedes Datum ergibt frühesten und spätesten Tag. „um 1850“ heißt 1845–1855 (einstellbar), „vor 1790“
heißt ab 50 Jahre davor.

## 4. Orte

Ort ist Freitext mit Kommas, meist vom Kleinen zum Großen (`Ort, Kreis, Land, Staat`). Die Zahl der Teile
schwankt in derselben Datei von 1 bis 7. Der Leser zerlegt, bildet einen normalisierten Schlüssel
(Kleinschreibung, Umlaute, Abkürzungen wie „Kr.“, „Ostpr.“) und überlässt die Auflösung zu Koordinaten
dem Ortsdienst (`docs/online-dienste.md`).

## 5. Ancestry-Dialekt

Erkannt an `HEAD.SOUR` = `Ancestry.com Family Trees`. Befunde aus den beiden Beispieldateien des Nutzers
(Export 2025.08, GEDCOM 5.5.1, UTF-8; rund 535 und 1 424 Personen):

| Merkmal | Befund | Umgang |
|---|---|---|
| XREF | Personen `@I<12 Ziffern>@`, Familien `@F…@`, Quellen `@S…@`, Medien `@O…@`, Repos `@R…@` | Personen-ID als Schlüssel fürs Wiedererkennen (prüfen) |
| Datum | deutsche Monatsnamen („Mär“, „Okt“), gemischt mit englischen in allen Schreibungen; „vor“, „um“, „nach“, „Abt.“; vereinzelt Freitext mit Personenangaben im Datumsfeld | Datumsleser, Abschnitt 3 |
| Zeilen | CRLF und LF gemischt, gut 100 Zeilen über 255 Zeichen | Zeilenschicht |
| `_APID` | an Quellenzitaten (Stufe 2 und 3), Form `<Zahl>:<Datenbank>:<Datensatz>` | als Verweis auf den Ancestry-Datensatz speichern, Link anzeigen |
| `_MTTAG` | eigene Datensätze `@T…@ _MTTAG` mit `NAME` und Kategorie `_MTCAT`, Personen verweisen darauf | als Tags aus dem Quellprogramm (`imp_tag`), nicht als eigene Tags |
| `_WLNK` | Weblink an Person mit `TITL` und `NOTE` (URL) | `imp_link`, in der Seitenleiste unter Belege |
| `_EMPLOY`, `_MILT`, `_DCAUSE`, `_FUN`, `_INIT` | Beschäftigung, Militär, Todesursache, Beerdigung, Einweihung | als Ereignis bzw. Fakt |
| `EVEN`/`FACT` mit `TYPE` | freie Ereignisse, u. a. `Arrival`, `Departure` | Arrival/Departure zählen als Wanderung |
| `_PRIM`, `_OID`, `_CREA`, `_USER`, `_ATL`, `_ENCR`, `_STYPE`, `_SIZE`, `_WDTH`, `_HGHT`, `_MTYPE`, `_ORIG`, `_DSCR`, `_LKID`, `_MSER`, `_ALBU` | Medienverwaltung | Hauptbild (`_PRIM`) nutzen, Rest aufbewahren |
| `_META` | XML-Schnipsel (Transkription, Persona) | aufbewahren, später auswerten |
| `_SREL` | Beziehung in Familie | prüfen, wenn Beispiele vorliegen |
| Standardereignisse | `BIRT`, `DEAT`, `MARR`, `BAPM`, `CHR`, `BURI`, `RESI`, `CONF`, `ENGA`, `EMIG`, `ADOP`, `GRAD`, `OCCU` | Standard |
| fehlt | keine `PEDI`-Angaben, kaum `OCCU` (Berufe stehen in `_EMPLOY`) | Kindschaft gilt als leiblich, wenn nichts anderes angegeben |

Medien selbst liegen nicht in der Datei, nur ihre Beschreibung. Im Ancestry-Export ist `FILE` leer; ein
Medium hat nur Titel, Format, Maße und die Ancestry-Kennung `_OID`. Download-Links
(`mediasvc.ancestry.com`) kommen praktisch nicht vor, ein Abruf bräuchte die nicht öffentliche
Ancestry-Schnittstelle. KinDeck holt deshalb nichts von Ancestry; es zeigt solche Medien mit Titel als
„ohne Datei“ und verknüpft lokale Dateien (Abschnitt 6, D8). Wer Medien aus Ancestry braucht, exportiert
über ein Programm mit Ancestry-Abgleich (z. B. RootsMagic), das sie mit relativen Pfaden ablegt.

## 6. Medien und Dateiverweise (D8)

KinDeck zeigt Medien, die als Datei auf dem Rechner liegen. Es liest sie nur, kopiert, verschiebt oder
löscht nie etwas und schickt nichts ins Netz.

**Formen von `FILE`**, die der Leser versteht:

| Form | Beispiel (erfunden) | Auflösung |
|---|---|---|
| relativ mit Ordner | `Medien\Taufe 1871.jpg`, `Medien/Taufe 1871.jpg` | relativ zum Ordner der GEDCOM-Datei |
| nur Dateiname | `Taufe 1871.jpg` | im Ordner der GEDCOM-Datei, dann in den Medienordnern |
| absolut, Linux | `/home/x/Ahnen/Taufe.jpg` | wie angegeben |
| absolut, Windows | `C:\Ahnen\Medien\Taufe.jpg` | über eine Pfadersetzung (`C:\Ahnen` → `/home/x/Ahnen`), sonst Suche nach Dateiname |
| `file://`-URI | `file:///home/x/Taufe.jpg` | dekodieren, dann wie absolut |
| URL | `https://…` | bleibt Weblink, wird nicht geladen |

**Auflösung, in dieser Reihenfolge:**

1. Trennzeichen vereinheitlichen (`\` → `/`), Unicode normalisieren (NFC), `./` und `..` auflösen.
2. Relativ zum **Ordner, aus dem die GEDCOM-Datei eingespielt wurde**, nicht zur Kopie im Projekt. Der
   Ordner steht je Import in `import_run`; ein späterer Import aus einem anderen Ordner gilt für sich.
3. Pfadersetzungen und weitere **Medienordner** aus den eigenen Daten des Projekts (`usr_media_root`).
4. Nicht gefunden: dieselbe Prüfung ohne Unterscheidung von Groß- und Kleinschreibung (Exporte aus
   Windows), dann Suche nach dem Dateinamen in den Medienordnern. Ein eindeutiger Treffer gilt, mehrere
   Treffer kommen zur Auswahl in „Prüfen“.
5. Bleibt der Verweis offen, steht er mit Originaltext als „fehlt“ im Bericht. Der Import bricht nicht ab (D6).

Dieselbe Datei kann an vielen Stellen verwiesen sein (Person, Ereignis, Quelle). Sie ist ein Medium mit
mehreren Verknüpfungen. Medien folgen beim Re-Import ihrem aufgelösten Pfad, Verknüpfungen den Personen.

**Anzeige:** Vorschaubilder für Bilder und die erste PDF-Seite, abgelegt im Cache des Rechners
(`~/.cache/kindeck`, nicht im Projekt). Öffnen im Programm des Systems. Der Bericht und „Prüfen“ nennen
gefunden, fehlt und mehrdeutig; Klick zeigt die betroffenen Personen.

**Ablage:** Medien gehören in den Projektordner (D9, `docs/architektur.md` Abschnitt 2). Liegen sie
außerhalb, verschiebt oder kopiert KinDeck sie auf Rückfrage nach `media/` und merkt sich die Umleitung in
`.kindeck/media.json`; die GEDCOM-Datei bleibt unverändert.

**Befund aus einem RootsMagic-Export des Nutzers** (Struktur): 2 076 Verweise in eingebetteten `OBJE`
(Stufe 1 bis 3, keine `OBJE`-Datensätze), alle relativ mit Windows-Trennzeichen, alle mit Leerzeichen,
67 mit Umlauten. Alle Ziele liegen in einem Unterordner neben der GEDCOM-Datei und sind auflösbar; gut
400 Dateien werden mehrfach verwiesen. Endungen: jpg, pdf, png, html.

### Woran Medien hängen (Befund)

Ausgezählt in den drei Beispieldateien, nur Struktur:

| Anker des `OBJE` | RootsMagic | Ancestry 1 | Ancestry 2 |
|---|---:|---:|---:|
| Person direkt (`INDI`) | 1 101 | 1 245 | 597 |
| Ereignis direkt (`INDI/BIRT`, `FAM/MARR`, …) | 231 | 214 | 76 |
| Beleg unter einem Ereignis (`BIRT/SOUR`, …) | 396 | 269 | 109 |
| Beleg sonst (`NAME/SOUR`, `SEX/SOUR`, `INDI/SOUR`) | 348 | 518 | 161 |
| Herstellereigenes (`_EMPLOY`, `_MILT`, `_ALBU`, …) | 0 | 3 | 9 |
| zusammen | 2 076 | 2 249 | 952 |

- Ancestry hängt Medien auch an eigene Ereignisse (`_EMPLOY`, `_MILT`); das Dialekt-Modul ordnet sie
  den Ereignissen zu. `_ALBU` sind Alben, die der Nutzer selbst angelegt hat: eine sichere Gruppe, wenn
  es sie gibt.
- Art des Inhalts: RootsMagic schreibt `_TYPE photo` oder `document`, genau passend zum Format
  (Bilder gegen PDF und HTML); Ancestry schreibt `TYPE image` oder `story`. Ob ein Bild ein Porträt
  oder ein Kirchenbuch zeigt, steht nirgends.
- Eigenes Datum: RootsMagic `_DATE` bei 231 Verweisen (so viele, wie direkt an Ereignissen hängen; ob es
  deren Datum wiederholt, ist noch zu prüfen), Ancestry keines. Sonst trägt das Ereignis das Jahr.
- Daraus folgt die Gliederung nach Anker in `docs/konzept.md` (Medien gliedern).

## 7. RootsMagic-Dialekt

Erkannt an `HEAD.SOUR` = `RootsMagic`. Befunde aus einem Export des Nutzers (GEDCOM 5.5.1, UTF-8 mit
BOM, CRLF; rund 1 400 Personen):

| Merkmal | Befund | Umgang |
|---|---|---|
| XREF | fortlaufend `@I1@`, `@I2@` … | nicht als dauerhafter Schlüssel, nur mit Plausibilität |
| `_UID` | an jeder Person | sicherer Schlüssel fürs Wiedererkennen |
| `_AMTID` | an jeder Person, Form `<Personen-ID>:<Zahl>:<Baum-ID>`; die Personen-ID stimmt bei allen Personen mit dem XREF des Ancestry-Exports desselben Baums überein | Ancestry-Personen-ID als Schlüssel, verbindet Ancestry- und RootsMagic-Exporte |
| Medien | eingebettete `OBJE` mit `FILE`, `FORM`, `TITL`, `_TYPE`, `_PRIM`, `_SCBK` | Abschnitt 6; `_PRIM` = Hauptbild, `_SCBK` aufbewahren |
| `_TMPLT`, `_STMPLT`, `_BIBL`, `_SUBQ` | Quellvorlagen mit Feldern | aufbewahren, Bibliografie (`_BIBL`) als Anzeigetext |
| `_WEBTAG` | Weblinks | `imp_link` |
| `_DATE`, `_EVDEF`, `_FREL`, `_MREL` | Sortierdatum, Ereignisdefinitionen, Beziehung zu Vater und Mutter | `_FREL`/`_MREL` als Art der Kindschaft, Rest aufbewahren |

## 8. Weitere Dialekte (später)

MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`). Jeder Dialekt bekommt erfundene Testdateien
in `testdata/` mit genau den gefundenen Eigenheiten.
