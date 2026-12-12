from itertools import combinations, permutations

from .eligibility import Eligibility, local_eligibility, room_features
from .models import Feature, Scenario
from .reducer import Commitment


def first_conflict(eligible: Eligibility) -> dict:
    guests = sorted(eligible)
    for size in range(1, len(guests) + 1):
        for group in combinations(guests, size):
            rooms = sorted({room for guest in group for room in eligible[guest]})
            if len(rooms) < size:
                return {"guests": list(group), "rooms": rooms, "shortfall": size - len(rooms)}
    raise ValueError("An infeasible assignment must have a conflicting subset.")


def solve(scenario: Scenario, commitments: list[Commitment], eligible: Eligibility) -> dict:
    if any(item.state == "unclear" for item in commitments):
        raise ValueError("Clarify the evidence before attempting allocation.")

    original = {guest.guest: guest.assigned_room for guest in scenario.reservations}
    guests = sorted(original)
    available = {room.number: room_features(room) for room in scenario.rooms if room.assignable}
    guarantees = [item for item in commitments if item.state == "guaranteed"]
    requests = [item for item in commitments if item.state == "requested"]

    checked = valid = 0
    best_score = None
    best_plan = None
    best_unmet = None
    for choice in permutations(sorted(available), len(guests)):
        checked += 1
        plan = dict(zip(guests, choice, strict=True))
        if any(room not in eligible[guest] for guest, room in plan.items()):
            continue
        valid += 1
        changes = sum(room != original[guest] for guest, room in plan.items())
        unmet = [
            {"guest": item.guest, "feature": item.feature}
            for item in requests if item.feature not in available[plan[item.guest]]
        ]
        score = (changes, len(unmet), choice)
        if best_score is None or score < best_score:
            best_score, best_plan, best_unmet = score, plan, unmet

    if best_plan is not None:
        return {
            "status": "feasible", "checked": checked, "valid": valid, "plan": best_plan,
            "changes": best_score[0], "guarantees_kept": len(guarantees), "unmet": best_unmet, "conflict": None,
        }
    return {
        "status": "blocked", "checked": checked, "valid": 0, "plan": None, "changes": None,
        "guarantees_kept": None, "unmet": None, "conflict": first_conflict(eligible),
    }


def fallback_assignment(scenario: Scenario, commitments: list[Commitment]) -> tuple[dict[str, str | None], list[dict]]:
    original = {guest.guest: guest.assigned_room for guest in scenario.reservations}
    guests = sorted(original)
    available = {room.number: room_features(room) for room in scenario.rooms if room.assignable}
    guaranteed: dict[str, list[Feature]] = {guest: [] for guest in guests}
    for item in commitments:
        if item.state == "guaranteed":
            guaranteed[item.guest].append(item.feature)

    # Unassigned places let the fallback use every possible room during a capacity shortage.
    places: list[str | None] = sorted(available)
    places.extend([None] * max(0, len(guests) - len(places)))
    best_score = None
    best_assignment = {}
    best_impact = []
    for choice in permutations(places, len(guests)):
        impact = []
        changes = 0
        for guest, room in zip(guests, choice, strict=True):
            features = available[room] if room is not None else set()
            missed = [feature for feature in guaranteed[guest] if feature not in features]
            if missed or room is None:
                impact.append({"guest": guest, "room": room, "missed_guarantees": missed})
            changes += room != original[guest]
        score = (sum(len(item["missed_guarantees"]) for item in impact), len(impact), changes)
        if best_score is None or score < best_score:
            best_score, best_impact = score, impact
            best_assignment = dict(zip(guests, choice, strict=True))
    return best_assignment, best_impact


def inspect_exclusions(scenario: Scenario, commitments: list[Commitment], conflict: dict) -> list[dict]:
    exclusions = []
    for room in sorted(scenario.rooms, key=lambda room: room.number):
        features = room_features(room)
        misses = [
            {"guest": item.guest, "feature": item.feature} for item in commitments
            if item.state == "guaranteed" and item.guest in conflict["guests"] and item.feature not in features
        ]
        if not room.assignable or misses:
            exclusions.append({"room": room.number, "available": room.assignable, "misses": misses})
    return exclusions


def reopening_suggestion(scenario: Scenario, commitments: list[Commitment]) -> dict | None:
    # Try each individually. Never change the tentative assignments or the caller's room board.
    for room in sorted(scenario.rooms, key=lambda room: room.number):
        if not room.available and not room.occupied:
            inventory = [item.model_copy(update={"available": True}) if item.number == room.number else item
                         for item in scenario.rooms]
            candidate = scenario.model_copy(update={"rooms": inventory})
            eligible, _ = local_eligibility(candidate, commitments)
            result = solve(candidate, commitments, eligible)
            if result["status"] == "feasible":
                return {"room": room.number, "valid": result["valid"], "changes": result["changes"]}
    return None
