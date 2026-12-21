# Rückweg: Wie Berichtigungen aus FamilyDeck zurück in die Ahnenprogramme kommen

Recherche und Abgleich, Stand 21.12.2026.

**Wie geprüft:** Websuche (Zusammenfassungen aus Herstellerseiten, Hilfeseiten, Foren; die Seiten habe ich
nicht einzeln geöffnet), dazu der Code von `export.rs` und eine eigene Probe mit Gramps 5.1.6, das auf
diesem Rechner installiert ist (`probe/`, nur erfundene Daten). Angaben mit *(ungeprüft)* sind vor dem Bau am
Werkzeug selbst zu klären (AGENTS.md, Schritt 2).

---

## 0. Kurzantworten

| Frage | Antwort |
|---|---|
| **Verstehen die Programme die Kopie?** | Weitgehend ja, denn sie behält die Zeilen des Originals: Sie ist so verständlich wie die Datei, die das Programm selbst geschrieben hat. Zwei echte Fehler gefunden (Abschnitt 4): Die Notiz mit der überlieferten Form landet **vor** den Unterzeilen und schluckt sie (Probe: Gramps verwirft dadurch die Koordinaten), und eine Datei in GEDCOM 7 bleibt 7, was die meisten Ziele nicht lesen. |
| **Reicht eine GEDCOM-Datei für den Rückweg?** | Zum **Neuaufsetzen** ja, zum **Nachtragen** in einen bestehenden Bestand nein. GEDCOM beschreibt einen Bestand, keine Änderungen. Die Werkzeuge zum Zusammenführen sind dafür gebaut, **Personen hinzuzufügen**, nicht Werte zu ersetzen: Ein berichtigter Ort kommt als zweites Ereignis oder als Abweichung an, die man von Hand auflöst. Ancestry und MyHeritage laden eine GEDCOM-Datei immer als **neuen** Baum. |
| **Was sind gängige Ahnenprogramme?** | Desktop international: RootsMagic, Family Tree Maker, Legacy, Family Historian, Gramps, MacFamilyTree, Heredis. Deutschsprachig dazu: Ahnenblatt, Ages!, GES-2000, GEN_DO!. Online: Ancestry, MyHeritage, FamilySearch, Geni, WikiTree; selbst betrieben: webtrees, Gramps Web. Tabelle in Abschnitt 2. |
| **Was unterstützen sie, um Änderungen von außen einzuspielen?** | Automatisch fast nichts. Es gibt Assistenten zum Zusammenführen (Family Tree Maker, Family Historian mit Abgleich über UID, Legacy und RootsMagic über die Dublettensuche danach) und die Abgleiche zwischen Desktop und Online, die nur Partner der Plattform bauen dürfen (RootsMagic/FTM mit Ancestry, mehrere mit FamilySearch). |
| **Sollten wir ein eigenes Format eines Programms unterstützen?** | Keines ist Standard. Eines sticht hervor: **RootsMagic**. Die Datei ist eine SQLite-Datenbank mit einem von Nutzern beschriebenen Schema, RootsMagic gleicht als einziges Programm mit **Ancestry und FamilySearch** ab, Der Nutzer arbeitet aber nicht mit RootsMagic: Er hat es nur benutzt, um seine Daten aus Ancestry herauszuholen (Stand Dez. 2026). Der Weg FamilyDeck → RootsMagic → TreeShare → Ancestry wäre technisch der einzige automatisierbare, ist aber nur für Ancestry-Nutzer von Wert, die RootsMagic ohnehin einsetzen; **für diesen Nutzer entfällt er**. Gramps-XML ist offen beschrieben, Gramps ist hier nur als Prüfwerkzeug installiert, nicht im Gebrauch. |
| **Gibt es Schnittstellen (APIs)?** | Ancestry: keine öffentliche. MyHeritage: Family Graph API eingestellt. FamilySearch: ja (GEDCOM X), Schreiben in den gemeinsamen Baum erst nach Prüfung von Produkt, Technik und Sicherheit. Geni: ja, OAuth 2 mit Schreibrechten. WikiTree: nur Lesen. Gramps Web: REST mit Schreibrechten, selbst betrieben. webtrees: über ein Community-Modul. **Jede Schnittstelle in die Cloud widerspricht der Regel „Personendaten verlassen den Rechner nie“.** Ohne Konflikt bleiben nur lokal oder selbst betrieben: Gramps Web und die RootsMagic-Datei. |

