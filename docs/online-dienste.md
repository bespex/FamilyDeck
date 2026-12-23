# Online-Dienste

Stand 2026-12-12. Die Grundkarte ist bestätigt und gebaut (D32); Nominatim und der GOV-Webservice sind
Vorschlag, noch nicht bestätigt (`TODO.md`).

Grundsatz: Diese Dienste bekommen nie Personendaten. Nach außen gehen nur Kartenausschnitte und, wenn der
Nutzer einen Dienst einschaltet, Ortsnamen. Alles funktioniert auch ohne Netz, dann mit weniger Komfort.
Personendaten gehen nur an eine KI, die der Nutzer selbst einrichtet und für das Projekt freigibt (D59, `ki.md` Abschnitt 5).

## Grundkarte

| Weg | Was | Warum |
|---|---|---|
| auf Wunsch | **OpenFreeMap**: Vektorkacheln, frei, ohne Schlüssel und Konto, Stile für MapLibre | keine Kosten, kein Tracking, gute Qualität; der Clickdummy nutzt sie schon |
| im Browser | ein Ort bei **OpenStreetMap** oder **Google Maps**, auf Klick | nachsehen, was um einen Ort liegt; hinaus geht nur die Koordinate |
| offline | eine **PMTiles**-Datei (Protomaps) für eine Region, einmal geladen | Karte ohne Netz, z. B. auf Reisen ins Archiv |

## Ortsauflösung (Ort → Koordinaten)

In dieser Reihenfolge; jeder Treffer landet im Projekt (`usr_geocode`), jede Korrektur des Nutzers gilt
für immer:

1. **Eigene Korrekturen** und frühere Treffer des Projekts.
2. **GeoNames, als Auszug mitgeliefert, ohne Netz** (CC BY 4.0): Orte und Gemeinden von Deutschland,
   Polen, Tschechien, Österreich, den Niederlanden und Dänemark mit Koordinaten, Verwaltungseinheiten
   und alternativen Namen, darunter viele deutsche Exonyme (Liegnitz → Legnica). Erzeugt beim Entwickeln
   von `tools/geonames.mjs`; FamilyDeck selbst lädt nichts. Weitere Länder (USA, Litauen, Russland) später
   höchstens auf Wunsch, mit ganzer Länderdatei. Namensnennung in „Über FamilyDeck“.
3. **GOV, Geschichtliches Ortsverzeichnis** (genealogy.net): historische Orte, Kirchspiele, alte Kreise
   und Zugehörigkeiten über die Zeit; für deutsche Familienforschung der wertvollste Dienst. Der
   Mini-GOV-Export (CC BY-ND 4.0) lädt der Nutzer selbst herunter (Link und Anleitung beim ersten Start
   und in den Einstellungen); FamilyDeck bewahrt ihn unverändert auf und liest ihn ohne Netz. Einzelabfragen
   am Webservice gehen nur bei eingeschaltetem Dienst hinaus.
4. **Nominatim** (OpenStreetMap), nur auf Knopfdruck: höchstens eine Anfrage je Sekunde, eigener
   Programmname, Ergebnisse dauerhaft im Projekt (Nutzungsregeln von Nominatim).

Das Verzeichnis der Ebenen (Staaten, Länder, Landschaften) kommt aus Wikidata (CC0) und wird mitgeliefert;
Einzelheiten und das Umschalten zwischen Original und kuratiert in `docs/orte.md` Abschnitte 9 und 10.

Mehrdeutiges („Neudorf“: Hunderte Orte) bestätigt der Nutzer in „Prüfen“, mit Vorschlägen nach Nähe zu
den anderen Orten der Familie.

## Später

Historische Karten oder Grenzen (1815, 1871, 1914, 1937) als zuschaltbare Ebene; Quelle noch offen.
