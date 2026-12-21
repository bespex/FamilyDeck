# Konsolidieren: Daten berichtigen und vereinheitlichen

Konzept (D31), noch nicht gebaut; die Etappe steht in `ROADMAP.md` (E10). Es beschreibt, wie FamilyDeck vom Betrachter zum
Werkzeug wird, mit dem man einen Bestand berichtigt und vereinheitlicht, ohne neue Ahnenlinien zu
erfassen und ohne die Regeln der Ahnenforschung zu verletzen. Beispiele sind erfunden.

Die gemeinsame Bedienung mit „Prüfen“, der Bewertungsstatus und die Umsetzungsetappen stehen in
[`docs/pruefen-konsolidieren.md`](pruefen-konsolidieren.md). Dieses Dokument bleibt die fachliche Vorgabe
für Ortsfälle, Berichtigungen, Datenhaltung und Ausgabe.

Inhalt: 1 Grundsatz · 2 Was sich konsolidieren lässt · 3 Ablauf · 4 Oberfläche · 5 Datenhaltung ·
6 Ausgabe · 7 Wissen aus den Quellen · 8 Verweise nach außen · 9 Weitere Quellen · 10 Etappen ·
11 Entscheidungen

## 1. Grundsatz

**Der Widerspruch.** D2 sagt: GEDCOM-Daten sind nur lesbar. Der Nutzer will trotzdem berichtigen. Beides
geht zusammen, wenn man trennt, *was die Datei sagt* und *was gelten soll*:

1. **Die Datei bleibt, wie sie ist, solange der Nutzer nichts anderes verlangt.** Berichtigt wird
   daneben, nie in der Datei (D2 und D9 gelten für die Arbeit; D31 ergänzt sie um die Ausgabe).
2. **Berichtigungen sind eigene Daten.** Jede Berichtigung ist ein Eintrag neben den Importdaten: was
   gemeint ist, was dort stand, warum, worauf sie sich stützt. Sie hängt an der dauerhaften Identität, nicht
   an einer GEDCOM-Nummer, und übersteht den Re-Import.
3. **Drei Lesarten, jederzeit umschaltbar.** *Original* (wie geschrieben), *Kuratiert* (was FamilyDeck
   selbst erschließt, wie heute bei den Orten), *Berichtigt* (dazu die Entscheidungen des Nutzers). Alle
   Ansichten rechnen auf der gewählten Lesart.
4. **Wohin das Ergebnis geht, entscheidet der Nutzer** (Abschnitt 6): Es bleibt im Projekt, es wird
   eine neue Datei daneben, oder es wird auf ausdrücklichen Wunsch in die abgelegte Datei eingearbeitet.

**Im Einklang mit der Ahnenforschung** heißt:

- **Überliefert und vereinheitlicht sind zwei Dinge.** „Meier“ im Kirchenbuch von 1790 ist kein Tippfehler
  von „Meyer“, sondern die Schreibung der Quelle. FamilyDeck ersetzt sie nicht, sondern stellt eine
  Vereinheitlichung *daneben*: Die überlieferte Form bleibt sichtbar und geht bei der Ausgabe nicht
  verloren.
- **Keine stille Änderung.** Nichts ändert sich ohne Entscheidung des Nutzers. Auch „sichere“ Vorschläge
  werden gesammelt bestätigt, nie von selbst angewandt.
- **Jede Entscheidung hat einen Grund und, wo möglich, einen Beleg.** Grund ist eine Art (Tippfehler,
  Schreibvariante, falscher Ort gleichen Namens, Dublette …) und ein freier Satz; Beleg ist ein Verweis
  auf eine Quelle der Datei, ein Medium oder eine Fundstelle außerhalb.
- **Unsicheres bleibt unsicher.** Eine Vermutung wird als Vermutung gespeichert und so gezeigt; sie zählt
  in der Lesart „Berichtigt“ nur, wenn der Nutzer das so will.
- **Alles ist rücknehmbar**, einzeln und als Stapel, und steht im Protokoll.

## 2. Was sich konsolidieren lässt

