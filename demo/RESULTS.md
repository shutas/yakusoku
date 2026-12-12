# Verification report

Verified on 12 December 2026 JST on macOS arm64 using Python 3.13, Node.js 22, and Playwright Chromium. Initial setup and build also passed from a clean checkout without credentials.

| Check | Observed result |
| --- | --- |
| `make test` | 51 Python checks and 8 Chromium checks passed. The fixtures matched their expected decisions, evidence, counts, assignments and affected guests. |
| `make test-graph` against Neo4j Aura | All seven resolved cases matched local eligibility and evidence. The snapshots included all six rooms, and occupied rooms never appeared among eligible rooms. The ambiguous case skipped matching. Zero nodes remained across eight unique run IDs. |
| `make graph` and `YAKUSOKU_ENV_FILE=.env.graph make test-graph` | Neo4j Community started under Docker Compose with the Podman engine. Connectivity, parity and rollback passed against the local instance. |
| `make build` | TypeScript and the production bundle passed. Rollup reported that it ignored React Server Component directives in the icon library. The built desk was exercised through the browser. |
| `make test-live` | **8/8 scenarios and 24/24 thread classifications and evidence checks passed** with Nebius Token Factory, using model `Qwen/Qwen3.8-27B` and prompt `hotel-events-v5`. Neo4j Aura handled all seven resolved cases. |

## Uncached Nebius evaluation

An early live run classified the unspecified confirmation in case 06 as a preference. The adapter now asks the model to resolve what the hotel confirmed before classifying the promise. It also distinguishes amenity inquiries from requests and keeps a guarantee tied to the hotel’s actual reply.

| Case | Decision | Rooms for Aya / Ben / Chika | Extraction | End to end |
| --- | --- | --- | ---: | ---: |
| 01 | Recovery | 302 / 202 / 102 | 1,812 ms | 4,146 ms |
| 02 | Blocked | — | 760 ms | 1,041 ms |
| 03 | Original assignments kept | 301 / 302 / 202 | 770 ms | 1,200 ms |
| 04 | Negated guarantee handled as a preference | 302 / 202 / 102 | 746 ms | 1,055 ms |
| 05 | Released guarantee | 302 / 102 / 202 | 737 ms | 1,025 ms |
| 06 | Clarification required | — | 752 ms | 753 ms |
| 07 | Fewer moves | 302 / 102 / 202 | 758 ms | 962 ms |
| 08 | Floor preference | 102 / 302 / 202 | 774 ms | 1,011 ms |

Case 06 asked “Did the hotel confirm the bathtub or breakfast?” and skipped room matching. Extraction took 0.74–1.81 seconds per scenario in this run. An earlier attempt failed to reach the inference endpoint. The same key completed all 24 uncached thread evaluations in the successful run.

## Submission interface

Chromium loaded the bundled Inter font and verified the doorway-and-check logo in the header and browser tab. The menu switched the correspondence between English and Japanese, and editing an original message kept the interface in the selected language. **View graph** showed the six-room inventory before analysis and rendered **20 nodes and 25 relationships** from Neo4j after the live room check. A regression check also exercised an older API response without a graph. Both views showed 101 and 201 as occupied.

The gray occupied cards showed dark navy lettering with a contrast ratio of **6.74:1** for the **Occupied** label. After Chika’s guarantee, **Guests to apologize to** named Aya and identified her third-floor guarantee as unmet if offered room 102. Selecting Aya opened the hotel’s reply. The browser check covered the apology panel in both languages, including at 360 px.

## Timed live judging rehearsal

The initial spoken rehearsal took **2:23.8** at 1366 × 768 using narration at 140 words per minute and an eight-second judge pause. The updated six-room flow below was checked in the production browser at the same resolution. Both message analyses made fresh Nebius Token Factory calls. Neo4j Aura matched rooms in all three decisions.

| Live decision | Click to verdict | Observed result |
| --- | ---: | --- |
| Recover from the 301 outage | 2.48 s | One of six assignments works. Two guarantees kept, three room moves, and Chika’s tub preference unmet. |
| Edit Chika’s reply to guarantee the tub | 1.07 s | Zero of six assignments work. Under the fallback, Aya’s floor guarantee would be missed. |
| Reopen 301 | 0.22 s | Two of 24 assignments work. All three guarantees are kept with zero moves, and the apology panel clears. Matching reused the message evidence. |

The pilot found that **Run uncached** was partly below the fold. It is now next to **Find a plan** and also available inside the evidence drawer. Both controls passed the projector and narrow layout checks. [Updated run of show](DEMO.md)

## Browser acceptance

The same case 01 moved from one valid plan to zero, then recovered to two with the original assignments intact. The app preserved the Japanese text, separated its English gloss, kept unmet preferences visible, and explained both competition and ambiguity. Browser automation covered keyboard controls, reset during a delayed response, free edits, room availability, and explicit recovery from an inference error. The 1366 × 768 desktop and 360 px narrow layouts passed. The offline workflow blocked non-loopback browser requests and ran with both external adapters disabled.

| Mode | Automated A → B → C | Room-only update |
| --- | ---: | ---: |
| Rehearsal + local predicate, six-room demo | 719 ms | 68 ms |
| Rehearsal + Neo4j Aura, original demo | 2,604 ms | 321 ms |
| Rehearsal + Neo4j Community, original demo | 777 ms | 120 ms |

These are individual browser runs on the demo laptop. Room-only timing runs from the reopen action to the new verdict and includes UI and API work. The A → B → C measurement covers the browser actions. The spoken presentation uses the [three-minute run of show](DEMO.md).

The [backup screenshots](DEMO.md#backup-screens) show the six-room demo with Nebius Token Factory extraction and Neo4j Aura matching.

## Security report

- **Dependency advisories** · High and low severity findings were remediated in the client lockfile. Updated Vite and its transitive build dependencies. The final npm audit reported zero vulnerabilities, and PyPI release records reported no published advisories for 31 locked Python packages at verification time. Guided by supply-chain security.
- **Credential exposure** · Prevented by ignored local environment files, loopback listeners, server-only adapter configuration and filtered client process variables. Live access still depends on the operator’s project credentials. Guided by hardcoded credentials and data protection.
- **Untrusted messages and graph isolation** · Mitigated with strict event and speaker validation, plain-text rendering, static parameterized Cypher, per-run graph identifiers, and a rolled-back transaction. The uncached evaluation covers synthetic scenarios and targeted variants. Guided by input validation, client-side web security, and data storage.
