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

Alle fünf Schichten stehen (`gedcom::decode`, `parse_line`, `records::read`, `meaning::interpret`,
`dialect/`). So verhalten sich die ersten drei:

- **Zeichen:** Die Bytes entscheiden. BOM oder Nullbytes am Anfang heißen UTF-8 bzw. UTF-16; gültiges
  UTF-8 wird als UTF-8 gelesen, auch wenn `CHAR ANSEL` dasteht. Nur wenn die Bytes kein UTF-8 sind, zählt
  `CHAR`: `ANSEL` wird als ANSEL gelesen (Zeichen vor dem Buchstaben, zu einem Zeichen zusammengesetzt),
  `UTF-8` mit Ersatz der kaputten Bytes, alles andere als Windows-1252. Bytes ohne Bedeutung werden zu
  `U+FFFD` und gezählt. Steht `U+FFFD` schon in der Datei („�“, Umlaute vor dem Export verloren, oft mit
  `CHAR ANSI` und gültigem UTF-8), wird es getrennt gezählt (`lost`): Die Bytes geben die Buchstaben nicht
  zurück. Ortsnamen ergänzt die Ortsbestimmung aus den Verzeichnissen (D41, `places/mend.rs`).
- **Zeilen:** Zeilenenden in jeder Mischung, Leerzeilen, Einrückung und Tabulatoren statt Leerzeichen
  stören nicht. Zeilen über 255 Zeichen werden gelesen und gezählt. Eine Zeile ohne Stufe oder Tag wird
  übersprungen und gemeldet.
- **Datensätze:** Jede `0`-Zeile beginnt einen Baum (`Node`: Zeile, Kennung, Tag, Wert, Kinder). `CONC`
  hängt an, `CONT` hängt mit Zeilenumbruch an; beide verschwinden aus dem Baum. Tags werden groß
  geschrieben. Verweise (`@X1@`) bleiben Text; die Schicht prüft nur, ob ihr Ziel existiert.

Der **Bericht** (`Report`) zählt jede Art von Abweichung und nennt die ersten 200 mit Zeilennummer:

| Abweichung | Umgang |
|---|---|
| Zeile ohne Stufe oder Tag | übersprungen |
| Zeile vor dem ersten Datensatz | übersprungen |
| Stufe springt (z. B. von 1 auf 3) | als eine Stufe tiefer gelesen |
| `CONC`/`CONT` auf unerwarteter Stufe | an die Zeile davor gehängt |
| Tag in Kleinbuchstaben | wie Großbuchstaben gelesen |
| Kopf (`HEAD`) fehlt oder steht nicht vorn | gelesen |
| Endmarke (`TRLR`) fehlt, oder danach folgen Datensätze | bis zum Dateiende gelesen |
| Kennung doppelt | beide Datensätze bleiben |
| Verweis auf einen Datensatz, den es nicht gibt | bleibt stehen, die Bedeutungsschicht entscheidet |

Abgelehnt wird eine Datei nur, wenn sie weder einen Kopf noch einen einzigen Datensatz mit Kennung hat;
dann legt FamilyDeck auch kein Projekt dafür an. Die Übersicht zeigt den Bericht im Kapitel „Die Datei“ des Steckbriefs (Karte „Einlesen“).
Die erfundenen Problemdateien liegen in `testdata/problemdateien/`.

### Fassungen: 5.5.1 und 7.0

Zwischen Datensätzen und Bedeutung bringt `gedcom/forms.rs` beide Fassungen auf eine Form, für den Durchlauf
(`scan`) und die Bedeutungsschicht zugleich. Die Originalzeilen (`imp_raw`, Kopie beim Konsolidieren) bleiben.
Zwei erfundene Dateien mit demselben Inhalt (`testdata/fassungen/`) ergeben dasselbe Modell.