| Bereich | Typische Fälle | Woran FamilyDeck sie erkennt |
|---|---|---|
| **Orte: Schreibweise** | „Musterfehn“, „Musterfen“, „Musterfehn Kr. Leer“, „Musterfehn, Allemagne“ | Zusammenführen (steht: `docs/orte.md`), Nähe der Namen, Verzeichnisse |
| **Orte: Form** | Ebenen fehlen, stehen verdreht, in drei Sprachen, mit Zusätzen im Namen („Kirche … in Ort“) | Ebenen je Teil (steht), Ortsregel des Projekts (Abschnitt 4.3) |
| **Orte: der falsche gleichen Namens** | „Neudorf“ ohne Kreis, weit ab von der Familie | Kandidaten, Abstand zu den Lebenswegen, Befunde der Karte |
| **Orte: Zugehörigkeit** | „Niedersachsen“ für 1850; Kreis, den es zum Datum nicht gab | Jahre der Einheiten (Wikidata, GOV) gegen das Datum des Ereignisses |
| **Orte: Art** | Hof, Kirche, Friedhof, Krankenhaus als „Ort“ | Wörter im Text, Art im Verzeichnis; Vorschlag: Ort und Stätte trennen |
| **Namen: Tippfehler** | „Schmdit“, vertauschte Buchstaben, ein Name unter 40 gleichen der Linie | Abstand der Schreibung innerhalb einer Linie (Eltern, Kinder, Geschwister) |
| **Namen: Varianten** | Meier/Meyer/Maier über Generationen | Phonetik, Häufung je Linie, Zeit und Ort |
| **Namen: Form** | GROSSSCHRIFT, Titel und Beruf im Namen, Geburtsname in Klammern, „?“ und „N.N.“, Rufname | Muster im Text |
| **Vornamen** | „Joh.“, „Johann“/„Johannes“/„Jan“, lateinische Formen | Abkürzungs- und Variantenlisten |
| **Daten** | Zahlendreher, Tag und Monat vertauscht, „abt“ in fünf Schreibweisen, unmögliche Folgen | Prüfregeln (stehen: `src/review.ts`), Datumsleser |
| **Dubletten: Personen** | dieselbe Person zweimal, oft nach dem Zusammenführen fremder Bäume | Punktwertung wie beim Wiedererkennen (`docs/architektur.md` Abschnitt 5) |
| **Dubletten: Ereignisse** | drei Geburten einer Person mit leicht anderen Angaben | gleiche Art, ähnliches Datum; Vorschlag: eine als bevorzugt, die anderen als abweichende Belege |
| **Dubletten: Quellen, Medien** | dieselbe Quelle zehnmal angelegt, dasselbe Bild doppelt | Titel, Prüfsumme der Datei |
| **Berufe, Todesursachen** | „Ackersmann“, „Colon“, „Landwirt“, lateinische Begriffe | Wortlisten, Häufung |
| **Beziehungen** | Geschlecht passt nicht zur Rolle, Kind älter als Eltern, eigene Ahnen | Prüfregeln (stehen) |

Nicht Teil davon: neue Personen, neue Familien, neue Ereignisse erfassen. Konsolidieren ändert, was da
ist; es ergänzt höchstens, was sich zwingend ergibt (die fehlende Ebene eines Ortes).

## 3. Ablauf

Sechs Schritte, die für jeden Bereich gleich sind:

1. **Erkennen.** FamilyDeck rechnet Vorschläge aus den Daten und den Verzeichnissen. Jeder Vorschlag sagt,
   was er ändern würde, wie viele Personen und Ereignisse er berührt, wie sicher er ist und worauf er sich
   stützt.
2. **Bündeln.** Gleiches wird ein Fall: nicht 61 Ereignisse mit „Allemagne“, sondern ein Fall „Allemagne →
   Deutschland (61)“. Nicht zwölf Schreibweisen, sondern ein Ort mit zwölf Schreibweisen.
3. **Entscheiden.** Annehmen, ändern, ablehnen, zurückstellen. Abgelehntes kommt nicht wieder.
4. **Anwenden.** Die Entscheidung wird eine Berichtigung (Abschnitt 5) und gilt sofort in der Lesart
   „Berichtigt“. Eine Entscheidung, die sich verallgemeinern lässt, kann zur **Regel** werden: Sie gilt
   dann auch für das, was ein späterer Import neu bringt.
5. **Ausgeben.** Als berichtigte Datei oder als Arbeitsliste für das Programm, in dem der Bestand lebt.
6. **Nachhalten.** Beim Re-Import prüft FamilyDeck jede Berichtigung: Steht in der Datei jetzt, was
   gemeint war, ist sie erledigt. Steht dort etwas Drittes, ist das ein Fall für „Prüfen“.

**Sicherheit eines Vorschlags**, drei Stufen, immer sichtbar: *belegt* (ein Verzeichnis oder die Datei
selbst sagt es eindeutig), *wahrscheinlich* (Muster und Umgebung sprechen dafür), *Vermutung*. Gesammelt
annehmen lässt sich nur „belegt“.

## 4. Oberfläche

### 4.1 Ein neuer Bereich „Konsolidieren“

Neben „Prüfen“ in der Programmleiste. Die Trennung: **„Prüfen“ fragt, was nicht stimmen kann und was
mit einem konkreten Befund zu tun ist** (Befunde, je Person/Ereignis/Ort); **„Konsolidieren“ ist die
Werkbank, an der man den Bestand systematisch und gesammelt vereinheitlicht** (Fälle, je Sache). Eine
geeignete Einzelentscheidung kann direkt in „Prüfen“ erfolgen. Der Sprung zu „Konsolidieren“ ist optional
und öffnet verwandte Treffer, Schreibweisen und Regeln. Beide Wege verwenden dieselbe Entscheidung und
denselben Protokolleintrag. Der Ablauf und die App-Oberfläche sind in `docs/pruefen-konsolidieren.md`
festgelegt.