---

## 1. Zwei Arten von Rückweg

Bisher unterscheidet `docs/konsolidierung.md` (Abschnitt 6) die Wege danach, **was** FamilyDeck schreibt. Für den
Rückweg zählt eine zweite Frage: **Was macht das Zielprogramm damit?**

| | Neu aufsetzen | Nachtragen |
|---|---|---|
| Was passiert | Das Zielprogramm liest die berichtigte Kopie als neuen Bestand und ersetzt den alten | Die Berichtigungen kommen in den Bestand, der dort schon ist |
| Mittel | Die GEDCOM-Kopie (Weg 2) | Arbeitsliste (Weg 4); Assistent zum Zusammenführen; direkt in die Datei des Programms schreiben; Schnittstelle |
| Was verloren geht | Alles, was das Zielprogramm nicht in GEDCOM schreibt oder nicht wieder einliest; bei Online-Bäumen auch alles, was am Baum hängt | Nichts, wenn es gelingt |
| Passt zu | Programmen, deren Bestand GEDCOM **ist** (Family Historian, Ancestris), und zu Beständen ohne Abgleich | Ancestry, MyHeritage, FamilySearch, RootsMagic oder FTM mit Abgleich, allen Beständen mit Medien und Verknüpfungen |

**Was Neuaufsetzen bei Ancestry kostet** (mehrere Quellen übereinstimmend): angehängte Ancestry-Dokumente,
Hinweise („Blätter“), ThruLines, Verknüpfungen von DNA-Treffern mit Personen, hochgeladene Bilder. Der DNA-Test
selbst bleibt, er muss neu mit dem Baum verbunden werden. Bei RootsMagic und FTM gehen die Verknüpfungen zu
Ancestry und FamilySearch verloren, wenn man eine neue Datenbank aus der Kopie macht.

**Was Nachtragen per GEDCOM leistet:** Die Assistenten erkennen Personen wieder (unscharf nach Name, Daten und
Familie, bei Family Historian auch sicher über die UID). Für die Werte gilt dann „Host oder Import?“ je Fakt
(FTM), oder der abweichende Wert kommt als zusätzlicher Fakt dazu. Eine Ortsberichtigung, die in FamilyDeck
an 40 Ereignissen hängt, wird so zu 40 Entscheidungen statt einer. Für **Berichtigungen** ist das der falsche
Weg. Für **neue Personen** ist es der richtige, aber FamilyDeck erfasst keine (D31).

**Folgerung:** Für Berichtigungen gibt es drei Rückwege, die tragen: die Kopie zum Neuaufsetzen, wo das nichts
kostet; die Arbeitsliste, die überall geht; direkt in die Datei des Programms schreiben, wo deren Aufbau
bekannt ist.

---

## 2. Gängige Programme und was sie können

### 2.1 Desktop