| Form | Umgang |
|---|---|
| `@@` in 5.5.1 | jedes wird `@`; sähe der Wert danach wie ein Verweis aus, bleibt er stehen |
| `@@` in 7.0 (`HEAD.GEDC.VERS` beginnt mit 7) | nur am Anfang einer Zeile verdoppelt, sonst wörtlich |
| `SNOTE` | wie `NOTE` mit Kennung bzw. Verweis |
| `PHRASE` | am Datum wie `INT … (…)` bzw. `(…)`; am leeren `AGE` und bei `OTHER` als Wert; sonst aufbewahrt |
| Wertelisten in Großbuchstaben (`NAME.TYPE`, `PEDI`, `MEDI`) | klein, wie in 5.5.1 |
| `FORM` als Medientyp (`image/jpeg`), `FILE` mit `%20` | `jpg`; örtliche Pfade entschlüsselt, Webadressen nicht |
| `@VOID@` | kein Verweis und keine Abweichung im Bericht |
| `UID`, `SDATE`, `CROP` | Schlüssel fürs Wiedererkennen, Datum zum Sortieren, Bildausschnitt |
| `EXID`, `NO`, `TRAN`, `LANG`, `MIME` | bekannt und nur aufbewahrt |

### Bedeutung und Dialekt

`meaning::interpret` macht aus dem Baum das **Modell** (`crates/familydeck-core/src/model.rs`, D13): Personen
mit Namen, Ereignissen, Belegen, Medien, Notizen, Tags, Weblinks und Schlüsseln fürs Wiedererkennen;
Familien mit Partnern, Kindern und Ereignissen; Quellen, Archive, Medien. Es kennt weder GEDCOM-Tags noch
Hersteller und entspricht den geplanten `imp_*`-Tabellen (`docs/architektur.md` Abschnitt 4).

- **Ereignisse und Fakten** stehen in einer Liste mit einer Art (`EventKind`: Geburt, Taufe, Tod,
  Bestattung, Heirat, Wohnort, Beruf, Militär, Auswanderung, Ankunft, Abreise …, sonst „Sonstiges“ mit
  Bezeichnung aus `TYPE`). Das Datum bleibt als Text und als gelesenes Datum (Abschnitt 3).
- **Belege** hängen dort, wo die Datei sie nennt: an Person, Name, Ereignis, Familie. Ein Beleg am
  Geschlecht zählt zur Person. Wörtliches aus der Quelle (`DATA.TEXT`), Seite, Datum und Verweise auf
  Datensätze eines Dienstes (`External`) gehören zum Beleg.
- **Jede Zeile hat einen von drei Ausgängen:** verstanden (im Modell), bekannt und nur aufbewahrt
  (gezählt je Tag-Pfad, z. B. `OBJE._META`), oder unbekannt (gezählt je Tag-Pfad, erste 100 Zeilen
  genannt). Verloren geht nichts: Der Baum behält jede Zeile, der Import legt sie ab (`imp_raw`). Die
  Übersicht zeigt die Zahlen im Kapitel „Die Datei“ des Steckbriefs (Karte „Einlesen“).
- **Dialekt:** Trifft die Schicht auf ein Tag, das der Standard nicht kennt, fragt sie erst die
  gemeinsamen Erweiterungen (`dialect/common.rs`: `_PRIM` am Medium, `_UID`, `_FREL`, `_MREL`), dann den Dialekt
  der Datei (`Dialect`-Trait in `dialect/mod.rs`). Der Dialekt übersetzt nur ins Modell; eine Datei
  ohne bekannten Hersteller liest sich als Standard. Ein neuer Dialekt ist eine Datei in `dialect/`.

## 3. Datumsleser

`gedcom::date::parse` liest zuerst die Standardform, dann tolerant. Jedes Datum bekommt eine **Art**
(genau, um, geschätzt, berechnet, vor, nach, zwischen, Zeitraum, ab, bis, Wort, nur Text) und eine **Lesart**:
Standard, tolerant (anders geschrieben, trotzdem verstanden) oder Text.

