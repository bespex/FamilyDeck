# Entscheidungen

Getroffene Entscheidungen (D1 …). Offene Fragen stehen in `TODO.md`.

| ID | Frage | Entscheidung |
|---|---|---|
| D1 | Plattform | 2026-12-11 (Nutzer): lokale Desktop-App mit Tauri 2, Linux zuerst, Windows in einem späteren Schritt. macOS wird nicht geprüft und nicht ausgeliefert; iPad ist mit diesem Stack nicht möglich |
| D2 | Bearbeiten | 2026-12-11 (Nutzer): GEDCOM-Daten sind nur lesbar, „vorerst auf keinen Fall“ Änderungen. Eigene Daten liegen getrennt daneben |
| D3 | Anmerkungen | 2026-12-11 (Nutzer, Wunsch): Anmerkungen zu Kennzahlen, Fakten, Beziehungen und Personen, exportierbar und von einer KI nutzbar. Ausgestaltung: `docs/konzept.md` Abschnitt 5 |
| D4 | Rahmen | 2026-12-11 (Nutzer): öffentliches Repository, mehrsprachig (Deutsch und Englisch zuerst). Lizenz MIT wie die Geschwister |
| D5 | Reihenfolge | 2026-12-11 (Nutzer): zuerst die Oberfläche mit allen geplanten Funktionen angedeutet, aber ohne Funktion, um die Bedienung früh zu beurteilen. Dann die Etappen |
| D6 | Abweichungen in GEDCOM-Dateien | 2026-12-11 (Nutzer): Standard unterstützen, bei Abweichungen nicht fehlschlagen, sondern ignorieren oder durch Erweiterungen verstehen (Dialekt je Hersteller, Ancestry zuerst). `docs/gedcom.md` |
| D7 | Testdaten | 2026-12-11 (Nutzer): zwei echte Ancestry-Exporte liegen in `.scratch/Beispieldaten/` zum Testen; sie gehören nicht ins Repository |
| D8 | Medien | 2026-12-11 (Nutzer): kein Abruf von Ancestry. KinDeck verknüpft lokale Mediendateien aus `FILE`-Verweisen, auch relative, aufgelöst gegen den Ordner der GEDCOM-Datei. `docs/gedcom.md` Abschnitt 6 |
| D9 | Projektordner | 2026-12-11 (Nutzer): Ein Projekt ist ein Ordner mit der GEDCOM-Datei, ihren Medien und den Dateien von KinDeck (`.kindeck/`). Ein gewählter Ordner mit GEDCOM und Medien wird selbst zum Projekt; beim Einspielen einer einzelnen Datei legt KinDeck einen Ordner an. Die GEDCOM-Datei wird nie geändert. Medien außerhalb kommen nach Rückfrage in den Ordner. `docs/architektur.md` Abschnitt 2 |
| D10 | Medien und Dokumente | 2026-12-11 (Nutzer): KinDeck zeigt Bilder, PDF, HTML und Text selbst an; anderes öffnet das Programm des Systems |
