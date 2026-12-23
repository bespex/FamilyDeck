# ROADMAP: FamilyDeck erste Version

<!-- Vom Nutzer freigegeben am 2026-12-11. Status: [ ] offen, [~] in Arbeit, [x] erledigt. -->

Ziel: Eine Desktop-App für Linux, die Ancestry-GEDCOM-Dateien tolerant einliest, über Dashboard,
Statistik, Karte und Graph auf Anforderung erschließt und Re-Importe ohne Verlust eigener Daten übersteht.

Stand: 2026-12-23

## E1: Oberflächen-Gerüst

Status: erledigt

Ergebnis: Die App läuft mit Projektordnern, Übersicht, Medien und einem Demo-Projekt, in dem alle Ansichten arbeiten; der Nutzer hat die Bedienung am 2026-12-11 bestätigt.

## E2: GEDCOM lesen und Projekte

Status: in Arbeit

Ziel: Echte Daten fließen in die Ansichten; Projekte lassen sich anlegen und öffnen.

Voraussetzung: E1

- [x] T10 GEDCOM-Leser: Zeichen, Zeilen, Datensätze, tolerant mit Bericht
- [x] T11 Datumsleser mit deutschen und englischen Formen
- [x] T12 Ancestry-Dialekt
- [x] T13 Projektordner und SQLite-Schema (Identität, `imp_*`, `usr_*`)
- [x] T25 RootsMagic-Dialekt
- [x] T14 Erster Import in ein neues Projekt mit Bericht
- [x] T15 Echte Daten in Personenliste, Seitenleiste und Übersicht
- [x] T16 Medien aus lokalen Dateiverweisen
- [x] T23 Medien mit unpassendem Pfad findig suchen
- [x] T22 Dateien über ein eigenes Protokoll ausliefern statt über die Asset-Freigabe
- [x] T19 Medienansicht schnell machen
- [x] T20 Medien in Reitern und Gruppen, mit Jahresleiste
- [x] T35 Medien: Inhaltsleiste, offene Gruppen und Sortierung nach Datum
- [ ] T31 Medienansicht: Alben und Tabelle

Prüfung: Beide Beispieldateien sind als Projekte importiert, der Bericht nennt jede Abweichung, die Personenliste stimmt mit Ancestry überein.

## E3: Re-Import und eigene Daten

Status: offen

Ziel: Neue Fassungen der GEDCOM-Datei lassen sich einspielen; Anmerkungen, Tags, Forschungsstand und Gruppen bleiben erhalten.

Voraussetzung: E2, T3

Prüfung: Re-Import einer geänderten Fassung zeigt die Vorschau richtig, unsichere Fälle stehen in „Prüfen“, keine eigene Angabe geht verloren.

## E4: Dashboard, Statistik und Vergleich

Status: in Arbeit

Ziel: Die Übersicht ist fest gestaltet (Kompakt und Steckbrief, D16); Statistik und Vergleich rechnen mit echten Daten, Drill-Down überall.

Voraussetzung: E2

- [x] T32 Testlauf für TypeScript mit erfundenem Kleindatensatz
- [x] T33 Bezugsperson und Projektwerte im Projekt speichern
- [x] T30 Absprung aus der Übersicht und Zurück in einem Schritt
- [x] T26 Gerüst der Übersicht: Kompakt und Steckbrief mit den Modulen `when` und `who`
- [x] T27 Module `life`, `cmp` und `check`
- [x] T28 Module `kin`, `where` und `media`
- [x] T29 Steckbrief vervollständigen, alte Übersicht entfernen, Abnahme
- [x] T45 Auswahl unten in der rechten Seitenleiste statt als Leiste über den Ansichten
- [x] T42 Statistik: Mindestzahlen, Fälle je Balken und Hinweis bei zu wenigen Fällen
- [x] T43 Statistik: Karten auf ehrliche Aussagen umstellen
- [x] T44 Statistik: Karte Vollständigkeit der Erfassung

Prüfung: Jede Zahl führt per Klick zu den Personen dahinter; Unsicheres ist ausgewiesen; die Übersicht erfüllt `docs/uebersicht.md` Abschnitt 7.