| Form | Beispiele |
|---|---|
| Monate englisch und deutsch, kurz und lang, jede Schreibung | `MAR`, `Mar`, `March`, `Mär`, `März`, `Maerz`, `Sept`, `Okt`, `Dez.` |
| Zusätze englisch und deutsch | `ABT`/`Abt.`/`um`/`etwa`/`ca.`/`circa`/`vermutlich`/`maybe`, `1850?`, `~1850`; `BEF`/`vor`; `AFT`/`nach`; `EST`; `CAL` |
| Spannen | `BET … AND …`/`zwischen … und …`, `1850-1855`, `1850 – 1855`; `FROM … TO …`/`von … bis …`, `seit`, `ab`, `bis`; vorn verkürzt `BET 12 AND 15 JAN 1800`, `BET JAN AND MAR 1800` |
| Zwei Jahre | `1750 OR 1751`, `1750 oder 51`, `abt. 1750 or 1751`: gelesen als Spanne zwischen beiden |
| Zeitrechnung | `800 AD`, `AD 80`, `A.D.`, `80 n. Chr.`; `44 v. Chr.` wie `44 B.C.`; mit Zeitrechnung gelten auch kurze Jahre |
| Kürzel dahinter | `12 APR 1750 SL`: ein bis fünf Großbuchstaben nach einem ganzen Datum (Tempel der LDS-Verordnungen) werden zur Bemerkung |
| Wort statt Datum (Art „Wort“, `Says`) | tot ohne Datum: `deceased`, `dead`, `died`, `dcd`, `verstorben`, `fallecido`, `décédé`; jung gestorben: `young`, `infant`, `child`, `stillborn`, „als Kind“; unbekannt: `?`, `unknown`, `unbekannt`, `NN`; Stand einer LDS-Verordnung: `SUBMITTED`, `COMPLETED`, `BIC` … Jedes Wort muss dazugehören (Füllwörter erlaubt), sonst bleibt es Text; das stärkere gewinnt („died young“ heißt jung gestorben) |
| Zahlen | `14.3.1852`, `10.1852`, `1852-03-14`, `1852-10`, `14.Mär.1852`; `3/14/1852` und `3-14-1852` nur, wenn eine Zahl über 12 Tag und Monat unterscheidet |
| Reihenfolge und Beiwerk | `March 14, 1852`, `14th March 1852`, Uhrzeit dahinter (`3/14/1952 4:05:06 PM`), Bemerkung in Klammern |
| Sonderfälle des Standards | `INT 1852 (laut Taufbuch)`, Doppeljahr `11 FEB 1699/00` und `1700/1` (gelesen als das spätere Jahr), `44 B.C.`, Kalender `@#DJULIAN@` bzw. `JULIAN` (Tage wie geschrieben, nicht umgerechnet) |

Alles andere bleibt **Text**, nichts wird geraten: Nennt der Text genau ein Jahr (`Ostern 1852`), zählt
das Ereignis für dieses Jahr, sonst als undatiert. Text bleiben auch unmögliche Tage (`31 FEB`),
zweistellige Jahre und bloße Zahlen bis 99 (Jahr oder Tag?), `3/4/1852` (Tag oder Monat?) und hebräische oder französische Kalenderdaten. Der
29. Februar gilt in jedem vierten Jahr, weil Dateien julianische Daten ohne Kennzeichnung enthalten.

Jedes verstandene Datum ergibt frühesten und spätesten Tag: „um 1850“ und `EST` heißen 1845–1855, „vor
1790“ heißt 1740 bis Ende 1789, „nach“ entsprechend 50 Jahre vorwärts (`date::Options`; die Einstellung
in der Oberfläche folgt mit dem Import). `CAL` gilt so genau wie geschrieben; ein offener Zeitraum
(`FROM 1850`) wird nach dem genannten Ende datiert.

Ein Wort statt eines Datums hat kein Jahr; der Datensatz der Ansichten gibt mit, was es sagt (`says` am
Ereignis), und die Güte zählt es als verstanden. Was die Auswertungen daraus machen, steht in
`docs/ungewoehnliche-daten.md`. Gemessen an acht Dateien bleiben danach statt 650 nur 21 und statt
1.599 nur 210 Daten Text.