| Programm | System | Eigenes Format | GEDCOM lesen/schreiben | GEDCOM in bestehenden Bestand | Wiedererkennen | Verbindung nach außen |
|---|---|---|---|---|---|---|
| **RootsMagic 10/11** | Win, Mac (Linux über Wine) | SQLite (`.rmtree`), Schema von Nutzern beschrieben (sqlitetoolsforrootsmagic.com) | 5.5.1; 7.0 nicht | Der Import legt neue Datensätze an, danach AutoMerge oder Dublettensuche; Drag & Drop zwischen zwei Datenbanken mit Zusammenführen | schreibt `_UID` (Exportdatei des Nutzers: 1.424); beim GEDCOM-Import kein Abgleich darüber (Forum, *ungeprüft*) | **TreeShare mit Ancestry**, Abgleich mit FamilySearch, Hinweise von MyHeritage/Findmypast |
| **Family Tree Maker 2024** | Win, Mac | eigenes | 5.5.1 | Merge-Assistent: Host- und Importdatei, Schwelle, Entscheidung je Fakt | *ungeprüft* | FamilySync mit Ancestry, FamilySearch |
| **Legacy 10** | Win | Access (`.fdb`) | 5.5.1 | in neue Datei, dann Dublettensuche oder geteilte Ansicht mit Drag & Drop | schreibt `_UID` | FamilySearch *(ungeprüft, ob noch aktiv)*; seit Juni 2024 kostenlos, gehört MyHeritage, kaum Weiterentwicklung |
| **Family Historian 7** | Win | **GEDCOM selbst** (das Projekt ist eine `.ged`) | 5.5.1, **7.0, GEDZIP** | **Merge/Compare File**: Vorschläge, auch nach UID; was nicht passt, kommt neu dazu | `_UID` und `UID` | — |
| **Gramps 5.1 / 5.2 / 6.0** | Linux, Win, Mac | eigene DB; **Gramps-XML offen beschrieben** | 5.5.1; 7.0 ab 6.0 oder mit Erweiterung *(ungeprüft)* | Import fügt hinzu, dann „Mögliche doppelte Personen finden“ | Gramps-ID wird zum XREF | Gramps Web (REST) |
| **Ancestris 12+** | Java (alle) | **GEDCOM selbst** | 5.5.1, 7.0 | *ungeprüft* | | — |
| **MacFamilyTree 10** | Mac, iOS | eigenes | 5.5.1; 7.0 und GEDZIP laut Suche *(ungeprüft)* | *ungeprüft* | | CloudTree, FamilySearch |
| **Heredis** | Win, Mac | eigenes | 5.5.1; Import von 7.0 und GEDZIP laut Suche *(ungeprüft)* | *ungeprüft* | | eigene Cloud |
| **Ahnenblatt 4** | Win | eigenes | 5.5.1; **kein 7.0** | *ungeprüft* | | — |
| **Ages!**, **GES-2000** | Win | eigenes | 5.5.1; Ages! im Umfeld von GEDCOM-L | *ungeprüft* | | — |
| **GEN_DO!** | Win | eigenes | 5.5.1, Export 7.0 | | | GOV |

### 2.2 Online und selbst betrieben

| Dienst | Art des Baums | GEDCOM hinein | Nachtragen | Schnittstelle |
|---|---|---|---|---|
| **Ancestry** | je Nutzer ein eigener Baum | 5.5/5.5.1, **immer ein neuer Baum**; 7.0 nicht | nur von Hand oder über FTM/RootsMagic | **keine öffentliche**; private Partnerschnittstelle für FTM und RootsMagic (2025 erneuert, alte Fassungen gingen nicht mehr) |
| **MyHeritage** | je Nutzer | immer ein neuer Baum; danach Smart Matches zwischen den eigenen Bäumen, je Person übernehmen | Family Tree Builder synchronisiert *(ob FTB eine GEDCOM in ein Projekt einarbeitet: widersprüchliche Angaben)* | Family Graph API **eingestellt** |
| **FamilySearch** | **ein gemeinsamer Baum** | in „Genealogies“ hochladen, mit dem Baum vergleichen, einzeln übernehmen | je Person | REST mit **GEDCOM X**; Lesen nach Anmeldung als Entwickler; **Schreiben erst nach Prüfung** (Produkt, Technik, Sicherheit, Prinzip „Quellen zuerst“) |
| **Geni** | gemeinsamer Baum | *ungeprüft* | | REST, OAuth 2 mit PKCE, Schreiben (Profil ändern, Verwandte anlegen); Sandbox; niedrige Grenzen bis zur Freigabe |
| **WikiTree** | gemeinsamer Baum | GEDCOMpare: höchstens 5.000 Personen, jede einzeln prüfen und anlegen | von Hand | **nur Lesen** |
| **webtrees** (selbst betrieben) | eigener Server | Import ersetzt den Baum | im Browser | Web-API über ein Community-Modul (OAuth2, OpenAPI) *(ungeprüft)* |
| **Gramps Web** (selbst betrieben) | eigener Server | GEDCOM und Gramps-XML | REST: `PUT /api/people/{handle}`, `/api/events/…`, `/api/places/…` | REST mit Rollen, Swagger in jeder Instanz |

