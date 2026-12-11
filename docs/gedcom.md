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

Medien selbst liegen nicht in der Datei, nur ihre Beschreibung. Ancestry-Bilder bleiben Verweise.

## 6. Weitere Dialekte (später)

MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`). Jeder Dialekt bekommt erfundene Testdateien
in `testdata/` mit genau den gefundenen Eigenheiten.
