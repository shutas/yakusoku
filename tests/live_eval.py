"""Opt-in evaluation with actual uncached Token Factory calls."""

import asyncio
from time import perf_counter

from server.api import _analyze, create_app
from server.extraction import PROMPT_VERSION, AnalysisError
from server.fixtures import SCENARIOS
from server.models import AnalyzeRequest
from server.settings import Settings
from tests.expectations import CASE_THREADS, EXPECTED, GUESTS, expected_thread, outcome_matches, thread_signature


async def evaluate() -> int:
    settings = Settings.load()
    if not settings.nebius_key or not settings.nebius_model:
        print("Nebius evaluation skipped. Set NEBIUS_API_KEY and NEBIUS_MODEL in the server’s .env file.")
        return 2
    print(f"Nebius model {settings.nebius_model} · prompt {PROMPT_VERSION} · uncached")
    app = create_app(settings)
    case_passes = thread_passes = 0
    async with app.router.lifespan_context(app):
        for revision, (case_id, scenario) in enumerate(SCENARIOS.items(), start=1):
            started = perf_counter()
            try:
                request = AnalyzeRequest(revision=revision, scenario=scenario, mode="live", bypass_cache=True)
                result = await _analyze(app, request, None)
            except AnalysisError as exc:
                latency = round((perf_counter() - started) * 1000)
                print(f"Case {case_id} FAIL · {exc.body['code']} · {latency} ms · thread evidence unverified")
                continue

            decisions_match = outcome_matches(case_id, result)
            proved = 0
            for guest, expected in zip(GUESTS, CASE_THREADS[case_id], strict=True):
                thread = next(thread for thread in scenario.reservations if thread.guest == guest)
                actual_states, actual_events = thread_signature(result, guest)
                expected_states, expected_events = expected_thread(expected)
                classification = tuple((f, state) for f, state, _ in actual_states) == tuple(
                    (f, state) for f, state, _ in expected_states
                )
                originals = tuple(thread.messages[i - 1].text for _, _, indices in actual_states for i in indices)
                expected_originals = tuple(thread.messages[i - 1].text for _, _, indices in expected_states for i in indices)
                evidence = originals == expected_originals and actual_events == expected_events
                uncached = result["sources"]["extraction"][guest] == "live"
                proved += classification and evidence and uncached
                states = ", ".join(f"{feature}={state} [{','.join(map(str, ids))}]" for feature, state, ids in actual_states)
                print(f"  {guest} · {states or 'none'} · classification {'OK' if classification else 'FAIL'} · "
                      f"evidence {'OK' if evidence else 'FAIL'} · {'uncached' if uncached else 'unexpected cache'}")
                if actual_events != expected_events:
                    print(f"    Expected events {expected_events} · received {actual_events}")
            thread_passes += proved
            passed = decisions_match and proved == len(GUESTS)
            case_passes += passed
            latency = round((perf_counter() - started) * 1000)
            print(f"Case {case_id} {'PASS' if passed else 'FAIL'} · {result['status']} · "
                  f"rooms {result['plan']} · matching {result['sources']['matching']} · "
                  f"extraction {result['timings']['extraction_ms']} ms · total {latency} ms")
            for question in result["questions"]:
                print(f"  {question['guest']} · {question['text']}")
            if not decisions_match:
                print("  Decision or explanation differed from the acceptance fixture.")
    print(f"Nebius uncached results · {case_passes}/8 cases · {thread_passes}/24 thread evaluations")
    return 0 if case_passes == len(EXPECTED) else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(evaluate()))