## E5: Karte und Orte

Status: in Arbeit

Ziel: Orte werden aufgelöst und korrigiert, die Karte zeigt Stationen und Wanderungen über die Zeit.

Voraussetzung: E2; T2 erst für T46 (Grundkarte)

- [x] T37 Ortsverzeichnis und Ebenen je Ortsteil
- [x] T38 Kuratierte Orte: Schreibweisen desselben Ortes zusammenführen
- [x] T39 Region je Ebene und Wanderungen zwischen kuratierten Orten
- [x] T40 Orte: Kuratiert und Original umschalten
- [x] T41 Orte mit Koordinaten: GeoNames-Auszug mitliefern
- [x] T46 Karte mit echten Orten
- [~] T64 Regionale Prüfregeln und Eigenschaften je Ort
- [ ] T48 Stationen nach Ereignisart wählen
- [x] T47 Mini-GOV laden und lesen

Prüfung: Keine Wanderung zwischen Schreibweisen desselben Ortes; über 90 % der Ereignisse der Beispieldateien liegen auf der Karte, Mehrdeutiges ist in „Prüfen“ lösbar.

## E6: Graph und Weitergabe

Status: offen

Ziel: Vorfahren, Nachkommen und Verwandtschaftspfad auf Anforderung; Projekte und Anmerkungen lassen sich exportieren.

Voraussetzung: E3; für „ohne lebende Personen“ die Regel aus T121 (D58)

Prüfung: Ein exportiertes `.familydeck`-Archiv öffnet auf einem zweiten Rechner vollständig; der KI-Export trägt den Zusammenhang jeder Anmerkung.

## E7: Baum-Leinwand

Status: erledigt

Ergebnis: Der ganze Baum ist stufenlos zoombar, mit Stammbäumen als Flächen, Auswahl, Färben und Personensuche; die Messung in der App (T53) steht unter „Später“.

## E8: Baum-Leinwand: Zeigen und Filtern

Status: erledigt

Ergebnis: Im Baum lässt sich mit Kriterien eingrenzen und zeigen, mit Schiebern, Verwandtschaft, Treffern und Beziehungslinien; die übrigen Befunde und Kriterien (T62) stehen unter „Später“.

## E9: Windows-Version

Status: in Arbeit

Ziel: FamilyDeck lässt sich unter Windows installieren und läuft dort wie unter Linux.

Voraussetzung: T67 braucht einen Rechner mit Windows; zur Signatur: vorerst keine (D57)

- [x] T65 Ordner für Einstellungen, Zustand, Cache und Daten unter Windows
- [x] T66 Windows-Build in GitHub Actions: Installer und Tests
- [ ] T67 Auf echtem Windows prüfen und nachbessern
- [ ] T68 Windows-Installer veröffentlichen

Prüfung: Der Installer aus der Release-Seite installiert ohne Handgriffe; ein Projekt mit Medien öffnet, alle Ansichten laufen; die Tests sind in der CI unter Windows grün.

## E10: Konsolidieren: Fundament und Orts-Werkbank

Status: erledigt

Ziel: Berichtigungen und Befund-Entscheidungen liegen als eigene Daten neben der Datei (T71), alle Ansichten beherrschen die dritte Lesart „Berichtigt“, und „Konsolidieren“ arbeitet als Tabellen-Werkbank (Weg A, D56) mit Ortsblatt und historischer Ortsregel.

Voraussetzung: D31, D56 (T83 abgeschlossen in `docs/pruefen-konsolidieren.md`)

- [x] T74 Ortsauskunft: alles über einen Ort auf einem Blatt, mit Verweisen
- [x] T92 Konsolidieren: Rahmen und Kopie mit ergänzten Buchstaben
- [x] T70 Konsolidieren: zählen, wie weit die Verzeichnisse die Zugehörigkeit zur Zeit tragen
- [x] T71 Fundament: Schema (`usr_fix`, `usr_fix_evidence`, `usr_review_state`, `usr_rule`), stabile Feldanker, Protokoll/Rücknahme, `usr_place`-Einbindung und Lesart „Berichtigt“ (P2)
- [x] T72 Konsolidieren: Tabellen-Werkbank (Weg A), Ortsblatt als Blatt, Protokoll-Ansicht und Sprung aus „Prüfen“ (P5a)
- [x] T73 Konsolidieren: Ortsregel, Standardform-Vorschau und Zeitstrahl der Zugehörigkeit (P5b)

