# TODO

<!-- Nächste Kennungen: T75, I15. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->
- [ ] T69 Windows-Installer signieren?
  - Ohne Signatur warnt SmartScreen bei der Installation. Ein Zertifikat kostet Geld; für Testnutzer geht es ohne. Entscheidung vor T68.
- [ ] T2 Online-Dienste bestätigen: GOV-Webservice und Nominatim auf Knopfdruck (OpenFreeMap ist bestätigt und gebaut, D32)
  - Siehe: docs/online-dienste.md
- [ ] T3 Bleiben Ancestry-Personen-IDs (XREF) zwischen zwei Exporten desselben Baums gleich?
  - Warum: Davon hängt ab, wie sicher der Re-Import Personen wiedererkennt.
  - Fertig, wenn: zwei Exporte desselben Baums im Abstand einiger Tage verglichen sind.
  - Teilbefund: RootsMagic übernimmt dieselben IDs als `_AMTID`; das spricht für Stabilität.

## Aufgaben
- [ ] T24 `@@` im Wert und Unterschiede von GEDCOM 7.0 in der Bedeutungsschicht
  - Warum: 5.5.1 schreibt ein `@` im Text doppelt, 7.0 benennt Tags um und ändert Strukturen (`NOTE`/`SNOTE`, `EXID`, `PHRASE`); beides liest die Schicht bisher wörtlich.
  - Fertig, wenn: eine erfundene 7.0-Datei und eine mit `@@` dasselbe Modell ergeben wie ihre 5.5.1-Entsprechung.
  - Siehe: docs/gedcom.md#2-schichten-des-lesers
- [ ] T31 Medienansicht: Alben und Tabelle
  - Warum: Aus dem Konzept „Medien gliedern“ fehlen der Reiter Alben (Ancestry `_ALBU`, nur im Dialekt-Modul) und die Liste als Tabelle.
  - Fertig, wenn: Ein Ancestry-Export mit Alben zeigt den Reiter, ohne Alben fehlt er; jede Gruppe lässt sich als Tabelle zeigen.
  - Siehe: docs/konzept.md (Medien gliedern)
- [~] T29 Steckbrief vervollständigen, alte Übersicht entfernen, Abnahme
  - Warum: Erst mit Kopf, Inhaltszeile und Kapitel „Die Datei“ ist der Steckbrief ein Bericht; danach kann das Alte weg.
  - Fertig, wenn: `docs/uebersicht.md` Abschnitt 7 erfüllt ist. Gebaut und geprüft: Demo-Projekt in beiden Darstellungen (Browser-Vorschau, 1280 × 760), die Datei mit wenigen Personen (Test), die Sätze auf beiden Beispieldateien (Rechnung, ohne Oberfläche).
  - [ ] Sichtprüfung durch den Nutzer in der App: beide Darstellungen mit den echten Projekten, Absprung und Zurück, Ausgangsperson benennen
  - Siehe: docs/uebersicht.md#7-fertig-wenn
- [~] T46 Karte mit echten Orten
  - Warum: Die Karte zeigte bisher nur das Demo-Projekt.
  - Fertig, wenn: Karte & Zeit zeigt Orte und Wanderungen eines echten Projekts; über 90 % der Ereignisse der Beispieldateien liegen auf der Karte.
  - Gebaut: Karte ohne Kacheln mit mitgelieferten Umrissen (D29), Orte, Wanderungen, Zeitfenster, Ereignisart, Einfärben und Filtern wie im Baum, Filter nach Ort, Umkreis, Gebiet und Wanderung (Klick auf einen Bogen), Lebensweg der gewählten Person, Schalter Kuratiert/Original und Gegend/Land.
  - [ ] Sichtprüfung und Abdeckung an beiden Beispieldateien in der App ablesen
  - [ ] Kacheln und Kartenlinks in der App unter Linux und Windows ansehen (bisher nur im Browser geprüft)
  - Siehe: docs/karte.md
