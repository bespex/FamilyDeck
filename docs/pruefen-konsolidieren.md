# Prüfen und Konsolidieren – UI- und Bedienkonzept

**Freigegebenes Konzept für FamilyDeck (D56, T83)** · Stand 2026-12-20 · freigegeben

> Zweck: verbindlicher Vertrag für Bedienkonzept, Datenhaltung, Statusmodell und Umsetzungsetappen von „Prüfen“ und „Konsolidieren“ (E10 und E15). Ergänzt `docs/konsolidierung.md` (fachliche Vorgabe für Ortsfälle, Berichtigungen und Ausgabe).

## 1. Gestaltungsziel

FamilyDeck soll aus einer GEDCOM-Datei Hinweise auf mögliche Probleme verständlich machen und den Nutzer sicher zu einer passenden Entscheidung führen. Eine Entscheidung kann eine einzelne Berichtigung, eine Vereinheitlichung oder eine Stapeländerung sein. Dabei bleiben Original, Begründung und Belege nachvollziehbar; Änderungen sind prüfbar und rücknehmbar.

Die Oberfläche soll nicht den Eindruck erwecken, jede Abweichung sei ein Fehler. Sie unterscheidet sichtbar zwischen **Befund** (Regel hat etwas entdeckt), **Vorschlag** (FamilyDeck bietet eine mögliche Lesart an) und **Entscheidung** (Nutzer legt fest, was gelten soll).

## 2. Empfehlung zur Trennung

**Empfehlung: „Prüfen“ und „Konsolidieren“ bleiben zwei Einstiege, werden aber zu einem zusammenhängenden Arbeitsablauf verbunden.** Das entspricht D43 und der vorhandenen Navigation. „Prüfen“ ist die fallbezogene Klärung; „Konsolidieren“ ist die systematische Werkbank. Eine einzelne Entscheidung muss nicht erst in den anderen Bereich ausgelagert werden.

- **Prüfen** beantwortet: *Was könnte in den Daten unstimmig oder unvollständig sein, und was soll ich mit diesem konkreten Fall tun?* Es zeigt Befunde, erklärt die Regel und erlaubt eine direkte Einzelentscheidung: berichtigen, eine Zuordnung wählen, als geklärt markieren oder zurückstellen. Wenn eine Berichtigung nötig ist, erscheint der gemeinsame Bearbeitungsdialog direkt in Prüfen.
- **Konsolidieren** beantwortet: *Wie bringe ich den gesamten Bestand systematisch in eine einheitliche und nachvollziehbare Form?* Es zeigt nach Sache gebündelte Schreibweisen und Zuordnungen, Projektregeln, Stapelvorschauen, offene Fälle und das Änderungsprotokoll. Hier entsteht der Überblick über die Datenpflege.
- Ein Befund kann den zugehörigen Fall in Konsolidieren öffnen. Dort sieht der Nutzer alle verwandten Treffer und vorhandene Entscheidungen. Er kann dort genauso den gemeinsamen Bearbeitungsdialog verwenden.
- Beide Einstiege nutzen dieselbe Entscheidung und denselben Protokolleintrag. Entscheidet der Nutzer in Prüfen, ist die Änderung sofort in Konsolidieren sichtbar. Entscheidet er in Konsolidieren, aktualisiert sich der Befund in Prüfen.
- Beide Bereiche verwenden dieselbe Auswahl, Bezugsperson, Navigation, Details und gemeinsame Komponenten. Es gibt keinen zweiten, abweichenden Editor.

Diese Verbindung löst die beiden wichtigsten Nachteile der Alternativen: Eine einzige große Ansicht würde Diagnose und systematische Pflege vermischen; zwei voneinander getrennte Ansichten würden Befunde und Entscheidungen auseinanderreißen. Die Trennung ist nach Nutzerabsicht, nicht nach technischer Implementierung.

**Alternative, falls Nutzer Tests zeigen, dass der Wechsel irritiert:** ein gemeinsamer Bereich „Datenqualität“ mit zwei fest sichtbaren Arbeitsmodi „Befunde“ und „Berichtigungen“. Nicht empfohlen als erster Entwurf, weil die aktuelle Navigation und D43 bereits zwei Bereiche etabliert haben.

### Empfohlene Reihenfolge im Menü und bei der Arbeit

**Menüfolge: Prüfen, dann Konsolidieren.** Der Einstieg soll zuerst den Zustand sichtbar machen und dem Nutzer helfen, dringende oder unklare Sachverhalte zu verstehen. Danach kann er in der Werkbank systematisch an zusammengehörigen Fällen arbeiten. Das Menü bildet damit den häufigsten Einstieg ab, nicht eine Sperre oder einen vorgeschriebenen Assistenten.

Der Arbeitsablauf ist ein Kreis, kein einmaliger linearer Durchlauf:

```text
Prüfen (Überblick und einzelne Befunde)
       ↓ konkrete Einzelentscheidung, oder
Konsolidieren (Zusammenhänge, Regeln, Stapel)
       ↓ Entscheidungen anwenden
Prüfen (offene, geklärte und neu entstandene Befunde ansehen)
```

Ein Nutzer darf selbstverständlich direkt in Konsolidieren anfangen, etwa wenn er bereits weiß, dass er Ortsnamen vereinheitlichen will. Die Startseite und die erste Menüposition bleiben dennoch Prüfen, weil sie die Orientierung und den Bewertungsstatus liefern. Beide Bereiche zeigen jeweils einen klaren Link zum anderen: **„Ähnliche Fälle gesammelt bearbeiten“** von Prüfen zu Konsolidieren und **„Offene Prüfbefunde ansehen“** zurück.

## 3. Informationsarchitektur

### Prüfen

1. **Zusammenfassung:** offene Befunde nach Bereich und Schwere, neue Befunde seit Import, zuletzt bearbeitet.
2. **Befundliste:** gruppierbar nach Prüfregel, Person, Ort oder Status; filterbar nach Auswahl und Sicherheit.
3. **Befunddetails:** Aussage in Alltagssprache, Regelgrund, beteiligte Personen/Ereignisse, Datenbezug, mögliche Erklärung, Kandidaten/Belege, Sicherheit.
4. **Übergang:** „Fall in Konsolidieren öffnen“ nur dann, wenn eine Entscheidung oder kuratorische Korrektur sinnvoll ist. Reine Hinweise erhalten „Als geklärt markieren“/„Zurückstellen“.

### Konsolidieren

- **Orte, Namen, Daten, Dubletten, Regeln, Protokoll**, wie `docs/konsolidierung.md` vorsieht.
- **Arbeitsliste** bündelt gleiche Werte und Zusammenhänge unabhängig davon, ob eine Prüfregel sie als Fehler markiert hat: etwa 23 Schreibweisen eines Orts, Namensvarianten einer Linie oder eine Projektregel für Abkürzungen.
- **Fallarbeitsfläche** zeigt Original, kuratierte Lesart und Zielwert nebeneinander; Gründe und Quellen bleiben im selben Kontext. Der gemeinsame Bearbeitungsdialog wird auch in Prüfen verwendet.
- **Stapel** ist eine bestätigte Aktion des Nutzers, keine automatische Hintergrundkorrektur. FamilyDeck kann Vorschläge berechnen und gruppieren; angewendet werden sie erst nach einer Vorschau und Bestätigung. Gesammeltes Annehmen bleibt auf belegte Vorschläge begrenzt.
- **Ausgabe** bleibt eigener Bereich mit Vorschau und klarer Angabe, welche Zieldatei geschrieben wird.