Prüfung: Ein falsch gelegter Ort einer Beispieldatei lässt sich im Ortsblatt berichtigen; Karte, Statistik und Baum rechnen in der Lesart „Berichtigt“ damit; die Entscheidung steht rücknehmbar im Protokoll; die GEDCOM-Datei ist unverändert.

## E11: Räume und Linien

Status: in Arbeit

Ziel: Umzüge, Vergleiche und Statistik rechnen auf „Raum um X“ statt auf Verwaltungsgrenzen, und jede Linie zeigt ihren Weg über die Generationen.

Voraussetzung: Koordinaten der Orte (E5)

- [x] T78 Räume berechnen (R1)
- [x] T79 Räume in den Auswertungen (R2)
- [x] T80 Linien und ihre Wege (R3)
- [ ] T81 Räume korrigieren (R4)
- [x] T82 Räume im Kern vorberechnen (R5)

Prüfung: In einer erfundenen Testfamilie verschwinden die Umzüge zwischen Nachbarkreisen, und zwei Linien eines Namens mit Abstecher und Auswanderung werden richtig erkannt.

## E12: Abschluss

Status: in Arbeit

Ziel: Eine fertige Fassung ohne große neue Funktionen: Halbfertiges abgeschlossen, Oberfläche aufgeräumt, Statistik ehrlich, Windows ausgeliefert, Anleitung für Nutzer.

- [~] T84 Aufräumen: Hinweise „geplant“, toter Code, Übersetzungen, Durchgang durch alle Ansichten
- [x] T42 Statistik: Mindestzahlen, Fälle je Balken und Hinweis bei zu wenigen Fällen
- [x] T43 Statistik: Karten auf ehrliche Aussagen umstellen
- [x] T89 Befunde aus der Ortsbestimmung in „Prüfen“
- [ ] T67 Auf echtem Windows prüfen und nachbessern
- [ ] T68 Windows-Installer veröffentlichen
- [x] T85 Anleitung für Nutzer, Changelog und Version

Prüfung: Ein frischer Rechner unter Linux und Windows installiert FamilyDeck und öffnet beide Beispieldateien; jede Ansicht läuft ohne Fehler, und kein Hinweis verspricht, was es schon gibt.

## E13: Große Datenmengen

Status: in Arbeit

Ziel: Auch Dateien mit weit über 100.000 Personen bleiben benutzbar; was dafür zu teuer ist, ist ab einer Größe abgeschaltet oder begrenzt und sagt, warum.

- [~] T103 Leistung bei sehr großen Dateien
- [ ] T98 Baum bei sehr großen Dateien
- [x] T99 „Prüfen“ bei sehr vielen Befunden *(mit T113 in E15 erledigt)*

Prüfung: Mit einer Datei von rund 200.000 Personen öffnet jede Ansicht in vertretbarer Zeit oder ist mit Grund abgeschaltet; nichts hängt.

## E14: Unplausible Daten

Status: in Arbeit

Ziel: Frühe, sagenhafte, zukünftige und unglaubwürdige Angaben verzerren keine Achse, kein Diagramm und keinen Mittelwert; der Nutzer sieht, was ausgeblendet ist, und entscheidet darüber.

- [x] T106 Was die Auswertungen sonst noch stört: Bestandsaufnahme
- [x] T102 Frühe und sagenhafte Daten: beim Import hinweisen und eine Untergrenze wählen lassen
- [x] T109 Datumsleser: Wörter und weitere Formen
- [x] T110 Grenzen für Eltern- und Heiratsalter, Zukunft, Platzhalter, vermutlich verstorben
- [x] T111 Zeitfenster für frühe Daten
- [ ] T112 Eigenarten einer Datei im Steckbrief und als Kriterien
- [x] T94 Unglaubwürdige Lebensspannen verzerren Diagramme und Mittelwerte
- [x] T93 Diagramme bei sehr langer Spanne von Jahren

