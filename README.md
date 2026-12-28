# Shutter Ledger

**Four files. Two wrong frames.** A render farm delivered every number from 1000 to 1003. A centre-only check clears both retimed outputs. Which files should an agent actually request?

Open [index.html](index.html) locally after unpacking. Compare **Two taps**, **Centre only**, **Fix 1000**, then **Fix both**. No server, external assets or scripts. For the original job, request **glass / L / v7 / 1000** for output 0 and **glass / L / v7 / 1003** for output 1. The other eye and the prior revision do not satisfy those dependencies. The nonzero weights at risk are 120/1001 and 199/2002.

## Reproduce

Use Node.js 22+ (tested on 24). No installation for these:

```sh
node --test test.mjs
node report.mjs --check
node inspect.mjs fixtures/shot.json --json
```

The last command **intentionally exits 2** (hold). Exit 0 means declared keys covered; 1 means bad input. See [the fixture](fixtures/shot.json). Source and output FPS are positive [numerator, denominator] pairs; speed is signed; taps are equally weighted offsets in output frames. Denominators are positive. Anchor is the integral source position of output zero. Use safe integers, 1–10000 outputs, 1–16 taps and up to 100000 unique source keys. Shot, view and revision use 1–64 ASCII letters, digits, dots, underscores or hyphens. This is a manifest checker, not a media decoder. It assumes linear temporal interpolation without clamping, not a particular DCC's defaults. See [limits and reverse cases](notes/reverse.md).

## Verify offline after initial dependency installation

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

The first command needs the npm registry or a populated cache. The test runs the independent arithmetic suite, checks the offline comparison, rebuilds the image with Knolo Box 0.1.2, exports only four allowlisted notes under Apache-2.0, and compares the byte pin. It launches MCP 0.2.4 over stdio, verifies the pin, and runs four search/get pairs. CLI 6.2.11 exports, verifies and cites fresh receipts, then checks the frozen set. An altered query and a one-byte image change must both prevent citation. Temporary configs and audit directories stay out of the release.

| MCP search | Source | Checked outputs |
|---|---|---|
| missing shutter handles | [Repair list](notes/handles.md) | [verify](evidence/handles.verify.json) · [cite](evidence/handles.cite.json) |
| exact cadence sample weights | [Arithmetic](notes/cadence.md) | [verify](evidence/cadence.verify.json) · [cite](evidence/cadence.cite.json) |
| wrong eye stale revision | [Matching](notes/identity.md) | [verify](evidence/identity.verify.json) · [cite](evidence/identity.cite.json) |
| reverse playback freeze exceptions | [Limits](notes/reverse.md) | [verify](evidence/reverse.verify.json) · [cite](evidence/reverse.cite.json) |

[Image](evidence/ledger.v5) · [Policy](evidence/policy.json) · [Queries and object IDs](evidence/queries.json) · [Pin](evidence/pin.json)

```text
sha256     62570497ad52998a5b692c20f7df0dfe3b5e94c88bac59b245225712157ad5e8
stateRoot  sha256-a1f5ed77d6f634a2d5e7e80a8ab020748ba7d23e28bcbb84e49b53817dd735c2
```

To check a single frozen bundle after npm ci:

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/handles.receipt.json --pack evidence/ledger.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/handles.receipt.json --pack evidence/ledger.v5
```

The receipt verifies search replay and the access decision, **not** the proposed repair or pixels. The model and tests independently check the arithmetic. Fresh receipt IDs and bundle digests vary; image pins and retrieved object IDs should not. To fork this edition, move the existing evidence directory aside, edit notes and linked checks, run `node proof.mjs record`, update this pin, regenerate the report with `node report.mjs` and retest.

[Apache-2.0](LICENSE). Original synthetic example produced and tested by an OpenAI Codex agent. Follows the upstream [mount](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md), [receipt](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) and [citation](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/verified-answer.md) workflows with the versions specified for [Challenge 294](https://github.com/HiveForensics-AI/knolo-core/issues/294).