### Fallstatus

| Status | Bedeutung | Folge |
|---|---|---|
| Offen | Noch keine Entscheidung | In Prüfen und Konsolidieren sichtbar |
| Zurückgestellt | Später ansehen | Bleibt auffindbar, erscheint nicht als dringlich |
| Angenommen | Vorschlag gilt als Berichtigung | Wirkt in „Berichtigt“, mit Protokolleintrag |
| Geändert | Nutzer hat den Vorschlag angepasst | Wirkt als eigene Berichtigung |
| Abgelehnt | Vorschlag gilt nicht | Nicht erneut vorschlagen, Ablehnung bleibt nachvollziehbar |
| Widerspruch | Re-Import brachte einen dritten Wert | Erfordert erneute Entscheidung |
| Erledigt | Quelldatei enthält inzwischen den Zielwert | Berichtigung bleibt im Protokoll |

„Als geklärt markieren“ darf keine Daten ändern. Es schließt nur den Befund für den aktuellen Stand. Eine mögliche Begründung (z. B. „historisch möglich“) wird angeboten, aber nicht erzwungen.

## 4. Seitenaufbau

### Gemeinsamer Rahmen

- Bestehende drei Spalten des App-Fensters: Navigation links (236 px), Deck in der Mitte, **echter FamilyDeck-Inspektor rechts (`#iside`, 330 px)**. Keine eigene globale Kopfzeile oberhalb von `#app`.
- **Höchstens zwei Ebenen über dem Arbeitsbereich** im Deck:
  1. **Kopfleiste (`.dhead`, 44 px):** Titel, Lesart-Umschalter (**Original | Kuratiert | Berichtigt**), bei aktivem Filter ein kompakter inline Umschalter **„Auswahl N · zeigt alle / nur Auswahl“** (wahrt D51: Standard bleibt „alle“, damit kein Befund sich versteckt, ermöglicht aber gezieltes Eingrenzen ohne eigene Balkenzeile), und rechts die Frage der Ansicht.
  2. **In „Prüfen“:** ein ruhiges, durchgehendes **Fortschritts- und Kategorienband** (links Klärungsstand mit Fortschrittsbalken, daneben die realen Bereiche). **In „Konsolidieren“** entfällt dieses Band bewusst zugunsten einer eigenen **linken Werkbank-Leiste**, sodass beide Ansichten beim Umschalten sofort unterscheidbar sind (D56, Weg A).
- **Keine Kästen in Kästen:** Inhalte werden nach `docs/abschnitte.md` über Typografie, Weißraum und feine Trennlinien gegliedert, nicht über verschachtelte Rahmen und farbige Pillen. Höchstens **ein** farbiger Hauptknopf (`.btn.pri`) je Fläche.

### Prüfen: Einzelfall-Triage (2-Spalten-Deck neben dem echten Inspektor)

Um im Deck neben `#side` und `#iside` ruhig und übersichtlich zu bleiben, nutzt „Prüfen“ **zwei Spalten im Deck** (statt drei):

1. **Oben das einheitliche Fortschritts- & Kategorienband:** zeigt den gesamten Klärungsstand und die realen Prüfbereiche (**Orte**, **Daten & Alter**, **Familie & Rollen**, **Import & Fenster**, **Lücken**). Ein Klick wählt den Bereich.
2. **Links im Deck (Regeln → Treffer):** ruhige Liste mit einer einzigen Kopfzeile (Bereichsname bzw. Breadcrumb `← Bereich / Regel` + Statusfilter). Kleine farbige Punkte statt lauter Pillen zeigen die Schwere. Bei großen Treffermengen (T99) seitenweise/virtuelle Anzeige + „In ‚Personen‘ öffnen“.
3. **Rechts im Deck (der konkrete Befund):** offene, ruhige Lesefläche von oben nach unten ohne Kastenrahmen:
   - Kopf (Bereich · Regel · Schwere, Titel, Kurzinfo)
   - Offener Fließtext (*Was ist aufgefallen und warum?*)
   - Betroffene Daten (`.kv` mit Klick-Links auf Person/Ort)
   - **Genau eine Handlungszone** (*Was kannst du tun?* / *Zuordnung wählen*): höchstens ein Hauptknopf (`.btn.pri`), z. B. „Einzelfall berichtigen …“ oder nach Radiobutton-Wahl „Zuordnung speichern“, daneben ruhige Sekundärknöpfe („Als geklärt markieren“, „Später“) und ggf. der Textlink „Ähnliche Fälle in ‚Konsolidieren‘ bearbeiten ›“. Bei Hinweisen ohne eindeutiges Zielfeld („Älter als 100“, „Verbindung ohne Beleg“) gibt es keinen Korrekturknopf.
4. **Rechts im Fenster (`#iside`, echter Inspektor):** zeigt beim Klick auf Person oder Ort deren vollständigen Lebenslauf, Familie, Medien und Belege – ohne dass der aktive Prüffall im Deck verloren geht.

### Konsolidieren: Tabellen-Werkbank (Weg A, optisch klar von „Prüfen“ getrennt)

„Konsolidieren“ ist kein zweiter Einzelfall-Triage-Bildschirm, sondern die Werkbank für Bestand, Masse, Regeln und Ausgabe:

- **Links eine schmale Werkbank-Leiste** mit zwei Gruppen: *Bestand* (`Orte`, geplant: `Namen`, `Daten`, `Dubletten`) und *Werkbank* (`Regeln`, `Protokoll`, `Ausgabe`).
- **In der Mitte eine breite Übersichtstabelle** (`In der Datei | Vorschau in „Berichtigt“ | Ereignisse | Sicherheit | Status`), filterbar nach Suche, „Nur belegte“ und „Nur offene“. Checkboxen sind nur bei **belegten** Fällen aktiv; sobald Zeilen angehakt sind, erscheint oben eine ruhige **Stapel-Leiste** („N belegte Fälle ausgewählt → Stapelvorschau …“).
- **Ein Klick auf eine Tabellenzeile** öffnet das **Ortsblatt** als eigenes Blatt/Dialog (analog zu `PlaceSheet.tsx` mit Schreibweisen, Kandidaten, Zugehörigkeit zur Zeit, Standardform und Einzelentscheidung).
- **Regeln**, **Protokoll** und **Ausgabe** füllen jeweils die gesamte Werkbank-Fläche ruhig und klar; geplante Bereiche bleiben als geplant gekennzeichnet.

## 5. Durchgängiger Ablauf