### 2.3 Die Dateien des Nutzers (nur Struktur)

| Datei | Herkunft | `_UID` an Personen | Unterzeilen unter `2 PLAC` / `2 DATE` |
|---|---|---|---|
| Beispieldatei 1 | Ancestry | 0 | keine |
| Beispieldatei 2 | Ancestry | 0 | keine |
| RootsMagic-Kopie | RootsMagic, 5.5.1 | 1.424 | keine |

Ancestry-Dateien tragen also keine Kennung, über die ein anderes Programm eine Person sicher wiedererkennen
könnte. RootsMagic-Dateien tun es.

---

## 3. Schnittstellen und die Regel zum Datenschutz

AGENTS.md: „Personendaten verlassen den Rechner nie. Nach außen gehen höchstens Ortsnamen.“ Wer per API in
FamilySearch, Geni oder einen anderen Cloud-Baum schreibt, schickt Personendaten hinaus. Das ginge nur mit einer
neuen Entscheidung. Dazu kommt bei den gemeinsamen Bäumen (FamilySearch, Geni, WikiTree): Massenänderungen sind
dort unerwünscht, FamilySearch prüft Schreiber ausdrücklich darauf. Ein Werkzeug, das vereinheitlicht und in
Stapeln berichtigt, passt nicht zu diesen Bäumen.

Ohne Konflikt mit der Regel:

- **Gramps Web** auf dem eigenen Rechner oder Server. Die API schreibt Personen, Ereignisse und Orte einzeln.
  Wiedererkennen geht, wenn die GEDCOM-Datei aus Gramps stammt (Gramps-ID = XREF).
- **Die RootsMagic-Datei** auf dem eigenen Rechner (Abschnitt 6).
- Alles, was über eine Datei geht (Kopie, Arbeitsliste).

**Vorschlag:** keine Schnittstellen in die Cloud. Die Regel bleibt, wie sie ist.

---

## 4. Wird die Kopie verstanden? Befund an `export.rs`

**Was gut ist:**

- Die Kopie entsteht aus den Zeilen des Originals. Was das Zielprogramm selbst geschrieben hat, liest es auch
  wieder: Herstellertags, Reihenfolge, `HEAD.SOUR`. Die Dialekterkennung des Ziels greift also weiter.
- 5.5.1 bleibt 5.5.1, und 5.5.1 lesen alle.
- `CHAR UTF-8` ist in 5.5.1 erlaubt.
- Was nicht in GEDCOM passt, steht ausdrücklich unter „ausgelassen“ (`Plan.omitted`).

**Was nicht gut ist:**

