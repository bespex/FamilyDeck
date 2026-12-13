# Changelog

## 0.3.1 (2026-12-13)

- **Laden:** Der Ladebildschirm sagt, was gerade geschieht, beim Verorten mit „n von m“ und Balken; dazu
  ein Satz im Ton des Themas („Staubige Kirchenbücher aufschlagen …“), darunter klein der nüchterne Schritt.
- **Webseite statt Datei:** Eine heruntergeladene Seite, die nur auf `.ged` endet, wird als solche erkannt,
  mit dem Hinweis, wie man an die Datei selbst kommt.
- **Dateiwahl:** Der Dialog öffnet im Ordner, aus dem zuletzt eine GEDCOM-Datei gewählt wurde.

## 0.3.0 (2026-12-13)

- **Verlauf:** eine Achse aus Jahrzehnten mit Karte je Jahrzehnt, Kennzahlen und Diagrammen unter einem
  gemeinsamen Zeitcursor.
- **Umzüge und Linien:** Umzüge nach Art (Auswanderung, Zuzug, weit, Nähe), Linien einer Abstammung mit ihrem
  Weg je Generation; beide auch als Filter.
- **Räume:** Orte geografisch gebündelt als „Raum um X“, die neue Vorgabe-Ebene neben Gegend und Provinz.
- **Ortsauskunft:** ein Blatt mit allem, was über einen Ort bekannt ist.
- **Orte nach einem Regelsatz:** Nachbarn im Text zuerst, dann Kreis, dann die übrigen Orte der Familie;
  ein genannter Staat entscheidet, was ein Name meint, auch für frühere Staaten und ihre Länder; Landschaften
  liegen, wo ihre Orte liegen; „Gemeinde X“ und „X“ sind ein Ort. Mit Mini-GOV auch Orte in den USA und
  anderen Ländern.
- **Prüfen:** Befunde zu Orten (Text widerspricht dem Verzeichnis, weit weg von der eigenen Landschaft, nur
  beim Nachbarn oder im Kreis verortet) und ein Hinweis auf das Mini-GOV, wenn Orte fehlen.
- **Statistik ehrlich:** Median und mittlere Hälfte statt Durchschnitt, Fallzahl unter jedem Balken, dünne
  Gruppen blass, zu kleine als einzelne Fälle; Lebensspanne auch ohne direkte Vorfahren; Kinderzahl als
  Anteile je Familiengröße. Keine Sterbekurve mehr in der Übersicht: Sie las sich wie eine Sterberate.
- **Karte:** Pfeile in vier Stärken nach der Zahl der Personen, mit Legende.
- **Oberfläche:** einheitliche Abschnitte und Überschriften, die Auswahl in der Kopfleiste, einklappbare
  Seitenleisten.

## 0.2.0 (2026-12-12)

- **Karte & Zeit** für echte Projekte: Umrisse ohne Netzzugriff, Flüsse, Kacheln auf Wunsch, Kreise
  eingefärbt nach Eigenschaften der Orte, Filter nach Ort, Umkreis und Gebiet.
- **Baum-Leinwand:** der ganze Baum stufenlos zoombar, Stammbäume als Flächen, Einfärben und Filtern.
- Orte nach dem, was ihr Text sagt, mit Kreisen und Kreisstädten; Konzept für das Konsolidieren.
- Vorbereitung für Windows.

## 0.1.0 (2026-12-12)

- Erste Vorabversion: Projekt öffnen, Import in `project.db`, Übersicht, Personen, Statistik, Vergleich,
  Graph, Prüfen und Medien mit Betrachter; Demo-Projekt; Pakete `.deb` und AppImage.