1. Nutzer öffnet **Prüfen** und sieht eine knappe Zusammenfassung, keine Wand aus Warnungen.
2. Er wählt einen Befund. FamilyDeck erklärt ihn mit einem konkreten Bezug auf Daten und Regel.
3. Für eine einzelne Sache entscheidet er direkt in Prüfen. **Fall in Konsolidieren öffnen** ist optional und führt zur systematischen Übersicht: weitere Treffer, Schreibweisen und Regeln.
4. Derselbe Bearbeitungsdialog zeigt Datei/Original, kuratierte Lesart und Zielwert. Der Nutzer vergleicht Verzeichnis, Ereignisumfeld und Belege; kann Zielwert ändern, annehmen, ablehnen oder zurückstellen.
5. Ist die gleiche Entscheidung auf mehrere Fälle anwendbar, kann er in Konsolidieren einen Stapel bilden. Vor Anwendung zeigt FamilyDeck betroffene Felder, Personen und Ereignisse, alte und neue Form, Sicherheit und Regel. Unsichere Fälle sind standardmäßig ausgeschlossen.
6. Nach Bestätigung erscheint eine Quittung: Zahl geändert, Zahl übersprungen, Grund je Übersprung, Aktion „Rückgängig“ und „Protokoll öffnen“.
7. Die Lesart „Berichtigt“ aktualisiert sich. Prüfen zeigt den Befund als erledigt/entschieden oder weiterhin offen, wenn die Berichtigung den Befund nicht sicher auflöst.

Bei einer systematischen Sitzung kann der Nutzer die Reihenfolge umdrehen: In Konsolidieren etwa alle klaren Ortszuordnungen bearbeiten, danach in Prüfen die verbleibenden Mehrdeutigkeiten und Widersprüche ansehen. Der Bewertungsstatus macht sichtbar, was diese Arbeit verändert hat.

**Tastatur:** nächster/voriger Fall, annehmen, ablehnen, zurückstellen, rückgängig und Suche. Jede Aktion ist sichtbar beschriftet; Tastaturkürzel sind zusätzlich.

## 6. Stapelkorrektur

Stapel beginnt aus einem klaren Kontext: „Alle 23 Fälle dieser Regel“, „markierte 8 Fälle“ oder „Treffer in aktueller Auswahl“. Nie stillschweigend über die aktuelle Auswahl hinaus.

**Keine stille Automatik:** „Konsolidieren“ bedeutet nicht, dass FamilyDeck selbstständig Daten umschreibt. Die App erkennt und gruppiert, schlägt Regeln vor und kann nach Zustimmung viele Berichtigungen gemeinsam anwenden. Vor der Bestätigung bleibt alles Vorschau. Die Datenbank speichert Entscheidungen; der Re-Import oder ein Export in ein Zielprogramm ist ein eigener, späterer Schritt.

Vorschau enthält:

- betroffene Anzahl von Fällen, Personen, Ereignissen und Feldern;
- Originalwert → Zielwert gruppiert nach Form;
- Quelle/Begründung und Sicherheitsstufe je Gruppe;
- Fälle, die nicht geändert werden und warum;
- Rücknahmeumfang.

Gesammelt annehmen ist laut bestehendem Konzept nur für **belegt**. Wahrscheinliche und vermutete Vorschläge werden einzeln entschieden, bis eine Regel explizit mit Reichweite bestätigt wurde. Regeln gelten für neue Importe nur nach eigener Bestätigung und mit sichtbarer Trefferliste.

## 7. Sprache, Vertrauen und Fehlervermeidung

- „Befund“ statt „Fehler“, solange kein Fehler sicher feststeht.
- „Vorschlag“ statt „Korrektur“ vor der Entscheidung.
- Aussage und Sicherheit in Textform, nicht nur über Farben.
- Beleg, Herkunft und betroffene Quelle sind direkt erreichbar.
- Vor jeder Massenaktion klare Zählung und Beispiele; Vorschau ist Pflicht.
- Rücknahme ist in der Quittung und im Protokoll verfügbar.
- Ein importierter neuer Wert überschreibt keine Berichtigung still. Widerspruch landet als Fall in Prüfen.
- Keine Personendaten verlassen den Rechner; externe Ortsverweise folgen `docs/online-dienste.md`.

## 8. Verbindung zu vorhandenen Plänen

- **D43:** zwei Bereiche bleiben erhalten; dieser Entwurf konkretisiert ihre Verknüpfung.
- **T83:** gemeinsame Datenhaltung und Bedienung für manuelle Eingriffe; das Dokument kann als UI-Teil des T83-Konzepts dienen.
- **T104:** Stapelvorschau, Auswahl, Sicherheit und Rücknahme konkretisiert.
- **T71–T73:** Fundament und Ortsfälle bleiben Voraussetzung bzw. Kern für den ersten Umsetzungsabschnitt.
- **T99:** sehr große Befundmengen brauchen Verdichtung, Gruppierung und begrenzte Vorschau. Die Liste lädt/zeichnet nicht zwangsläufig alle Einträge zugleich.
- **E10/E15:** Aufgabenreihenfolge bleibt Sache der ROADMAP; dieser Entwurf ändert sie nicht.

## 9. Anschluss an heutige Prüfungen und Kriterien

Der Entwurf darf keine neue, parallel gepflegte Prüflogik erfinden. `src/review.ts` ist die Quelle für Befunde in „Prüfen“; `src/criteria/list.ts` nutzt dieselben Befunde unter anderem für Kriterien „Befund der Prüfung“ und „Schwere des Befunds“. Die Werkbank muss diese Regeln wiederverwenden und darf keine eigene, leicht abweichende Definition von „Fehler“ oder Schwere einführen.

### Was heute tatsächlich geprüft wird

Die bestehenden Regeln umfassen: Tod vor Geburt, Ereignis in der Zukunft, Kind vor Geburt eines Elternteils, Alter der Mutter/des Vaters bei Geburt, Alter bei Heirat, Heirat nach Tod, Lebensspanne über 120 Jahre, Alter über 100 Jahre, Geburt nach Tod eines Elternteils, zu dicht aufeinanderfolgende Geburten, Geschlecht passt nicht zur Ehepartnerrolle, eigener Vorfahr, Elternverbindung ohne Quelle, ferner Abstecher im Lebensweg, Geburt weit von Geschwistern/Eltern sowie wiederholte Fernsprünge. Orte kommen außerdem über Zweifel und fehlende sichere Lage aus dem Ortsmodell in Prüfen. Eine Regel kann einzelne harte und weiche Varianten haben; die Schwere hängt teils von der konkreten Aussage ab.

Die Oberfläche soll deshalb für jeden Befund mindestens ausgeben: **Regelname**, **konkrete Aussage**, **Schwere** („sicher widersprüchlich“, „wahrscheinlich unstimmig“, „ungewöhnlich“), **Regelgrund**, **betroffene Identität/Fakt/Ort**, **Datenqualität** und **Grenzen der Aussage**. Sie darf nicht aus „ungewöhnlich“ automatisch eine Korrektur machen.

### Kriterien sind nicht Befunde

Kriterien beantworten Fragen zur Auswahl und Darstellung („wer ist über 100“, „wer hat einen Befund“); sie filtern oder färben Personen und sind nicht selbst Prüfregeln. Der gemeinsame Bezug ist ein expliziter stabiler Befundschlüssel. Ein Befund kann aus einem Filter oder einer gefärbten Person geöffnet werden; das Kriterium bleibt dabei eine Navigation zur Datenqualität und ändert sich nicht in eine Bearbeitungsregel.

