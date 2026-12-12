from dataclasses import dataclass, field
import os
from pathlib import Path

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent.parent
NEBIUS_URL = "https://api.tokenfactory.nebius.com/v1/"


@dataclass(frozen=True)
class Settings:
    nebius_url: str = NEBIUS_URL
    nebius_key: str = field(default="", repr=False)
    nebius_model: str = ""
    graph_uri: str = ""
    graph_user: str = "neo4j"
    graph_password: str = field(default="", repr=False)
    graph_database: str = "neo4j"

    @classmethod
    def load(cls) -> "Settings":
        if os.getenv("YAKUSOKU_OFFLINE") == "1":
            return cls()
        file = ROOT / os.getenv("YAKUSOKU_ENV_FILE", ".env")
        configured = dotenv_values(file, interpolate=False)

        def read(key: str, default: str = "") -> str:
            return os.environ.get(key, configured.get(key) or default)

        graph_disabled = os.getenv("YAKUSOKU_DISABLE_GRAPH") == "1"
        return cls(
            nebius_url=read("NEBIUS_BASE_URL", NEBIUS_URL),
            nebius_key=read("NEBIUS_API_KEY"),
            nebius_model=read("NEBIUS_MODEL"),
            graph_uri="" if graph_disabled else read("NEO4J_URI"),
            graph_user=read("NEO4J_USER", "neo4j"),
            graph_password=read("NEO4J_PASSWORD"),
            graph_database=read("NEO4J_DATABASE", "neo4j"),
        )
