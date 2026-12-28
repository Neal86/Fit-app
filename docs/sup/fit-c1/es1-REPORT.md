# es1 report

- Files changed: `src/i18n/es/ui-1.json` (created, 428 keys, same order as input).
- Gate: `node docs/sup/fit-c1/es-check.cjs docs/sup/fit-c1/keys-1.json src/i18n/es/ui-1.json`
- Gate last line: `PASS 428 keys`
- Unsure: `1W` rendered as `1S` (semana); `Deload` as `Descarga`; `Form cues` as `Indicaciones de técnica`; `check-in` as `control`/`registro` depending on context; `Admin` kept as `Admin`.
- Checked key order and byte-exact keys with a node comparison (428/428, order ok).