Der Durchlauf zählt die Daten je Lesart (ohne `HEAD`, Änderungsstempel `CHAN` und programmeigene
Datensätze) und nennt die Zeilen, die Text blieben; die Übersicht zeigt das in „Einlesen“ und den
Zeitraum der Ereignisse von Personen und Familien als Kennzahl.

**Befund aus den Beispieldateien** (nur Formen): In den Ancestry-Exporten stehen 80 bis 90 % der Daten
nicht in Standardform, fast alle wegen Groß-/Kleinschreibung und deutscher Monate; dazu `99.99.9999`,
Jahresspannen mit Strich, US-Daten mit Uhrzeit an Medien. Verstanden werden alle bis auf 7 bzw. 10 von
1 156 bzw. 3 107: Freitext mit mehreren Jahren in Quellenzitaten (`SOUR.DATA.DATE`), „unbekannt“ in
Wörtern, ein zweistelliges Jahr. Im RootsMagic-Export bleiben 3 von 2 921 Text.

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
| Zeilen | CRLF und LF gemischt, gut 100 Zeilen über 255 Zeichen (Werte nach dem Zusammenfügen bis über 7 000 Zeichen); keine einzige Abweichung in der Struktur, kein Verweis ins Leere | Zeilenschicht |
| Datensätze | neben `INDI`, `FAM`, `SOUR`, `REPO`, `OBJE`, `SUBM` auch eigene: `_MTTAG`, `_MTCAT`, `_ALBU` | Dialekt-Modul (T12) |
| `_APID` | an Belegen und an Quellen, zwei Formen: `1,<Sammlung>::<Datensatz>` (Datensatz einer Ancestry-Sammlung; Datensatz `0` an der Quelle selbst) und `<Person>:1030:<Baum>` (Person im Baum eines anderen Mitglieds; nur an Belegen direkt an der Person; vereinzelt mit negativer Personennummer) | als Verweis am Beleg (`External`: Art, Sammlung, Datensatz, Adresse). Die Adressen sind nach Beschreibungen Dritter gebaut und nicht gegen Ancestry geprüft; bei negativer Nummer keine Adresse |
| `_HPID`, `_WPID` | am Beleg einer Heirat: Personennummer von Mann bzw. Frau | aufbewahrt |
| `_MTTAG` | eigene Datensätze `@T…@ _MTTAG` mit `NAME` und Kategorie `_MTCAT`, Personen verweisen darauf | als Tags aus dem Quellprogramm (`imp_tag`), nicht als eigene Tags |
| `_WLNK` | Weblink an Person mit `TITL` und `NOTE` (URL) | `imp_link`, in der Seitenleiste unter Belege |
| `_EMPLOY`, `_MILT`, `_DCAUSE`, `_FUN`, `_INIT` | Beschäftigung, Militär, Todesursache, Beerdigung, Einweihung; der Inhalt steht in einer `NOTE` darunter | Ereignis bzw. Fakt. Bei `_EMPLOY` und `_DCAUSE` wird die erste Zeile der Notiz zum Wert (Beruf, Ursache); eine mehrzeilige Notiz bleibt zusätzlich Notiz |
| `EVEN`/`FACT` mit `TYPE` | freie Ereignisse; `TYPE` englisch aus Ancestrys Auswahl (`Arrival`, `Departure`, `Employment`, `Funeral`) oder frei vom Nutzer | Arrival/Departure zählen als Wanderung, die übrigen bekannten zur passenden Art, freie bleiben „Sonstiges“ mit Bezeichnung |
| `_PRIM`, `_CROP` am Medienverweis | Hauptbild (`Y`), Ausschnitt mit `_LEFT`, `_TOP`, `_WDTH`, `_HGHT` | Hauptbild und Ausschnitt am Verweis |
| `_MTYPE`, `_STYPE`, `_SIZE`, `_WDTH`, `_HGHT` unter `FILE.FORM` | Art (portrait, document, headstone, story …), Format (jpeg, png, pdf), Größe und Maße; `FORM` selbst ist leer | Art, Format, Maße der Datei |
| `_OID`, `_DSCR`, `_ORIG._URL` am Medium | Ancestry-Kennung, Beschreibung, Herkunftsadresse (selten) | Verweis, Beschreibung, Adresse |
| `_CREA`, `_USER` (`_ENCR`), `_ATL`, `_CLON`, `_MSER` (`_LKID`, `_PARM`), Datensatz `_ALBU` | Verwaltung: wer wann hochgeladen hat, Kopien, Alben | aufbewahrt |
| `_FREL`, `_MREL` an `CHIL` | Verhältnis des Kindes zu Vater und Mutter (`Adopted`, `Step` …), nur wenn nicht leiblich | am Kind in der Familie |
| `_META` | XML-Schnipsel (Transkription, Persona) | aufbewahren, später auswerten |
| `DATE` in `SOUR.DATA` | vereinzelt ein ganzer Satz mit mehreren Daten statt eines Datums | bleibt Text (Abschnitt 3) |
| `_SREL` | Verhältnis der Partner, wenn nicht verheiratet (`Partner`, `Friend`) | an der Familie |
| `PUBL` mit `DATE`, `PLAC` | Jahr und Ort der Veröffentlichung unter dem Text | aufbewahrt |
| Standardereignisse | `BIRT`, `DEAT`, `MARR`, `BAPM`, `CHR`, `BURI`, `RESI`, `CONF`, `ENGA`, `EMIG`, `ADOP`, `GRAD`, `OCCU` | Standard |
| fehlt | keine `PEDI`-Angaben, kaum `OCCU` (Berufe stehen in `_EMPLOY`) | Kindschaft gilt als leiblich, wenn nichts anderes angegeben |

