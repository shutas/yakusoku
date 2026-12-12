from dataclasses import dataclass, field
import re
from typing import Literal

from .models import Event, Feature, Reservation, State

FEATURE_LABELS: dict[Feature, str] = {
    "floor_3": "the third floor", "floor_9": "the ninth floor", "bathtub": "the bathtub",
}


@dataclass(frozen=True)
class Commitment:
    guest: str
    feature: Feature
    state: State
    messages: tuple[int, ...]


@dataclass(frozen=True)
class Question:
    guest: str
    feature: Feature
    messages: tuple[int, ...]
    text: str
    reason: str


@dataclass
class FeatureHistory:
    level: Literal["none", "requested", "guaranteed", "released"] = "none"
    review: Literal["ambiguity", "contradiction", "pending_release", "unilateral_release"] | None = None
    release_offered: bool = False
    messages: list[int] = field(default_factory=list)

    def apply(self, event: Event) -> None:
        self.messages.append(event.message)
        match event.kind:
            case "request":
                if self.level in ("none", "released"):
                    self.level = "requested"
                    if self.review != "pending_release":
                        self.release_offered = False
            case "conditional":
                if self.level == "guaranteed":
                    self.review = "pending_release" if self.release_offered else "contradiction"
                elif self.level == "requested" and not self.release_offered:
                    self.review = None
            case "guarantee":
                self.level = "guaranteed"
                self.review = None
                self.release_offered = False
            case "release":
                self.release_offered = True
                if self.level == "guaranteed" or self.review:
                    self.review = "pending_release"
                else:
                    self.level = "released"
            case "ack_release":
                if self.release_offered:
                    self.level = "released"
                    self.review = None
                    self.release_offered = False
                else:
                    self.review = "unilateral_release"
            case "unclear":
                if self.review != "pending_release":
                    self.review = "ambiguity"


def _clarify(thread: Reservation, feature: Feature, history: FeatureHistory) -> tuple[str, str]:
    label = FEATURE_LABELS[feature]
    match history.review:
        case "pending_release":
            return "pending_release", f"Did the hotel acknowledge that {thread.guest} no longer needs {label}?"
        case "unilateral_release":
            return "unilateral_release", f"Did {thread.guest} agree to release the promise of {label}?"
        case "contradiction":
            return "contradiction", f"Is the hotel still guaranteeing {label}?"
        case _:
            cited = " ".join(thread.messages[index - 1].text for index in history.messages)
            if feature == "bathtub" and re.search(r"朝食|\bbreakfast\b", cited, re.I):
                return "bathtub_or_breakfast", "Did the hotel confirm the bathtub or breakfast?"
            return "ambiguity", f"Did the hotel guarantee {label}, or was it only a preference?"


def reduce_thread(thread: Reservation, events: tuple[Event, ...]) -> tuple[list[Commitment], list[Question]]:
    histories = {feature: FeatureHistory() for feature in FEATURE_LABELS}
    for event in events:
        histories[event.feature].apply(event)

    commitments, questions = [], []
    for feature, history in histories.items():
        messages = tuple(history.messages)
        if history.review:
            reason, text = _clarify(thread, feature, history)
            questions.append(Question(thread.guest, feature, messages, text, reason))
            commitments.append(Commitment(thread.guest, feature, "unclear", messages))
        elif history.level != "none":
            commitments.append(Commitment(thread.guest, feature, history.level, messages))
    return commitments, questions
