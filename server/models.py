from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator

Feature = Literal["floor_3", "floor_9", "bathtub"]
FLOOR_FEATURES: dict[int, Feature] = {3: "floor_3", 9: "floor_9"}
Bath = Literal["bathtub", "shower_only"]
Mode = Literal["live", "rehearsal"]
Kind = Literal["request", "conditional", "guarantee", "release", "ack_release", "unclear"]
State = Literal["requested", "guaranteed", "released", "unclear"]
RoomNumber = Annotated[str, Field(min_length=1, max_length=24)]


class StrictModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class Room(StrictModel):
    number: RoomNumber
    floor: Annotated[int, Field(ge=-(2**31), le=2**31 - 1)]
    bathroom: Bath
    available: bool
    occupied: bool = False

    @property
    def assignable(self) -> bool:
        return self.available and not self.occupied


class Message(StrictModel):
    speaker: Annotated[str, Field(alias="from", min_length=1, max_length=80)]
    text: Annotated[str, Field(min_length=1, max_length=2000)]


class Reservation(StrictModel):
    guest: Annotated[str, Field(min_length=1, max_length=80)]
    assigned_room: RoomNumber
    messages: Annotated[list[Message], Field(min_length=1, max_length=12)]

    @field_validator("guest")
    @classmethod
    def validate_guest(cls, guest: str) -> str:
        if not guest.strip() or guest.casefold() == "hotel":
            raise ValueError("Enter a guest name distinct from the hotel speaker.")
        return guest

    @field_validator("messages")
    @classmethod
    def validate_speakers(cls, messages: list[Message], info: ValidationInfo) -> list[Message]:
        if "guest" in info.data and any(
            message.speaker not in (info.data["guest"], "hotel") for message in messages
        ):
            raise ValueError("Each message must come from this guest or the hotel.")
        return messages


class Scenario(StrictModel):
    case_id: Annotated[str, Field(min_length=1, max_length=80)]
    stay: Annotated[str, Field(min_length=1, max_length=500)]
    rooms: Annotated[list[Room], Field(min_length=4, max_length=6)]
    reservations: Annotated[list[Reservation], Field(min_length=3, max_length=3)]

    @field_validator("rooms")
    @classmethod
    def validate_rooms(cls, rooms: list[Room]) -> list[Room]:
        if len({room.number for room in rooms}) != len(rooms):
            raise ValueError("Room numbers must be unique.")
        return rooms

    @field_validator("reservations")
    @classmethod
    def validate_reservations(cls, guests: list[Reservation], info: ValidationInfo) -> list[Reservation]:
        if len({guest.guest for guest in guests}) != len(guests):
            raise ValueError("Guest names must be unique.")
        assigned = {guest.assigned_room for guest in guests}
        if len(assigned) != len(guests):
            raise ValueError("Each tentative booking must have a different room.")
        if "rooms" in info.data:
            rooms = {room.number: room for room in info.data["rooms"]}
            if not assigned <= rooms.keys():
                raise ValueError("Every tentative booking must use a listed room.")
            if any(rooms[number].occupied for number in assigned):
                raise ValueError("An occupied room cannot hold a tentative booking.")
        return guests


class AnalyzeRequest(StrictModel):
    revision: Annotated[int, Field(ge=0, le=2**53 - 1)]
    scenario: Scenario
    mode: Mode
    bypass_cache: bool = False
    cache_only: bool = False

    @field_validator("cache_only")
    @classmethod
    def validate_cache_flags(cls, cache_only: bool, info: ValidationInfo) -> bool:
        if cache_only and info.data.get("bypass_cache"):
            raise ValueError("Choose either cache-only or uncached analysis.")
        return cache_only


class Event(StrictModel):
    message: Annotated[int, Field(ge=1, le=12)]
    feature: Feature
    kind: Kind


class EventList(StrictModel):
    events: Annotated[list[Event], Field(max_length=36)]


def validate_events(thread: Reservation, payload: object) -> tuple[Event, ...]:
    events = EventList.model_validate(payload).events
    previous = 0
    seen = set()
    for event in events:
        reference = (event.message, event.feature)
        if event.message < previous or event.message > len(thread.messages) or reference in seen:
            raise ValueError("Events must have valid, ordered, unique message/feature references.")
        speaker = thread.messages[event.message - 1].speaker
        if event.kind != "unclear":
            hotel_kind = event.kind in ("guarantee", "conditional", "ack_release")
            if (speaker == "hotel") != hotel_kind:
                raise ValueError("Event kind does not match the message speaker.")
        seen.add(reference)
        previous = event.message
    return tuple(events)
