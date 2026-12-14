# Test data

Only invented files. Real family data never go into the repository (AGENTS.md).

- `medien-beispiel/`: a RootsMagic-like export with media beside it. `FILE` in every form FamilyDeck has to
  understand: relative with `\` and `/`, another case than on disk, a Windows path to a file that lies in
  the folder, an empty `FILE` (as Ancestry writes it), a web address and a missing file. Open it with
  `./run.sh testdata/medien-beispiel`; FamilyDeck adds `.familydeck/` there (ignored by Git).
- `problemdateien/`: what a strict reader refuses and FamilyDeck reads anyway (D6), checked by
  `crates/familydeck-core/tests/problem_files.rs`. `struktur.ged` has every deviation of the structure in
  one file (level jumps, a line without level, lower-case tag, tabs, a misplaced `CONC`, a doubled id, a
  pointer into nothing, records after `TRLR`). The others carry the same two people in ANSEL, in UTF-8
  that claims to be ANSEL, in Windows-1252, in UTF-16 with and without mark, with old Mac line ends,
  without header and end mark, and with a broken byte. `kein-gedcom.ged` and `leer.ged` are the only
  ones FamilyDeck turns away. The files are bytes, not text: do not let an editor or Git convert them.

## `dialekte/`

Je Hersteller eine erfundene Datei mit allen Eigenheiten, die `docs/gedcom.md` für ihn nennt.

| Datei | Zeigt |
|---|---|
| `ancestry.ged` | Ancestry-Export: eigene Ereignisse (`_EMPLOY`, `_DCAUSE`, `_MILT`, `_FUN`), `EVEN` mit `TYPE`, beide Formen von `_APID`, Tags (`_MTTAG`, `_MTCAT`), Weblink (`_WLNK`), Medium ohne Datei mit `_PRIM` und `_CROP`, `_FREL`/`_MREL`/`_SREL`, ein unbekanntes Tag |
| `rootsmagic.ged` | RootsMagic-Export (BOM, CRLF): `_UID`, `_AMTID`, Ereignis mit `_PRIM`, `_PROOF`, `_SDATE` und Ortsdetail (`ADDR`), `EVEN` mit `TYPE`, `_DNA`, zwei Adressen, `_WEBTAG` an Person und Beleg, eingebettete Medien mit `_TYPE`, `_DATE`, `_SCBK` (ein Wine-Pfad `Z:\…`, ein relativer), Quelle mit `_SUBQ`, `_BIBL`, `_TMPLT`, Datensätze `_EVDEF` und `_STMPLT`, ein unbekanntes Tag |

## `fassungen/`

Dieselbe erfundene Familie als GEDCOM 5.5.1 (`5.5.1.ged`, mit `@@`) und 7.0 (`7.0.ged`, mit `SNOTE`, `PHRASE`, `EXID`,
`@VOID@`, Medientypen). Beide müssen dasselbe Modell ergeben: `crates/familydeck-core/tests/versions.rs`.

## `orte/`

`orte.ged`: invented people whose place texts mix levels the way real exports do (docs/orte.md section 1):
the same invented place in several spellings, a landscape where another text has the land, a historical
state beside a country of today, empty parts, only a landscape, only a country, marker words ("Kreis",
"Kirchspiel", "Hof") and a part the directory does not know. The places are invented; countries, lands
and landscapes are real, since they are what the directory has to recognise. Checked by
`crates/familydeck-core/tests/places.rs`.
