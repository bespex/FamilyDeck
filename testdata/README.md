# Test data

Only invented files. Real family data never go into the repository (AGENTS.md).

- `medien-beispiel/`: a RootsMagic-like export with media beside it. `FILE` in every form KinDeck has to
  understand: relative with `\` and `/`, another case than on disk, a Windows path to a file that lies in
  the folder, an empty `FILE` (as Ancestry writes it), a web address and a missing file. Open it with
  `./run.sh testdata/medien-beispiel`; KinDeck adds `.kindeck/` there (ignored by Git).
