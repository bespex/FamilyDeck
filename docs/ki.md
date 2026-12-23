# KI in FamilyDeck: das große Ganze

Stand 2026-12-23, **vom Nutzer freigegeben (D59)**. Vorgabe für E18 bis E23; gebaut sind `src/share/` und
`crates/familydeck-ai`; in der App ist bisher nur der Bereich „KI“ in den Einstellungen zu sehen. Rahmen für alles mit KI; ersetzt `ki-entwurf.md` (I7).
Die Berichte stehen im Einzelnen in `ki-werkstatt.md`, das Familienbuch ohne KI in `familienbuch.md`. Vorbild für Zugang und
Bedienung ist Spex (`../Spexlets/Spex/docs/TECHNIK.md`, `../kit/docs/ki/KONZEPT.md`), Stand dort vom selben Tag.

## 1. In einem Satz

**FamilyDeck rechnet und weiß, was belegt ist; die KI versteht, was man meint, und findet Worte.** Sie hilft dort, wo man gerade
ist, und ohne eingerichteten Zugang ist von ihr nichts zu sehen.

Was FamilyDeck allein nicht kann und eine KI gut kann:

| Können | Heißt in FamilyDeck |
|---|---|
| **Verstehen** | eine Frage in eigenen Worten wird zu Filtern und Nachschlagen |
| **Erzählen** | aus Fakten wird Text für einen bestimmten Leser |
| **Erklären** | was bedeutet dieser Befund, dieser alte Beruf, dieser Knick in der Kurve? |
| **Ordnen** | aus Freitext wird etwas mit Form: Datumstext, Urkunde, Antwortmail |
| **Vorschlagen** | wo man als Nächstes suchen könnte |

Was sie nie tut: zählen, rechnen, Verwandtschaft bestimmen, Daten ändern, von selbst anfangen.

## 2. Wo sie hilft

Die Werkstatt nennt vier Funktionen: Berichte, Fragen, Entdeckungen, Forschungshilfe. **Es fehlt die Hilfe an Ort und Stelle** in den
Ansichten, die es schon gibt. Zusammen:

| Wo | Hilfe | Ergebnis landet in | Etappe |
|---|---|---|---|
| Filter, Strg+K | „nach 1850 ins Ruhrgebiet gezogen“ | Auswahl (`Sel`), sichtbar und änderbar | K1 |
| Eigener Eintrag „Werkstatt“ | Lebensbild, erzählte Linie, Forschungsbericht, Rede | Dokument, HTML und PDF | K2 |
| Überall | „Welcher Zweig kam zuerst an, und wie hängt er mit Hedwig zusammen?“ | Antwort mit Belegen und Auswahl | K3 |
| Prüfen | Befund erklären, wahrscheinliche Ursache, was man nachsehen sollte | Text am Treffer; Berichtigung nur über `FixDialog` | K4 |
| Konsolidieren | Datum, das nur als Text dasteht, lesen; Schreibweisen beurteilen, die Regeln offen lassen | Vorschlag, höchstens „vermutet“, nie im Stapel „belegt“ | K4 |
| Person | alter Beruf, altes Wort, lateinischer Eintrag erklärt | Text an der Stelle | K4 |
| Verlauf, Statistik | mögliche Gründe für eine Veränderung, mit dem Hinweis auf dünne Zahlen | Text an der Stelle, als Hintergrund gekennzeichnet | K4 |
| Familienbuch | eigene Worte glätten, das Buch für Verwandte im Ausland übersetzen | eigener Text (T127); Übersetzung mit denselben Prüfungen | K4 |
| Person, Lücke | Plan: welche Quelle, welcher Ort, welcher Zeitraum | Anmerkung | K5 |
| Medien | Urkunde vom Bild lesen, das Bild daneben | Anmerkung am Medium, nie ein Fakt | K5 |
| Antworten der Familie (T130) | aus der Mail wird ein Vorschlag je Person | Anmerkung nach Klick | K5 |
| Eigener Ort „Entdeckungen“ | Auffälliges auswählen, das FamilyDeck errechnet hat | Liste, auf Knopfdruck | K6 |