Stand: In beiden Beispieldateien bleibt kein Tag unbekannt; rund 1 200 bzw. 2 600 Zeilen sind bekannt
und nur aufbewahrt (zwölf Tag-Pfade, vor allem Medienverwaltung). Der Dialekt steht in
`gedcom/dialect/ancestry.rs`, die erfundene Testdatei in `testdata/dialekte/ancestry.ged`.

Medien selbst liegen nicht in der Datei, nur ihre Beschreibung. Im Ancestry-Export ist `FILE` leer; ein
Medium hat nur Titel, Format, Maße und die Ancestry-Kennung `_OID`. Download-Links
(`mediasvc.ancestry.com`) kommen praktisch nicht vor, ein Abruf bräuchte die nicht öffentliche
Ancestry-Schnittstelle. FamilyDeck holt deshalb nichts von Ancestry; es zeigt solche Medien mit Titel als
„ohne Datei“ und verknüpft lokale Dateien (Abschnitt 6, D8). Wer Medien aus Ancestry braucht, exportiert
über ein Programm mit Ancestry-Abgleich (z. B. RootsMagic), das sie mit relativen Pfaden ablegt.

## 6. Medien und Dateiverweise (D8)

FamilyDeck zeigt Medien, die als Datei auf dem Rechner liegen. Es liest sie nur und schickt nichts ins Netz;
auch gespeicherte HTML-Seiten laden nichts nach. Verschoben oder kopiert wird nur auf Rückfrage in den
Projektordner (siehe Ablage), gelöscht oder überschrieben nie.

**Formen von `FILE`**, die der Leser versteht:

