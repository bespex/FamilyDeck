# KI mit echtem Mehrwert: Berichts-Werkstatt und mehr

> Rahmen, Zugang, Datenschutz und Etappen für alles mit KI stehen in `ki.md`. Wo sich beide unterscheiden, gilt `ki.md`. Dieses
> Dokument ist die Ausarbeitung der Berichte (dort K2).

Stand 2026-12-23. Vorschlag aus einem Gespräch mit dem Nutzer, freigegeben mit D59, Vorgabe für E19. Baut auf der Idee I7
(`ki-entwurf.md`) auf und soll mit dem laufenden Vorhaben verbunden werden, Berichte und PDF zu erzeugen (E17, `familienbuch.md`).

**Wunsch des Nutzers:** FamilyDeck bietet selbst Funktionen, die KI nutzen. Ein Bericht wird damit individuell und lässt sich frei
steuern, ähnlich wie Dokumente in NotebookLM. Die KI durchsucht den Stammbaum und beantwortet Fragen in natürlicher Sprache. Ein
MCP-Server (I1) wäre möglich, aber nur lesend; gesucht ist etwas Eingebautes mit echtem Mehrwert.

## 1. Leitgedanke

**FamilyDeck rechnet, die KI fragt und erzählt.** Sprachmodelle verzählen sich und ergänzen Plausibles; bei Vorfahren wäre das
fatal. Karte, Statistik, Graph und Prüfungen gibt es schon als verlässliche Werkzeuge.

- Zahlen, Alter, Verwandtschaft und Auswahl kommen immer aus FamilyDeck.
- Die KI wählt aus, ordnet, formuliert und übersetzt Fragen in Filter.
- Jede Aussage verweist auf ihre Belege. Was die Daten nicht hergeben, ist als Vermutung oder Lücke erkennbar.
- Ohne KI bleibt FamilyDeck vollständig.
- Die KI ändert keine Daten. Übernommen wird nur per Klick, als Anmerkung oder eigener Text.

**Warum eingebaut statt nur MCP:** Von außen sieht eine KI nur Daten. In FamilyDeck kann sie eine Auswahl setzen, Personen zeigen
und mit geprüften Zahlen schreiben.

## 2. Vier Funktionen

### 2.1 Berichts-Werkstatt (Empfehlung für den Anfang)

1. **Quellen wählen:** eine Abstammung, eine Linie, die aktuelle Auswahl, dazu Anmerkungen und Bilder.
2. **Wunsch frei sagen**, oder eine Vorlage nehmen:
   - „Die Auswanderer, spannend für Jugendliche, zwei Seiten“
   - „Sachlicher Forschungsbericht über die Linie Schulte, mit offenen Fragen“
   - „Rede zum 80. Geburtstag, fünf Minuten“: kommt nach den ersten Vorlagen und braucht die Freigabe für Lebende (`ki.md`
     Abschnitt 5); der Hinweis erscheint trotzdem bei jeder Anfrage
3. **Gliederung ansehen und ändern**, bevor geschrieben wird.
4. **Abschnittsweise überarbeiten:** „kürzer“, „mehr über Hedwig“, „ohne Todesfälle“. Der Rest bleibt, wie er ist.
5. **Prüfen und ausgeben:** Ein Klick auf einen Satz zeigt Person und Ereignis. Danach HTML und PDF.

### 2.2 Fragen an den Stammbaum

„Wer zog nach 1850 ins Ruhrgebiet und hatte einen Handwerker als Vater?“ Die Antwort ist **eine Auswahl in FamilyDeck**, sichtbar als
Bedingungen und weiterverwendbar auf Karte, Statistik und in der Liste. So lässt sie sich prüfen und ändern. Was die Filter nicht
ausdrücken können, sagt die Antwort.

### 2.3 Entdeckungen

FamilyDeck errechnet Kandidaten: Todesfälle im selben Winter, wiederkehrende Paten (falls in der Datei erfasst), abbrechende Berufe,
ungewöhnliche Wanderungen. Die KI wählt aus, was erzählenswert ist, und nennt mögliche Erklärungen, klar als Vermutung.

Beachten: Die Übersicht verzichtet bewusst auf KI-Texte und die Suche nach Auffälligkeiten (`uebersicht.md`). Entdeckungen
brauchen deshalb einen eigenen Ort.

### 2.4 Forschungshilfe

- „Was weiß ich über Annas Eltern, und wo könnte ich suchen?“ Ergebnis: ein Plan mit Art der Quelle, Ort und Zeitraum.
- Alte Urkunden vom Foto lesen, mit dem Bild daneben zum Prüfen. Ergebnis als Anmerkung, nie als Fakt.

## 3. Wie Text und Fakten verlässlich zusammenkommen

1. FamilyDeck stellt eine **Faktenliste** zusammen: nur freigegebene Personen und Felder, jede Angabe mit neuer Kennung
   (`p3`, `e12`) und ihrer Genauigkeit („um 1852“).