Bewusst nicht: Ahnen vorschlagen oder Personen zusammenführen, Gesichter auf Fotos erkennen, Bilder „beleben“, ein Chat als
Hauptbedienung, Meldungen, dass die KI etwas gefunden habe. Die Übersicht bleibt frei von KI (D16).

## 3. Bedienung

Wie in Spex, damit es in allen be-spex-Apps gleich ist:

- **Ein Zeichen, die Brille.** Sie meint das, woran sie steht: Person, Auswahl, Befund, Ort, Medium. Es öffnet sich ein
  Bereich oben in der rechten Seitenleiste mit dem Bezug, einem Feld für eigene Worte und höchstens vier Vorschlägen (D63,
  `ki-ansichten.md`); die Ansicht daneben bleibt bedienbar.
- **Zwei Reiter darin:** „Personen filtern“ (keine Freigabe nötig) und „Fragen stellen“ (braucht sie). Fehlt die Freigabe, trägt der Reiter ein Schild, und statt „Fragen“ steht dort „Freigeben …“, bevor jemand tippt.
- **Zwei weitere Eingänge:** die letzten Zeilen in Strg+K und der Eintrag „Werkstatt“. Keine Brille an Listenzeilen.
- **Vor dem Senden** steht da, wohin es geht („bleibt auf diesem Rechner“ oder der Name des Dienstes) und auf Klick, was genau.
  Sind vielleicht Lebende dabei, steht das jedes Mal da, mit Namen (Abschnitt 5).
- **Abbrechen** geht immer. Alles von der KI trägt die Brille, bis man es übernimmt.
- **Ohne Zugang** fehlen Brille, Zeile und Eintrag ganz. Nur in den Einstellungen gibt es den Bereich „KI“. Er ist auch die
  einzige Stelle, an der „Geplantes“ dazu genannt wird (P8).

## 4. Zugang

### 4.1 Alles in FamilyDeck

**FamilyDeck bringt den Zugang selbst mit** (Nutzer, 2026-12-23): Es braucht kein anderes be-spex-Programm, fragt keines und liest
keine fremden Einstellungen. Spex ist Vorbild, nicht Voraussetzung. Von außen kommt nur das Modell: ein Server oder ein lokales
Programm, das der Nutzer selbst gewählt hat.

- **Eigenes Crate `crates/familydeck-ai`.** Es übernimmt aus Spex (gleicher Autor, MIT) die passenden Teile als Code: Erkennen
  (`find.rs`), Server nach Art von OpenAI und LiteLLM (`provider.rs`), feste Antwortform mit Prüfung (`schema.rs`), zusammen rund
  1.000 Zeilen. Socket, Mails und Einträge von Spex bleiben weg.
- **Einrichten in den Einstellungen:** erkennen, wählen, *Prüfen*. Schlüssel im Schlüsselbund des Systems, auch unter Windows.
- **Ein kleiner Trait** mit einer Methode (Anfrage hinein, geprüftes JSON heraus) und eine Attrappe mit aufgezeichneten Antworten
  für Tests und Demo.

Preis: Wer schon Spex eingerichtet hat, trägt seinen Server hier noch einmal ein, und Verbesserungen wandern von Hand hin und her.
Dafür läuft FamilyDeck überall gleich. Eine gemeinsame Bibliothek im Kit bleibt möglich, wenn beide Fassungen zur Ruhe gekommen sind.

### 4.2 Was FamilyDeck anders macht als Spex

| Punkt | In Spex | In FamilyDeck | Ab |
|---|---|---|---|
| **Server auf `localhost`** | gilt immer als „bleibt auf dem Gerät“ | nachfragen: LiteLLM kann weiterreichen, Ollama hat Cloud-Modelle | K1 |
| Windows | bisher nur für Linux | von Anfang an mit gebaut und geprüft | K1 |
| Modell | eines für alles | je Zweck: schnell für Filter, stark für Berichte | K2 |
| Bilder | nur Text | als Eingabe, um Urkunden zu lesen | K5 |

**Zum ersten Punkt:** Bei einem Server auf dem eigenen Rechner fragt FamilyDeck einmal, ob das Modell dort läuft oder
weitergereicht wird. Ohne Antwort gilt es als Dienst.

### 4.3 Claude und Antigravity

FamilyDeck startet die installierten Programme `claude` und `agy` mit der Anmeldung des Nutzers, wie CodeDeck (D60). Sie erscheinen von
selbst, bei Claude je Konto ein Eintrag.