Prüfung: Eine erfundene Datei mit Jahren vor Christus, einem Jahr in der Zukunft und einer Lebensspanne von 1.500 Jahren zeigt lesbare Achsen und ehrliche Zahlen; der Dialog nach dem Import nennt die Fälle.

## E15: Prüfen und Korrigieren

Status: in Arbeit

Ziel: „Prüfen“ führt ruhig über Fortschrittsband, Bereich, Regel und Einzelfall zur Entscheidung (Weg A, D56), bewältigt auch sehr große Befundmengen (T99), unterstützt direkte Einzelberichtigungen und belegte Stapel, und bringt Berichtigungen ehrlich zurück in Zielsysteme.

Voraussetzung: T83 abgeschlossen (D56); P1 (T113) startet direkt auf heutigem Datenstand; P3–P6 bauen auf T71 (E10) auf.

- [x] T83 Manuelle Eingriffe jeder Art als Ganzes konzipieren (D56, `docs/pruefen-konsolidieren.md`)
- [x] T113 „Prüfen“ neu ordnen: 2-Spalten-Triage neben `#iside`, reale Bereiche, inline D51-Auswahl-Umschalter und Paging für T99 (P1)
- [x] T114 Einzelne Befunde direkt in „Prüfen“ entscheiden: Feldwahl-Editor (`usr_fix`) und „Als geklärt / Später“ (`usr_review_state`) (P3)
- [x] T115 Bewertungsstatus und Fortschritt der Datenpflege im Fortschrittsband (harte/wahrscheinliche Fälle getrennt von Hinweisen & Lücken) (P4)
- [x] T104 Halbautomatische Korrekturen, Projektregeln und Stapeländerungen mit Vorschau (nur „belegt“) (P5c)
- [~] T105 Berichtigte Daten zurück in Zielsysteme: konsolidierte GEDCOM-Kopie (mit überlieferter Form als Notiz) und lokale Arbeitsliste für Ancestry/RootsMagic (P6; gebaut, externe Importläufe offen)
- [x] T116 Kopie behebt die Fehler P1, P3, P4, P5 aus `docs/rueckweg.md`: Notiz hinter den Unterzeilen, erkennbarer Anfang „FamilyDeck: “ in der Sprache des Projekts, Umbruch mit `CONC`, Datum außerhalb der GEDCOM-Grammatik unter „ausgelassen“; Rundreise-Test über die Gramps-Kommandozeile (`tests/roundtrip.rs`)
- [ ] T117 Kopie: Zielprogramm wählen (P2: GEDCOM 7 → 5.5.1 umsetzen, Satz zu den Verlusten beim Neuaufsetzen); Re-Import erkennt eigene Notizen (`export::is_own_note`)
- [ ] T118 Arbeitsliste für Ancestry im Web: nach Person mit Ancestry-Kennung ordnen, gleiche Berichtigungen gruppieren, Abhaken beim Re-Import; Stammlisten anderer Programme nur als Zusatz (`docs/rueckweg.md` Abschnitt 5; vorher prüfen, ob Ancestry Web eine Ortsliste hat)
- [ ] T119 (zurückgestellt) RootsMagic-Datei lesen: der Nutzer nutzt RootsMagic nur als Zwischenstation für den Ancestry-Export; erst bei Bedarf von Nutzern (`docs/rueckweg.md` Abschnitt 6 und 8)

Prüfung: Prüfen führt ruhig über Bereich und Regel zum konkreten Treffer (auch bei 26.000 Befunden flüssig); eine Einzelentscheidung wird direkt im Treffer protokolliert und ist rücknehmbar; das Fortschrittsband zeigt den ehrlichen Klärungsstand; eine belegte Gruppe lässt sich in der Tabellen-Werkbank mit Vorschau gesammelt berichtigen; die Ausgabe benennt enthaltene und ausgelassene Entscheidungen; die GEDCOM-Quelldatei bleibt unverändert.

