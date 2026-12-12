"""Create local-only Neo4j credentials, start Compose, and verify the connection."""

import os
from pathlib import Path
import secrets
from shutil import which
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent


def main() -> None:
    engine = next((command for command in ("docker", "podman") if which(command)), None)
    if engine is None:
        raise SystemExit("Install a container engine with Docker Compose support, or configure Neo4j in .env.")
    file = ROOT / ".env.graph"
    if not file.exists():
        with os.fdopen(os.open(file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as handle:
            handle.write(f"NEO4J_URI=bolt://127.0.0.1:7687\nNEO4J_USER=neo4j\n"
                         f"NEO4J_PASSWORD={secrets.token_urlsafe(24)}\nNEO4J_DATABASE=neo4j\n")
    env = {name: value for name, value in os.environ.items()
           if not (name.startswith("NEO4J_") or name in ("YAKUSOKU_OFFLINE", "YAKUSOKU_DISABLE_GRAPH"))}
    subprocess.run([engine, "compose", "--project-name", "yakusoku", "--env-file", file.name,
                    "up", "-d", "--wait", "--wait-timeout", "80", "graph"],
                   cwd=ROOT, env=env, check=True)
    subprocess.run([sys.executable, "-m", "server.check_graph"], cwd=ROOT, check=True,
                   env=env | {"YAKUSOKU_ENV_FILE": file.name})
    print("Test the local graph with YAKUSOKU_ENV_FILE=.env.graph make test-graph.")
    print("To use it in the live desk, copy the NEO4J_ settings from .env.graph into .env alongside the Nebius settings.")


if __name__ == "__main__":
    main()
