import asyncio
from time import perf_counter
from uuid import uuid4

import pytest

from server import graph
from server.api import _analyze, create_app
from server.fixtures import SCENARIOS
from server.models import AnalyzeRequest
from server.settings import Settings
from tests.browser_app import FixtureExtractor
from tests.expectations import EXPECTED, decision_signature


@pytest.mark.graph
def test_live_neo4j_parity_evidence_reopen_and_rollback(monkeypatch):
    settings = Settings.load()
    if not settings.graph_uri or not settings.graph_password:
        pytest.fail("Configure a development Neo4j database in .env before running test-graph.")

    async def check():
        run_ids = []

        def track_run():
            run = uuid4()
            run_ids.append(run.hex)
            return run

        monkeypatch.setattr(graph, "uuid4", track_run)
        app = create_app(settings, extractor_factory=FixtureExtractor)
        async with app.router.lifespan_context(app):
            status = await app.state.graph.check()
            assert status["status"] == "connected", "Could not connect to the configured Neo4j database."
            for revision, case_id in enumerate([*EXPECTED, "01"], start=1):
                scenario = SCENARIOS[case_id]
                if revision > len(EXPECTED):
                    scenario = scenario.model_copy(deep=True)
                    for arrival in scenario.reservations[:2]:
                        arrival.assigned_room = None
                started = perf_counter()
                result = await _analyze(app, AnalyzeRequest(revision=revision, scenario=scenario), None)
                print(
                    f"Case {case_id} · {result['sources']['matching']} · {result['status']} · "
                    f"{(perf_counter() - started) * 1000:.0f} ms"
                )
                assert decision_signature(result) == EXPECTED[case_id]
                if case_id == "06":
                    assert result["sources"]["matching"] == "skipped"
                    assert result["graph"] is None
                    continue
                assert result["sources"]["matching"] == "neo4j", "The real provider must handle each resolved case."
                snapshot = result["graph"]
                nodes = {node["id"]: node for node in snapshot["nodes"]}
                assert len(nodes) == 11 + sum(len(guest.messages) for guest in scenario.reservations) + len(result["commitments"])
                assert all(node_id.isdigit() for node_id in nodes)
                assert {(node["room"], node["available"], node["occupied"]) for node in nodes.values() if node["kind"] == "room"} == {
                    (room.number, room.available, room.occupied) for room in scenario.rooms
                }
                assert not any({"101", "201"} & set(rooms) for rooms in result["eligible"].values())
                assert {
                    (nodes[edge["from"]]["guest"], nodes[edge["to"]]["room"])
                    for edge in snapshot["edges"] if edge["kind"] == "TENTATIVELY_IN"
                } == {(guest.guest, guest.assigned_room) for guest in scenario.reservations if guest.assigned_room is not None}
                assert {
                    (nodes[edge["from"]]["guest"], nodes[edge["from"]]["feature"], nodes[edge["to"]]["index"])
                    for edge in snapshot["edges"] if edge["kind"] == "SUPPORTED_BY"
                } == {(item["guest"], item["feature"], index)
                      for item in result["commitments"] for index in item["messages"]}
                if result["plan"]:
                    features = {room.number: room for room in scenario.rooms}
                    assert len(set(result["plan"].values())) == 3
                    assert all(features[room].available and not features[room].occupied for room in result["plan"].values())
                    for fact in result["commitments"]:
                        if fact["state"] == "guaranteed":
                            room = features[result["plan"][fact["guest"]]]
                            assert room.floor == 3 if fact["feature"] == "floor_3" else room.bathroom == "bathtub"

            assert len(set(run_ids)) == len(run_ids) == 8
            connector = app.state.graph
            async with connector.driver.session(database=connector.database) as session:
                result = await session.run("""
                    MATCH (n)
                    WHERE any(label IN labels(n) WHERE label STARTS WITH 'Yakusoku') AND n.run_id IN $runs
                    RETURN count(n) AS surviving_nodes
                """, runs=run_ids)
                assert (await result.single(strict=True))["surviving_nodes"] == 0
            print("Rollback verified for all eight run IDs.")
    asyncio.run(check())
