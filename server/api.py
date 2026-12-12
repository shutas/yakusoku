import asyncio
from contextlib import asynccontextmanager
import re
from time import perf_counter
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError
from starlette.requests import ClientDisconnect

from .eligibility import local_eligibility
from .extraction import AnalysisError, Extractor
from .fixtures import SCENARIOS
from .graph import GraphIntegrityError, GraphUnavailable, Neo4jMatching
from .models import AnalyzeRequest
from .reducer import reduce_thread
from .settings import ROOT, Settings
from .solver import fallback_impact, inspect_exclusions, reopening_suggestion, solve

DIST = ROOT / "client" / "dist"
MAX_BODY = 1024 * 1024
MAX_ACTIVE = 12
PROGRESS_ID = re.compile(r"^[0-9a-f-]{36}$")


async def _analyze(app: FastAPI, data: AnalyzeRequest, token: str | None) -> dict:
    if token:
        app.state.progress[token] = "reading" if not data.cache_only else "matching"
    started = perf_counter()
    extracted = await app.state.extractor.extract_all(
        data.scenario.reservations, data.mode, bypass_cache=data.bypass_cache, cache_only=data.cache_only,
    )
    extraction_ms = round((perf_counter() - started) * 1000, 1)
    commitments = []
    questions = []
    for thread in sorted(data.scenario.reservations, key=lambda thread: thread.guest):
        states, issues = reduce_thread(thread, extracted[thread.guest].events)
        commitments.extend(states)
        questions.extend(issues)

    result = {
        "revision": data.revision,
        "status": "review",
        "sources": {
            "extraction": {name: item.source for name, item in extracted.items()},
            "matching": "skipped",
        },
        "events": {name: [event.model_dump() for event in item.events] for name, item in extracted.items()},
        "commitments": [
            {"guest": item.guest, "feature": item.feature, "state": item.state, "messages": list(item.messages)}
            for item in commitments
        ],
        "questions": [
            {"guest": item.guest, "feature": item.feature, "messages": list(item.messages),
             "text": item.text, "reason": item.reason}
            for item in questions
        ],
        "eligible": None, "checked": None, "valid": None, "plan": None, "changes": None,
        "guarantees_kept": None, "unmet": None, "conflict": None, "suggestion": None,
        "exclusions": [], "affected_guests": [], "matching_notice": None, "graph": None,
        "timings": {"extraction_ms": extraction_ms, "matching_ms": None},
    }
    if questions:
        return result

    if token:
        app.state.progress[token] = "matching"
    matching_started = perf_counter()
    eligible, support = local_eligibility(data.scenario, commitments)
    result["sources"]["matching"] = "local"
    graph = app.state.graph
    if graph.configured:
        try:
            graph_rooms, graph_support, snapshot = await graph.eligibility(data.scenario, commitments)
            if (graph_rooms, graph_support) != (eligible, support):
                raise GraphIntegrityError
            eligible = graph_rooms
            result["sources"]["matching"] = "neo4j"
            result["graph"] = snapshot
        except GraphUnavailable:
            result["matching_notice"] = "Neo4j unavailable"
        except GraphIntegrityError:
            raise AnalysisError(503, "graph_parity_failed",
                                "Neo4j eligibility could not be reconciled with the local check. No plan was shown.",
                                retry=True) from None

    decision = solve(data.scenario, commitments, eligible)
    result.update(decision, eligible=eligible)
    if decision["conflict"]:
        result["affected_guests"] = fallback_impact(data.scenario, commitments)
        result["exclusions"] = inspect_exclusions(data.scenario, commitments, decision["conflict"])
        result["suggestion"] = reopening_suggestion(data.scenario, commitments)
    result["timings"]["matching_ms"] = round((perf_counter() - matching_started) * 1000, 1)
    return result


async def _wait_for_disconnect(request: Request) -> None:
    while (await request.receive())["type"] != "http.disconnect":
        pass


def _reject(status: int, code: str, description: str, **options) -> JSONResponse:
    return JSONResponse({"code": code, "description": description, "retry": False, **options}, status_code=status)


def _allows_origin(origin: str | None) -> bool:
    if origin is None:
        return True
    try:
        parsed = urlsplit(origin)
        return parsed.scheme in ("http", "https") and parsed.hostname in ("localhost", "127.0.0.1", "::1")
    except ValueError:
        return False


def create_app(settings: Settings | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        current = settings or Settings.load()
        app.state.extractor = Extractor(current)
        app.state.graph = Neo4jMatching(current)
        app.state.progress = {}
        app.state.active_count = 0
        try:
            yield
        finally:
            await asyncio.gather(app.state.extractor.close(), app.state.graph.close())

    app = FastAPI(title="Yakusoku", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

    @app.middleware("http")
    async def browser_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        elif request.url.path == "/":
            response.headers["Content-Security-Policy"] = (
                "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; "
                "connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
            )
        return response

    @app.get("/api/health")
    async def health():
        return {"nebius": app.state.extractor.health(), "neo4j": await app.state.graph.check()}

    @app.get("/api/scenarios")
    async def scenarios():
        return [scenario.model_dump(by_alias=True) for scenario in SCENARIOS.values()]

    @app.get("/api/progress/{token}")
    async def progress(token: str):
        return {"stage": app.state.progress.get(token)}

    @app.post("/api/analyze")
    async def analyze(request: Request):
        if not _allows_origin(request.headers.get("origin")):
            return _reject(403, "origin_denied", "Open the front desk on the local demo address.")
        if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/json":
            return _reject(415, "json_required", "Send a JSON analysis request.")
        supplied = request.headers.get("x-analysis-token")
        token = supplied if supplied and PROGRESS_ID.fullmatch(supplied) else None
        if app.state.active_count >= MAX_ACTIVE or (token and token in app.state.progress):
            return _reject(503, "desk_busy", "The front desk is busy. Try again shortly.", retry=True)

        app.state.active_count += 1
        if token:
            app.state.progress[token] = "reading"
        tasks = []
        try:
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > MAX_BODY:
                    return _reject(413, "body_too_large", "The analysis request is too large.")
                body.extend(chunk)
            data = AnalyzeRequest.model_validate_json(body)
            work = asyncio.create_task(_analyze(app, data, token))
            disconnected = asyncio.create_task(_wait_for_disconnect(request))
            tasks = [work, disconnected]
            done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            if work in done:
                return work.result()
            return Response(status_code=499)
        except ValidationError as exc:
            fields = [
                {"path": ".".join(str(part) for part in issue["loc"]) or "body", "message": issue["msg"]}
                for issue in exc.errors(include_url=False, include_input=False, include_context=False)
            ]
            return _reject(422, "invalid_input", "Review the highlighted input and try again.", fields=fields)
        except AnalysisError as exc:
            return JSONResponse(exc.body, status_code=exc.status)
        except ClientDisconnect:
            return Response(status_code=499)
        finally:
            for task in tasks:
                if not task.done():
                    task.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)
            app.state.active_count -= 1
            if token:
                app.state.progress.pop(token, None)

    @app.get("/")
    async def index():
        if not (DIST / "index.html").is_file():
            return Response("Run make dev, or build the client with make build.", media_type="text/plain", status_code=503)
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})

    app.mount("/assets", StaticFiles(directory=DIST / "assets", check_dir=False), name="assets")
    return app


app = create_app()
