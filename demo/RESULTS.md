# Verification report

Verified on 12 December 2026 JST on macOS arm64 using Python 3.13, Node.js 22, and Playwright Chromium. Initial setup and build also passed from a clean checkout without credentials.

| Check | Observed result |
| --- | --- |
| `make test` | 52 Python checks and 9 Chromium checks passed. The tests covered fresh extraction, unassigned arrivals, manual reassignment and one-click application of both valid and fallback plans. |
| `make test-graph` against Neo4j Aura | All seven resolved cases and a repeat with two unassigned guests matched local eligibility and evidence. The snapshots included all six rooms and each arrival. The ambiguous case skipped matching. Zero nodes remained across eight unique run IDs. |
| `make graph` and `YAKUSOKU_ENV_FILE=.env.graph make test-graph` | Neo4j Community started under Docker Compose with the Podman engine. Connectivity, parity and rollback passed against the local instance. |
| `make build` | TypeScript and the production bundle passed. Rollup reported that it ignored React Server Component directives in the icon library. The built desk was exercised through the browser. |
| `make test-live` | **8/8 scenarios and 24/24 thread classifications and evidence checks passed** with Nebius Token Factory, using model `Qwen/Qwen3.8-27B` and prompt `hotel-events-v5`. |

## Uncached Nebius evaluation

An early live run classified the unspecified confirmation in case 06 as a preference. The adapter now asks the model to resolve what the hotel confirmed before classifying the promise. It also distinguishes amenity inquiries from requests and keeps a guarantee tied to the hotel’s actual reply.

| Case | Decision | Rooms for Aya / Ben / Chika | Extraction | End to end |
| --- | --- | --- | ---: | ---: |
| 01 | Recovery | 302 / 202 / 102 | 1,599 ms | 6,600 ms |
| 02 | Best available plan with one guarantee missed | 102 / 302 / 202 | 1,306 ms | 2,131 ms |
| 03 | Original assignments kept | 301 / 302 / 202 | 570 ms | 839 ms |
| 04 | Negated guarantee handled as a preference | 302 / 202 / 102 | 748 ms | 1,048 ms |
| 05 | Released guarantee | 302 / 102 / 202 | 809 ms | 1,051 ms |
| 06 | Clarification required | — | 532 ms | 533 ms |
| 07 | Fewer moves | 302 / 102 / 202 | 530 ms | 728 ms |
| 08 | Floor preference | 102 / 302 / 202 | 717 ms | 973 ms |

In cases 01–03, Nebius linked Aya’s third-floor guarantee to messages 1–2 and her bathtub preference to messages 3–4. Extraction took 0.53–1.60 seconds per scenario. The first case used the labeled local matcher after the Neo4j connection timed out. Case 06 asked for clarification and skipped matching. Neo4j matched the other six cases and passed every resolved case in the separate graph test.

## Submission interface

Chromium loaded the bundled Inter font and verified the doorway-and-check logo in the header and browser tab. The desk opened directly to the outage and **Reset demo** restored the room board and original replies. The language menu switched the correspondence between English and Japanese. **View graph** showed the six-room inventory before analysis and rendered **23 nodes and 31 relationships** from Neo4j after the live room check. Both views showed 101 and 201 as occupied.

The gray occupied cards showed dark navy lettering with a contrast ratio of **6.74:1** for the **Occupied** label. After Chika’s guarantee, **Best available plan** listed Aya in 102, Ben in 302, and Chika in 202. Aya’s row flagged her unmet third-floor guarantee. Selecting Aya opened the hotel’s reply, and selecting an excluded room opened its eligibility details.

Applying that plan cleared room 301, moved Aya to 102, and listed her third-floor guarantee under **Follow-up needed**. With only one usable room, applying the fallback cleared two assignments and showed both guests as unassigned.

Valid plans listed only proposed room changes. Chika’s correspondence showed **Bathtub · Preference met** while she was assigned to room 202. The proposed move to 102 displayed an amber notice in the plan.

## Timed live judging rehearsal

The one-minute walkthrough took **55.0 seconds** from the opening line to the final line with Aya selected in the graph. The browser rehearsal used synthesized narration timing at 145 words per minute and a 1366 × 768 viewport. Each timed check made fresh Nebius Token Factory calls for all three threads and used Neo4j Aura for room matching.

| Live decision | Click to verdict | Observed result |
| --- | ---: | --- |
| Recover from the 301 outage | 0.83 s | One of six assignments works. Room 302 keeps Aya’s floor guarantee and meets her bathtub preference. |
| Edit Chika’s reply to guarantee the tub | 1.57 s | Zero of six assignments keep every guarantee. The best available plan names Aya and her unmet floor guarantee. |
| Reopen 301 | 1.54 s | Two of 24 assignments keep every guarantee. All three guests keep their original rooms. Aya’s bathtub preference is visible as unmet. |

Selecting Aya in the live graph highlighted both commitments and her four messages. After the rehearsal, **Reset demo** restored the outage and Chika’s original reply. [One-minute run of show](DEMO.md)

## Browser acceptance

The same demo moved from one valid plan to zero, then recovered to two with the original assignments intact. Aya’s bathtub preference remained visible after reopening. Browser automation covered keyboard controls, reset during a delayed response, free edits, room availability, and explicit recovery from an inference error. The 1366 × 768 desktop and 360 px narrow layouts passed. The offline workflow blocked non-loopback browser requests and ran with both external adapters disabled.

| Test setup | Automated A → B → C | Reopening check |
| --- | ---: | ---: |
| Fixture extraction + local matching | 878 ms | 76 ms |

These timings use the browser test adapter and include UI and API work. The spoken presentation uses the [one-minute run of show](DEMO.md).

The [backup screenshots](DEMO.md#backup-screens) show the six-room demo with Nebius Token Factory extraction and Neo4j Aura matching.

## Security report

- **Dependency advisories** · High and low severity findings were remediated in the client lockfile. Updated Vite and its transitive build dependencies. The final npm audit reported zero vulnerabilities, and PyPI release records reported no published advisories for 31 locked Python packages at verification time. Guided by supply-chain security.
- **Credential exposure** · Prevented by ignored local environment files, loopback listeners, server-only adapter configuration and filtered client process variables. Live access still depends on the operator’s project credentials. Guided by hardcoded credentials and data protection.
- **Untrusted messages and graph isolation** · Mitigated with strict event and speaker validation, plain-text rendering, static parameterized Cypher, per-run graph identifiers, and a rolled-back transaction. The uncached evaluation covers synthetic scenarios and targeted variants. Guided by input validation, client-side web security, and data storage.
