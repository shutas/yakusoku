# Yakusoku 約束

**An empty room can still break a promise.** Yakusoku helps hotel staff check room assignments against the promises they made before check-in. It links each promise to the original Japanese or English booking message and recommends the fewest moves that keep every guarantee.

[One-minute demo](demo/DEMO.md) · [Verification report](demo/RESULTS.md) · [Backup screenshots](demo/DEMO.md#backup-screens)

## Run locally

Install Python 3.11 or newer, [uv](https://docs.astral.sh/uv/getting-started/installation/), Node.js 20.19+ or 22.12+, and Make on macOS or Linux. The checkout selects Python 3.13 by default. Setup installs locked dependencies and Chromium for the browser checks. On Linux, run `cd client && npm exec -- playwright install-deps chromium` if Chromium reports missing system libraries.

```sh
make setup
make dev
```

Open the [front desk](http://127.0.0.1:8023). The demo starts with room 301 out of service, a third-floor guarantee for Aya, and her bathtub preference. Choose **Check assignments**, open Chika’s message, select **Use guaranteed reply**, and check again. Turn room 301 back on to recheck against the same starting assignments. **Reset demo** restores the opening room board and conversations.

On the room board, choose an arrival from the room’s dropdown to move that booking. Guest cards show when an arrival has no assigned room or their room is out of service. Use **Apply plan** for a valid plan or **Apply best available plan** when some guarantees cannot be kept. Any guest the plan cannot place is marked unassigned, and missed guarantees stay visible for follow-up. Board assignments are held in the active desk session.

Use the language menu in the top bar to switch the desk and booking chat between English and Japanese. The supplied threads include translations in both directions.

Both `make dev` and `make serve` use the same loopback address and port. For the built desk, run `make build` and then `make serve`. Stop the running desk before switching launch commands.

### Sponsor setup

Copy `.env.example` to `.env` for sponsor configuration. Store credentials in that ignored server file or the server process environment.

- **Neo4j** uses `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`, and `NEO4J_DATABASE`. Use a dedicated development database and a TLS URI such as `neo4j+s://…` for Aura. Run `uv run --locked python -m server.check_graph` to check the selected database. For local Community Edition, run `make graph` with Docker Compose, then use the `NEO4J_*` values from the ignored `.env.graph` alongside the Nebius settings in `.env`. [Neo4j Python connection guide](https://neo4j.com/docs/python-manual/current/connect/)
- **Nebius Token Factory** requires `NEBIUS_API_KEY` and `NEBIUS_MODEL`. The example selects Qwen3.8-27B, the model used for the bilingual evaluation. You can select another JSON-capable model in your Token Factory project. The adapter uses the official HTTPS endpoint by default. Each assignment check makes fresh Token Factory calls. [Token Factory quickstart](https://docs.tokenfactory.nebius.com/quickstart.md), [structured output guide](https://docs.tokenfactory.nebius.com/ai-models-inference/json.md), [model catalog](https://nebius.com/token-factory/models)

Extraction and matching have separate status indicators in the menu bar. A failed graph connection switches to the labeled local matcher. A graph parity error withholds the plan. If Nebius fails, the desk shows the error and the operator can retry the live check.

## How a decision is made

```mermaid
flowchart LR
    Desk["Desk: messages + room board"] --> Extraction["Live Nebius extraction"]
    Extraction --> Evidence["Validated events and original message indexes"]
    Evidence --> Check{"Any unresolved promise?"}
    Check -->|Yes| Review["Ask for clarification"]
    Check -->|No| Eligible["Neo4j eligibility checked against local rules"]
    Eligible --> Solver["Enumerate distinct assignments"]
    Solver --> Preview["Review and apply a valid plan or inspect the shortfall"]
```

The reducer distinguishes requests, conditions, guarantees, release requests, acknowledgements, and ambiguity. The solver ranks valid assignments by fewest changes, then fewest missed preferences, then room numbers in guest-name order. If no assignment keeps every guarantee, the desk shows the best available plan for every arrival and flags missed guarantees beside the guest’s name. The fallback accommodates as many arrivals as possible and keeps the most guarantees. It breaks ties by fewer affected guests, fewer changes, and room order.

Neo4j relates guests, tentative rooms, requirements, room features, and evidence indexes for a single run. A Cypher query returns eligible rooms, supporting message indexes, and a snapshot of the run’s nodes and relationships. The server checks eligibility against local rules and rolls back the graph transaction after materializing the result. Choose **View graph** to explore the current room board and open a guest’s chat. A Neo4j-backed room check updates the graph with a recorded snapshot. Checks without a snapshot keep the labeled local graph available.

Live extraction sends one synthetic thread at a time, using guest and hotel speaker labels and numbered messages. Graph matching sends fictional guest names, room attributes, commitment states, and message indexes. The original correspondence remains on the desk during graph queries. The app keeps analysis in memory and starts from the scenario fixtures after reload.

Keio describes hotel staff reading free-text booking requests, including high-floor preferences, to prepare room assignments and check-in. [Keio hotel reservation case study](https://www.keio.co.jp/news/update/news_release/news_release2025/pdf/nr20260217_hotelreservation.pdf)

## Verification

| Command | Checks |
| --- | --- |
| `make test` | Deterministic Python and Chromium checks using a test-only extraction adapter and provider mocks. |
| `make test-graph` | Eligibility, evidence, feasible assignments and transaction rollback against the configured development database. |
| `make test-live` | Explicit, billable uncached Token Factory evaluation across eight scenarios. Prints model and prompt versions, thread labels, evidence checks and latency. |
| `make build` | TypeScript checks and local production bundle. |

## Scope

The demo covers one fictional property, one night, three arrivals, and six rooms across three floors. Rooms 101 and 201 have checked-in guests and stay out of the room pool. The scenario reasons about a third-floor room and a bathtub. If an edit has no supplied translation, choose the message’s language in the menu bar to read it.
