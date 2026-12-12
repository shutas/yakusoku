import pytest

from server.eligibility import local_eligibility
from server.fixtures import REHEARSAL_EVENTS, SCENARIOS, thread_key
from server.models import Reservation, validate_events
from server.reducer import Commitment, reduce_thread
from server.solver import fallback_assignment, reopening_suggestion, solve


def case_facts(case):
    return [
        item for thread in case.reservations
        for item in reduce_thread(thread, REHEARSAL_EVENTS[thread_key(thread)])[0]
    ]


def solve_locally(case, commitments):
    eligible, _ = local_eligibility(case, commitments)
    return solve(case, commitments, eligible)


def test_minimize_moves_before_missed_preferences():
    case = SCENARIOS["01"]
    commitments = [Commitment("Aya", "floor_3", "requested", (1,))]
    result = solve_locally(case, commitments)
    assert result["changes"] == 1
    assert result["plan"] == {"Aya": "102", "Ben": "302", "Chika": "202"}
    assert result["unmet"] == [{"guest": "Aya", "feature": "floor_3"}]
    assert result["valid"] == 6  # A two-change alternative could satisfy Aya's preference.


def test_preference_then_room_tuple_breaks_ties_without_waiving_guarantees():
    case = SCENARIOS["03"]
    promises = [Commitment("Aya", "bathtub", "guaranteed", (1,))]
    room_tuple_tie = solve_locally(case, promises)
    assert room_tuple_tie["changes"] == 2
    assert room_tuple_tie["plan"] == {"Aya": "202", "Ben": "302", "Chika": "102"}
    preferred = solve_locally(case, promises + [Commitment("Aya", "floor_3", "requested", (2,))])
    assert preferred["changes"] == 2
    assert preferred["plan"] == {"Aya": "302", "Ben": "102", "Chika": "202"}
    assert preferred["unmet"] == []


def test_zero_options_and_reopening_without_mutating_inventory():
    case = SCENARIOS["01"].model_copy(deep=True)
    case.rooms[1].available = False
    commitments = case_facts(case)
    result = solve_locally(case, commitments)
    assert result["checked"] == 0
    assert result["conflict"] == {"guests": ["Aya"], "rooms": [], "shortfall": 1}
    assert reopening_suggestion(case, commitments) == {"room": "301", "valid": 1, "changes": 2}
    assert not case.rooms[0].available and not case.rooms[1].available


def test_too_few_rooms_with_no_hard_constraints():
    case = SCENARIOS["01"].model_copy(deep=True)
    case.rooms[1].available = False
    result = solve_locally(case, [])
    assert result["checked"] == 0
    assert result["conflict"] == {"guests": ["Aya", "Ben", "Chika"], "rooms": ["102", "202"], "shortfall": 1}
    assignment, impact = fallback_assignment(case, [])
    assert assignment == {"Aya": "102", "Ben": None, "Chika": "202"}
    assert impact == [{"guest": "Ben", "room": None, "missed_guarantees": []}]


def test_fallback_keeps_more_guarantees_even_if_it_moves_more_guests():
    case = SCENARIOS["01"].model_copy(deep=True)
    room_202 = next(room for room in case.rooms if room.number == "202")
    room_202.bathroom = "shower_only"
    promises = [
        Commitment("Aya", "floor_3", "guaranteed", (2,)),
        Commitment("Aya", "bathtub", "guaranteed", (2,)),
        Commitment("Ben", "bathtub", "guaranteed", (2,)),
    ]
    assert solve_locally(case, promises)["status"] == "blocked"
    assignment, impact = fallback_assignment(case, promises)
    assert assignment == {"Aya": "302", "Ben": "102", "Chika": "202"}
    assert impact == [
        {"guest": "Ben", "room": "102", "missed_guarantees": ["bathtub"]},
    ]


def test_guest_requires_both_features():
    case = SCENARIOS["03"]
    promises = [Commitment("Aya", feature, "guaranteed", (1,)) for feature in ("floor_3", "bathtub")]
    eligible, _ = local_eligibility(case, promises)
    assert eligible["Aya"] == ["302"]
    assert solve_locally(case, promises)["plan"]["Aya"] == "302"


def test_occupied_rooms_cannot_resolve_the_shortfall_even_if_in_service():
    case = SCENARIOS["02"]
    promises = case_facts(case)
    occupied_bathtub = next(room for room in case.rooms if room.number == "201")
    assert occupied_bathtub.available and occupied_bathtub.occupied
    eligible, _ = local_eligibility(case, promises)
    assert "201" not in eligible["Ben"] and "201" not in eligible["Chika"]
    assert solve(case, promises, eligible)["status"] == "blocked"
    assert reopening_suggestion(case, promises)["room"] == "301"