## E16: Erprobung mit Nutzern

Status: offen

Ziel: Echte Nutzer testen FamilyDeck mit ihren eigenen Dateien und melden zurück, was nicht geht.

Voraussetzung: E9 (Windows-Installer), damit auch Windows-Nutzer mitmachen können

- [ ] T107 Webseite um FamilyDeck erweitern
- [ ] T108 Testnutzer gewinnen: in Foren um Unterstützung bitten

Prüfung: Mehrere Tester außerhalb des Projekts haben FamilyDeck mit eigenen Dateien benutzt, und ihre Rückmeldungen stehen als Befunde in `TODO.md`.

## E17: Familienbuch zum Weitergeben

Status: in Arbeit

Ziel: Einer forscht, die ganze Familie liest: Aus einer Abstammung entsteht eine einzelne Datei, die ohne Installation und Netz aufgeht, von jedem Leser aus erzählt und ihn nach dem fragt, was nur er noch weiß (D58, `docs/familienbuch.md`).

Voraussetzung: E4; T127 und T130 bauen auf E3 auf

- [ ] T120 Probe auf echten Geräten: was iPhone, Android und Mailanbieter mit der Datei machen (Etappe 0)
- [x] T121 Regel „sicher tot“ mit Schätzung über Verwandte, auch für das Archiv in E6 (Etappe 1)
- [x] T122 Faktenliste als Positivliste und Prüfung jedes Textes auf Lebende, auch für die KI (Etappe 1)
- [ ] T123 Umschlag, Du bist hier, Kette der Hände, Lebensbilder, Druckfassung (Etappe 1)
- [ ] T124 Fragen aus Lücken mit Mailvorlage (Etappe 1)
- [ ] T125 Dialog mit Vorschau und Freigabe, Speichern als HTML und PDF (Etappe 1)
- [ ] T126 Bilder: wählen, neu rechnen, Budget, Rechte, „Wer ist auf diesem Bild?“ (Etappe 2)
- [ ] T127 Eigene Worte: Vorwort, Texte je Person und Paar (Etappe 2)
- [ ] T128 Die Reise: Karte und Zeit als erzählte Strecke (Etappe 3)
- [ ] T129 Umfang erweitern: Nachkommen, Linie, Auswahl (Etappe 3)
- [ ] T130 Antworten zurückholen: von der Mail zur Anmerkung (Etappe 4)

Prüfung: Nach Etappe 1 liest eine verwandte Person das Buch am eigenen Handy ohne Erklärung; in keiner erzeugten Datei steht eine vielleicht lebende Person, auch nicht im Quelltext oder als Zahl; die Datei ist ohne Skripte vollständig lesbar und fragt nichts aus dem Netz an.

## E18: KI: Zugang und Filter in eigenen Worten

Status: in Arbeit

Ziel: Man richtet eine KI ein, sieht vor jeder Anfrage, wohin etwas geht, gibt Daten klar frei und schreibt Filter in eigenen Worten (D59, `docs/ki.md`, K1).

Voraussetzung: E4

- [~] T131 Zugang: `crates/familydeck-ai` erkennt Server und Modelle, fragt mit fester Antwortform, bricht ab
- [~] T132 Einstellungen „KI“: erkennen, wählen, prüfen, Ziel benennen
- [~] T133 Freigaben: Projektdaten und Lebende getrennt, Hinweis bei jeder Anfrage, Prüfung am Ausgang
- [~] T134 Brille und ihr Fenster, Zeile in Strg+K
- [~] T135 Filter in eigenen Worten, auch als Suchweg (D61)

Prüfung: Ohne Zugang ist nichts von KI zu sehen; ohne Freigabe geht keine Angabe aus dem Projekt hinaus, ohne die zweite keine vielleicht lebende Person; von 40 erfundenen Fragen am Demo-Projekt ergeben mindestens 34 die richtige Auswahl.

## E20: KI: Fragen an den Stammbaum

Status: in Arbeit

Ziel: Fragen, die mehrere Blicke brauchen, werden mit Belegen und als Auswahl beantwortet (`docs/ki.md`, K3).