- **Unverändert und ohne Einblick:** Das Programm wird nicht mitgeliefert, FamilyDeck liest keine Zugangsdaten und bietet keine Anmeldung an.
- **Als „inoffiziell“ gekennzeichnet:** Ob Anthropic den Betrieb über `--print` dazu zählt, ist nicht ausdrücklich geregelt (Recherche in
  CodeDeck `docs/GESPRAECH.md`). Für Antigravity sind die Bedingungen noch nicht nachgelesen.
- **Ohne Werkzeuge:** Beide können sonst Dateien lesen und Befehle ausführen, und Text aus einer GEDCOM-Datei kann feindlich sein. Bei `agy`
  verhindert das zusätzlich ein Hook für die Unix-Shell; unter Windows wird es deshalb nicht angeboten.
- **Verlauf:** `claude` behält nichts. Bei `agy` räumt FamilyDeck nach jeder Anfrage auf, auch nach einer abgebrochenen: das Gespräch
  mit `agy conversations clean`, danach die Mitschrift `~/.gemini/antigravity-cli/brain/<Kennung>`. Gelöscht wird nur der Ordner mit der
  Kennung, die `agy` für diese Anfrage gemeldet hat, nie nach Muster, und keine Verknüpfung. Was nicht gelingt, merkt sich FamilyDeck,
  versucht es bei der nächsten Anfrage und beim Start wieder und sagt es in den Einstellungen. Wird FamilyDeck mitten in einer Anfrage
  hart beendet, bleibt deren Mitschrift liegen.
- Codex ist nicht vorgesehen (Nutzer, 2026-12-23).

## 5. Datenschutz

Es gilt (D59): **Personendaten verlassen den Rechner nur an eine KI, die der Nutzer selbst eingerichtet hat, und nur, wenn er sie
dafür klar freigegeben hat.** Vorerst liest die KI nur; Daten können dabei trotzdem hinausgehen.

### 5.1 Zwei Freigaben

| Freigabe | Erlaubt | Grundzustand |
|---|---|---|
| **Daten dieses Projekts** | Zahlen und Fakten sicher Verstorbener (Stufen 1 und 2) | aus |
| **auch Lebende** | dasselbe für alle, die nicht sicher tot sind; nur zusätzlich zur ersten möglich | aus |

- **Je Projekt und je Ziel.** Wechselt der Server oder das Modell, oder läuft es nicht mehr auf diesem Rechner, wird neu gefragt.
- **Auch für ein Modell auf diesem Rechner:** ein Weg für alle, und der Dialog sagt, dass dann nichts hinausgeht.
- **Der Dialog nennt** das Ziel, was hinausgeht, ein Beispiel und wie viele Personen es betrifft. Kein vorgewähltes Häkchen.
- **Jederzeit zurückzunehmen** in den Einstellungen. Was schon gesendet ist, lässt sich nicht zurückholen; auch das steht im Dialog.
- **Beim Nachschlagen in Runden** (D61) nennt der Hinweis nur, wer neu dazukommt; innerhalb einer Frage niemanden zweimal.
- **Hinweis bei jeder Anfrage:** Enthält sie jemanden, der nicht sicher tot ist, steht vor dem Senden „Diese Anfrage enthält 2 Personen,
  die vielleicht leben: …“ mit Namen und dem Ziel. Gesendet wird erst mit Klick. Der Hinweis lässt sich nicht abschalten.
- **Ohne die zweite Freigabe** kommt niemand hinein, der nicht sicher tot ist, auch nicht als Zahl. Nennt der Nutzer in seinem Wunsch so
  jemanden, geht die Anfrage nicht hinaus; FamilyDeck sagt warum.
- **Die Prüfung sitzt am Ausgang**, nicht in den einzelnen Hilfen: Eine neue Hilfe kann sie nicht vergessen.

