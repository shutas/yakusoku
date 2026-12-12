"""Start the loopback API and desk together and stop both on Ctrl-C."""

import os
from pathlib import Path
import signal
import subprocess
import sys
from time import sleep

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    api_port = os.environ.get("YAKUSOKU_API_PORT", "8000")
    client_env = {
        name: value for name, value in os.environ.items() if not name.startswith(("NEBIUS_", "NEO4J_"))
    }
    servers = []
    print("Yakusoku front desk · http://127.0.0.1:5173", flush=True)
    try:
        servers.append(subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "server.api:app", "--host", "127.0.0.1",
             "--port", api_port, "--no-access-log"],
            cwd=ROOT, start_new_session=True,
        ))
        servers.append(subprocess.Popen(
            ["npm", "run", "dev"], cwd=ROOT / "client", env=client_env, start_new_session=True,
        ))
        while all(server.poll() is None for server in servers):
            sleep(0.2)
        return next((server.returncode for server in servers if server.returncode), 0)
    except KeyboardInterrupt:
        return 0
    finally:
        for server in servers:
            if server.poll() is None:
                os.killpg(server.pid, signal.SIGTERM)
        for server in servers:
            try:
                server.wait(timeout=4)
            except subprocess.TimeoutExpired:
                os.killpg(server.pid, signal.SIGKILL)
                server.wait()


if __name__ == "__main__":
    raise SystemExit(main())
