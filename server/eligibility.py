from .models import FLOOR_FEATURES, Feature, Room, Scenario
from .reducer import Commitment

Eligibility = dict[str, list[str]]
Support = dict[str, dict[str, list[int]]]


def room_features(room: Room) -> set[Feature]:
    offered: set[Feature] = set()
    if room.floor in FLOOR_FEATURES:
        offered.add(FLOOR_FEATURES[room.floor])
    if room.bathroom == "bathtub":
        offered.add("bathtub")
    return offered


def local_eligibility(scenario: Scenario, commitments: list[Commitment]) -> tuple[Eligibility, Support]:
    required: dict[str, set[Feature]] = {guest.guest: set() for guest in scenario.reservations}
    evidence: Support = {guest: {} for guest in required}
    for item in commitments:
        if item.state == "guaranteed":
            required[item.guest].add(item.feature)
            evidence[item.guest][item.feature] = list(item.messages)
    available = {room.number: room_features(room) for room in scenario.rooms if room.assignable}
    eligible = {
        guest: sorted(number for number, features in available.items() if needs <= features)
        for guest, needs in required.items()
    }
    return eligible, evidence