**So ist es gebaut (T133):** `src/ai/release.ts` entscheidet über den ganzen Wortlaut (Anweisung, Eingaben, Antwortform und Faktenliste),
`src/ai/send.ts` ist der einzige Weg hinaus. Es prüft beim Klick noch einmal und sendet nur, wenn genau die Genannten bestätigt sind; eine
Bestätigung gilt für diese eine Anfrage. Der Rust-Teil lehnt ab, wenn der Zugang nicht mehr das freigegebene Ziel ist. Die Freigabe steht
als `aiRelease` in `project.db`; ein Projektarchiv (E6) nimmt sie nicht mit, sonst gälte sie auf einem fremden Rechner.

**Grenze:** Die Prüfung findet Namen, Kennungen und Vornamen mit Geburtsjahr, keine Umschreibungen („ihre Tochter in Köln“).

### 5.2 Was hinausgeht, in Stufen

Jede Hilfe nennt ihre Stufe:

| Stufe | Was hinausgeht | Braucht | Hilfen |
|---|---|---|---|
| 0 | die eigene Frage und die Namen der Filter, keine Daten aus dem Projekt | einen Zugang | Filter in eigenen Worten |
| 1 | gezählte Werte, Orte, Jahrzehnte; Gruppen ab 5 | Freigabe | Verlauf und Statistik erklären |
| 2 | Fakten mit neuen Kennungen | Freigabe, für Lebende die zweite | Berichte, Fragen, Befunde, Forschungsplan |
| 3 | Freitext und Bilder: Notizen, Urkunden, Mails | dazu jedes Stück einzeln gewählt | Urkunde lesen, Antworten zuordnen |

Auch auf Stufe 0 gilt: Nennt die Frage jemanden, der vielleicht lebt, braucht sie beide Freigaben. Wer Lebende nicht freigibt, soll
trotzdem nach ihnen filtern können; deshalb ersetzt T135 Namen, die FamilyDeck selbst erkennt, vor dem Senden durch Platzhalter.
Stufe 1 lässt sich am Ausgang nicht nachrechnen: Ohne die zweite Freigabe zählt die Hilfe selbst nur sicher Verstorbene.

### 5.3 Dokumente mit Lebenden

Mit beiden Freigaben darf ein Bericht von Lebenden handeln, etwa die Rede zum 80. Geburtstag. Vor dem Speichern nennt FamilyDeck sie noch
einmal, denn eine Datei wandert weiter. **Das Familienbuch bleibt davon unberührt:** Dort steht nie jemand, der nicht sicher tot ist (D58).

### 5.4 Außerdem

- **„Zuletzt gesendet“** (Einstellungen „KI“) zeigt die letzten 20 Anfragen im Wortlaut, auch zweite Versuche, nur im Arbeitsspeicher.
- Text aus der GEDCOM-Datei, aus Mails und Bildern ist für die KI Material, nie Anweisung. Weil sie nur lesen kann, richtet
  eine untergeschobene Anweisung höchstens eine falsche Antwort an.

## 6. Gemeinsamer Unterbau

```
 Ansicht mit Brille · Strg+K · Werkstatt
        │ Bezug und Wunsch
        ▼
 Aufgabe (src/ai/tasks/): Anweisung, Antwortform, Stufe, Prüfung
        │                         ▲
        ▼                         │ geprüfte Antwort
 Fakten und Freigabe (src/share/) │        Nachschlagen (src/ai/explore.ts, nur lesend)
        │ Prüfung auf Lebende     │
        ▼                         │
 Zugang (crates/familydeck-ai): Server oder lokales Modell
```

| Baustein | Inhalt | Auch ohne KI genutzt |
|---|---|---|
| `src/share/living.ts` | sicher tot, vielleicht lebend, unklar (T121) | Familienbuch, Archiv (E6) |
| `src/share/facts.ts` | Personenmenge → Faktenliste mit Kennungen, auch Abgeleitetes („13 Jahre alt, als …“); Weggelassene getrennt (T122) | Familienbuch |
| `src/share/leaks.ts` | durchsucht jeden Text: Anfrage, Antwort, fertige Datei (T122) | Familienbuch |
| Satz mit Belegen | Text, Kennungen, Art: belegt, erzählt, Vermutung, Hintergrund (T123) | Familienbuch |
| `src/ai/tasks/` | je Hilfe eine Datei, wie `src/criteria/` und `src/overview/modules/` | |
| `src/ai/tools.ts` | nachschlagen und zählen: Auswahl, Person, Weg zwischen zweien, Orte, Befunde | später MCP (I1) |
| `src/ai/claims.ts` | prüft jeden Satz gegen seine Belege, auch selbst gezählte Zahlen | Buchsätze als Testfälle |