| # | Befund | Folge | Abhilfe |
|---|---|---|---|
| **P1** | Die Notiz mit der überlieferten Form (`NOTE Original PLAC: …`) wird **direkt hinter** die ersetzte Zeile geschrieben. Hat die Zeile Unterzeilen (`3 MAP`/`4 LATI`/`4 LONG`, `3 FORM`, `3 FONE`, `3 ROMN` unter `PLAC`; in 7.0 `3 PHRASE`, `3 TIME` unter `DATE`), hängen diese danach an der Notiz. | **Probe mit Gramps:** „3 Fehler: Zeile 16 `3 MAP` ignoriert, `4 LATI`, `4 LONG` übersprungen“, die Koordinaten sind weg (`probe/falsch-und-richtig.ged`). Die Dateien des Nutzers haben solche Unterzeilen nicht (gezählt). Dateien aus Gramps, Legacy, FTM und alle 7.0-Dateien mit `PHRASE` haben sie. | Die Notiz hinter den **ganzen Block** der Unterzeilen setzen. Ein Test mit `3 MAP` und `3 PHRASE`. |
| **P2** | Eine Datei in GEDCOM 7 bleibt 7. | Ancestry, MyHeritage, RootsMagic, Ahnenblatt lesen 7.0 nicht (laut Suche); Gramps 5.1 meldet „GEDCOM Version nicht unterstützt“ (Probe). | Beim Schreiben das Zielprogramm wählen lassen und bei Bedarf in 5.5.1 umsetzen; das Modell kann beide Fassungen (`forms.rs`). |
| **P3** | Der Text der Notiz ist fest englisch („Original PLAC: …“) und nicht als FamilyDeck-Notiz zu erkennen. | Im Zielprogramm steht eine englische Notiz zwischen den Notizen des Nutzers. Beim Re-Import zählt FamilyDeck sie als Notiz des Nutzers. | Text in der Sprache des Projekts mit festem, erkennbarem Anfang; der Re-Import erkennt ihn wieder. In 5.5.1 gibt es keinen Standardplatz für eine „frühere Form“. |
| **P4** | Notizen werden nicht nach Länge umbrochen. | 5.5.1 erlaubt 255 Zeichen je Zeile; eine lange überlieferte Form braucht `CONC`. `@` im Wert ist in 5.5.1 zu verdoppeln. | Beim Schreiben umbrechen und maskieren. |
| **P5** | Ob ein berichtigtes Datum der Datumsgrammatik von GEDCOM folgt, hängt an der Eingabe im `FixDialog` *(im Code nicht geprüft)*. | Ein Datum in deutscher Schreibweise lesen die Ziele als Text. | Vor dem Schreiben mit dem eigenen Datumsleser (`date.rs`) prüfen; was nicht passt, kommt unter „ausgelassen“. |

**Gramps als Gegenprobe** (erfundene Testdateien aus `testdata/`, ohne FamilyDeck dazwischen): Die
Ancestry-Datei gibt 46 Meldungen (vor allem `_APID`, `_TREE`, `_CROP`), die RootsMagic-Datei 60 (vor allem
`_TMPLT`, Adressen), die 7.0-Datei wird nicht unterstützt. Das sind die Grenzen der Programme untereinander,
nicht Fehler der Kopie. Die Kopie darf aber **nicht mehr** Meldungen erzeugen als das Original.

**Vorschlag für die Prüfungen:** ein Rundreise-Test. Original und Kopie gehen durch die Gramps-Kommandozeile
(`gramps -y -i datei.ged -e aus.gramps`, läuft ohne Fenster). Die Kopie darf nicht mehr Meldungen erzeugen als
das Original, und die berichtigten Werte müssen in `aus.gramps` stehen. Für 7.0 dazu der Validator von
FamilySearch (gedcom7code auf GitHub) *(ungeprüft, ob er lokal läuft)*.

---

## 5. Abgleich: welcher Rückweg zu welchem Programm