| Form | Beispiel (erfunden) | Auflösung |
|---|---|---|
| relativ mit Ordner | `Medien\Taufe 1871.jpg`, `Medien/Taufe 1871.jpg` | relativ zum Ordner der GEDCOM-Datei |
| nur Dateiname | `Taufe 1871.jpg` | im Ordner der GEDCOM-Datei, dann in den Medienordnern |
| absolut, Linux | `/home/x/Ahnen/Taufe.jpg` | wie angegeben |
| absolut, Windows | `C:\Ahnen\Medien\Taufe.jpg` | über eine Pfadersetzung (`C:\Ahnen` → `/home/x/Ahnen`), sonst über das Ende des Pfads oder den Dateinamen |
| Wine | `Z:\home\x\Ahnen\Taufe.jpg` | als `/home/x/Ahnen/Taufe.jpg` |
| `file://`-URI | `file:///home/x/Taufe.jpg` | dekodieren, dann wie absolut |
| URL | `https://…` | bleibt Weblink, wird nicht geladen |

**Auflösung, in dieser Reihenfolge** (`media.rs`; der erste Treffer gilt, und die Übersicht nennt, auf
welchem Weg wie viele Dateien gefunden wurden):

1. Trennzeichen vereinheitlichen (`\` → `/`), Unicode normalisieren (NFC), `./` und `..` auflösen.
2. **Wie geschrieben:** relativ zum Projektordner; wurde die GEDCOM-Datei einzeln eingespielt, zuerst zum
   **Ordner, aus dem sie kam**, nicht zur Kopie im Projekt. Absolute Linux-Pfade und `file://` direkt.
3. **Wine-Pfad:** `Z:\home\…` ist `/home/…`. RootsMagic unter Wine schreibt so, weil Wine das ganze
   Dateisystem als Laufwerk `Z:` zeigt.
4. **Pfadersetzung** aus den eigenen Daten des Projekts (`usr_media_root`, Art `replace`): beginnt der
   geschriebene Pfad mit dem alten Anfang (`C:\Ahnen`), steht dafür der gewählte Ordner. Verglichen wird
   ohne Groß- und Kleinschreibung und nur an Ordnergrenzen; der längste passende Anfang gewinnt.
5. Dieselbe Prüfung wie in 2 **ohne Unterscheidung von Groß- und Kleinschreibung** (Exporte aus Windows).
6. **Über das Ende des Pfads:** unter allen Dateien dieses Namens in den durchsuchten Ordnern gewinnt die,
   deren Ordner von hinten am weitesten mit dem geschriebenen Pfad übereinstimmen
   (`C:\Alt\Medien\Kirche\Taufe.jpg` findet `Medien/Kirche/Taufe.jpg`, auch wenn es ein zweites
   `Taufe.jpg` gibt). Stimmt nur der Name, gilt der Treffer als **über den Namen** gefunden. Liegen
   mehrere gleichauf, ist das Medium mehrdeutig und kommt mit seinen Kandidaten zur Auswahl.
7. Bleibt der Verweis offen, steht er mit Originaltext als „fehlt“ im Bericht. Der Import bricht nicht ab (D6).

**Durchsuchte Ordner** für Schritt 6: der Projektordner, der Ordner, aus dem die GEDCOM-Datei kam (vier
Ebenen tief, und gar nicht, wenn er der Home-Ordner oder die Wurzel ist), und die **Medienordner**, die
der Nutzer im Dialog „Medienordner“ nennt (`usr_media_root`, Art `folder`, acht Ebenen). Je Ordner
höchstens 200 000 Dateien. Der Dialog schlägt als alten Pfadanfang vor, was die nicht gefundenen absoluten
Verweise gemeinsam haben. Ordner und Ersetzungen sind eigene Daten: Ein Import ändert sie nicht.

Dieselbe Datei kann an vielen Stellen verwiesen sein (Person, Ereignis, Quelle). Sie ist ein Medium mit
mehreren Verknüpfungen. Medien folgen beim Re-Import ihrem aufgelösten Pfad, Verknüpfungen den Personen.

**Anzeige:** Kacheln und Seitenleiste zeigen verkleinerte Vorschaubilder (längere Seite 400 px, nach
EXIF gedreht), die der Kern beim ersten Zeigen macht und im Cache des Rechners ablegt
(`~/.cache/familydeck/<Projekt-ID>/previews/`, nie im Projekt), Schlüssel Pfad, Größe, Änderungszeit. Von PDFs
zeichnet pdf.js im Fenster die erste Seite einmal und gibt sie dem Kern zum Ablegen. Die Medienansicht
zeichnet nur die Zeilen im Blick; Gliederung in Reiter nach Anker und Jahresleiste siehe
`docs/konzept.md` (Medien gliedern). Die Details einer Person zeigen ihre Medien (das als Hauptbild
markierte zuerst, höchstens zwölf); ein Klick zeigt das Medium groß. Öffnen im Programm des Systems. Der Bericht und „Prüfen“ nennen
gefunden, fehlt und mehrdeutig; Klick zeigt die betroffenen Personen.

**Ablage:** Medien gehören in den Projektordner (D9, `docs/architektur.md` Abschnitt 2). Liegen sie
außerhalb, verschiebt oder kopiert FamilyDeck sie auf Rückfrage nach `media/` und merkt sich die Umleitung in
`.familydeck/media.json`; die GEDCOM-Datei bleibt unverändert.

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
  deren Datum wiederholt, ist noch zu prüfen), Ancestry `DATE` am Medien-Datensatz (in beiden Exporten bei
  89 Dateien). Sonst trägt das Ereignis das Jahr. Ein Jahr gilt nur, wenn das Datum eines nennt: „ABT 1871“
  und „FROM 1871 TO 1875“ zählen für 1871, „BEF 1871“ und „BET 1868 AND 1872“ für keines.