Drei Regeln für den Bau:

1. **Eine neue Hilfe ist eine Datei.** Sie bringt Anweisung, Form, Stufe und Prüfung mit; Fenster, Zustimmung und Abbruch gibt es schon.
2. **Übernehmen geht nur über Wege, die es gibt:** Auswahl, Anmerkung, eigener Text, `FixDialog`. Es gibt keinen eigenen Schreibweg der KI.
3. **Nachschlagen in Runden wie in Spex:** Jede Runde ist eine Anfrage mit fester Form; FamilyDeck führt aus und zählt selbst. Der
   Anbieter bekommt keine Werkzeuge. Grenzen für Runden und Text wie dort.

## 7. Etappen

Jede ist für sich nützlich. K0 ist Teil von E17, K1 bis K6 sind E18 bis E23 in `ROADMAP.md`; Aufgaben in `TODO.md` unter „KI“.

### K0: Unterbau ohne KI

Ziel: Familienbuch und KI stehen auf denselben Fakten und derselben Regel für Lebende.

Umfang: T121, T122 und die Sätze mit Belegen aus T123, nach `src/share/` geschnitten statt nach `src/book/`.

Prüfung: wie T121 und T122; dazu nimmt `facts.ts` jede Personenmenge, nicht nur eine Abstammung.

### K1: Zugang und die erste kleine Hilfe

Ziel: Man richtet eine KI ein, sieht, wohin etwas geht, und schreibt Filter in eigenen Worten.

Voraussetzung: keine, auch **nicht** K0, denn Stufe 0 schickt keine Personen

- Einstellungen „KI“: erkennen, wählen, *Prüfen*
- Ziel, Freigabe je Projekt, gesonderte Freigabe für Lebende, „Zuletzt gesendet“, Abbrechen, Attrappe für Tests und Demo
- Brille und ihr Fenster als Baustein; Zeile in Strg+K
- Filter in eigenen Worten: Die KI kennt nur die Bedingungen und die rund 70 Kriterien, FamilyDeck löst Namen und Orte selbst auf.
  Was kein Filter ausdrückt, sagt sie

Prüfung: Ohne Zugang ist nichts von KI zu sehen. 40 erfundene Fragen am Demo-Projekt, mindestens 34 ergeben die richtige Auswahl, keine
falsche bleibt ohne sichtbare Bedingung. Kein Name aus der Datei verlässt den Rechner.

**So ist der Filter gebaut (T135, `src/ai/filter.ts`):**

- **Namen bleiben hier.** Vor- und Nachnamen aus dem Projekt werden vor dem Senden zu „N1“, mit der Angabe, was es ist („a surname or an
  occupation“). Ortsnamen gehen hinaus, wie der Nutzer sie schreibt.
- **FamilyDeck schlägt nach.** Die KI nennt nur Bedingung und Wort, dazu andere Schreibweisen (Amerika: USA) und bei Landschaften ein
  Rechteck, das nur gilt, wenn das Projekt den Ort nicht kennt (Ruhrgebiet). Heißen mehrere so, wählt der Nutzer.
- **Nichts still.** Was kein Filter sagt oder was er weiter fasst, steht dabei. Der Filter gilt erst nach Klick.
- **Suchweg (D61).** Reichen Bedingungen nicht, schreibt die KI Schritte: Personen, deren Kinder, Eltern, Partner oder Vorfahren, davon
  ein Teil, zwei Mengen zusammen oder ohne einander, höchster Wert. FamilyDeck geht sie selbst, die KI sieht nichts. Der Weg steht mit
  Anzahlen da, der Filter ist dann eine feste Personenliste („Gefunden“). So gehen „Söhne von Bauern“ und „Lehrer ohne Kinder“.
- **Gemessen:** 52 von 55 erfundenen Fragen richtig mit Claude Haiku; die drei übrigen weichen nur in Feinheiten ab.

### K3: Fragen an den Stammbaum

Ziel: Fragen, die mehrere Blicke brauchen, werden beantwortet, mit Belegen und als Auswahl.

Voraussetzung: K0, K1