**Abgleich vor Implementierung:** Für jede heutige Regel wird eine Matrix geführt: Regel in `review.ts` → zugehörige Kriterien in `criteria/list.ts` → verständliche Erklärung → betroffene Datenfelder → ob eine Korrektur sinnvoll ist → möglicher Korrekturtyp → erforderlicher Beleg → Rückspielbarkeit. Prüfungen ohne eindeutiges Zielfeld (z. B. „Alter über 100“ oder „Link ohne Quelle“) erhalten keinen voreingestellten Korrekturknopf. Kriterien ohne Befundregel bleiben Filter-/Analysewerkzeuge. Fehlende Prüfungen aus `TODO.md` (z. B. mögliche Dubletten, Ereignis nach Tod, Geburt vor Heirat der Eltern) werden nicht als bereits vorhandene Funktionen dargestellt.

### Reale Bereiche und Regel-Zuordnung (Abgleich mit `review.ts` und `geo.rs`)

Die Bereiche in „Prüfen“ bilden genau ab, was FamilyDeck tatsächlich prüft (keine vorgetäuschten Namens- oder Dublettenregeln vor E10):

| Bereich | Quellen im Code | Im Klärungs-Nenner? | Korrekturtyp |
|---|---|---|---|
| **Orte** | `placeDoubts`, `approx`, `unsure` (`WhereItLies`), `PlaceWhy` (7 Arten), `unplaced`, sowie 4 geografische Regeln aus `review.ts` (`Detour to a far place`, `Born far from the siblings`, `Born far from the parents`, `Back and forth over long distances`) | Ja (Ortsbestimmung + wahrscheinlich/hart) | `usr_place` (`same_as`, Lage) bzw. Ortsberichtigung am Ereignis (`usr_fix`) |
| **Daten & Alter** | `Death before birth`, `Year in the future`, `Age of the mother/father at the birth`, `Age at marriage`, `Married after death`, `Life span over 120 years`, `Older than 100 years` | Ja für `wrong`/`likely`; `Older than 100 years` (`odd`) getrennt als Hinweis | Feldwahl-Editor (z. B. Geburt *oder* Tod) für `usr_fix`; `Older than 100` nur „Als geklärt“ |
| **Familie & Rollen** | `Born before the mother/father`, `Born after a parent's death`, `Births too close together`, `Sex does not fit the role`, `Own ancestor`, `Link without a source` | Ja für `wrong`/`likely`; `Link without a source` (`odd`, oft Hunderte) getrennt als Hinweis | Rollen-/Datumsberichtigung (`usr_fix`); `Link without a source` nur Hinweis/Forschungsaufgabe |
| **Import & Fenster** | Re-Import-Abgleich (E3: `Match uncertain`, `Missing`, `Widerspruch`) + `BeforeWindow` (T111: Befunde vor dem Zeitfenster) | Ab E3 für offene Abgleich-Fälle; `BeforeWindow` als Info | E3-Zuordnung bzw. Zeitfenster-Dialog |
| **Lücken** | `Gaps` (ohne Geburtsdatum, ohne Geburtsort, ungefähres Datum) | Nein (Forschungsstand, kein Datenfehler) | Filter-Absprung in „Personen“ / „Baum“ |

Die Tabelle „Ortstexte und Orte“ (`TextsAndPlaces` aus dem alten `Review.tsx`) wandert als Bestandsübersicht in die Orts-Werkbank von „Konsolidieren“.

### Konsequenz für die Regeln

Jede Regel erhält eine stabile, versionierte Kennung (`rule_id`, `rule_version`) und jeder Treffer einen deterministischen `finding_key` plus strukturierten Zielanker `(entity_id, target_kind, target_key, field)`. Wird eine Regel verändert oder ändern sich die Ausgangsdaten (`input_fingerprint`), erscheinen betroffene geklärte Befunde automatisch wieder. Eine abgelehnte konkrete Vorschlagsentscheidung schaltet keine Prüfregel dauerhaft ab.

## 10. Bewertungsstatus und Rückmeldung: der Bestand wird besser

Der Status steht **nicht als Statusspalte in jeder Trefferzeile**. Er sitzt als eigener, dauerhaft sichtbarer Überblick oberhalb der Prüfbereiche: ein allgemeiner „Stand der Datenpflege“ mit Gesamtbild und vier bis sechs Teilbereichen. Ein Klick auf einen Teilbereich führt in die dreistufige Navigation aus Abschnitt 4.

### Bewertungsmodell (Vorschlag)

FamilyDeck bewertet den **Stand der Klärung**, nicht die Wahrheit der Ahnenangaben und nicht die Güte der Forschung. Bewertet werden nur Fälle, die FamilyDeck tatsächlich erkennen und nachhalten kann. Fehlende Informationen oder nicht geprüfte Bereiche werden als „nicht bewertet“ gezeigt, nie als schlecht.

Vorgeschlagene Zustände je Bereich und für die Gesamtkarte:

| Zustand | Anzeige | Bedeutung |
|---|---|---|
| Offen | „Viele Fälle offen“ | Ein relevanter Anteil der erkannten, entscheidbaren Fälle wartet auf Klärung |
| In Arbeit | „Klärung läuft“ | Entscheidungen wurden getroffen, aber offene Fälle bleiben sichtbar |
| Weitgehend geklärt | „Die meisten Fälle geklärt“ | Der Anteil offener entscheidbarer Fälle ist niedrig, einzelne Fälle bleiben |
| Gut geklärt | „Wenig offen“ | Die erkannten Fälle sind überwiegend entschieden; das ist keine Aussage, dass alle Daten korrekt sind |
| Nicht bewertet | „Noch keine Grundlage“ | Keine passenden Prüfungen/Fälle oder unzureichende Abdeckung |

Unter dem Wortstatus stehen immer die nachprüfbaren Zahlen, beispielsweise „18 von 27 Ortsfällen entschieden · 4 offen · 5 zurückgestellt“. Die Stufengrenzen sollen konfigurationsunabhängig und dokumentiert sein; Vorschlag als Start: Anteil entschiedener Fälle unter 50 % = Offen, 50–79 % = In Arbeit, 80–94 % = Weitgehend geklärt, ab 95 % = Gut geklärt. Zurückgestellte Fälle bleiben im Nenner und werden zusätzlich separat gezeigt, damit Aufschieben den Wert nicht künstlich verbessert. Neue Fälle aus geändertem Import oder geänderter Regelversion werden sichtbar als „neu seit letztem Stand“ und können die Bewertung wieder senken.

Die Gesamtbewertung addiert keine weichen Hinweise („Verbindung ohne Beleg“, „Älter als 100 Jahre“) und keine Lücken in den Klärungs-Nenner, damit das Beheben echter Widersprüche den Fortschritt spürbar bewegt. Sie folgt außerdem **nicht** einer starren „schlechtester Bereich“-Regel (die den gesamten Bestand auf „Offen“ festhält, solange zwei Daten auf ein Kirchenbuch warten), sondern zeigt im Fortschrittsband links die **konkrete Gesamtquote entschiedener Fälle** (`29 von 35 geklärt · 83 %`) mit ruhigem Fortschrittsbalken und benennt verbleibende harte Widersprüche explizit (`1 widersprüchlich · 5 offen`). Daneben zeigt jeder entscheidbare Bereich seinen eigenen Fortschrittsbalken. Kein Durchschnitt über Unvergleichbares und keine Wahrheitsnote.

