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
2. **GeoNames, mitgeliefert und offline**: Auszug für Deutschland und die früheren Ostgebiete (Polen,
   Russland/Kaliningrad, Litauen, Tschechien), Niederlande, Dänemark, USA. Die alternativen Namen enthalten
   viele deutsche Exonyme (Breslau → Wrocław).
3. **GOV, Geschichtliches Ortsverzeichnis** (genealogy.net), online: historische Orte, Kirchspiele, alte
   Kreise und Zugehörigkeiten über die Zeit. Für deutsche Familienforschung der wertvollste Dienst.
4. **Nominatim** (OpenStreetMap), nur auf Knopfdruck: höchstens eine Anfrage je Sekunde, eigener
   Programmname, Ergebnisse dauerhaft im Projekt (Nutzungsregeln von Nominatim).

Mehrdeutiges („Neudorf“: Hunderte Orte) bestätigt der Nutzer in „Prüfen“, mit Vorschlägen nach Nähe zu
den anderen Orten der Familie.

## Später

Historische Karten oder Grenzen (1815, 1871, 1914, 1937) als zuschaltbare Ebene; Quelle noch offen.