- Verteilung auf die Reiter (Dateien, eine Datei kann in mehreren stehen): RootsMagic 520 an Person oder
  Familie, 291 an Ereignissen, 194 an Quellen, alle verankert; Ancestry rund 95 % an Person oder Familie,
  ein Drittel an Ereignissen, 13 und 27 Dateien ohne Anker. Ohne Jahr bleibt jeweils knapp die Hälfte.
- Daraus folgt die Gliederung nach Anker in `docs/konzept.md` (Medien gliedern).

## 7. RootsMagic-Dialekt

Erkannt an `HEAD.SOUR` = `RootsMagic`. RootsMagic veröffentlicht keine Liste seiner Tags; die Hilfe nennt
nur die Exportoption „Extra details (RootsMagic specific tags)“, die als Vorgabe eingeschaltet ist. Die
Befunde stammen aus zwei Quellen: einem Export des Nutzers (GEDCOM 5.5.1, UTF-8 mit BOM, CRLF; rund
1 400 Personen, Baum mit Ancestry abgeglichen) und einem eigens angelegten Testbaum aus Version 11, in
dem jedes Feld der freien Version ausgefüllt ist. Die Tabelle der Faktenarten in der RootsMagic-Datenbank
nennt zu jeder Art ihr GEDCOM-Tag.

