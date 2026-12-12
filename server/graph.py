import asyncio
from urllib.parse import urlsplit
from uuid import uuid4

from neo4j import AsyncGraphDatabase
from neo4j.exceptions import AuthError, DriverError, Neo4jError, TransientError

from .eligibility import Eligibility, Support, room_features
from .models import Scenario
from .reducer import Commitment, FEATURE_LABELS
from .settings import Settings

GRAPH_DEADLINE = 5.0

_CREATE_FEATURES = """
UNWIND $features AS feature
CREATE (:YakusokuFeature {run_id: $run, code: feature})
"""

_CREATE_ROOMS = """
UNWIND $rooms AS row
CREATE (room:YakusokuRoom {
  run_id: $run, number: row.number, floor: row.floor, bathroom: row.bathroom, available: row.available
})
WITH room, row
UNWIND row.features AS feature
MATCH (offered:YakusokuFeature {run_id: $run, code: feature})
CREATE (room)-[:OFFERS]->(offered)
"""

_CREATE_GUESTS = """
UNWIND $guests AS row
MATCH (room:YakusokuRoom {run_id: $run, number: row.assigned})
CREATE (guest:YakusokuGuest {run_id: $run, name: row.guest})-[:TENTATIVELY_IN]->(room)
WITH guest, row
UNWIND row.messages AS message
CREATE (guest)-[:HAS_MESSAGE]->(:YakusokuMessage {run_id: $run, guest: row.guest, index: message})
"""

_CREATE_COMMITMENTS = """
UNWIND $commitments AS row
MATCH (guest:YakusokuGuest {run_id: $run, name: row.guest})
MATCH (feature:YakusokuFeature {run_id: $run, code: row.feature})
CREATE (guest)-[:HAS]->(commitment:YakusokuCommitment {run_id: $run, feature: row.feature, state: row.state})
CREATE (commitment)-[:REQUIRES_FEATURE]->(feature)
WITH commitment, row
UNWIND row.messages AS message_index
MATCH (message:YakusokuMessage {run_id: $run, guest: row.guest, index: message_index})
CREATE (commitment)-[:SUPPORTED_BY]->(message)
"""

_ELIGIBILITY = """
MATCH (guest:YakusokuGuest {run_id: $run})
CALL (guest) {
  MATCH (room:YakusokuRoom {run_id: $run, available: true})
  WHERE NOT EXISTS {
    MATCH (guest)-[:HAS]->(:YakusokuCommitment {run_id: $run, state: 'guaranteed'})
          -[:REQUIRES_FEATURE]->(feature:YakusokuFeature {run_id: $run})
    WHERE NOT EXISTS { MATCH (room)-[:OFFERS]->(feature) }
  }
  WITH room ORDER BY room.number
  RETURN collect(room.number) AS rooms
}
CALL (guest) {
  MATCH (guest)-[:HAS]->(promise:YakusokuCommitment {run_id: $run, state: 'guaranteed'})
        -[:SUPPORTED_BY]->(message:YakusokuMessage {run_id: $run, guest: guest.name})
  WITH promise.feature AS feature, message.index AS message_index ORDER BY message_index
  WITH feature, collect(message_index) AS messages
  RETURN collect({feature: feature, messages: messages}) AS support
}
RETURN guest.name AS guest, rooms, support
"""


# A single statement keeps graph matching to one query round trip after connecting.
_ANALYSIS_QUERY = f"""
CALL () {{
  {_CREATE_FEATURES}
  RETURN count(*) AS feature_count
}}
CALL () {{
  {_CREATE_ROOMS}
  RETURN count(*) AS room_count
}}
CALL () {{
  {_CREATE_GUESTS}
  RETURN count(*) AS guest_count
}}
CALL () {{
  {_CREATE_COMMITMENTS}
  RETURN count(*) AS commitment_count
}}
{_ELIGIBILITY}
"""

class GraphUnavailable(Exception):
    pass


class GraphIntegrityError(Exception):
    pass