Damit ist eine deutliche Verbesserung sichtbar, ohne eine falsche Genauigkeit vorzutäuschen: Status und Zähler ändern sich, wenn Fälle entschieden werden, und werden bei neuen Befunden ehrlich neu berechnet. Die Trendansicht zeigt „seit dem letzten Import“ nur dann, wenn Bestand und Regelversion vergleichbar sind.

Der Nutzer soll erkennen, dass seine Arbeit den Bestand verbessert, ohne dass FamilyDeck Genauigkeit oder Forschungsfortschritt vortäuscht. Dafür gibt es Rückmeldung auf drei Ebenen:

1. **Direkt nach einer Entscheidung:** Quittung mit angenommener, geänderter oder abgelehnter Entscheidung, betroffenen Fakten und nächstem sinnvollen Schritt. Nach Stapelaktionen: geändert, übersprungen, widersprüchlich und rücknehmbar.
2. **Im Bereich:** Fortschritt pro Arbeitsgebiet als konkrete Zähler, z. B. „Ortszuordnungen bestätigt: 18 von 27“ oder „7 offene Fälle, 3 zurückgestellt“. Der Text nennt den Nenner und die Lesart. Es gibt keine pauschale Qualitätsnote, solange ihre Bedeutung nicht belegt ist.
3. **Über Zeit:** ein Verlauf seit dem letzten Import: bestätigte/berichtige Werte, offene Befunde nach Schwere, neue Befunde und Widersprüche aus Re-Importen. Vergleich basiert auf derselben Regelversion und demselben Bestand; sonst wird „nicht direkt vergleichbar“ angezeigt.

Ein „Datenlager verbessert“-Gefühl entsteht durch sichtbare, überprüfbare Resultate: weniger ungeklärte Zuordnungen, mehr belegte Entscheidungen, nachvollziehbare Regeln und eine ausgabefähige Korrekturliste. Eine Ablehnung oder Zurückstellung ist dennoch Fortschritt in der Klärung, zählt aber nicht als berichtigter Datenwert. Die Oberfläche trennt diese Kennzahlen.

**Vorschlag für die Übersicht von Prüfen/Konsolidieren:**

```text
Stand der Datenpflege: IN ARBEIT       4 von 5 Bereichen bewertet
Orte       WEITGEHEND GEKLÄRT     18/27 Fälle entschieden · 4 offen · 5 später
Namen      IN ARBEIT              6/14 Fälle entschieden · 8 offen
Daten      OFFEN                  3/9 Fälle entschieden · 6 offen
Beziehungen NICHT BEWERTET        keine passende Regel

Seit letztem Import: 5 Fälle geklärt · 2 neu · 1 Widerspruch
```

Diese Zahlen sind ein Feedbackentwurf und brauchen klare Definitionen in der Datenhaltung. Keine Quote darf „Vollständigkeit der Ahnenforschung“ oder „Wahrheit“ behaupten.

## 11. Speicherung und Rückspielwege

### Was dauerhaft gespeichert wird

Korrekturvorschläge werden aus Daten und Prüfregeln neu berechnet. Dauerhaft gespeichert werden Nutzerentscheidungen in `project.db` unter `usr_*`, strikt getrennt von `imp_*` und **sauber aufgeteilt in zwei Arten eigener Daten (D56)**:

1. **Befund-Entscheidungen (`usr_review_state` / `usr_decision`):** ändern *keine* Datenwerte („Als geklärt markiert“, „Zurückgestellt“, abgelehnter Vorschlag). Gespeichert werden `(rule_id, rule_version, finding_key, input_fingerprint, state, note, at)`. Ändern sich Ausgangsdaten oder Regelversion, taucht der Befund automatisch wieder auf.
2. **Daten-Berichtigungen (`usr_fix` + `usr_fix_evidence` + `usr_rule`):** ändern den Wert in der Lesart „Berichtigt“. Gespeichert werden strukturierter Feldanker `(entity_id, target_kind, target_key, field)`, Originalwert beim Entscheiden, Zielwert, Sicherheitsstufe, Grund (Art + Satz), Belege, Status (`active | tentative | reverted | resolved | conflict`), `batch_id` (für gemeinsame Rücknahme), Regelverweis und Zeitpunkt. Eine einzige Berichtigung (z. B. Geburtsjahr der Mutter) kann mehrere Befunde gleichzeitig auflösen.
3. **Integration von `usr_place`:** Bestehende Ortsentscheidungen (`same_as`, Lage in `usr_place`) laufen über dasselbe Änderungsprotokoll / dieselbe Rücknahme statt eine zweite, parallele Ortskorrektur daneben aufzubauen.

Anmerkungen, kuratierte Zuordnungen, Befund-Entscheidungen und Berichtigungen bleiben als unterschiedliche Arten eigener Daten erkennbar. Sie hängen an dauerhaften FamilyDeck-Identitäten (`entity.id`) und deterministischen Feldankern (da `imp_event` und `imp_name` keine eigenen UUIDs haben), nie an GEDCOM-XREF. Ein Re-Import prüft jede aktive Berichtigung gegen den neuen Importwert: gleicher Zielwert → erledigt; Originalwert besteht fort → weiter aktiv; dritter Wert oder nicht mehr auffindbarer Anker → Widerspruch in Prüfen. Originaldaten bleiben in Importtabellen und GEDCOM unverändert.

### Wohin Berichtigungen gelangen

Die vorhandene Grundentscheidung D31 ist tragfähig: **zuerst im Projekt gelten lassen**, danach optionale Ausgaben. Die Wege sind ausdrücklich verschieden zu beschriften:

1. **Im FamilyDeck-Projekt (Grundweg):** Berichtigung liegt neben der GEDCOM-Datei in `.familydeck/project.db`; jede Ansicht kann „Berichtigt“ lesen. Das ist sofort nutzbar und reversibel, verändert aber das Quellprogramm noch nicht.
2. **Konsolidierte GEDCOM-Kopie:** neue Datei, Original bleibt unverändert. Sie enthält nur abbildbare aktive Berichtigungen; vor dem Schreiben gibt es eine Vorschau mit Anzahl, Beispielen, nicht exportierbaren Entscheidungen und erwarteten Verlusten. Unbekannte Zeilen und Tags bleiben nach D6 erhalten. Ein Begleitbericht führt Änderungen und FamilyDeck-Entscheidungskennungen auf.
3. **Arbeitsliste für Ancestry oder andere Quellprogramme:** wenn ein Programm die Änderung nicht sicher aus GEDCOM übernimmt, gibt FamilyDeck eine lokale, nach Person/Ort geordnete Liste aus: Fundstelle, bisheriger Wert, gewünschter Wert, Begründung und Status. Keine Personendaten werden online gesendet. Beim nächsten Import kann FamilyDeck Werte abgleichen und Aufgaben als erledigt vorschlagen.
4. **In Projektdatei einarbeiten:** gesonderter, späterer Weg mit Vorschau, Sicherung und Re-Import. Er ist eine bewusste Ausnahme, kein Standardknopf.
5. **Direkte Übergabe an Ancestry/Cloud-API:** nicht zugesagt. Erst nach Prüfung, ob eine offizielle Schnittstelle existiert, welche Rechte/Bestätigungen nötig wären und ob der Datenschutzgrundsatz eingehalten wird. Bis dahin Arbeitsliste plus GEDCOM-Kopie.