```
┌ Konsolidieren ─ [Original | Kuratiert | Berichtigt] ───────────── 312 offen · 148 entschieden ┐
│ Bereiche              │ Fälle: Orte › Schreibweise                    │ Fall                   │
│ ● Orte           184  │ ▸ Musterfehn · 12 Schreibweisen · 96 Ereign.  │ Musterfehn             │
│   Schreibweise    71  │   Allemagne → Deutschland · 61                │ [Karte] [Zeitstrahl]   │
│   Form            58  │   Neudorf · 3 mögliche Orte · 14              │ Schreibweisen ☑☑☑☐     │
│   falscher Ort    22  │   …                                           │ Vorschlag, Grund, Beleg│
│   Zugehörigkeit   33  │                                               │ Wissen aus den Quellen │
│ ● Namen           86  │                                               │ Verweise               │
│ ● Daten           17  │                                               │ [Annehmen] [Ändern]    │
│ ● Dubletten       25  │ sortiert nach Wirkung ▾   nur belegte ☐       │ [Ablehnen] [Später]    │
└───────────────────────┴───────────────────────────────────────────────┴────────────────────────┘
```

- **Links die Bereiche** mit offenen Fällen, darunter „Regeln“, „Protokoll“, „Ausgabe“.
- **Mitte die Fälle**, sortiert nach Wirkung (wie viele Personen und Ereignisse), umstellbar auf
  Sicherheit oder Alphabet. Filter: nur belegte, nur in der gemeinsamen Auswahl (die Auswahl aller
  Ansichten gilt auch hier: „nur die ostpreußische Linie konsolidieren“).
- **Rechts der Fall**: was dort steht, was vorgeschlagen wird, worauf sich das stützt, und die Entscheidung.
- **Tastatur zuerst**, weil es hunderte Fälle sind: nächster und voriger Fall, annehmen, ablehnen, später,
  ändern, rückgängig. Nach der Entscheidung springt die Liste weiter.
- **Stapel**: mehrere Fälle markieren und gemeinsam entscheiden; vor dem Anwenden zeigt ein Dialog die
  Summe („ändert 214 Ereignisse bei 131 Personen“).

### 4.2 Das Ortsblatt

Der Fall eines Ortes ist das Herz des Bereichs, weil Orte der größte und lohnendste Teil sind:

- **Schreibweisen** aus der Datei mit Anzahl, einzeln ab- und zuwählbar: gehört zu diesem Ort, ist ein
  anderer Ort, ist eine Stätte in diesem Ort (Kirche, Hof).
- **Karte** mit dem Ort, den Kandidaten gleichen Namens und den Lebenswegen der Betroffenen: Man sieht,
  welches „Neudorf“ gemeint sein muss. Ein Klick auf einen Kandidaten wählt ihn; ein Klick auf die Karte
  setzt die Lage von Hand.
- **Zeitstrahl der Zugehörigkeit**: wozu der Ort wann gehörte, darüber die Ereignisse der Datei als
  Punkte. Ein Ereignis von 1850 unter „Niedersachsen“ fällt sofort auf.
- **Wissen aus den Quellen** (Abschnitt 7) und **Verweise** (Abschnitt 8).
- **Die Standardform** nach der Ortsregel des Projekts, als Vorschau: so stünde der Ort danach in jedem
  Ereignis.
- **Zusammenlegen und Trennen** mit anderen Orten.

**Vorstufe: die Ortsauskunft (gebaut).** Schon vor dem Bereich „Konsolidieren“ zeigt ein Blatt zu einem Ort
alles, was FamilyDeck über ihn weiß, nur zum Ansehen: „Über diesen Ort …“ in den Ortsdetails und im
Rechtsklick-Menü der Karte (`src/components/PlaceSheet.tsx`, Kern `places/info.rs`). Der Kern liest die
Einträge der Verzeichnisse auf Anfrage aus ihren Dateien (unter einer Sekunde je Ort), nichts davon liegt
dauernd im Speicher. Es zeigt:

- Lage, ob sie sicher ist, und welche anderen Orte dieses Namens in Frage kamen
- Zugehörigkeit: Staat, Land, Kreis, Landschaft, mit den Namen in den vier Sprachen
- Namen: die Schreibweisen der Datei mit Anzahl, die anderen Namen aus GeoNames (deutsch, polnisch …), aus
  dem Mini-GOV Art des Objekts und Namen
- aus dem Projekt: wer hier war, erstes und letztes Ereignis, Zuzug und Wegzug, Familiennamen
- Verweise (Abschnitt 8)

