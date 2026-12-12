from pathlib import Path

from .models import Reservation, Scenario, validate_events

ROOT = Path(__file__).parent / "scenarios"
SCENARIOS = {p.stem: Scenario.model_validate_json(p.read_text(encoding="utf-8")) for p in sorted(ROOT.glob("*.json"))}


def thread_key(thread: Reservation) -> tuple[tuple[str, str], ...]:
    return tuple((message.speaker, message.text) for message in thread.messages)


# Human-labeled messages. Scenario IDs locate the source strings at startup.
# Runtime lookup uses the entire ordered thread, never a caller's scenario ID.
_AYA_FLOOR = ((1, "floor_3", "request"), (2, "floor_3", "guarantee"))
_CHIKA_PREFERENCE = ((1, "bathtub", "request"), (2, "bathtub", "conditional"))
_SAMPLE_LABELS = (
    ("01", "Aya", _AYA_FLOOR + ((3, "bathtub", "request"), (4, "bathtub", "conditional"))),
    ("04", "Aya", _AYA_FLOOR),
    ("08", "Aya", ((1, "floor_3", "request"), (2, "floor_3", "conditional"))),
    ("01", "Ben", ((2, "bathtub", "guarantee"),)),
    ("05", "Ben", ((2, "bathtub", "guarantee"), (3, "bathtub", "release"), (4, "bathtub", "ack_release"))),
    ("01", "Chika", _CHIKA_PREFERENCE),
    ("02", "Chika", ((1, "bathtub", "request"), (2, "bathtub", "guarantee"))),
    ("04", "Chika", _CHIKA_PREFERENCE),
    ("06", "Chika", ((1, "bathtub", "request"), (2, "bathtub", "unclear"))),
)
REHEARSAL_EVENTS = {}
for case_id, guest, labels in _SAMPLE_LABELS:
    thread = next(thread for thread in SCENARIOS[case_id].reservations if thread.guest == guest)
    payload = {"events": [{"message": i, "feature": feature, "kind": kind} for i, feature, kind in labels]}
    REHEARSAL_EVENTS[thread_key(thread)] = validate_events(thread, payload)
    if any(feature == "floor_3" for _, feature, _ in labels):
        previous = thread.model_copy(update={"messages": [
            message.model_copy(update={"text": message.text.replace("3階", "9階")}) for message in thread.messages
        ]})
        legacy = {"events": [
            event | {"feature": "floor_9"} if event["feature"] == "floor_3" else event
            for event in payload["events"]
        ]}
        REHEARSAL_EVENTS[thread_key(previous)] = validate_events(previous, legacy)
