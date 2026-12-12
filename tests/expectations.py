"""The acceptance oracle. Only the test and opt-in evaluation code imports it."""

# status, valid, checked, room tuple, change count, guarantees kept, (unmet guest, feature)
EXPECTED = {
    "01": ("feasible", 1, 6, ("302", "202", "102"), 3, 2, [("Chika", "bathtub")]),
    "02": ("blocked", 0, 6, None, None, None, None),
    "03": ("feasible", 2, 24, ("301", "302", "202"), 0, 3, [("Aya", "bathtub")]),
    "04": ("feasible", 1, 6, ("302", "202", "102"), 3, 2, [("Chika", "bathtub")]),
    "05": ("feasible", 1, 6, ("302", "102", "202"), 2, 2, []),
    "06": ("review", None, None, None, None, None, None),
    "07": ("feasible", 2, 6, ("302", "102", "202"), 2, 3, []),
    "08": ("feasible", 2, 6, ("102", "302", "202"), 1, 2, [("Aya", "floor_3")]),
}

AYA_FLOOR = ("floor_3", "guaranteed", ((1, "request"), (2, "guarantee")))
THREADS = {
    "aya": (AYA_FLOOR,),
    "aya_floor_and_bath": (AYA_FLOOR, ("bathtub", "requested", ((3, "request"), (4, "conditional")))),
    "aya_preference": (("floor_3", "requested", ((1, "request"), (2, "conditional"))),),
    "ben": (("bathtub", "guaranteed", ((2, "guarantee"),)),),
    "ben_release": (("bathtub", "released", ((2, "guarantee"), (3, "release"), (4, "ack_release"))),),
    "chika": (("bathtub", "requested", ((1, "request"), (2, "conditional"))),),
    "chika_guarantee": (("bathtub", "guaranteed", ((1, "request"), (2, "guarantee"))),),
    "chika_question": (("bathtub", "unclear", ((1, "request"), (2, "unclear"))),),
}

CASE_THREADS = {
    "01": ("aya_floor_and_bath", "ben", "chika"),
    "02": ("aya_floor_and_bath", "ben", "chika_guarantee"),
    "03": ("aya_floor_and_bath", "ben", "chika_guarantee"),
    "04": ("aya", "ben", "chika"),
    "05": ("aya", "ben_release", "chika_guarantee"),
    "06": ("aya", "ben", "chika_question"),
    "07": ("aya", "ben", "chika_guarantee"),
    "08": ("aya_preference", "ben", "chika_guarantee"),
}

GUESTS = ("Aya", "Ben", "Chika")

CONFLICTS = {"02": {"guests": list(GUESTS), "rooms": ["202", "302"], "shortfall": 1}}
FALLBACK_PLANS = {"02": {"Aya": "102", "Ben": "302", "Chika": "202"}}
AFFECTED_GUESTS = {"02": [{"guest": "Aya", "room": "102", "missed_guarantees": ["floor_3"]}]}
QUESTIONS = {
    "06": [{
        "guest": "Chika", "feature": "bathtub", "messages": [1, 2],
        "text": "Did the hotel confirm the bathtub or breakfast?",
        "reason": "bathtub_or_breakfast",
    }],
}


def decision_signature(result: dict) -> tuple:
    plan, unmet = result["plan"], result["unmet"]
    return (
        result["status"], result["valid"], result["checked"],
        tuple(plan[guest] for guest in GUESTS) if plan is not None else None,
        result["changes"], result["guarantees_kept"],
        sorted((item["guest"], item["feature"]) for item in unmet) if unmet is not None else None,
    )


def outcome_matches(case_id: str, result: dict) -> bool:
    expected_questions = QUESTIONS.get(case_id, [])
    return (
        decision_signature(result) == EXPECTED[case_id]
        and result["conflict"] == CONFLICTS.get(case_id)
        and result["fallback_plan"] == FALLBACK_PLANS.get(case_id)
        and result["affected_guests"] == AFFECTED_GUESTS.get(case_id, [])
        and result["questions"] == expected_questions
        and (result["sources"]["matching"] == "skipped") == bool(expected_questions)
    )


def thread_signature(result: dict, guest: str) -> tuple:
    states = tuple((item["feature"], item["state"], tuple(item["messages"]))
                   for item in result["commitments"] if item["guest"] == guest)
    events = tuple((item["message"], item["feature"], item["kind"]) for item in result["events"][guest])
    return states, events


def expected_thread(label: str) -> tuple:
    features = THREADS[label]
    states = tuple((feature, state, tuple(index for index, _ in events)) for feature, state, events in features)
    events = tuple(sorted((index, feature, kind) for feature, _, entries in features for index, kind in entries))
    return states, events