Die Zugehörigkeit zur Zeit des Ereignisses kommt mit T73 dazu. Das Ortsblatt der Werkbank ist später
dasselbe Blatt mit den Handgriffen zum Berichtigen.

### 4.3 Die Ortsregel des Projekts

Eine Entscheidung je Projekt, einmal getroffen, jederzeit änderbar; aus ihr entsteht die Standardform
jedes Ortes:

- **Welche Zugehörigkeit:** Vorgabe ist **die zur Zeit des Ereignisses, wo sie bekannt ist** (D31).
  Beim Erfassen kennt man sie selten sicher; FamilyDeck schlägt sie aus den Verzeichnissen vor und
  berichtigt damit auch, was mit heutigen Einheiten erfasst wurde („Niedersachsen“ für 1850). Wo die
  Verzeichnisse die Zeit nicht kennen, bleibt die heutige Zugehörigkeit stehen und ist als „heutig“
  gekennzeichnet, nie stillschweigend als historisch ausgegeben. Wählbar bleiben: nur heutige, oder
  beides („Ort, Kreis X (heute Kreis Y), …“); FamilyDeck führt beide und gibt bei der Ausgabe eine aus.
  Wie weit die Verzeichnisse dafür tragen, steht in Abschnitt 7.
- **Welche Ebenen, in welcher Reihenfolge:** Ort, Gemeinde, Kreis, Land, Staat; leere Ebenen als leere
  Stelle (vier Kommas) oder ausgelassen.
- **Sprache der Namen:** deutsch, Landessprache, wie zur Zeit.
- **Zusätze:** „Kreis“ ausschreiben, abkürzen oder weglassen; Stätten (Kirche, Hof) als eigener Teil vor
  dem Ort oder als Adresse.

### 4.4 Das Namensblatt

- **Nachnamen als Wolke je Linie:** alle Schreibungen, die phonetisch zusammengehören, mit Anzahl, über
  die Zeit aufgetragen. Man sieht, ob „Meier“ eine Phase ist (1780 bis 1820, ein Pfarrer) oder ein
  Ausreißer (einmal, zwischen vierzig „Meyer“).
- **Zwei verschiedene Entscheidungen**, die das Blatt trennt: *Tippfehler* (die Schreibung ist falsch und
  wird berichtigt) und *Variante* (die Schreibung bleibt überliefert; für Auswertungen zählt sie zu einer
  Leitform). Die Leitform ändert nichts an der Person; sie macht nur aus fünf Balken der Statistik einen.
- **Form des Namens:** Titel, Beruf, Geburtsname, Rufname aus dem Namensfeld lösen und dorthin legen, wo
  sie hingehören; Großschrift; „N.N.“ und „?“ vereinheitlichen.
- **Vornamen:** Abkürzungen ausschreiben, lateinische Formen neben die deutschen stellen (als Variante,
  nicht als Ersatz).

### 4.5 Dubletten

Zwei Personen nebeneinander, Feld für Feld, mit ihren Eltern, Partnern, Kindern und Belegen. Im Projekt
hält FamilyDeck fest: „dieselbe Person“; für alle Auswertungen zählen sie dann einmal. **Was daraus bei
der Ausgabe wird, entscheidet der Nutzer** (D31), je Fall oder für alle: nur als Hinweis führen, als
Aufgabe in die Arbeitsliste, oder in der Datei wirklich zusammenführen. Beim Zusammenführen wählt er je
Feld, was gilt; nichts geht verloren, Abweichendes bleibt als zweiter Beleg stehen. Dasselbe für Quellen
und Ereignisse.

### 4.6 Regeln

Eine Liste dessen, was allgemein gilt: „Allemagne → Deutschland“, „Kr. → Kreis“, „Datumsform ‚ca.‘ →
‚abt‘“, „Nachnamen nicht in Großschrift“. Jede Regel zeigt ihre Treffer, lässt sich abschalten und gilt für
künftige Importe mit. Regeln entstehen aus Entscheidungen („für alle 61 so“) oder von Hand.

### 4.7 Überall sonst

- **Berichtigen, wo man es sieht:** im Rechtsklick-Menü und in den Details jeder Person und jedes Ortes
  „Berichtigen …“; es öffnet den Fall.
- **Kennzeichen:** Ein berichtigter Wert trägt einen kleinen Punkt; darauf zeigen: was die Datei sagt,
  wer wann warum geändert hat.
- **Baum und Karte** bekommen Eigenschaften zum Einfärben: „offene Fälle“, „berichtigt“, „Stand der
  Orte“. Auf der Karte sieht man die Gegend, in der noch aufzuräumen ist.
- **Übersicht:** ein Modul „Stand der Konsolidierung“ je Bereich („Orte: 412 von 568 Schreibweisen in
  Standardform“), mit Absprung.