- [~] T64 Regionale Prüfregeln und Eigenschaften je Ort
  - Warum: Die Karte fragt anders als der Baum; was am Ort hängt statt an der Person, zeigt kaum ein anderes Werkzeug.
  - Fertig, wenn: die Kreise sich nach Angaben über den Ort einfärben und danach filtern lassen und „Prüfen“ geographische Befunde nennt, die an den Beispieldateien wenig Fehlalarm geben.
  - Gebaut: Register der Angaben je Ort (`src/map/facts.ts`, neun Angaben) mit Wahl in der Leiste, Legende mit Trichter je Stufe (Bedingung `spots`) und Tooltip, darunter „Name an einer zweiten Stelle“; zwei Prüfregeln (Abstecher an einen fernen Ort, fern der Geschwister geboren).
  - [ ] Angabe „Anteil belegter Ereignisse“ (braucht Belege je Ereignis im Datensatz der Ansichten)
  - [ ] Schwellen (50 km, 300 km, 5 und 8 Jahre) an beiden Beispieldateien prüfen
  - Siehe: docs/karte.md Abschnitt 6
- [ ] T48 Stationen nach Ereignisart wählen
  - Warum: Der Heiratsort ist oft der Ort der Braut und macht aus einer Heirat eine scheinbare Wanderung (D19, `docs/orte.md` Abschnitt 7).
  - Fertig, wenn: jede Ereignisart, die in der Datei vorkommt, ist einzeln an- und abwählbar (Schalter mit Anzahl), auf der Karte direkt neben der Karte, in der Statistik der Wanderungen im Kopf; eine gemeinsame Wahl für beide, Vorgabe alle.
- [ ] T42 Statistik: Mindestzahlen, Fälle je Balken und Hinweis bei zu wenigen Fällen
  - Warum: Ein Balken aus 4 Personen sieht aus wie einer aus 400 und legt einen Befund nahe, den es nicht gibt.
  - Fertig, wenn: jede Karte zeigt die Fälle, Stufen tragfähig/dünn/zu wenig wie im Konzept; eine Karte ohne tragfähigen Abschnitt zeigt den Satz und die Einzelfälle als Punkte.
  - Siehe: docs/statistik.md#3-zu-wenige-fälle-sagen-nicht-zeichnen
- [ ] T43 Statistik: Karten auf ehrliche Aussagen umstellen
  - Warum: Zählungen über die Zeit messen die Erfassung, nicht die Bevölkerung; Ø ohne Streuung täuscht.
  - Fertig, wenn: die Karten folgen der Tabelle im Konzept (Median mit Bereich, Nenner, „erfasst“, Fußzeilen zur Verzerrung); in `when` entfallen die Todesfälle.
  - Siehe: docs/statistik.md#4-die-karten-im-einzelnen
- [ ] T44 Statistik: Karte Vollständigkeit der Erfassung
  - Warum: Zeigt, wie gut jede Zeit erfasst ist, statt es als Verlauf zu tarnen, und führt nach Prüfen.
  - Fertig, wenn: je Jahrzehnt gestapelte Anteile (Geburtsdatum, Sterbedatum, Eltern, Quelle), Klick wählt die Personen ohne das Merkmal; auch als Modul der Übersicht.
  - Siehe: docs/statistik.md#neue-karte-vollständigkeit-der-erfassung
- [~] T53 Baum-Leinwand: Messung in der App mit den Beispieldateien
  - Warum: Gemessen ist bisher das Demo-Projekt in WebKitGTK ohne Grafikkarte und ohne Skalierung.
  - Fertig, wenn: Zeichenzeiten für beide Beispieldateien in der App stehen im Konzept (nur Zahlen), auch mit Bildschirmskalierung.
  - [ ] In der App je Beispieldatei die Ansicht „Baum“ öffnen, unten rechts auf die Zeichenzeit klicken (oder Umschalt+M), Zahlen notieren
  - Siehe: docs/baum-leinwand.md#5-zeichentechnik