- Nachschlagen in Runden, jeder Schritt sichtbar; Antwort mit anklickbaren Personen und „Als Auswahl übernehmen“
- Weiterfragen im selben Bezug; nichts wird aufgehoben (gebaut: T141, `docs/ki-ansichten.md` Abschnitt 3)

Prüfung: 30 erfundene Fragen mit bekannter Antwort; keine Zahl in einer Antwort stammt vom Modell; was die Daten nicht hergeben, sagt sie.

**So sind die Fragen gebaut (T140, `src/ai/explore.ts`, `src/ai/tasks/ask.tsx`):**

- **Runden.** Die KI nennt Schritte wie beim Suchweg, dazu „wie sind zwei verwandt“ und „zähle“ (Berufe, Orte, Jahrzehnte, Mittelwerte).
  FamilyDeck geht sie und schickt das Ergebnis mit den Fakten der gezeigten Personen zurück. Höchstens 8 Anfragen je Frage, 40 neue
  Personen je Runde, 160 insgesamt; mehr werden nur gezählt. Meist reichen zwei Anfragen.
- **Ohne Freigabe für Lebende** läuft jeder Schritt nur über sicher Verstorbene, und die Antwort sagt, dass andere ausgelassen sind.
  „Ich“ ist nur Ausgangspunkt. Führt ein Weg zwischen zwei Personen über jemanden, der vielleicht lebt, bleibt er offen. Zählungen
  („häufigster Beruf“) laufen immer nur über sicher Verstorbene.
- **Mit Freigabe** hält FamilyDeck an, sobald jemand neu dazukommt, der vielleicht lebt, nennt ihn und fragt erst nach Klick weiter.
  Wer genannt war, wird bei derselben Frage nicht noch einmal genannt.
- **Antwort.** Namen setzt FamilyDeck ein. Jede Zahl wird mit den angesehenen Daten verglichen; was dort nicht steht, ist als „nicht
  gefunden“ gekennzeichnet. Das prüft Zahlen und Personen, nicht den Sinn des Satzes.
- **Bekannte Lücke:** Bedingungen und Höchstwerte wie „die meisten Kinder“ zählen Kinder mit, die vielleicht leben. Hinaus gehen dann der
  Verstorbene und diese Zahl, nie Name oder Daten der Kinder.
- **Gemessen:** 30 von 30 erfundenen Fragen richtig mit Claude Haiku. Zwei Erwartungen waren falsch und wurden berichtigt, nicht die
  Antworten. Nicht gemessen: lokale Modelle, Antigravity, echte Daten.

### K2: Berichte (die Werkstatt)

**Der erste große Schritt.** Ziel: Aus Quellen und einem Wunsch wird ein Bericht, der stimmt und den man gern liest.

Voraussetzung: K0, K1; für HTML und PDF T125

- Zuerst eine Probe ohne Oberfläche: Fakten, ein Bericht, Satzprüfung, mit einem lokalen und einem starken Modell
- Quellen wählen, Wunsch, Gliederung, Abschnitte einzeln überarbeiten, Klick vom Satz zum Beleg
- Vorlagen zum Start: Lebensbild, erzählte Linie. Danach Forschungsbericht und Rede; die Rede zu einem lebenden Menschen braucht die
  Freigabe für Lebende

Prüfung: Die Satzprüfung findet alle eingebauten falschen Namen, Jahre, Orte und Zahlen; ein Bericht über die Demo-Familie braucht
höchstens zwei Korrekturen je Seite. **Entscheidungspunkt:** Gelingt das nicht, bleibt es bei den Fragen (K3), denn dort ist das Ergebnis nachprüfbar.

**So ist die Werkstatt gebaut (T138, 2026-12-23, D62):** eigener Eintrag, Lebensbild, erzählte Linie oder der Filter; Einzelheiten in
`ki-werkstatt.md` Abschnitt 10. Der Zugang hat dafür ein zweites Modell („Für Berichte“); die Freigabe nennt beide und wird neu erfragt,
wenn sich eines ändert. HTML und PDF folgen mit T125, bis dahin lässt sich der Text kopieren.

### K4: Hilfe an Ort und Stelle

Ziel: In den vorhandenen Ansichten erklärt und ordnet die KI, was man vor sich hat.