- **Protokoll:** jede Entscheidung mit Zeit, Art, Grund, Beleg; filterbar, rücknehmbar, ausgebbar als
  Forschungsprotokoll.

## 5. Datenhaltung

Alles in `project.db` bei den eigenen Daten; der Import schreibt dort nie (D2).

| Tabelle | Inhalt |
|---|---|
| `usr_fix` | eine Berichtigung: Ziel (Identität und Feld), Art, Wert der Datei beim Entscheiden, neuer Wert, Sicherheit, Grund (Art und Satz), Stand (gilt, Vermutung, zurückgenommen, erledigt, im Widerspruch), Regel, Zeit |
| `usr_fix_evidence` | Belege einer Berichtigung: Quelle oder Medium der Datei, Verweis nach außen mit Kennung (GOV, GeoNames, Wikidata), freier Text |
| `usr_rule` | Regeln: Bereich, Muster, Ersatz, an/aus |
| `usr_decision` | abgelehnte und zurückgestellte Vorschläge (Schlüssel des Falls), damit sie nicht wiederkommen |
| `usr_same` | „dasselbe“: zwei Personen, Quellen oder Ereignisse, mit Grund |
| `usr_lead` | Leitformen: Schreibung → Leitform, je Linie oder für das Projekt |
| `usr_place` (erweitert) | wie heute Lage und Zusammenlegung; dazu Kennungen der Verzeichnisse, Art (Ort, Stätte), Standardform |
| `usr_setting` | Ortsregel und weitere Regeln des Projekts |
| `ref_*` | Wissen aus Verzeichnissen und Diensten, je Ort: was, woher, Lizenz, wann geholt. Jederzeit neu ladbar, kein eigenes Wissen |

**Vorschläge werden nicht gespeichert**, sondern gerechnet (wie die Befunde in „Prüfen“). Gespeichert
wird nur, was der Nutzer entschieden hat.

**Woran eine Berichtigung hängt.** Personen, Familien, Quellen und Orte haben dauerhafte Identitäten.
Ereignisse nicht: Eine Berichtigung an einem Ereignis hängt an Person, Art, Jahr und dem Wert der Datei,
wie heute eine Anmerkung zu einem Fakt. Eine Berichtigung an einem Ort hängt am Ort, nicht an seinen 96
Ereignissen: Sie ist ein Eintrag, nicht 96.

**Was gilt.** Für jedes Feld: Berichtigung, sonst kuratierter Wert, sonst Original. Der Datensatz der
Ansichten (D15) wird in der gewählten Lesart gebaut; die Ansichten selbst ändern sich nicht.

**Re-Import.** Je Berichtigung drei Fälle: Die Datei sagt jetzt, was gemeint war (erledigt, bleibt im
Protokoll). Die Datei sagt noch das Alte (gilt weiter). Die Datei sagt etwas Drittes (Widerspruch, Fall
in „Prüfen“ mit allen drei Werten).

**Weitergabe.** Berichtigungen und Regeln lassen sich als eigene Datei ausgeben und in ein anderes
Projekt desselben Bestands einlesen (zwei Forscher, ein Baum). Das Projektarchiv `.familydeck` trägt sie
ohnehin.

## 6. Ausgabe: wohin die Berichtigungen gehen

Der Nutzer wählt, je Projekt und jederzeit neu (D31). Die ersten drei Wege sind Stufen derselben Sache:

1. **Konsolidierung im Projekt.** Die Berichtigungen bleiben dauerhaft neben der Datei. FamilyDeck ist
   die bereinigte Sicht auf einen Bestand, der bleibt, wie er ist: Statistik, Karte und Baum rechnen
   berichtigt. Das ist der Ausgangszustand und ein vollwertiger Gebrauch.
2. **Konsolidierter GEDCOM-Export.** Eine **neue** Datei neben dem Original. Sie entsteht aus den Zeilen
   des Originals, in denen nur die berichtigten Werte ersetzt sind: Alles, was FamilyDeck nicht versteht,
   bleibt Zeichen für Zeichen stehen (D6). Die überlieferte Form geht nicht verloren: wahlweise als Notiz
   am Ereignis, als zweite Namensform oder gar nicht. Dazu ein Bericht, was geändert wurde.
3. **Konsolidierung der GEDCOM-Datenquelle.** Auf ausdrücklichen Wunsch arbeitet FamilyDeck die
   Berichtigungen in die im Projekt abgelegte Datei ein. Das ist der einzige Fall, in dem die Datei des
   Projekts geändert wird, und er ist abgesichert: Vorschau aller Änderungen, Sicherung der bisherigen
   Datei im Projekt, Bestätigung, danach Re-Import. Die eingearbeiteten Berichtigungen sind dann
   „erledigt“ und bleiben im Protokoll; der Schritt lässt sich über die Sicherung zurücknehmen.