def thread_and_events(messages, labels):
    thread = Reservation.model_validate({
        "guest": "Guest", "assigned_room": "202",
        "messages": [{"from": speaker, "text": text} for speaker, text in messages],
    })
    events = validate_events(thread, {"events": [
        {"feature": feature, "message": index, "kind": kind} for index, feature, kind in labels
    ]})
    return thread, events


def test_pending_release_keeps_earlier_evidence_and_blocks_the_solver():
    thread, events = thread_and_events([
        ("hotel", "We have set aside an en-suite with a tub for you, for certain."),
        ("Guest", "I no longer need the tub."),
        ("hotel", "Breakfast opens at seven."),
    ], [(1, "bathtub", "guarantee"), (2, "bathtub", "release")])
    commitments, questions = reduce_thread(thread, events)
    assert commitments == [Commitment("Guest", "bathtub", "unclear", (1, 2))]
    assert "acknowledge" in questions[0].text
    with pytest.raises(ValueError, match="Clarify"):
        solve(SCENARIOS["01"], commitments, {})


def test_new_guarantee_after_release_and_unrelated_message():
    thread, events = thread_and_events([
        ("hotel", "We guarantee a bathtub."),
        ("Guest", "I no longer need the tub."),
        ("hotel", "We removed the tub requirement."),
        ("Guest", "How late is breakfast?"),
        ("hotel", "We have now confirmed a room with a bathtub for you."),
    ], [(1, "bathtub", "guarantee"), (2, "bathtub", "release"), (3, "bathtub", "ack_release"), (5, "bathtub", "guarantee")])
    commitments, questions = reduce_thread(thread, events)
    assert not questions
    assert commitments == [Commitment("Guest", "bathtub", "guaranteed", (1, 2, 3, 5))]


@pytest.mark.parametrize("hotel_kind", ["conditional", "ack_release"])
def test_hotel_cannot_unilaterally_drop_promise(hotel_kind):
    thread, events = thread_and_events([
        ("hotel", "We guarantee a bathtub."),
        ("Guest", "A tub would be nice."),
        ("hotel", "We can no longer guarantee that."),
    ], [(1, "bathtub", "guarantee"), (2, "bathtub", "request"), (3, "bathtub", hotel_kind)])
    commitments, questions = reduce_thread(thread, events)
    assert commitments[0].state == "unclear" and commitments[0].messages == (1, 2, 3)
    assert questions


def test_guest_can_withdraw_a_preference_before_hotel_acknowledges():
    thread, events = thread_and_events([
        ("Guest", "A bathtub if possible."),
        ("Guest", "I no longer need the tub."),
    ], [(1, "bathtub", "request"), (2, "bathtub", "release")])
    assert reduce_thread(thread, events) == ([Commitment("Guest", "bathtub", "released", (1, 2))], [])


@pytest.mark.parametrize("invalid", [
    [{"message": 17, "feature": "bathtub", "kind": "guarantee"}],
    [{"message": 3, "feature": "bathtub", "kind": "guarantee"}],
    [{"message": 1, "feature": "bathtub", "kind": "guarantee"}],
    [{"message": 2, "feature": "spa", "kind": "guarantee"}],
    [{"message": 2, "feature": "bathtub", "kind": "promise"}],
    [{"message": 2, "feature": "bathtub", "kind": "guarantee", "quote": "made up"}],
    [{"message": 2, "feature": "bathtub", "kind": "guarantee"}, {"message": 2, "feature": "bathtub", "kind": "conditional"}],
    [{"message": 2, "feature": "bathtub", "kind": "guarantee"}, {"message": 1, "feature": "bathtub", "kind": "request"}],
])
def test_validator_rejects_invalid_provider_events(invalid):
    with pytest.raises(ValueError):
        validate_events(SCENARIOS["01"].reservations[1], {"events": invalid})


def test_multiple_features_are_allowed_in_the_same_message_and_empty_threads_are_valid():
    thread, events = thread_and_events(
        [("hotel", "We guarantee both the ninth floor and a bathtub.")],
        [(1, "floor_9", "guarantee"), (1, "bathtub", "guarantee")],
    )
    assert len(reduce_thread(thread, events)[0]) == 2
    assert reduce_thread(thread, validate_events(thread, {"events": []})) == ([], [])
