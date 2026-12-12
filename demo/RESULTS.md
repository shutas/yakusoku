# Verification report

Verified on 12 December 2026 JST on macOS arm64 using Python 3.13, Node.js 22, and Playwright Chromium. Initial setup and build also passed from a clean checkout without credentials.

| Check | Observed result |
| --- | --- |
| `make test` | 47 Python checks and 7 Chromium checks passed. All eight fixtures matched their expected states, evidence, counts and assignments. |
| `make test-graph` against Neo4j Aura | All seven resolved cases matched local eligibility and supporting message indexes. The ambiguous case skipped matching. A repeated case agreed with its first run. Zero nodes remained across eight unique run IDs. One cold connection timed out on a repeat run. The full suite passed on retry. |
| `make graph` and `YAKUSOKU_ENV_FILE=.env.graph make test-graph` | Neo4j Community started under Docker Compose with the Podman engine. Connectivity, parity and rollback passed against the local instance. |
| `make build` | TypeScript and the production bundle passed. Rollup reported that it ignored React Server Component directives in the icon library. The built desk was exercised through the browser. |
| `make test-live` | **8/8 scenarios and 24/24 thread classifications and evidence checks passed** with Nebius Token Factory, using model `Qwen/Qwen3.8-27B` and prompt `hotel-events-v4`. Neo4j Aura handled all seven resolved cases. |

## Uncached Nebius evaluation

The first live run passed 7 of 8 scenarios. It classified the unspecified confirmation in case 06 as a preference and proposed a room. The revised adapter sends Japanese text directly and asks the model to resolve what the hotel confirmed before classifying the promise. It also distinguishes amenity inquiries from requests and keeps a guarantee tied to the hotel’s actual reply. Ten targeted live checks passed on cases 01, 05 and 06 and on Japanese and English paraphrases.

| Case | Decision | Rooms for Aya / Ben / Chika | Extraction | End to end |
| --- | --- | --- | ---: | ---: |
| 01 | Recovery | 902 / 301 / 302 | 1,540 ms | 3,179 ms |
| 02 | Blocked | — | 770 ms | 1,060 ms |
| 03 | Original assignments kept | 901 / 902 / 301 | 775 ms | 1,032 ms |
| 04 | Negated guarantee handled as a preference | 902 / 301 / 302 | 777 ms | 1,048 ms |
| 05 | Released guarantee | 902 / 302 / 301 | 790 ms | 1,050 ms |
| 06 | Clarification required | — | 767 ms | 767 ms |
| 07 | Fewer moves | 902 / 302 / 301 | 787 ms | 978 ms |
| 08 | Floor preference | 302 / 902 / 301 | 564 ms | 870 ms |

Case 06 asked “Did the hotel confirm the bathtub or breakfast?” and skipped room matching. Timings are for one uncached run on the demo laptop. Extraction took 0.56–1.54 seconds per scenario.

The live browser check used **Run uncached** in cases 06 and 01. It verified the original Japanese reply in the review drawer, an empty plan for case 06, and the expected Neo4j-backed plan for case 01.

## Submission interface

Chromium loaded the bundled Inter font and verified the English and Japanese chat layouts. The live browser run recovered one plan, blocked it after Chika’s guarantee, and restored the original assignments after reopening 901. The opening graph rendered **18 nodes and 24 relationships** from Neo4j, and the reopened graph showed 901 available. The uncached submission run passed all eight scenarios and all 24 thread checks. Neo4j Aura handled all seven room-matching decisions.

## Timed live judging rehearsal

The complete flow took **2:23.8** at 1366 × 768 using synthesized narration at a 140-word-per-minute setting and an eight-second simulated judge pause. Both message analyses made fresh Nebius Token Factory calls. Neo4j Aura matched rooms in all three decisions.

| Live decision | Click to verdict | Observed result |
| --- | ---: | --- |
| Recover from the outage | 2.36 s | One of six assignments works. Two guarantees kept, three room moves, and Chika’s tub preference unmet. |
| Edit Chika’s reply to guarantee the tub | 2.23 s | Zero of six assignments work. Three guests need two qualifying rooms. |
| Reopen 901 | 1.11 s | Two of 24 assignments work. Three guarantees kept and zero moves. Matching reused the message evidence from the edited reply. |

The pilot found that **Run uncached** was partly below the fold. It is now next to **Find a plan** and also available inside the evidence drawer. Both controls passed the projector and narrow layout checks. [Updated run of show](DEMO.md)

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
- **Untrusted messages and graph isolation** · Mitigated with strict event and speaker validation, plain-text rendering, static parameterized Cypher, per-run graph identifiers, and a rolled-back transaction. The uncached evaluation covers synthetic scenarios and targeted variants. Guided by input validation, client-side web security, and data storage.