4. **Arbeitsliste.** Für Bestände, die sich nicht zurückspielen lassen (ein Baum bei Ancestry): eine
   Liste zum Abarbeiten im Quellprogramm, geordnet nach Ort oder Person, als Seite zum Abhaken oder als
   Tabelle. Je Zeile: wo, was steht dort, was soll dort stehen, warum. Der nächste Re-Import hakt ab, was
   erledigt ist.

**Vorstufe: Rahmen und Kopie mit ergänzten Buchstaben (gebaut, D43).** Der Bereich „Konsolidieren“ steht
als eigene Ansicht neben „Prüfen“: links die Bereiche (Orte, Namen, Daten, Dubletten, Regeln, Protokoll
als geplant), rechts „Ausgabe“ mit den vier Wegen. Weg 2 arbeitet: Die Kopie entsteht aus den Zeilen des
Originals (`export.rs`); ersetzt werden nur `PLAC`-Werte mit ergänzten Buchstaben (D41), dazu `CHAR` im
Kopf, weil die Kopie UTF-8 ist. Unter dem Knopf steht vor dem Schreiben genau, was die Kopie enthält: jede
ersetzte Ortsangabe mit Zeilenzahl, der Zeichensatz, die unveränderten Zeilen, was beschädigt bleibt,
und als geplant, was spätere Kopien tragen. Das Original wird nie überschrieben.

Die Wege 2 und 3 schreiben dieselbe Datei; sie unterscheiden sich nur darin, wohin. Was eingearbeitet
wird, ist wählbar: alle Berichtigungen, nur belegte, nur ein Bereich, nur die gemeinsame Auswahl.

## 7. Wissen aus den schon eingebundenen Quellen

Heute nutzt FamilyDeck die Verzeichnisse nur, um Ebenen und Koordinaten zu finden. Sie wissen mehr, und
das Ortsblatt zeigt es:

| Quelle | Schon da | Was sie zusätzlich hergibt |
|---|---|---|
| **GeoNames-Auszug** (mitgeliefert) | Name, Lage, Einheiten | weitere und fremdsprachige Namen, Art (Stadt, Ortsteil, Wüstung), Kennung |
| **Ebenen aus Wikidata** (mitgeliefert) | Staat, Land, Kreis, Landschaft; Namen in vier Sprachen | Jahre des Bestehens, worin eine Einheit wann lag (Folge der Zugehörigkeit), Kennung |
| **Mini-GOV** (vom Nutzer geladen) | Name, Lage, Kreis und Land | Art des Objekts (Dorf, Weiler, Kirche, Friedhof …), deutsche und heutige Namen, Postleitzahl, GOV-Kennung |

Daraus ohne Netz:

- **Zeitstrahl der Zugehörigkeit** eines Ortes, soweit die Jahre bekannt sind.
- **Befunde zur Zeit:** eine Einheit, die es zum Datum des Ereignisses nicht gab; ein Staat, der zum Datum
  nicht passt.
- **Namen des Ortes** über die Zeit und in den Sprachen, als Vorschlag für die Standardform und zum
  Erkennen von Schreibweisen.
- **Art des Ortes:** eine Kirche oder ein Friedhof ist eine Stätte in einem Ort.

**Wie weit das für die Zugehörigkeit zur Zeit trägt** (Vorgabe der Ortsregel, gemessen mit `examples/place_belonging.rs` an beiden Beispieldateien, Stand 2026-12-21, ohne Netz, mit Mini-GOV):

Im mitgelieferten Ebenen-Verzeichnis (`data/place-levels.tsv`, aus Wikidata) tragen **94,2 %** der Staaten (832/883), **93,6 %** der Länder/Provinzen (903/965) und **62,5 %** der Kreise ohne Landschaften (1.111/1.778) Jahresgrenzen (`from`/`to`). Auf datierten Ereignissen mit Ort ergibt sich:

| Ebene | Beispieldatei 1 (2.656 Ereignisse) | Beispieldatei 2 (913 Ereignisse) |
|---|---|---|
| **Staat** | 53,8 % zeitgerecht · 46,0 % unpassende Zeit · 0,0 % ohne Jahre · 0,2 % fehlt | 61,0 % zeitgerecht · 37,8 % unpassende Zeit · 0,0 % ohne Jahre · 1,2 % fehlt |
| **Provinz / Land** | 53,7 % zeitgerecht · 45,8 % unpassende Zeit · 0,2 % ohne Jahre · 0,3 % fehlt | 59,9 % zeitgerecht · 37,8 % unpassende Zeit · 0,0 % ohne Jahre · 2,3 % fehlt |
| **Kreis** | 5,4 % zeitgerecht · 87,0 % unpassende Zeit · 0,1 % ohne Jahre · 7,6 % fehlt | 4,9 % zeitgerecht · 67,0 % unpassende Zeit · 8,7 % ohne Jahre · 19,4 % fehlt |