2. Die KI liefert **Abschnitte aus Sätzen in fester Form**: Text, Kennungen der Belege, Art (belegt, Vermutung, Hintergrund).
3. FamilyDeck **prüft jeden Satz**: Gibt es die Kennungen? Stehen Namen, Jahre und Orte des Satzes in diesen Belegen? Sonst wird
   der Satz markiert oder verworfen.
4. Historischer Hintergrund, etwa zur Auswanderung um 1880, stammt aus dem Modell und ist als solcher gekennzeichnet.

**Grenze:** Die Prüfung erkennt falsche Namen, Zahlen und Orte. Einen falschen Zusammenhang („deshalb zog er fort“) erkennt sie
nicht sicher. Der Nutzer liest vor der Weitergabe.

## 4. Verbindung mit dem Bericht und PDF (E17)

Das Familienbuch bleibt, wie es entschieden ist: feste Sätze, keine KI-Texte, ohne KI vollständig (D58). Die Werkstatt ist ein zweiter
Weg zu einem Dokument und nutzt denselben Unterbau.

| Baustein | Familienbuch | Werkstatt |
|---|---|---|
| Regel „sicher tot“ (T121) | Voraussetzung | Voraussetzung, bevor etwas an eine KI geht |
| Positivliste und neue Kennungen (T122) | Buchmodell | zugleich die Faktenliste für die KI |
| Prüfung der fertigen Datei auf Lebende (T122) | vor dem Speichern | ebenso, auch über KI-Texte |
| Freigabe, Vorschau, HTML und PDF (T125) | Dialog | dieselbe Ausgabe |
| Eigene Worte (T127) | vom Nutzer geschrieben | gelungene Texte lassen sich dorthin übernehmen, als solche erkennbar |

**Was der jetzige Bau schon berücksichtigen könnte**, ohne dass eine KI nötig wird:

- Inhalt und Aussehen trennen: Ein Dokument ist eine Liste von Abschnitten und Sätzen, HTML und PDF entstehen daraus.
- Jeder Satz trägt die Kennungen seiner Belege. Das hilft auch dem Familienbuch bei Tests und in der Vorschau.
- Buchmodell, Lebenden-Prüfung und PDF-Weg nicht fest an das Familienbuch binden.

Neben beiden bleibt der Bericht-Export des Steckbriefs (E6): ein Überblick über die Daten, keine Erzählung.

## 5. Datenschutz

Es gilt `ki.md` Abschnitt 5 (D59): Freigabe je Projekt und Ziel, Lebende nur mit gesonderter Freigabe und Hinweis bei jeder Anfrage.

- **Notizen, Quellen und Bilder** nur, wenn man sie einzeln als Quelle wählt.
- Platzhalter statt Namen sind für Auswertungen möglich. Für erzählte Berichte helfen sie wenig, weil Ort, Jahr und
  Verwandtschaft Personen oft trotzdem erkennbar machen.

Texte aus der GEDCOM-Datei können von anderen stammen. Sie sind für die KI Daten, nie Anweisungen.

## 6. Zugang zur KI

FamilyDeck bringt den Zugang selbst mit und braucht kein anderes Programm dafür (`ki.md` Abschnitt 4).

Lange Berichte abschnittsweise anfragen: Das hält Anfragen klein und erlaubt das Überarbeiten einzelner Teile.

## 7. Offene Fragen an den Nutzer

| Frage | Empfehlung |
|---|---|
| Eigener Eintrag „Werkstatt“ oder Teil des Familienbuch-Dialogs? | entschieden (D62): eigener Eintrag; gemeinsam ist nur der Unterbau |
| Darf das Familienbuch KI-Texte enthalten? | nein (D58), nur vom Nutzer übernommene eigene Worte |
| Welche Vorlagen zuerst? | entschieden (D62): Lebensbild und erzählte Linie, danach Forschungsbericht und Rede |

## 8. Reihenfolge

| Schritt | Ergebnis |
|---|---|
| 1 | T121 und T122 so bauen, dass beide Wege sie nutzen (Abschnitt 4) |
| 2 | Klickbarer Entwurf der Werkstatt mit der erfundenen Demo-Familie |
| 3 | Probe ohne Oberfläche: Faktenliste, ein Bericht, Prüfung der Sätze; mit einem lokalen und einem starken Modell vergleichen |
| 4 | Werkstatt mit einer Abstammung und zwei Vorlagen, Ausgabe über den PDF-Weg aus T125 |
| 5 | Fragen an den Stammbaum |
| 6 | Entdeckungen, dann Forschungshilfe |

Nach Schritt 3 entscheiden: Sind die Texte ohne viel Nacharbeit brauchbar, und findet die Prüfung eingebaute Fehler? Wenn nicht, zuerst
bei den Fragen weitermachen, denn dort ist das Ergebnis eine nachprüfbare Auswahl.

## 9. Probe: Haiku und Sonnet (T136, 2026-12-23)

