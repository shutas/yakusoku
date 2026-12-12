# Yakusoku 約束

**An empty room can still break a promise.** Yakusoku helps a hotel receptionist recover from a room outage before check-in. It links each promise to the original Japanese or English booking message and previews the fewest moves that keep every guarantee.

[Three-minute demo](demo/DEMO.md) · [Verification report](demo/RESULTS.md) · [Backup screenshots](demo/DEMO.md#backup-screens)

## Run locally

Install Python 3.11 or newer, [uv](https://docs.astral.sh/uv/getting-started/installation/), Node.js 20.19+ or 22.12+, and Make on macOS or Linux. The checkout selects Python 3.13 by default. Setup installs locked dependencies and Chromium for the browser checks. On Linux, run `cd client && npm exec -- playwright install-deps chromium` if Chromium reports missing system libraries.

```sh
make setup
make dev
```

Open the [front desk](http://127.0.0.1:5173). Start with scenario 01 and choose **Find a plan**. Inspect Chika’s message, select **Use guaranteed reply**, and run again. Turn room 301 back on to test the new guarantee against the same tentative assignments.

The menu bar switches the desk and booking chat between English and Japanese. The supplied threads include translations in both directions. Inside a chat, viewing the original switches the desk to the source language.

Make a production bundle with `make build`, then run `make serve` and open the [local production desk](http://127.0.0.1:8000). The API serves the built assets. Both launch modes bind to loopback. After installation, `YAKUSOKU_OFFLINE=1 make dev` forces rehearsal extraction and local room matching with no external connections.

### Sponsor setup

Copy `.env.example` to `.env` for sponsor configuration. Store credentials in that ignored server file or the server process environment.

- **Neo4j** uses `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`, and `NEO4J_DATABASE`. Use a dedicated development database and a TLS URI such as `neo4j+s://…` for Aura. Run `uv run --locked python -m server.check_graph` to check the selected database. For local Community Edition with Docker Compose installed for Docker or Podman, run `make graph`, then `YAKUSOKU_ENV_FILE=.env.graph make dev`. The local command creates its own ignored credentials. [Neo4j Python connection guide](https://neo4j.com/docs/python-manual/current/connect/)
- **Nebius Token Factory** uses `NEBIUS_API_KEY` and `NEBIUS_MODEL`. The example selects Qwen3.8-27B, the model used for the bilingual evaluation. You can select another JSON-capable model in your Token Factory project. The adapter uses the official HTTPS endpoint by default. With both variables set, the desk defaults to live extraction. **Run uncached** skips the message cache. [Token Factory quickstart](https://docs.tokenfactory.nebius.com/quickstart.md), [structured output guide](https://docs.tokenfactory.nebius.com/ai-models-inference/json.md), [model catalog](https://nebius.com/token-factory/models)

Extraction and matching have independent status indicators. A failed graph connection switches to the labeled local matcher. A graph parity error withholds the preview. If live extraction fails, the operator can retry or explicitly select rehearsal. Changing room availability only reads the cached interpretation. The cache expires after 20 minutes.

## How a decision is made

```mermaid
flowchart LR
    Desk["Desk: messages + room board"] --> Extraction["Nebius or exact sample labels"]
    Extraction --> Evidence["Validated events and original message indexes"]
    Evidence --> Check{"Any unresolved promise?"}
    Check -->|Yes| Review["Ask for clarification"]
    Check -->|No| Eligible["Neo4j eligibility checked against local rules"]
    Eligible --> Solver["Enumerate distinct assignments"]
    Solver --> Preview["Preview the allocation or explain the shortfall"]
```

The reducer distinguishes requests, conditions, guarantees, release requests, acknowledgements, and ambiguity. The solver ranks valid assignments by fewest changes, then fewest missed preferences, then room numbers in guest-name order. If none work, it shows the room shortfall and who needs an apology under a fallback. The fallback accommodates as many arrivals as possible and keeps the most guarantees. It breaks ties by fewer affected guests, fewer changes, and room order. A rehearsal result comes from human-labeled messages matched by exact thread content.

Neo4j relates guests, tentative rooms, requirements, room features, and evidence indexes for a single run. A Cypher query returns eligible rooms, supporting message indexes, and a snapshot of the run’s nodes and relationships. The server checks eligibility against local rules and rolls back the graph transaction after materializing the result. Choose **View graph** to explore the current room board and open a guest’s chat. A Neo4j-backed room check updates the graph with a recorded snapshot. Checks without a snapshot keep the labeled local graph available.

Live extraction sends one synthetic thread at a time, using guest and hotel speaker labels and numbered messages. Graph matching sends fictional guest names, room attributes, commitment states, and message indexes. The original correspondence remains on the desk during graph queries. The app keeps analysis in memory and starts from the scenario fixtures after reload.

Keio describes hotel staff reading free-text booking requests, including high-floor preferences, to prepare room assignments and check-in. [Keio hotel reservation case study](https://www.keio.co.jp/news/update/news_release/news_release2025/pdf/nr20260217_hotelreservation.pdf)

## Verification

| Command | Checks |
| --- | --- |
| `make test` | Deterministic Python and Chromium checks using rehearsal and test doubles. |
| `make test-graph` | Eligibility, evidence, feasible assignments and transaction rollback against the configured development database. |
| `make test-live` | Explicit, billable uncached Token Factory evaluation across eight scenarios. Prints model and prompt versions, thread labels, evidence checks and latency. |
| `make build` | TypeScript checks and local production bundle. |

## Scope

The demo covers one fictional property, one night, three arrivals, and six rooms across three floors. Rooms 101 and 201 have checked-in guests and stay out of the room pool. The scenario reasons about a third-floor room and a bathtub. Edits retain the original text. A message outside the supplied translations is available in its source language. An edited message requires live extraction unless it exactly matches a rehearsal sample. Plans are previews for fictional bookings.