**Befund für die Ortsregel (T73):**
- **Anachronismen erkennen** gelingt ohne Netz sehr zuverlässig: Bei Staat und Land sind fast alle Ereignisse zeitlich prüfbar (38–46 % tragen heutige Einheiten auf historischen Daten), bei Kreisen 72–92 %.
- **Zeitgerecht zuordnen** gelingt ohne Netz nur dort, wo die Datei selbst eine zeitlich passende Einheit nennt oder sie über `within` erreichbar ist (~54–61 % bei Staat/Land, nur ~5 % bei Kreisen). Der Grund: Weder GeoNames noch das Mini-GOV noch `place-levels.tsv` führen eine vollständige historische Vorgängerkette je Ort und Jahr.
- **Folgerung für T73:** Wo die Verzeichnisse keine zeitgerechte historische Einheit kennen, bleibt die heutige Einheit stehen und wird ehrlich als **„heutig“** gekennzeichnet (nie stillschweigend als historisch ausgegeben). Der Zeitstrahl im Ortsblatt macht unpassende Einheiten sofort sichtbar; eine lückenlose historische Zuordnung je Ereignisjahr (insbesondere auf Kreisebene) liefert erst das volle GOV.

Was die mitgelieferten Daten *nicht* hergeben und erst das volle GOV kennt (online, auf Knopfdruck, T2):
die lückenlose historische Zugehörigkeit mit Jahreszahlen, **Kirchspiele** (zu welcher Kirche ein Dorf
gehörte, also in welchem Kirchenbuch zu suchen ist), Standesamtsbezirke, Einwohnerzahlen. Das
Kirchspiel ist für Forscher die wertvollste einzelne Angabe zu einem Ort.

## 8. Verweise nach außen

Je Ort eine Zeile mit Verweisen, die der Browser öffnet. Es geht nur der Ortsname oder die Kennung
hinaus, und nur beim Klick (`docs/online-dienste.md`):

- GOV-Seite des Ortes (über die GOV-Kennung), GeoNames, Wikidata, Wikipedia, GenWiki
- OpenStreetMap an der Lage; historische Karten an der Lage
- Meyers Orts- und Verkehrslexikon (Deutsches Reich um 1912)
- Kirchenbuchportale für das Kirchspiel (Matricula, Archion)
- Ortsfamilienbücher und Adressbücher zum Ort (CompGen)

Welche Adressen stabil sind und was die Bedingungen erlauben, ist je Dienst vor dem Bau zu prüfen; die
Liste ist ein Vorschlag, keine Zusage.

**Ob es die Seite gibt**, weiß FamilyDeck nur, wo es die Kennung des Ortes schon hat. Danach richten sich
zwei Arten von Verweisen, die sich im Bild unterscheiden:

| Ziel | Woher die Seite bekannt ist | Art |
|---|---|---|
| GeoNames | Kennung bei jedem Ort des mitgelieferten Auszugs | Seite |
| GOV | GOV-Kennung im Mini-GOV (wird bisher nicht ausgelesen) | Seite |
| Wikidata | Kennung heute nur für Staaten, Länder, Kreise | Seite für Gebiete |
| Wikipedia | hängt an der Wikidata-Kennung; für Orte erst, wenn der Auszug sie mitliefert | Suche, später Seite |
| GenWiki, Meyers | kein Verzeichnis bei FamilyDeck | Suche nach dem Namen |
| OpenStreetMap, Google Maps | Lage des Ortes (gebaut, D32) | Seite |

Gebaut sind (Befehl `open_place_link`, der die Adresse aus einer geprüften Kennung oder dem Namen baut):
GeoNames und GOV als Seite über ihre Kennung, Wikipedia als Seite über die Wikidata-Kennung einer Ebene
(`Special:GoToLinkedPage`), Wikipedia, GenWiki und Meyers als Suche nach dem Ortsnamen. Geprüft im Dezember
2026: GeoNames, Wikidata und Wikipedia antworten wie erwartet; GOV und GenWiki weisen automatische Abrufe
ab und Meyers lädt seine Treffer erst im Browser, diese drei Adressen sind also nur nach ihrem bekannten
Muster gebaut und im Browser zu prüfen.

Eine „Seite“ trifft sicher. Eine „Suche“ öffnet die Suche des Dienstes mit dem Ortsnamen und sagt das
auch („bei Wikipedia suchen“), statt eine Seite zu versprechen, die es nicht geben muss. Der saubere Weg
zu mehr sicheren Seiten: `tools/geonames.mjs` und `tools/place-levels.mjs` nehmen die Wikidata-Kennung
der Orte mit.

**Verweise zu Personen** (Suche nach einem Namen in einem Portal) schickten Personendaten hinaus und
widersprechen der Regel „Personendaten verlassen den Rechner nie“. Sie sind hier nicht vorgesehen
(offene Entscheidung, Abschnitt 11).