Für jede Ausgabe muss FamilyDeck benennen, welche Entscheidungen enthalten sind, welche ausgelassen wurden und warum. Die Synchronisation markiert nichts als erledigt, nur weil ein Export geschrieben wurde; erledigt wird es erst nach Bestätigung oder passendem Re-Import.

### Feedback entlang der Ausgabe

Die Ausgabeansicht zeigt einen nachvollziehbaren Pfad: **Berichtigungen im Projekt → exportierbare Änderungen → ausgegebene Datei/Arbeitsliste → im Zielprogramm übernommen (vom Nutzer bestätigt oder beim Re-Import erkannt)**. Diese Stufen werden nicht zu einer einzigen Prozentzahl vermischt. Eine GEDCOM-Datei geschrieben zu haben heißt nicht, dass Ancestry sie eingespielt hat.

## 12. Getroffene Entscheidungen (D56, 2026-12-20)

1. **Trennung & Form (Weg A):** Zwei Einstiege mit klar verschiedener Form: „Prüfen“ als ruhige Einzelfall-Triage (Fortschrittsband + 2-Spalten-Deck neben `#iside`), „Konsolidieren“ als Tabellen-Werkbank (linke Werkbank-Leiste + breite Tabelle + Ortsblatt als Blatt). Einzelentscheidungen direkt in „Prüfen“.
2. **Start nach Import:** Bleibt bei `Übersicht` + `QualityDlg` (D42) mit klarem Sprungknopf „In Prüfen öffnen“, nicht sofort mit Problemlisten starten.
3. **Auswahl/Filter (D51):** „Prüfen“ und „Konsolidieren“ zeigen standardmäßig alle Personen, bieten aber bei aktivem Filter einen kompakten inline Umschalter `Alle | Nur Auswahl` in der Kopfleiste.
4. **Standardsortierung:** Zuerst schwerwiegende (`wrong` → `place`/`likely` → `odd`), sichtbar umstellbar.
5. **Stapel-Sicherheit & Bestätigung:** Nur **belegte** Vorschläge sind stapelfähig; jeder Stapel verlangt Vorschau (inkl. ausgeschlossener Fälle) plus Bestätigung; Einzel- und Stapelaktionen sind im Protokoll rücknehmbar.
6. **Geschlossene Befunde:** Kommen nur wieder, wenn Ausgangsdaten (`input_fingerprint`), Regelversion oder Re-Import sich ändern.
7. **Befunde ohne Korrekturpfad:** Keine Schein-Korrektur, kein `usr_fix`; als Befund-Entscheidung (`usr_review_state`) mit Klärungsstatus und optionaler Begründung.
8. **Bewertungsstatus:** Harte/wahrscheinliche Fälle + offene Ortslagen getrennt von weichen Hinweisen („Verbindung ohne Beleg“, „Älter als 100“) und Lücken; Gesamtquote (`X von Y geklärt`) + explizite Nennung harter Widersprüche.
9. **Export / Zielprogramme:** Überlieferte Form im GEDCOM-Export wählbar, **Standard: als Notiz am Ereignis**. Personenverweise nach außen bleiben **Nein**. Für Ancestry/RootsMagic zunächst zwei getrennte Angebote: GEDCOM-Kopie (für neuen Baum) + lokale Arbeitsliste (für bestehenden Baum), mit manueller Übernahmebestätigung und Abgleich beim Re-Import.

## 13. Vorgeschlagener Umsetzungszuschnitt

1. Gemeinsames Fallmodell und Navigation von Befund zu Fall; noch ohne Stapeländerung.
2. Einzelentscheidung mit Originalwert, Zielwert, Grund, Beleg und Protokoll; „Berichtigt“ in Ansichten.
3. Ortsfall mit Rückverweisen zu Befunden, Kandidaten und betroffenen Ereignissen.
4. Stapelvorschau und Stapelannahme für belegte Fälle, inklusive Rücknahme.
5. Regeln, weitere Bereiche und Ausgaben.

Vor Implementierung müssen Datenhaltung, Identität der Fälle beim Re-Import und Verhalten bei teilweiser Stapelannahme mit T71/T83 festgelegt werden.

## 14. Prüfkriterien für einen klickbaren Prototyp

- Nutzer kann in kurzer Zeit sagen, was ein Befund bedeutet und warum FamilyDeck ihn zeigt.
- Nutzer unterscheidet Originalwert, Vorschlag und eigene Entscheidung.
- Von einem Befund gelangt er zum passenden Fall und findet zurück.
- Nutzer findet über Bereich und Regel einen konkreten Treffer; er versteht, ob er einen einzelnen Treffer oder einen gebündelten Orts-/Namensfall ansieht.
- Bewertungsstatus vermittelt den Gesamteindruck, während Zähler konkret zeigen, was sich verbessert hat.
- Stapelumfang und Ausschlüsse sind vor der Entscheidung verständlich.
- Nutzer kann eine Entscheidung zurücknehmen und sieht, was dadurch geändert wird.
- Ohne sichere Evidenz wird keine automatische Änderung nahegelegt.

## 15. Einordnung in FamilyDecks Gestaltung

Die UI folgt dem vorhandenen FamilyDeck-Rahmen statt einer eigenen Dashboard-Optik (`src/index.css`, `src/components/Frame.tsx`, `docs/abschnitte.md`):

- gleiche drei Flächen und Kopfleisten wie in der App: Navigation links (236 px), Deck in der Mitte, Details rechts (330 px); 44 px Kopfleiste, dieselbe Auswahl im Deck-Kopf;
- Hauptfläche als ruhige Bühne mit den bekannten Karten/Abschnitten; keine neue große weiße Web-App-Seite und keine fremden Schatten-/Farbwelten;
- Themenfarben ausschließlich als Rollen (`--sx-bg`, `--sx-panel`, `--sx-raised`, `--sx-ink`, `--sx-ink-3`, `--sx-divider`, `--sx-accent`, `--sx-warn`, `--sx-danger`, `--sx-ok`, `--sx-series-*`); Statusfarbe wird immer auch durch Wort und Zahl benannt;
- Karten folgen dem Muster aus `src/components/Charts.tsx`: klare Überschrift, Icon aus Lucide in gedämpfter Tinte, dünne Trennlinie, kompakter Inhalt und erklärende Fußzeile;
- Detailflächen folgen den sechs Bausteinen aus `docs/abschnitte.md`: Kopfzeile, Aktionsleiste, Abschnitt, Angaben, Verweise, Fußzeile; keine kleinen Großbuchstaben als Abschnittsüberschriften;
- gleiche Abstände, Rundungen, Buttonhöhen und Hover-/Auswahlzustände wie `.card`, `.row`, `.btn`, `.act`, `.field` in `src/index.css`;
- bestehende Symbole aus `lucide-react`: `TriangleAlert` für Prüfen, `Combine` für Konsolidieren, `MapPin` für Orte, `Check` für erledigte Entscheidungen, `Undo2` fürs Rückgängigmachen. Keine Emoji oder neu gezeichnete Iconfamilie.

Die zwei HTML-Dateien sind eigenständige Entwurfsseiten und laden das Theme-Paket nicht als echte App. Sie benutzen daher `--sx-*`-Rollen mit Vorschauwerten als Rückfall. Beim tatsächlichen Einbau müssen diese Rückfallfarben entfallen und die Rollen aus dem laufenden Theme kommen. Die aktuelle Vorschau ist hell; ein dunkles Theme muss durch dieselben Rollen automatisch funktionieren.

