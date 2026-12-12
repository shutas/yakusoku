from pathlib import Path

from .models import Reservation, Scenario, validate_events

ROOT = Path(__file__).parent / "scenarios"
SCENARIOS = {p.stem: Scenario.model_validate_json(p.read_text(encoding="utf-8")) for p in sorted(ROOT.glob("*.json"))}


def thread_key(thread: Reservation) -> tuple[tuple[str, str], ...]:
    return tuple((message.speaker, message.text) for message in thread.messages)


# Human-labeled messages. Scenario IDs locate the source strings at startup.
# Runtime lookup uses the entire ordered thread, never a caller's scenario ID.
_SAMPLE_LABELS = (
    ("01", "Aya", "floor_3", ((1, "request"), (2, "guarantee"))),
    ("08", "Aya", "floor_3", ((1, "request"), (2, "conditional"))),
    ("01", "Ben", "bathtub", ((2, "guarantee"),)),
    ("05", "Ben", "bathtub", ((2, "guarantee"), (3, "release"), (4, "ack_release"))),
    ("01", "Chika", "bathtub", ((1, "request"), (2, "conditional"))),
    ("02", "Chika", "bathtub", ((1, "request"), (2, "guarantee"))),
    ("04", "Chika", "bathtub", ((1, "request"), (2, "conditional"))),
    ("06", "Chika", "bathtub", ((1, "request"), (2, "unclear"))),
)
REHEARSAL_EVENTS = {}
for case_id, guest, feature, labels in _SAMPLE_LABELS:
    thread = next(thread for thread in SCENARIOS[case_id].reservations if thread.guest == guest)
    payload = {"events": [{"message": i, "feature": feature, "kind": kind} for i, kind in labels]}
    REHEARSAL_EVENTS[thread_key(thread)] = validate_events(thread, payload)
    if feature == "floor_3":
        previous = thread.model_copy(update={"messages": [
            message.model_copy(update={"text": message.text.replace("3階", "9階")}) for message in thread.messages
        ]})
        legacy = {"events": [event | {"feature": "floor_9"} for event in payload["events"]]}
        REHEARSAL_EVENTS[thread_key(previous)] = validate_events(previous, legacy)
