# TODO

<!-- Nächste Kennungen: T26, I7. -->

## Offene Punkte
<!-- Fragestellungen, offene Entscheidungen, notwendige Abklärungen -->
- [ ] T2 Online-Dienste bestätigen: OpenFreeMap, GeoNames offline, GOV und Nominatim auf Knopfdruck
  - Siehe: docs/online-dienste.md
- [ ] T3 Bleiben Ancestry-Personen-IDs (XREF) zwischen zwei Exporten desselben Baums gleich?
  - Warum: Davon hängt ab, wie sicher der Re-Import Personen wiedererkennt.
  - Fertig, wenn: zwei Exporte desselben Baums im Abstand einiger Tage verglichen sind.
  - Teilbefund: RootsMagic übernimmt dieselben IDs als `_AMTID`; das spricht für Stabilität.

## Aufgaben
- [ ] T22 Dateien über ein eigenes Protokoll ausliefern statt über die Asset-Freigabe
  - Warum: Tauri kann eine Freigabe nicht zurücknehmen; nach einem Projektwechsel bleibt der Ordner des vorigen Projekts bis zum Beenden für das Fenster lesbar. T19 braucht ohnehin einen Weg für Vorschaubilder aus dem Cache.
  - Fertig, wenn: Das Fenster bekommt Medien und Vorschaubilder nur über die Nummer des Mediums im offenen Projekt; `assetProtocol` ist abgeschaltet.
  - Siehe: docs/architektur.md#3-quellcode (Dateien im Fenster)
- [ ] T23 Medien mit unpassendem Pfad findig suchen
  - Warum: Nach Weg 2 (einzelne Datei eingespielt) sucht die Namenssuche nur im Projektordner; Windows-Pfade (`C:\…`), deren Dateien neben der Ursprungsdatei liegen, gelten als „fehlt“.
  - Wunsch des Nutzers (2026-12-11): KinDeck versucht, Pfade selbst zu finden, statt sie als „fehlt“ zu melden.
  - Fertig, wenn: Solche Verweise werden im Herkunftsordner gefunden (begrenzte Tiefe, kein Durchsuchen des ganzen Home-Ordners) oder die Pfadersetzung aus T16 deckt den Fall ab.
  - [ ] Absoluter Pfad, der nicht stimmt: sein Ende als Teilpfad im Ordner der GEDCOM-Datei suchen (längstes passendes Ende zuerst, zuletzt nur der Dateiname)
  - [ ] Wine-Pfad: `Z:\home\…` als `/home/…` versuchen (RootsMagic unter Wine schreibt so)
  - [ ] Die Übersicht sagt, auf welchem Weg ein Medium gefunden wurde
  - Siehe: docs/gedcom.md#6-medien-und-dateiverweise-d8
- [ ] T24 `@@` im Wert und Unterschiede von GEDCOM 7.0 in der Bedeutungsschicht
  - Warum: 5.5.1 schreibt ein `@` im Text doppelt, 7.0 benennt Tags um und ändert Strukturen (`NOTE`/`SNOTE`, `EXID`, `PHRASE`); beides liest die Schicht bisher wörtlich.
  - Fertig, wenn: eine erfundene 7.0-Datei und eine mit `@@` dasselbe Modell ergeben wie ihre 5.5.1-Entsprechung.
  - Siehe: docs/gedcom.md#2-schichten-des-lesers
- [ ] T19 Medienansicht schnell machen
  - Warum: Die Ansicht lädt jede Vorschau als Original (im Beispiel 639 Dateien, 281 MB) und zeichnet alle Kacheln.
  - Fertig, wenn: 1 000 Medien öffnen in unter einer Sekunde und scrollen flüssig.
  - [ ] Vorschaubilder im Rust-Kern verkleinern (etwa 320 px) und in `~/.cache/kindeck/<Projekt>/` ablegen, Schlüssel Pfad + Größe + Änderungszeit
  - [ ] erste Seite von PDFs als Vorschau
  - [ ] nur sichtbare Kacheln zeichnen (Virtualisierung)
- [ ] T20 Medien in Reitern und Gruppen, mit Jahresleiste
  - Warum: Hunderte Medien als eine Kachelwand sind unübersichtlich; die Einteilung muss sich auf die Datei stützen.
  - Fertig, wenn: Reiter Personen, Ereignisse, Quellen, Ohne Datei mit Gruppen nach Anker; die Zeitleiste zählt Medien je Jahr, „ohne Jahr“ steht daneben; mit beiden Dialekten geprüft.
  - [ ] Scan merkt sich je Verweis den Anker (Person, Familie, Ereignis, Beleg mit Quelle) und das Datum
  - [ ] Jahr vom Datumsleser (`gedcom::date`): eigenes Datum, sonst Ereignis; nie geschätzt
  - Siehe: docs/konzept.md (Medien gliedern), docs/gedcom.md (Woran Medien hängen)
- [~] T16 Medien aus lokalen Dateiverweisen
  - Warum: Bilder und Dokumente zu Personen zeigen, ohne sie von Ancestry zu holen (D8).
  - Fertig, wenn: alle Verweise des RootsMagic-Exports werden aufgelöst (relativ zur GEDCOM-Datei, `\` als Trenner, Umlaute, Leerzeichen), fehlende stehen im Bericht, Vorschaubilder erscheinen in der Seitenleiste.
  - [x] Auflösung relativ, ohne Groß-/Kleinschreibung und nach Dateiname; Übernehmen ins Projekt
  - [ ] Pfadersetzung für ganze Ordner (alter Pfad → neuer Pfad) in den Einstellungen des Projekts
  - [~] RootsMagic-Dialekt: erkannt, eingebettete `OBJE` gelesen; `_UID`, `_AMTID` noch nicht ausgewertet
  - [x] erfundene Testdatei mit Medienordner in `testdata/`
  - Siehe: docs/gedcom.md#6-medien-und-dateiverweise-d8

## Ideen
<!-- Entwürfe. Nicht ohne ausdrückliche Freigabe umsetzen. -->
- I1 MCP-Server
  - KinDeck stellt Projekt, Auswahl und Anmerkungen einer KI über MCP bereit, damit sie Fragen direkt
    beantwortet und Rechercheschritte vorschlägt (Konvention: kit `docs/mcp.md`).
- I2 Web-Betrachter für exportierte Projekte
  - Dieselbe Oberfläche im Browser, liest ein `.kindeck`-Archiv nur lesend; liefe auch auf dem iPad.
- I3 Historische Grenzen und Karten
  - Zuschaltbare Ebene mit Grenzen von 1815, 1871, 1914, 1937; Quelle offen.
- I4 Forschungsaufträge aus Lücken
  - Aus „unbekannten Eltern“, fehlenden Daten und Anmerkungen werden Aufgaben mit Vorschlag der Quelle.
- I5 Weitere Dialekte
  - MyHeritage, Gramps, FamilySearch, Legacy, GEDCOM 7 (`.gdz`).