def _read_rows(rows: list[dict], expected_guests: set[str]) -> tuple[Eligibility, Support]:
    eligible: Eligibility = {}
    evidence: Support = {}
    try:
        for row in rows:
            guest, rooms, support = row["guest"], row["rooms"], row["support"]
            if guest not in expected_guests or guest in eligible:
                raise ValueError("Unknown or duplicate graph guest.")
            if not isinstance(rooms, list) or any(not isinstance(room, str) for room in rooms):
                raise ValueError("Malformed graph room list.")
            if len(rooms) != len(set(rooms)) or not isinstance(support, list):
                raise ValueError("Malformed graph eligibility.")
            eligible[guest] = sorted(rooms)
            evidence[guest] = {}
            for entry in support:
                feature, messages = entry["feature"], entry["messages"]
                if feature not in FEATURE_LABELS or feature in evidence[guest]:
                    raise ValueError("Malformed graph feature.")
                if not isinstance(messages, list) or any(type(index) is not int for index in messages):
                    raise ValueError("Malformed graph evidence.")
                evidence[guest][feature] = messages
        if set(eligible) != expected_guests:
            raise ValueError("Missing graph guest.")
    except (KeyError, TypeError, ValueError):
        raise GraphIntegrityError from None
    return eligible, evidence


class Neo4jMatching:
    def __init__(self, settings: Settings):
        self.configured = bool(settings.graph_uri and settings.graph_user and settings.graph_password)
        self.driver = None
        self.database = settings.graph_database
        self.status = "not_configured"
        self.tested_successfully = False
        if self.configured:
            self.status = "unavailable"
            try:
                url = urlsplit(settings.graph_uri)
            except ValueError:
                return
            remote_tls = url.scheme in ("neo4j+s", "bolt+s")
            local = url.scheme in ("neo4j", "bolt") and url.hostname in ("localhost", "127.0.0.1", "::1")
            if (remote_tls or local) and url.hostname and not (url.username or url.password):
                try:
                    self.driver = AsyncGraphDatabase.driver(
                        settings.graph_uri, auth=(settings.graph_user, settings.graph_password),
                        connection_timeout=3.5, connection_acquisition_timeout=4.0,
                        max_connection_pool_size=5, max_transaction_retry_time=0,
                    )
                    self.status = "unchecked"
                except (ValueError, DriverError):
                    pass

    async def close(self) -> None:
        if self.driver:
            await self.driver.close()

    async def check(self) -> dict:
        if self.driver and self.status == "unchecked":
            try:
                async with asyncio.timeout(GRAPH_DEADLINE):
                    async with self.driver.session(database=self.database) as session:
                        result = await session.run("RETURN 1 AS ok")
                        await result.consume()
                self._connected()
            except (DriverError, Neo4jError, TimeoutError, OSError):
                self.status = "unavailable"
        return {"configured": self.configured, "status": self.status, "tested_successfully": self.tested_successfully}

    def _connected(self) -> None:
        self.status = "connected"
        self.tested_successfully = True

    async def eligibility(self, scenario: Scenario, commitments: list[Commitment]) -> tuple[Eligibility, Support]:
        if self.driver is None:
            raise GraphUnavailable
        try:
            async with asyncio.timeout(GRAPH_DEADLINE):
                rows = await self._run(scenario, commitments)
        except (DriverError, AuthError, TransientError, TimeoutError, OSError):
            self.status = "unavailable"
            raise GraphUnavailable from None
        except Neo4jError as exc:
            if (exc.code or "").rsplit(".", 1)[-1] in ("DatabaseNotFound", "Forbidden", "Unauthorized"):
                self.status = "unavailable"
                raise GraphUnavailable from None
            raise GraphIntegrityError from None
        result = _read_rows(rows, {thread.guest for thread in scenario.reservations})
        self._connected()
        return result

    async def _run(self, scenario: Scenario, commitments: list[Commitment]) -> list[dict]:
        assert self.driver is not None
        run = uuid4().hex
        rooms = [room.model_dump() | {"features": sorted(room_features(room))} for room in scenario.rooms]
        guests = [
            {"guest": thread.guest, "assigned": thread.assigned_room, "messages": list(range(1, len(thread.messages) + 1))}
            for thread in scenario.reservations
        ]
        evidence = [
            {"guest": item.guest, "feature": item.feature, "state": item.state, "messages": list(item.messages)}
            for item in commitments
        ]
        async with self.driver.session(database=self.database) as session:
            tx = await session.begin_transaction(timeout=GRAPH_DEADLINE)
            try:
                result = await tx.run(
                    _ANALYSIS_QUERY, run=run, rooms=rooms, guests=guests,
                    features=list(FEATURE_LABELS), commitments=evidence,
                )
                return await result.data()
            finally:
                await tx.rollback()
