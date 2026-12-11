# Online-Dienste

Stand 2026-12-11. Vorschlag, noch nicht bestätigt (`TODO.md`).

Grundsatz: Personendaten verlassen den Rechner nie. Nach außen gehen nur Kartenausschnitte und, wenn der
Nutzer einen Dienst einschaltet, Ortsnamen. Alles funktioniert auch ohne Netz, dann mit weniger Komfort.

## Grundkarte

| Weg | Was | Warum |
|---|---|---|
| Standard | **OpenFreeMap**: Vektorkacheln, frei, ohne Schlüssel und Konto, Stile für MapLibre | keine Kosten, kein Tracking, gute Qualität; der Clickdummy nutzt sie schon |
| offline | eine **PMTiles**-Datei (Protomaps) für eine Region, einmal geladen | Karte ohne Netz, z. B. auf Reisen ins Archiv |

## Ortsauflösung (Ort → Koordinaten)

In dieser Reihenfolge; jeder Treffer landet im Projekt (`usr_geocode`), jede Korrektur des Nutzers gilt
für immer:

1. **Eigene Korrekturen** und frühere Treffer des Projekts.
2. **GeoNames, je Land einmal geladen, danach offline** (CC BY 4.0): auf Wunsch die Länderdatei, zuerst
   Deutschland, Polen, Tschechien, dann z. B. Russland/Kaliningrad, Litauen, Niederlande, Dänemark, USA.
   Geladen wird immer die ganze Datei, es geht also nichts über die Orte des Nutzers hinaus. Die
   alternativen Namen markieren historische Namen und enthalten viele deutsche Exonyme
   (Breslau → Wrocław).
3. **GOV, Geschichtliches Ortsverzeichnis** (genealogy.net): historische Orte, Kirchspiele, alte Kreise
   und Zugehörigkeiten über die Zeit; für deutsche Familienforschung der wertvollste Dienst. Der
   Mini-GOV-Export (CC BY-ND 4.0) wird auf Wunsch unverändert geladen und nur gelesen, Einzelabfragen
   am Webservice gehen nur bei eingeschaltetem Dienst hinaus.
4. **Nominatim** (OpenStreetMap), nur auf Knopfdruck: höchstens eine Anfrage je Sekunde, eigener
   Programmname, Ergebnisse dauerhaft im Projekt (Nutzungsregeln von Nominatim).

Das Verzeichnis der Ebenen (Staaten, Länder, Landschaften) kommt aus Wikidata (CC0) und wird mitgeliefert;
Einzelheiten und das Umschalten zwischen Original und kuratiert in `docs/orte.md` Abschnitte 9 und 10.

Mehrdeutiges („Neudorf“: Hunderte Orte) bestätigt der Nutzer in „Prüfen“, mit Vorschlägen nach Nähe zu
den anderen Orten der Familie.

## Später

Historische Karten oder Grenzen (1815, 1871, 1914, 1937) als zuschaltbare Ebene; Quelle noch offen.