## Mock-up

Die abgestimmten klickbaren Skizzen liegen im Entwurfsordner (nicht im Repo):
- `.scratch/pruefen-konsolidieren/index.html` – **Prüfen** (konsolidierte Kopfleiste + ruhiges Fortschritts-/Kategorienband + 2-Spalten-Einzelfall-Fokus neben dem echten FamilyDeck-Inspektor)
- `.scratch/pruefen-konsolidieren/konsolidieren.html` – **Konsolidieren** (linke Werkbank-Leiste + breite Tabelle + Ortsblatt als Blatt + Stapelvorschau + Protokoll + Ausgabe)

Die erfundenen Daten und Aktionen dienen als visuelle und bedienkonzeptionelle Referenz; die Umsetzung erfolgt direkt im bestehenden React-Rahmen (`src/`) mit den echten be-spex-Rollen (`var(--sx-…)`).

## 16. Umsetzungsetappen: „Prüfen“ zuerst

Stand: 2026-12-20 · Entwurf zur Übergabe an eine implementierende KI

## Kurzantwort

Die bisherige HTML-Vorschau tut nur den Bediengedanken abbilden und sieht nicht aus wie die App. Die Implementierung soll direkt in FamilyDecks bestehendem React-Rahmen stattfinden (`Frame`, `Selection`, `Inspector`, Karten und be-spex-Theme), nicht durch Übertragen der HTML-Datei.

Die Nutzeroberfläche kann mit „Prüfen“ beginnen. Für dauerhaftes Bearbeiten braucht die Implementierung jedoch zuerst das Datenfundament aus E10/T71 und das Gesamtkonzept aus T83. Das ist eine technische Abhängigkeit, keine Forderung, dass Nutzer zuerst in „Konsolidieren“ arbeiten.

## Tatsächlicher Stand im Quellcode

| Bereich | Tatsächlicher Stand | Bedeutung |
|---|---|---|
| Prüfberechnung | `src/review.ts` erzeugt `ReviewItem { p, place?, kind, key, values, sev }`; 19 Prüfarten; drei Schweregrade (`wrong`, `likely`, `odd`); aus Datensatz berechnet und nach `dataRev` im Speicher gecacht | Drill-down verwendet dieselben Regeln. `p` und optional `place` reichen noch nicht als dauerhafte Einzelfallanker. |
| Prüfansicht | `src/views/demo/Review.tsx` wird von `src/App.tsx` für Demo und echte Projekte eingebunden (der Ordnername ist irreführend). „Implausible“ zeigt Regelchips über einer gemeinsamen Liste; nach 60 wird gekappt. Weitere Karten betreffen Lücken und Orte. | Bestehende Karten, `Card`, Übersetzungen, Details und Aktionen weiterverwenden. |
| Ortsentscheidungen | „Prüfen“ hat schon echte Handlungen: `decidePlace`/`setPlaceSameAs` und `locatePlace`/`setPlaceLocation`; diese landen in `usr_place`, danach werden Ortsdaten neu geladen. Ortsfälle lassen sich über `PlaceSheet` betrachten. | Ein persistentes Orts-Szenario existiert und kann als erster direkter Bearbeitungsweg erhalten bleiben. `usr_place` ist aber kein allgemeines Korrekturprotokoll. |
| Allgemeine Berichtigungen | Kein generisches `usr_fix`-Modell im Schema; T71 ist offen. Importdaten und eigene Daten sind getrennt (`imp_*`/`usr_*`). | Allgemeine Datums-, Namens- und Beziehungsberichtigungen erst nach T83/T71 dauerhaft anbieten. |
| Konsolidieren | `src/views/Consolidate.tsx` hat den Werkbankrahmen, arbeitet heute aber hauptsächlich beim Schreiben einer neuen GEDCOM-Kopie mit wiederhergestellten Buchstaben. Orts-, Namens-, Daten-, Dubletten- und Regelbereiche sind geplant. | Werkbank schrittweise ergänzen; dieselbe Fall-/Entscheidungslogik aus Prüfen erreichbar machen. |
| Kriterien | `src/criteria/list.ts` rechnet „Findings of the review“ (`review`) und „How grave the findings are“ (`review-severity`) aus denselben `reviewOf`-Ergebnissen. | Kriterien bleiben Navigation/Filter zur Prüfansicht, keine zweite Prüflogik. |
| App-Rahmen | `src/App.tsx` stellt beide Ansichten in `Frame`; `#app` nutzt 236 px Navigation und 330 px Inspector; 44 px Kopfleisten, `SelBar`, Themenrollen, Lucide, Karten und sechs Abschnittsbausteine | Im Deck und Inspector gestalten; kein eigenes Fensterlayout und keine festen Produktfarben. |
| Zustandsmodell | `store.ts` hat `reviewKind: string | null`; keine Treffer-ID, kein Fallstatus, keine Bearbeitungssitzung | Drill-down braucht temporären UI-Zustand; persistente Statuswerte gehören in die Datenhaltung aus T71. |

## Etappen für TODO und ROADMAP

Die sichtbare Menüfolge bleibt **Prüfen → Konsolidieren**. Für Code kann die Anzeige-/Navigationsetappe vor allgemeinen Korrekturen kommen; T71 muss aber vor dauerhaften allgemeinen Entscheidungen stehen. T70 muss vor der historischen Ortsregel aus T73 abgeschlossen sein.

### P0 – Prüf- und Eingriffskonzept (T83)

- 19 Regeln aus `REVIEW_KINDS` und `severityOf`, Kriterien, Datenanker, Korrekturtyp, nötige Belege und Rückspielbarkeit abgleichen.
- Ortsbefunde aus `PlaceWhy`, Zweifeln und fehlenden Koordinaten von Personenprüfregeln abgrenzen.
- Statusmodell nach entscheidbaren Fällen definieren; zurückgestellt, neue Regelversion und Re-Import berücksichtigen.
- Offene Entscheidungen aus `docs/konsolidierung.md` zu überlieferter Exportform, Personenverweisen und Online-Diensten vor T71 klären.
- Ergebnis: T83 als Vertrag für Daten, UX, Rücknahme und Übergabe.

### P1 – FamilyDeck-Prüfansicht neu ordnen (T113)

- Vorläufige Übersicht gefundener Befunde → Bereich → Prüfregel → Treffer; keine Fortschrittsnote vortäuschen, bevor Entscheidungen gespeichert werden.
- Detailangaben aus Regelbeschreibung, konkreter Aussage, Schwere und Personen/Ereignis/Ort zeigen.
- Kriterien und Auswahl öffnen den passenden Regel-/Trefferzustand.
- Heutige 60er-Kappung durch explizite Navigation und Trefferzahl ersetzen; T99 für große Datenmengen beachten.
- Vorhandene Ortsentscheidung direkt aus Prüfen erhalten; „Zuordnung setzen“ ändert Daten, „Als geklärt“ nicht.
- Keine allgemeine Datums-/Namenskorrektur vortäuschen.

### P2 – Ortsabdeckung und Fundament (T70, T71 in E10)

