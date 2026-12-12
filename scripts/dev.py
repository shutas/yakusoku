"""Start the development desk with its API behind the same browser address."""

import argparse
from contextlib import suppress
import os
from pathlib import Path
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import sleep

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--app", default="server.api:app")
    options = parser.parse_args()

    stopping = False

    def stop(_signum, _frame):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    client_env = {
        name: value for name, value in os.environ.items() if not name.startswith(("NEBIUS_", "NEO4J_"))
    }
    servers = []
    # Use a short path for the Unix socket. The temporary directory is private to this run.
    with TemporaryDirectory(prefix="yakusoku-", dir="/tmp") as directory:
        api_socket = Path(directory) / "api.sock"
        client_env["YAKUSOKU_API_SOCKET"] = str(api_socket)
        try:
            api = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", options.app, "--uds", str(api_socket),
                 "--no-access-log", "--no-proxy-headers"],
                cwd=ROOT, start_new_session=True,
            )
            servers.append(api)
            while not stopping and api.poll() is None and not api_socket.is_socket():
                sleep(0.05)
            if stopping:
                return 0
            if api.returncode is not None:
                return api.returncode or 1

            servers.append(subprocess.Popen(
                ["npm", "run", "dev", "--", "--port", str(options.port)],
                cwd=ROOT / "client", env=client_env, start_new_session=True,
            ))
            while not stopping and all(server.poll() is None for server in servers):
                sleep(0.2)
            return 0 if stopping else next((server.returncode for server in servers if server.returncode), 0)
        finally:
            for server in servers:
                with suppress(ProcessLookupError):
                    os.killpg(server.pid, signal.SIGTERM)
            for server in servers:
                try:
                    server.wait(timeout=4)
                except subprocess.TimeoutExpired:
                    with suppress(ProcessLookupError):
                        os.killpg(server.pid, signal.SIGKILL)
                    server.wait()


if __name__ == "__main__":
    raise SystemExit(main())