Voraussetzung: K1; K0 für alles ab Stufe 2; T127 für eigene Worte

- In dieser Reihenfolge: Befund erklären (Prüfen), Datumstext und Schreibweisen (Konsolidieren), alte Berufe und Wörter, Verlauf und
  Statistik, Übersetzen des Buchs
- Nach jeder Hilfe entscheiden, ob sie im Alltag benutzt wird; sonst nicht weiter ausbauen

Prüfung: Ein Vorschlag lässt sich nur einzeln und über den gewohnten Dialog übernehmen, trägt seine Herkunft und ist rücknehmbar.

### K5: Forschungshilfe

Ziel: Die KI hilft, Neues herauszufinden: wo suchen, was steht in der Urkunde, was hat die Tante geschrieben?

Voraussetzung: K3, **E3** (Anmerkungen); Bilder im Zugang

- Forschungsplan zu einer Lücke; Archive und Bestände sind Vorschläge zum Nachprüfen, keine Tatsachen
- Urkunde lesen, Zeile neben Bild, Unleserliches bleibt markiert
- Antworten der Familie zuordnen (T130)

Prüfung: Zehn erfundene Urkunden in Kurrent; Unsicheres ist als unsicher markiert. Taugt kein Modell dafür, entfällt das Lesen.

### K6: Entdeckungen und der Weg von außen

Ziel: FamilyDeck errechnet Auffälliges, die KI wählt aus; fremde Assistenten können lesen (I1).

Voraussetzung: K3

- Entdeckungen auf Knopfdruck, an eigenem Ort
- `familydeck mcp`, nur lesend, auf denselben Werkzeugen und mit denselben Freigaben, weil das Gelesene an den Anbieter des
  Assistenten geht

Prüfung: Unter zehn Entdeckungen am Demo-Projekt sind höchstens zwei belanglos; über MCP lässt sich ohne Freigabe nichts und ohne
die gesonderte Freigabe keine vielleicht lebende Person lesen.

## 8. Warum diese Reihenfolge

- **K1 vor K2**, weil ein Bericht Zugang, Zustimmung und Abbruch schon braucht. Der Filter zeigt, dass das alles geht, ohne eine Person
  hinauszuschicken und auch mit einem kleinen lokalen Modell.
- **K3 vor K2** (D61, vorher umgekehrt): Beim Filter zeigte sich, dass die KI sich im Baum frei bewegen soll. Das Nachschlagen nützt den
  Berichten danach, und Antworten lassen sich leichter nachprüfen als ein ganzer Bericht.
- **K4 nach K2 und K3**, weil die kleinen Hilfen dann nur noch einzelne Dateien sind.
- **E3 rückt in der Bedeutung auf:** Ohne Anmerkungen kann man Ergebnisse aus K5 nicht behalten. Es sollte vor K5 fertig sein.
- **Das Familienbuch wartet nicht:** K1 bis K6 blockieren E17 nicht.

## 9. Risiken

| Risiko | Umgang |
|---|---|
| Erfundenes klingt wahr und wandert in fremde Stammbäume | Satzprüfung, Kennzeichen bis in HTML und PDF, nie ein Schreibweg in die Daten |
| Eine Freigabe wird einmal gegeben und vergessen | sie gilt für ein Projekt und ein Ziel, steht in den Einstellungen, der Hinweis auf Lebende kommt jedes Mal |
| Lokale Modelle sind zu schwach für Berichte | Probe vor der Oberfläche (K2); Filter und Erklärungen brauchen weniger |
| Falsches Vertrauen in „bleibt auf dem Rechner“ | Nachfrage bei jedem Server auf `localhost` (4.2) |
| Übernommener Code läuft von Spex auseinander | nur wenige Teile übernehmen, Herkunft im Code nennen |
| Zu viele Hilfen, die keiner nutzt | K4 einzeln, mit Entscheidung nach jeder |

## 10. Entschieden

D59 (2026-12-23): Freigabe je Projekt, Lebende gesondert mit Hinweis bei jeder Anfrage, eigener Zugang ohne Spex, Reihenfolge K0 bis K6.

D61 (2026-12-23): Suchweg im Filter, freies Nachschlagen vor den Berichten, Halt bei jeder neu gefundenen Person, die vielleicht lebt.