Voraussetzung: E18, T122

- [~] T140 Nachschlagen in Runden, Antwort mit Belegen und als Filter
- [~] T141 Weiterfragen im selben Bezug

Prüfung: 30 erfundene Fragen mit bekannter Antwort; keine Zahl stammt vom Modell; was die Daten nicht hergeben, sagt die Antwort.

## E24: KI in den Ansichten

Status: in Arbeit

Ziel: Die Antwort steht neben der Ansicht und schlägt die Ansichten vor, die sie am besten zeigen (D63, `docs/ki-ansichten.md`).

Voraussetzung: E18, E20 (T140)

- [~] T142 KI-Spalte statt Dialog, mit Bezug auf Filter und gewählte Person
- [x] T143 Blicke aus Regeln, Zurück in einem Schritt
- [ ] T144 KI ordnet die Blicke, Orte als Verweise; mit T141

Prüfung: Antwort, Ansicht und Details sind zugleich zu sehen; zu mindestens 26 von 30 Fragen steht der passende Blick an erster Stelle.

## E19: KI: Berichts-Werkstatt

Status: in Arbeit

Ziel: Aus Quellen und einem Wunsch wird ein Bericht, der stimmt und den man gern liest (`docs/ki-werkstatt.md`, K2).

Voraussetzung: E18, T122, T125

- [x] T136 Probe ohne Oberfläche: Haiku und Sonnet im Vergleich; entschieden: Sonnet für Berichte (D62)
- [x] T137 Satzprüfung: jeder Satz gegen seine Belege
- [~] T138 Werkstatt: Quellen, Wunsch, Gliederung, Abschnitte überarbeiten; Lebensbild und erzählte Linie (offen: HTML und PDF mit T125)
- [ ] T139 Vorlagen Forschungsbericht und Rede

Prüfung: Die Satzprüfung findet alle eingebauten falschen Namen, Jahre, Orte und Zahlen; ein Bericht über die Demo-Familie braucht höchstens zwei Korrekturen je Seite.

## E21: KI: Hilfe an Ort und Stelle

Status: in Arbeit

Ziel: Prüfen, Konsolidieren, Personen, Verlauf und Statistik erklären und ordnen, was man vor sich hat; das Familienbuch lässt sich übersetzen (`docs/ki.md`, K4).

Voraussetzung: E18, T122; T127 für eigene Worte

- [x] T145 Befund erklären in Prüfen: das erste und vorerst einzige Werkzeug (D63); Karte, Baum und Konsolidieren folgen danach

Prüfung: Ein Vorschlag lässt sich nur einzeln und über den gewohnten Dialog übernehmen, trägt seine Herkunft und ist rücknehmbar.

## E22: KI: Forschungshilfe

Status: offen

Ziel: Wo suchen, was steht in der Urkunde, was hat die Familie geantwortet (`docs/ki.md`, K5)?

Voraussetzung: E20, E3 (Anmerkungen)

Prüfung: Zehn erfundene Urkunden in Kurrent; Unsicheres ist als unsicher markiert.

## E23: KI: Entdeckungen und MCP

Status: offen

Ziel: FamilyDeck errechnet Auffälliges, die KI wählt auf Knopfdruck aus; fremde Assistenten lesen über MCP (`docs/ki.md`, K6; I1).

Voraussetzung: E20

Prüfung: Unter zehn Entdeckungen am Demo-Projekt sind höchstens zwei belanglos; über MCP gelten dieselben Freigaben.

## Später

- Konsolidieren, weitere Schritte (`docs/konsolidierung.md` Abschnitt 10): Regeln und Stapel, Namen, Ausgabe (Arbeitsliste, konsolidierter Export, Einarbeiten in die Datei), Dubletten, Re-Import der Berichtigungen.
- Weitere Dialekte und GEDCOM 7 (I5).
- MCP-Server und Web-Betrachter (I1, I2).
- Baum-Leinwand: Messung in der App mit den Beispieldateien (T53).
- Unstimmiges über „Prüfen“ und Kriterien, die der Kern liefern muss (T62).
