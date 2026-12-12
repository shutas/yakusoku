# Verification report

Verified on 12 December 2026 JST on macOS arm64 using Python 3.13, Node.js 22, and Playwright Chromium. Setup, build, and all 51 offline checks also passed from a clean copy of the commit with no credentials.

| Check | Observed result |
| --- | --- |
| `make test` | 46 Python checks and 5 Chromium scenarios passed. All eight fixtures matched their expected states, evidence, counts and assignments. |
| `make test-graph` against Neo4j Aura | All seven resolved cases matched local eligibility and supporting message indexes. The ambiguous case skipped matching. A repeated case agreed with its first run. Zero nodes remained across eight unique run IDs. One cold connection timed out on a repeat run. The full suite passed on retry. |
| `make graph` and `YAKUSOKU_ENV_FILE=.env.graph make test-graph` | Neo4j Community started under Docker Compose with the Podman engine. Connectivity, parity and rollback passed against the local instance. |
| `make build` | TypeScript and the production bundle passed. Rollup reported that it ignored React Server Component directives in the icon library. The built desk was exercised through the browser. |
| `make test-live` | **Pending live Nebius verification.** The evaluator skipped before sending requests because this checkout has no Token Factory API key. The adapter passed transport and failure tests with mocked completions. |

## Browser acceptance

The same case 01 moved from one valid plan to zero, then recovered to two with the original assignments intact. The app preserved the Japanese text, separated its English gloss, kept unmet preferences visible, and explained both competition and ambiguity. Browser automation covered keyboard controls, reset during a delayed response, free edits, room availability, and explicit recovery from an inference error. The 1366 × 768 desktop and 360 px narrow layouts passed. The offline workflow blocked non-loopback browser requests and ran with both external adapters disabled.

| Mode | Automated A → B → C | Room-only update |
| --- | ---: | ---: |
| Rehearsal + local predicate | 651 ms | 66 ms |
| Rehearsal + Neo4j Aura, production bundle | 2,604 ms | 321 ms |
| Rehearsal + Neo4j Community, local development desk | 777 ms | 120 ms |

These are individual browser runs on the demo laptop. Room-only timing runs from the reopen action to the new verdict and includes UI and API work. The A → B → C measurement covers the browser actions. The spoken presentation uses the [three-minute run of show](DEMO.md).

The [backup screenshots](DEMO.md#backup-screens) use rehearsal extraction and actual Neo4j Aura matching. The browser checks asserted both outcome and source status before capture.

## Security report

- **Dependency advisories** · High and low severity findings were remediated in the client lockfile. Updated Vite and its transitive build dependencies. The final npm audit reported zero vulnerabilities, and PyPI release records reported no published advisories for 31 locked Python packages at verification time. Guided by supply-chain security.
- **Credential exposure** · Prevented by ignored local environment files, loopback listeners, server-only adapter configuration and filtered client process variables. Live access still depends on the operator’s project credentials. Guided by hardcoded credentials and data protection.
- **Untrusted messages and graph isolation** · Mitigated with strict event and speaker validation, plain-text rendering, static parameterized Cypher, per-run graph identifiers, and a rolled-back transaction. Live semantic classification remains a separate evaluation. Guided by input validation, client-side web security, and data storage.