| Ziel | Bester Rückweg heute | Was FamilyDeck dafür braucht |
|---|---|---|
| **Family Historian, Ancestris** | Kopie = neues Projekt (GEDCOM ist dort der Bestand); oder bei FH „Merge/Compare“ mit UID | P1 bis P5; Wahl von 5.5.1 oder 7.0 |
| **Gramps** | Kopie als neuer Stammbaum; Nachtragen später über Gramps Web | P1 bis P5; Rundreise-Test |
| **Ahnenblatt, Ages!, Heredis, MacFamilyTree** | Kopie neu einlesen, wenn nichts dranhängt; sonst Arbeitsliste | Warnung, was beim Neuaufsetzen verloren geht |
| **RootsMagic** (nur Zwischenstation zum Export aus Ancestry, kein Arbeitsprogramm des Nutzers) | **Arbeitsliste nach den Listen von RootsMagic** (eine Umbenennung in der Ortsliste berichtigt alle Ereignisse); später direkt in die `.rmtree` | Arbeitsliste gruppiert nach Ort, Quelle, Person; Erkundung der `.rmtree` |
| **Ancestry im Web** (Quelle der Daten des Nutzers, Stand 21.12.2026: nutzt nur die Web-Fassung) | Arbeitsliste (der Weg für diesen Nutzer): je Person im Baum von Hand ändern; es gibt dort keine Stammliste der Orte (*ungeprüft*, vor T118 an der Oberfläche klären), eine Ortsberichtigung ist also eine Änderung je Ereignis. Die Liste muss deshalb **nach Person** geordnet und mit den Ancestry-Angaben (Personennummer aus `_APID`, Name, Lebensdaten) versehen sein, damit man die Person im Baum schnell findet, und **nach Wert gruppiert**, damit gleiche Berichtigungen hintereinander stehen. Alternative Neuaufsetzen (GEDCOM als neuer Baum) kostet Hinweise, Dokumente, ThruLines und DNA-Verknüpfungen (Abschnitt 1); für Nutzer mit RootsMagic zusätzlich **über RootsMagic**: berichtigen dort, TreeShare schiebt die Änderungen hoch (je Person bestätigt) | wie RootsMagic; nie Neuaufsetzen empfehlen, ohne die Verluste zu nennen |
| **MyHeritage** | Arbeitsliste | — |
| **FamilySearch, Geni, WikiTree** | Arbeitsliste; je Person von Hand | — |

**Die Arbeitsliste (Weg 4) ist der einzige Rückweg, der überall geht.** In
`docs/konsolidierung.md` ist sie nur angerissen. Was die Recherche hinzufügt:

1. **Nach den Stammlisten der Programme ordnen, nicht nach Ereignissen.** RootsMagic, FTM, Legacy und Family
   Historian führen Orte und Quellen als eigene Listen. „Ort ‚Musterdrof‘ umbenennen in ‚Musterdorf, Kreis,
   Land‘ (betrifft 37 Ereignisse)“ ist dort ein Handgriff. Je Ereignis gelistet wären es 37.
2. **Personen ohne `_UID` eindeutig benennen:** Name, Lebensdaten, Eltern und die Kennung im Quellprogramm, wo
   es eine gibt (Ancestry-Personennummer aus `_APID`/Medien, RootsMagic `_UID`).
3. **Ein Hinweis je Zielprogramm**, wo man das ändert (z. B. „RootsMagic: Orte → Ort bearbeiten“).
4. **Abhaken beim Re-Import** ist schon vorgesehen (Abschnitt 6) und hier der Kern: Die Liste schrumpft mit
   jedem Export aus dem Quellprogramm.

---

## 6. Eigene Formate: Empfehlung

| Kandidat | Lesen | Schreiben (Rückweg) | Empfehlung |
|---|---|---|---|
| **RootsMagic `.rmtree`** (SQLite) | Alles, auch was im GEDCOM-Export fehlt: Medien mit Pfaden, TreeShare- und FamilySearch-Verknüpfungen, Ortsliste mit Koordinaten | Ortsnamen in der Ortstabelle (eine Zeile berichtigt alle Ereignisse), Datum in der Ereignistabelle, Namen | **Zurückstellen.** Nutzen nur für Ancestry-Nutzer, die RootsMagic ohnehin einsetzen; der Nutzer dieses Projekts gehört nicht dazu. Risiken: Das Schema ist nicht offiziell und ändert sich mit den Fassungen; die Sortierung `RMNOCASE` ist eigen (ohne sie geraten Indizes durcheinander, es gibt freie Nachbauten); Datumsangaben sind eigen kodiert; Änderungszeit (`UTCModDate`) mitsetzen, sonst sieht TreeShare die Änderung nicht. Nur in eine Kopie der Datei schreiben, RootsMagic muss geschlossen sein. |
| **Gramps-XML** | offen beschrieben (DTD/RNG) | Gramps importiert XML nur hinzufügend; Nachtragen besser über Gramps Web | später, für Linux-Nutzer |
| **FTM, Legacy, MacFamilyTree, Heredis, Ahnenblatt** | eigene, nicht offene Formate (Legacy: Access) | — | nein |
| **GEDCOM 7 + GEDZIP** schreiben | — | für FH, Ancestris, MacFamilyTree, GEN_DO! | ja, als **Wahl** neben 5.5.1; 5.5.1 bleibt die Vorgabe |

