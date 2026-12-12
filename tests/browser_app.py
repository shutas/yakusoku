"""Local browser and API test server with canned extraction results."""

from server.api import create_app
from server.extraction import AnalysisError, Extraction, Extractor
from server.fixtures import REHEARSAL_EVENTS, thread_key
from server.models import Reservation
from server.settings import Settings


class FixtureExtractor(Extractor):
    def __init__(self, _settings: Settings):
        super().__init__(Settings())

    async def extract_all(self, threads: list[Reservation]) -> dict[str, Extraction]:
        extracted = {}
        for thread in threads:
            events = REHEARSAL_EVENTS.get(thread_key(thread))
            if events is None:
                raise AnalysisError(422, "unknown_sample", "The edited message has no fixture result.")
            extracted[thread.guest] = Extraction(events, "sample")
        return extracted


app = create_app(Settings(), extractor_factory=FixtureExtractor)