Drei Aufgaben mit der erfundenen Demo-Familie, je Modell zweimal, gleiche Fakten und Anweisung: ein Lebensbild, eine erzählte Linie über
vier Generationen und eine Person, von der wenig bekannt ist, mit dem Wunsch „spannend für Jugendliche“. Ein lokales Modell wurde auf Wunsch
des Nutzers nicht verglichen.

| | Haiku | Sonnet |
|---|---|---|
| Zeit je Bericht | 37 bis 57 s | 16 bis 20 s |
| Falsche Fakten, beim Lesen gefunden | keine | keine |
| Lesbarkeit | Karteiblatt: ein Eintrag je Satz, Namen und „(Westfalen)“ wiederholt | flüssig, gut geordnet, Ton passt zum Wunsch |
| Unstimmiges (Heirat mit 14, zwei Töchter Hedwig im Abstand von elf Wochen) | bemerkt es, erklärt es umständlich | bemerkt es und erklärt es klar |
| Vermutungen | 13, einige gewagt („früh von der Familie getrennt“) | 1, begründet |
| Nacharbeit | jede Seite umschreiben | einzelne Sätze |

**Ergebnis:** Für Berichte Sonnet, für Filter und Fragen reicht Haiku. Gelesen und beurteilt hat das der Coding-Agent, nicht der Nutzer.

**Was die Probe an der Anweisung geändert hat:**

- Jeder Name steht als `[p1:Hedwigs]` im Text. So ist er prüfbar und später anklickbar.
- Ungenaue Alter stehen als „29 oder 30“ in den Fakten, sonst schreibt das Modell „30 oder ein Jahr weniger“.
- Die Liste ist nie vollständig: Ohne diesen Satz schrieb Haiku, es seien keine Kinder genannt, obwohl sie nur ausgelassen waren.

**Satzprüfung (T137, `src/ai/claims.ts`):** In die Sätze eingebaute Fehler, je Art 24 bis 214 Fälle:

| Fehler | gefunden |
|---|---|
| Jahr, Tag, Ort, Nachname, Ereignis, Zahlwort, falscher Name an einer Person | alle |
| Monat, Alter, verwechselte Person | alle bis auf je einen |
| erfundener Vorname **ohne** Personennummer | 88 von 166 |

Die Einzelfälle sind Werte, die an anderer Stelle desselben Satzes stimmen. In 314 Sätzen gab es zwei falsche Alarme. Nicht erkannt werden
falsche Zusammenhänge und falscher Hintergrund. Folgerung für T138: Sätze mit Fakten, aber ohne Personennummer und ohne „er“ oder „sie“,
zeigt die Werkstatt zum Nachsehen.

## 10. So ist die Werkstatt gebaut (T138, 2026-12-23)

Eigener Eintrag „Werkstatt“ in der Navigation, sichtbar nur mit eingerichteter KI. Logik in `src/ai/report.ts`, Oberfläche in
`src/views/Reports.tsx`.

1. **Neuer Bericht:** Lebensbild, erzählte Linie oder alle im Filter, höchstens 60 Personen. Der Wunsch ist vorbelegt und frei änderbar.
   Wer vielleicht lebt, bleibt ohne die zweite Freigabe draußen; ein Bericht über so jemanden fängt gar nicht erst an.
2. **Gliederung:** Titel und Zeilen ändern, verschieben, ergänzen, entfernen. Erst dann schreibt die KI.
3. **Text:** Auffällige Sätze sind unterschlängelt, Vermutungen gepunktet, Hintergrund kursiv. Ein Klick zeigt Fakten und Personen dahinter;
   dort lässt sich der Satz umschreiben, entfernen oder mit „Stimmt so“ abhaken. Eigene Sätze prüft FamilyDeck nicht.
4. **Abschnitt überarbeiten:** ein Wunsch, nur dieser Abschnitt wird neu geschrieben; die vorige Fassung kommt mit einem Klick zurück.
5. **Text kopieren:** mit Überschriften für die Textverarbeitung. Nennt der Text jemanden, der vielleicht lebt, fragt FamilyDeck vorher.

**Jede Anfrage** (Gliederung, Text, Abschnitt) läuft durch die Freigabe und nennt Lebende jedes Mal neu.

**Aufbewahrt** wird der Bericht im Projekt (`reports` in `project.db`), mit den Fakten, aus denen er entstand. So bleiben die Belege auch
nach einem neuen Import nachprüfbar; geänderte Daten merkt der Bericht dafür nicht. In der Demo wird nichts gespeichert.

**Probe:** drei Berichte über die Demo-Familie mit Sonnet, einer davon englisch, vom Wunsch bis zum überarbeiteten Abschnitt: alle Schritte
zusammen rund 60 Sekunden. Zwei Sätze wurden gemeldet, einer davon zu Unrecht (seitdem behoben).

**Offen:** HTML und PDF (T125), Anmerkungen und Bilder als Quelle, die Übernahme gelungener Texte ins Familienbuch (T127).