---

## 7. Vorschlag für die ROADMAP

1. **Fehler der Kopie beheben** (P1, P3, P4, P5): Notiz hinter die Unterzeilen setzen, Text der Notiz
   erkennbar und übersetzt, Zeilen umbrechen, Datum prüfen. Klein, sofort.
2. **Rundreise-Test** mit der Gramps-Kommandozeile in die Prüfungen (`docs/architektur.md#3-quellcode`).
3. **Zielprogramm wählen** beim Schreiben der Kopie: Fassung (5.5.1/7.0), Form der Notiz und ein ehrlicher
   Satz, was beim Neuaufsetzen dort verloren geht (Ancestry: Hinweise, Dokumente, DNA-Verknüpfungen;
   RootsMagic/FTM: Abgleich mit Ancestry und FamilySearch).
4. **Arbeitsliste ausbauen** wie in Abschnitt 5: nach Stammlisten, mit Hinweisen je Programm, als Seite zum
   Abhaken und als Tabelle, Abhaken beim Re-Import.
5. **RootsMagic-Datei lesen** (Erkundung): Schema der Fassungen 10 und 11 an einer Kopie, ohne zu schreiben.
6. **RootsMagic-Datei berichtigen** (neuer Weg 5), nur wenn die Erkundung trägt. Zuerst nur Ortsnamen.

## 8. Offene Entscheidungen

1. **In die Datei eines fremden Programms schreiben** (Schritt 6) geht über D2 und D31 hinaus: Bisher schreibt
   FamilyDeck nur in eigene Dateien oder, auf ausdrücklichen Wunsch, in die GEDCOM-Datei des Projekts. Soll das
   ein Ziel sein? Dann als D-Eintrag, mit denselben Sicherungen wie Weg 3 (Vorschau, Sicherung, Bestätigung).
2. **Schnittstellen in die Cloud:** Vorschlag, die Regel „Personendaten verlassen den Rechner nie“ zu halten,
   also kein Schreiben nach FamilySearch, Geni usw.
3. **Form der überlieferten Werte in der Kopie:** Notiz in der Sprache des Projekts mit erkennbarem Anfang
   (Vorschlag), oder in 7.0 eine eigene Erweiterung mit `SCHMA`?
4. **Welche Zielprogramme zuerst?** Vorschlag (nach Auskunft des Nutzers, dass er RootsMagic und Gramps nicht nutzt): Ancestry über die Arbeitsliste zuerst; RootsMagic nur als Datei, die der Nutzer aus Ancestry bekommt; dann Gramps
   und Family Historian.

---

## Quellen (über die Websuche, Stand Dezember 2026)

- Hersteller: rootsmagic.com (Hilfe zu TreeShare, Import, Merge, Ankündigung der neuen Ancestry-Schnittstelle),
  mackiev.com (FTM Merge Wizard), legacyfamilytree.com, family-historian.co.uk (Merge/Compare, UID, GEDCOM 7,
  GEDZIP), ahnenblatt.de, heredis.com, syniumsoftware.com, ancestris.org, gen-do.de, daubnet.com
- Plattformen: familysearch.org/developers (Solutions Program, Compatibility Review, Tree Write), geni.com/platform
  (OAuth, Profil-API, Sandbox), wikitree.com (API, GEDCOMpare), grampsweb.org und gramps-project.github.io (Web API),
  webtrees.net, github.com/Jefferson49 (webtrees-Module)
- Standard: gedcom.io und github.com/FamilySearch/GEDCOM (7.0.x, GEDZIP, `SCHMA`)
- Werkzeuge und Erfahrungen: sqlitetoolsforrootsmagic.com, tamurajones.net, dna-explained.com (Ancestry-Baum
  ersetzen), Gramps Discourse, Reddit r/Genealogy
- Eigene Probe: `probe/falsch-und-richtig.ged` → `probe/out.gramps` (Gramps 5.1.6)