## 9. Weitere Quellen, die sich lohnen könnten

Alle zu prüfen (Lizenz, Form, Größe), keine ist zugesagt. Geordnet danach, wie sie hereinkämen:

| Weg | Quelle | Wofür |
|---|---|---|
| mitliefern oder vom Nutzer laden | GOV-Auszüge über das Mini-GOV hinaus | Kirchspiele und historische Zugehörigkeit ohne Netz |
| mitliefern | Wikidata, mehr als heute | frühere Namen, Wüstungen, Eingemeindungen mit Jahr |
| mitliefern | Wortlisten: Vornamen mit Varianten und lateinischen Formen, alte Berufe, lateinische und alte Begriffe der Kirchenbücher, Abkürzungen | Namen, Berufe, Todesursachen vereinheitlichen |
| mitliefern | Verbreitung von Nachnamen (frei verfügbare Auszählungen) | ob eine Schreibung in der Gegend üblich ist: Variante oder Tippfehler |
| online, auf Knopfdruck | GOV-Dienst | alles zu einem Ort, mit Kennung als Beleg |
| online, auf Knopfdruck | Nominatim (OpenStreetMap) | Lage von Höfen und Stätten, die kein Verzeichnis kennt |
| online, auf Knopfdruck | Wikidata-Abfrage | einzelne Orte außerhalb des Auszugs |
| nur Verweis | Meyers Gazetteer, Kartenmeister, historische Kartenwerke, Kirchenbuchportale, Ortsfamilienbücher | Nachschlagen durch den Nutzer |

Kalenderwissen braucht keine Quelle, gehört aber dazu: gregorianisch und julianisch je Gebiet, der
französische Revolutionskalender, Datierung nach Kirchenfesten.

## 10. Etappen

Die ersten drei Schritte stehen als Etappe E10 in `ROADMAP.md`, die übrigen dort unter „Später“.

1. **Fundament:** Berichtigungen als eigene Daten, die dritte Lesart „Berichtigt“, Kennzeichen an
   berichtigten Werten, Protokoll mit Rücknahme. Erste Art: ein Wert von Hand (Name, Ort eines Ereignisses).
2. **Orte I:** Bereich „Konsolidieren“ mit dem Ortsblatt: Schreibweisen, Kandidaten auf der Karte, Lage
   von Hand, Zusammenlegen und Trennen, Stätte in einem Ort. Baut auf den heutigen Fragen in „Prüfen“ auf.
3. **Orte II:** Ortsregel und Standardform, Zeitstrahl der Zugehörigkeit, Befunde zur Zeit, Wissen und
   Verweise.
4. **Regeln und Stapel:** verallgemeinern, gesammelt entscheiden, Tastatur.
5. **Namen:** Namensblatt, Tippfehler gegen Variante, Leitformen, Form des Namens.
6. **Ausgabe:** Arbeitsliste, konsolidierter GEDCOM-Export, zuletzt das Einarbeiten in die abgelegte Datei.
7. **Dubletten** von Personen, Ereignissen, Quellen.
8. **Re-Import** der Berichtigungen (hängt an E3) und Weitergabe.

Die Schritte 1 bis 3 bringen den größten Nutzen und sind ohne Netz möglich.

## 11. Entscheidungen

Entschieden (D31, 2026-12-12):

1. **Berichtigt wird daneben.** Der Nutzer wählt, wohin das Ergebnis geht: dauerhaft im Projekt, als neue
   Datei daneben, oder auf Wunsch eingearbeitet in die abgelegte Datei (Abschnitt 6).
2. **Vorgabe der Ortsregel ist die Zugehörigkeit zur Zeit des Ereignisses**, wo immer sie sich bestimmen
   lässt; FamilyDeck schlägt sie aus den Verzeichnissen vor (Abschnitte 4.3 und 7).
3. **Dubletten: Der Nutzer entscheidet**, ob sie nur geführt, als Aufgabe ausgegeben oder zusammengeführt
   werden (Abschnitt 4.5).

Noch offen:

4. **Entschieden (D56, 2026-12-20) – Überlieferte Form in der berichtigten Datei:** wählbar (Notiz am Ereignis, zweite Namensform oder weglassen), **Standard: als Notiz am Ereignis**.
5. **Entschieden (D56, 2026-12-20) – Verweise zu Personen in Portalen:** bleibt beim **Nein** (Datenschutzgrundsatz: keine Personendaten verlassen den Rechner).
6. **Entschieden (D43, ergänzt durch D56):** „Prüfen“ und „Konsolidieren“ sind zwei optisch klar getrennte Bereiche (Triage-Fokus vs. Tabellen-Werkbank).
7. **Noch offen – Welche Online-Dienste** überhaupt (hängt an T2).