| Merkmal | Befund | Umgang |
|---|---|---|
| XREF | fortlaufend `@I1@`, `@I2@` … | nicht als dauerhafter Schlüssel, nur mit Plausibilität |
| `_UID` | an jeder Person | Schlüssel `uid` fürs Wiedererkennen |
| `_AMTID` | an jeder Person eines abgeglichenen Baums, Form `<Person>:1030:<Baum>`; die Personennummer ist der XREF im Ancestry-Export desselben Baums | Schlüssel `ancestry-person`, verbindet Ancestry- und RootsMagic-Exporte |
| Ereignis | `_PRIM Y` (Hauptereignis seiner Art), `_PROOF` (`proven`, `disputed` …), `_SDATE` (Sortierdatum, nur geschrieben, wenn es vom Datum abweicht), `ADDR` (Ortsdetail unter dem Ort), `CAUS` (Beschreibung beim Tod) | am Ereignis: Hauptereignis, Beweisgrad, Sortierdatum, Adresse |
| Faktenarten | fast alle mit Standard-Tag; eigene Tags nur `_DNA` (DNA-Test) und `WAC` (LDS). Arten ohne Tag stehen als `EVEN` mit `TYPE` = Name der Art (`Military`, `Degree`, `Mission`, `Illness`, `Namesake`, `Misc` …), der Wert auf der `EVEN`-Zeile; abgeglichene Bäume bringen Ancestrys Namen mit (`employment`, `funeral`, `arrival`, `departure`) | bekannte Namen zur passenden Art, übrige „Sonstiges“ mit Bezeichnung |
| `_EVDEF` | je Faktenart ein Datensatz ohne Kennung: Wert = Tag oder Name der Art, `TYPE` P/F, `TITL`, `ABBR`, Satzvorlagen (`SENT`), Rollen (`ROLE`), `PLAC`/`DATE`/`DESC` als `Y`/`N` | aufbewahrt |
| Medien | eingebettete `OBJE` an Person, Ereignis und Beleg: `FILE`, `FORM`, `TITL` (Beschriftung), `NOTE` (Beschreibung), `REFN`, `_DATE`, `_TYPE` (`PHOTO`, `DOCUMENT`), `_PRIM`, `_SCBK` | Art, Datum, Hauptbild gelesen; `_SCBK`, `REFN` aufbewahrt. Pfade: Abschnitt 6 |
| Quelle | `ABBR` = Name, `TITL` = Fußnote, `_SUBQ` = Kurzfußnote, `_BIBL` = Bibliografie, `TEXT`, `NOTE`; `_TMPLT` mit `TID`, `TID2` und `FIELD` (`NAME`, `VALUE`); Vorlage selbst als Datensatz `_STMPLT` | Texte gelesen, Vorlagen und Felder aufbewahrt |
| Beleg | `PAGE` = Felder aneinandergereiht, `NAME` = Name des Belegs, `NOTE`, `DATA.TEXT`, `_TMPLT` mit Feldern, `_WEBTAG` | Name und Adresse gelesen, Felder aufbewahrt |
| `_WEBTAG` | Weblink mit `NAME` und `URL`, an Person und Beleg | Weblink der Person bzw. Adresse am Beleg |
| Adresse der Person | `ADDR`-Block je Adresse mit `ADR1`, `CITY` … und `_NAME`; `PHON`, `EMAIL`, `WWW`, `FAX` folgen als Geschwister, zugeordnet nur durch die Reihenfolge | aufbewahrt |
| `_FREL`, `_MREL` | Verhältnis des Kindes zu Vater und Mutter, nur wenn nicht leiblich | am Kind in der Familie |
| `DATE` in `_EVDEF` | kein Datum, sondern `Y`/`N`: ob die Ereignisart ein Datumsfeld hat | Daten in programmeigenen Datensätzen zählt der Datumsleser nicht |
| Datum | deutlich mehr Standardform als bei Ancestry (zwei Drittel), sonst dieselben freien Formen | Datumsleser, Abschnitt 3 |
| fehlt im Export | die Qualität am Beleg (in der Datenbank vorhanden, im Test nicht gesetzt) | offen |

Stand: In beiden Dateien bleibt kein Tag unbekannt; in der großen sind rund 6 700 Zeilen bekannt und nur
aufbewahrt (Quellvorlagen, `_SCBK`, `_EVDEF`, `CHAN`). Der Dialekt steht in `gedcom/dialect/rootsmagic.rs`,
die erfundene Testdatei in `testdata/dialekte/rootsmagic.ged`. Ohne Beispiel und deshalb nicht gelesen:
geteilte Ereignisse mit Zeugen, Aufgaben, Beziehungen zwischen Personen, DNA-Treffer, Bildausschnitt
(die freie Version bietet einen Teil davon nicht an).

**Pfade unter Wine:** Läuft RootsMagic unter Wine, schreibt es Medienpfade als `Z:\home\…`; `Z:` steht
dort für `/`. Die Datei liegt also auf demselben Rechner, der Pfad sieht aber nach Windows aus (`TODO.md`).

## 8. Weitere Dialekte (später)

MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`). Jeder Dialekt bekommt erfundene Testdateien
in `testdata/` mit genau den gefundenen Eigenheiten.