- [ ] T62 Unstimmiges über „Prüfen“ und Kriterien, die der Kern liefern muss
  - Gebaut: fünf weitere Befunde (nach dem Tod eines Elternteils geboren, Geschwister zu dicht, Geschlecht passt nicht zur Rolle, eigener Vorfahr, Verbindung ohne Beleg). Offen: vermutlich doppelt erfasste Personen (mit Ausnahme nachbenannter Kinder), Vater zu jung oder zu alt, Heirat vor Geburt oder nach Tod, Ereignis nach dem Tod; Adoption, Entfernung Geburtsort–Sterbeort, neu seit dem letzten Import.
  - [ ] Verwandtschaftsbezeichnung am Weg zwischen zwei Personen (über die Sprache, D4)
  - [ ] Zeitleiste „lebte in diesen Jahren“ mit Abspielen
  - Siehe: docs/baum-filter.md Abschnitte 2 D bis F

- [ ] T67 Auf echtem Windows prüfen und nachbessern
  - Warum: Was die CI nicht sieht: Fenster, Schriften, Skalierung, Dialoge, Medien über das eigene Protokoll, angezeigte Pfade (kanonische Pfade tragen unter Windows den Vorsatz `\\?\`).
  - Fertig, wenn: Projekt aus einer GEDCOM-Datei mit Medienordner anlegen, öffnen, alle Ansichten, Medienbetrachter, Mini-GOV einrichten; Befunde behoben.
- [ ] T68 Windows-Installer veröffentlichen
  - Warum: Die meisten Genealogie-Nutzer arbeiten unter Windows.
  - Fertig, wenn: ein Tag legt den Installer mit Prüfsumme in die Release; die Release-Seite nennt die Installation unter Windows.
  - Siehe: T69 (Signatur)

- [ ] T70 Konsolidieren: zählen, wie weit die Verzeichnisse die Zugehörigkeit zur Zeit tragen
  - Warum: Die Vorgabe der Ortsregel (D31) hängt daran; Kreise haben in den mitgelieferten Daten lückenhafte Jahre.
  - Fertig, wenn: für beide Beispieldateien steht fest, welcher Anteil der Ereignisse sich ohne Netz je Ebene zeitgerecht zuordnen lässt (nur Zahlen), und was das volle GOV dazu liefern würde.
  - Siehe: docs/konsolidierung.md Abschnitt 7
- [~] T74 Ortsauskunft: alles über einen Ort auf einem Blatt, mit Verweisen
  - Warum: Was FamilyDeck über Lage, Zugehörigkeit und Namen eines Ortes weiß, ist heute nirgends zu sehen; Verweise auf GOV, Wikipedia und Co. fehlen.
  - Fertig, wenn: Aus Ortsdetails und Karte öffnet sich ein Blatt mit Lage, Zugehörigkeit, Namen, Ereignissen des Projekts und Verweisen; sichere Seiten und Suchen sind unterscheidbar.
  - [ ] GOV-Kennung, Art des Objekts und Namen aus dem Mini-GOV auslesen
  - [ ] Andere Namen und Kennung aus GeoNames bis in die Oberfläche reichen
  - [ ] Adressen und Bedingungen der Dienste prüfen, bevor ein Verweis gebaut wird
  - Siehe: docs/konsolidierung.md Abschnitte 4.2 und 8
- [ ] T71 Konsolidieren: Fundament
  - Vor Beginn: die offenen Punkte des Konzepts (Abschnitt 11, Nr. 4 bis 7) mit dem Nutzer ausführlich klären.
  - Warum: Ohne Berichtigungen als eigene Daten gibt es nichts, worauf die Werkbank arbeitet.
  - Fertig, wenn: eine Berichtigung (Name, Ort eines Ereignisses) lässt sich von Hand setzen, mit Grund und Beleg; die dritte Lesart „Berichtigt“ gilt in allen Ansichten; berichtigte Werte sind gekennzeichnet; Protokoll mit Rücknahme.
  - Siehe: docs/konsolidierung.md Abschnitte 1, 5 und 10
- [ ] T72 Konsolidieren: Bereich und Ortsblatt
  - Warum: Orte sind der größte und lohnendste Teil; die Fehler der Ortsauflösung lassen sich nur dort von Hand beheben.
  - Fertig, wenn: Bereich „Konsolidieren“ mit Fällen je Ort; Ortsblatt mit Schreibweisen, Kandidaten und Lebenswegen auf der Karte, Lage von Hand, Zusammenlegen und Trennen, Stätte in einem Ort.
  - Siehe: docs/konsolidierung.md Abschnitte 4.1 und 4.2
- [ ] T73 Konsolidieren: Ortsregel, Standardform und Zeitstrahl der Zugehörigkeit
  - Warum: Erst die Regel macht aus berichtigten Orten einheitliche, und die Zugehörigkeit zur Zeit ist die Vorgabe (D31).
  - Fertig, wenn: Ortsregel je Projekt; Standardform als Vorschau je Ort; Zeitstrahl der Zugehörigkeit mit den Ereignissen; Befunde zur Zeit; Wissen und Verweise aus den Verzeichnissen.
  - Siehe: docs/konsolidierung.md Abschnitte 4.3, 7 und 8

## Ideen
<!-- Entwürfe. Nicht ohne ausdrückliche Freigabe umsetzen. -->
- I12 Baum-Leinwand: eigenständige Stammbäume weiter ausbauen
  - Die Flächen je Stammbaum stehen (D27). Mögliche nächste Schritte: mehr Abstand zwischen den Flächen
    (macht den Baum breiter), Klick auf den Titel als Auswahl „dieser Stammbaum“, Fläche zuklappen,
    Flächen in der kleinen Karte.
  - Siehe: docs/baum-leinwand.md Abschnitt 6 „Eigenständige Stammbäume“
- I9 Kreis von 1900 als Regionsebene
  - GOV bietet Gemeinden und Wohnplätze mit Zugehörigkeit von 1900 (Kreis, Regierungsbezirk, Provinz); daraus eine dritte Ebene „Kreis 1900“ neben Gegend und Land. Auf den Beispieldateien träfen die Dateien nur ein Viertel der Orte, deshalb zurückgestellt (`docs/orte.md` Abschnitt 9).
- I1 MCP-Server
  - FamilyDeck stellt Projekt, Auswahl und Anmerkungen einer KI über MCP bereit, damit sie Fragen direkt
    beantwortet und Rechercheschritte vorschlägt (Konvention: kit `docs/mcp.md`).
  - Weg 1 zu KI in FamilyDeck; Weg 2 ist I7.
- I7 KI-Analysen direkt in FamilyDeck
  - Fertige und eigene Prompts für Stammbäume, an eine lokale KI oder einen Dienst (Claude, Gemini,
    Codex); Ergebnis als Bericht oder kleine Fundstücke im Dashboard. Daten nur mit Zustimmung, sparsam
    oder anonymisiert über Kennungen. Ergänzt I1.
  - Siehe: docs/ki-entwurf.md
- I2 Web-Betrachter für exportierte Projekte
  - Dieselbe Oberfläche im Browser, liest ein `.familydeck`-Archiv nur lesend; liefe auch auf dem iPad.
- I3 Historische Grenzen und Karten
  - Zuschaltbare Ebene mit Grenzen von 1815, 1871, 1914, 1937; Quelle offen.
- I4 Forschungsaufträge aus Lücken
  - Aus „unbekannten Eltern“, fehlenden Daten und Anmerkungen werden Aufgaben mit Vorschlag der Quelle.
- I5 Weitere Dialekte
  - MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`).
