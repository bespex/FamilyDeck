# KI in FamilyDeck (Entwurf, Idee I7)

> Abgelöst durch `ki.md` (2026-12-23); bleibt als Ausgangsidee stehen.

Stand: Idee, nicht freigegeben. Ergänzt I1 (MCP-Server, eine KI außerhalb fragt FamilyDeck).

## Was die KI liefert

- **Fertige Analysen:** FamilyDeck hält erprobte Prompts für Stammbäume bereit (Widersprüche, Lücken mit
  Vorschlag der Quelle, Muster in Wanderung und Berufen, Hypothesen zu unbekannten Eltern), jeweils mit
  Begründung und Beleg.
- **Eigene Prompts:** auf Basis der fertigen, als Vorlage abgewandelt und im Projekt gespeichert.
- **Ausgabe:** ein Bericht zur Auswahl, oder kleine Fundstücke, die wie Nachrichten im Dashboard erscheinen
  („Drei Geschwister starben im selben Winter …“). Jede Aussage lässt sich als Anmerkung übernehmen.

## Welche KI

Austauschbar angebunden: ein lokales Modell (z. B. über eine OpenAI-kompatible Schnittstelle wie Ollama)
oder ein Dienst wie Claude, Gemini oder Codex mit eigenem Schlüssel des Nutzers. Wie genau, ist offen.

## Datenschutz

Widerspricht heute der Regel „Personendaten verlassen den Rechner nie“; vor der Umsetzung entscheiden:

- **Zustimmung:** ausdrücklich je Dienst, mit Vorschau, was gesendet wird. Ein lokales Modell braucht keine.
- **Sparsam:** nur der Ausschnitt, den die Analyse braucht (Auswahl, nötige Felder), lebende Personen nie.
- **Anonymisiert:** Namen und Orte, wo nicht nötig, durch Platzhalter ersetzt; die KI sieht nur
  Kennungen, FamilyDeck ordnet die Befunde danach wieder den Personen zu.
