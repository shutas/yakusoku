.PHONY: setup dev serve graph test test-graph test-live build

NPM_REGISTRY ?= https://registry.npmjs.org/

setup:
	uv sync --locked
	npm --prefix client ci --registry "$(NPM_REGISTRY)"
	cd client && npm exec -- playwright install chromium

dev:
	uv run --locked python scripts/dev.py

serve:
	uv run --locked uvicorn server.api:app --host 127.0.0.1 --port 8000 --no-access-log

graph:
	uv run --locked python scripts/local_graph.py

test:
	YAKUSOKU_OFFLINE=1 uv run --locked pytest -q -m 'not graph'
	npm --prefix client test

test-graph:
	uv run --locked pytest -q -m graph -s

test-live:
	uv run --locked python -m tests.live_eval

build:
	npm --prefix client run build
