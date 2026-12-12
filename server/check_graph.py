import asyncio

from .graph import Neo4jMatching
from .settings import Settings


async def main() -> None:
    matching = Neo4jMatching(Settings.load())
    try:
        status = await matching.check()
        if status["status"] != "connected":
            raise SystemExit(f"Neo4j connectivity check: {status['status']}. Check the development database settings.")
        print("Neo4j connectivity check passed.")
    finally:
        await matching.close()


if __name__ == "__main__":
    asyncio.run(main())
