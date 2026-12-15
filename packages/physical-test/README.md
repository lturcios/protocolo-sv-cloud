# @psv/physical-test

Command for the physical print test (E04-T08, docs/12 §Protocolo de prueba física, gate G1). It
needs no database and no API: only `@psv/layout-engine` and `@psv/pdf-renderer`.

```bash
pnpm psv:physical-test --profile fixtures/sheet-profiles/protocolo-sv-default.json \
  --printer fixtures/printer-profiles/sin-ajuste.json --out out/prueba-fisica
```

It writes `1-hoja-de-calibracion.pdf` (no printer correction), `2-prueba-en-bond.pdf`,
`3-protocolo.pdf` (both with the printer correction) and `LEEME.txt` with the steps in Spanish.
The default instrument is `fixtures/physical-test/instrumento-prueba.json` (`--instrument` to
change it).

After measuring the crosses P1 and P2 of the calibration sheet, solve one side of the printer
profile (FR-PRN-03):

```bash
pnpm psv:physical-test --calibrate FRENTE --p1 0.4,-0.2 --p2 0.9,0.3 \
  --profile <sheet.json> --printer <printer.json> --out <new-printer.json>
```

Exit codes: 0 done, 1 bad file or failure, 2 bad options.
