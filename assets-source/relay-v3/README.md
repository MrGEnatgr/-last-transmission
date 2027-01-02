# Preserved Relay V3 source

- `Relay04-V3-Source.zip` is the unmodified supplied V3 source archive.
- SHA-256: `18480c7f9581cd8f2b71d9faff1cf208167dd9a75e5465e0222b0ae9f37a86c5`
- `Tripo.json` is the supplied basename-to-model-ID provenance map.
- Runtime derivatives are loaded from `client/public/assets/relay-v3/`; this directory is not served to the browser.
- `originals/` contains the supplied raw Fixture and Internals GLBs plus `jobs.json`; `tools/` contains the supplied conversion tools.
- `SHA256SUMS` verifies the raw and optimized files.
- No new Tripo generation was performed. The two supplied production prompts and model/task IDs are preserved in `originals/jobs.json`.