- T70: historische Zugehörigkeit mit den Beispieldateien je Ebene zählen, bevor T73 die Ortsregel festlegt.
- T71: Berichtigungen in `project.db` getrennt von `imp_*` speichern: dauerhafter Feldanker, Original beim Entscheiden, Zielwert, Grund, Beleg, Regel-/Vorschlagsversion, Status, Protokoll und Rücknahme.
- Re-Import: alter Wert, Zielwert, dritter Wert und fehlender Anker getrennt behandeln.
- Bestehendes `usr_place` integrieren oder sauber abgrenzen, statt parallele Ortskorrekturen zu erzeugen.

### P3 – Einzelentscheidung direkt im Prüffall (T114)

- Gemeinsamen Editor für einen konkreten Treffer im vorhandenen App-Dialog-/Inspector-Muster bereitstellen.
- Nur Regeln mit sinnvollem Zielfeld erhalten Korrekturvorschläge. Ein Widerspruch zeigt konkurrierende Datenfelder, erfindet aber keinen Zielwert.
- Speichern aktualisiert „Berichtigt“, Protokoll und Befundstatus. Der Nutzer sieht, ob die zugrundeliegende Regel weiterhin zutrifft.
- Keine stillen Änderungen aufgrund eines Befunds.

### P4 – Bewertungsstatus und Fortschritt (T115)

- Erst auf Basis gespeicherter T71-Entscheidungen einen Status je Bereich berechnen.
- Bewertet wird nur der Stand der Klärung erkannter, entscheidbarer Fälle, nicht Vollständigkeit oder Wahrheit der Familienforschung.
- Zurückgestellte Fälle bleiben als solche sichtbar; neue Fälle aus Import/Regeländerung werden kenntlich.
- Bei nicht vergleichbaren Import-/Regelständen keinen Trend behaupten.

### P5 – Werkbank und Stapel (T104; Ortsarbeit T72/T73)

- Konsolidieren zeigt gebündelte Orte, Namen, Daten, Dubletten und Regeln, auch ohne Prüfhinweis.
- Befund und Werkbankfall verweisen gegenseitig aufeinander; beide benutzen dieselbe Bearbeitung und denselben Protokolleintrag.
- Stapelvorschau zeigt alle Änderungen und Ausnahmen; gesammelt annehmen nur belegte Vorschläge; gemeinsames Rückgängigmachen.
- T72/T73 bleiben die Ortswerkbank, Ortsblatt, Standardform und historische Zuordnung gemäß E10.

### P6 – Ausgabe (T105)

- GEDCOM-Kopie und lokale Arbeitsliste erst mit stabilen Berichtigungen anbieten; jede Ausgabe nennt enthaltene und ausgelassene Entscheidungen.
- Direkte Ancestry-Übergabe nur nach separater technischer und datenschutzbezogener Prüfung; bis dahin Export/Arbeitsliste.

#### Aktueller Zielprogrammstand für T105 (Recherche 2026-12-20)

| Ziel | Was die aktuelle Hilfe dokumentiert | Folgerung für FamilyDeck |
|---|---|---|
| Ancestry | Ein GEDCOM kann als Baum hochgeladen werden; Ancestry dokumentiert, dass Bäume nicht zusammengeführt werden können. ([GEDCOM/Tree-Hilfe](https://redir.ancestry.help/hc/en-au/articles/53933316729235-Unable-to-Merge-Family-Trees)) | GEDCOM ist für einen neuen Baum geeignet, nicht als sichere Aktualisierung/Abgleich des vorhandenen Baums. Für Änderungen am bestehenden Baum ist eine Arbeitsliste der realistische Weg. |
| RootsMagic 11 | GEDCOM-Import in eine vorhandene Datei ist möglich. Neue Personen werden importiert; Verbindungen zu vorhandenen Personen und Dubletten werden mit den Verknüpfungs- und Merge-Funktionen bearbeitet. Die Hilfe beschreibt keinen automatischen Update-Abgleich über GEDCOM-XREF. ([RootsMagic: Importing data](https://help.rootsmagic.com/RM11/importing-data.html)) | Kopie plus kontrollierter Import ist möglich, aber FamilyDeck darf keine automatische Übernahme oder stabile ID-Zuordnung versprechen. Arbeitsliste bleibt wichtig. |
| MyHeritage Family Tree Builder | GEDCOM kann in ein geöffnetes Projekt zusammengeführt werden; dieselben Personen werden dabei nicht automatisch zusammengeführt und Dubletten müssen manuell gefunden werden. ([MyHeritage: Merge trees](https://www.myheritage.com/help/en/articles/12851997-how-do-i-merge-two-family-trees)) | GEDCOM-Kopie kann in einen Desktop-Bestand einfließen, aber das ist kein Feld-für-Feld-Update mit IDs. Bei ähnlichen Bäumen empfiehlt MyHeritage manuelle Ergänzung. |
| Gramps Web | GEDCOM-Import in einen bestehenden Baum ist additiv und erzeugt auch für gleiche Objekte neue Datensätze; Updates/Ersetzungen laufen über Gramps XML oder Gramps-Web-Sicherung. ([Gramps Web: Import data](https://www.grampsweb.org/administration/import/)) | GEDCOM eignet sich nicht für einen sauberen Re-Import in denselben Gramps-Web-Bestand. Keine direkte Synchronisation versprechen. |
| Gramps Desktop, Import-and-Merge-Addon | Merge vergleicht Gramps-XML aus einem gemeinsamen Gramps-Bestand anhand interner Handles; GEDCOM erhält diese Handles nicht und ist dafür ungeeignet. ([Gramps: Import and Merge](https://www.gramps-project.org/wiki/index.php?title=Addon:Import_Merge_Tool)) | Spezifisches Gramps-XML wäre ein separates Vorhaben und keine allgemeine GEDCOM-Rückgabe. Für FamilyDeck zunächst Arbeitsliste plus GEDCOM-Kopie. |

**Entscheidungsvorschlag für T105:** zwei klar getrennte Angebote: (1) eine GEDCOM-Kopie für einen neuen/ersetzenden Baum, mit Importbericht und Warnung, dass das Zielprogramm Dubletten oder Verluste verursachen kann; (2) eine lokale Arbeitsliste zum gezielten Ändern des bestehenden Baums. Es gibt keinen universellen GEDCOM-Mechanismus, der vorhandene Zielprogramm-Datensätze anhand ihrer IDs sicher aktualisiert. Vor einer Freigabe je Ziel sind konkrete Importläufe mit erfundenen Dateien nötig; Ancestry-IDs dürfen nicht als Beleg für plattformübergreifende Mergefähigkeit gelten.

## Übergabehinweise

- Diese Etappen stehen in `TODO.md` und `ROADMAP.md`; T83 ist in Arbeit. Die offenen Entscheidungen in Abschnitt 12 bleiben vor T71 zu klären.
- T83/T71 sind Vorbedingungen für dauerhaftes allgemeines Bearbeiten. P1 kann als Anzeige und Navigation vorher gebaut werden.
- Änderungen erfolgen in `src/`, `src-tauri/` und `crates/` nach jeweiliger Zuständigkeit; die HTML-Drafts sind nicht Produktionscode.
- Tests/Prüfungen nach Projektregeln und expliziter Nutzeranweisung; echte Familiendaten bleiben außerhalb des Repositories.
