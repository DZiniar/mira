"""Settings for the agent service.

The project keeps one `.env` at the `demo1/` root, shared with the Node API, so
the service reads it from there. A service-local `agent-service/.env` is loaded
second and wins, which makes standalone runs easy without touching the root
file.
"""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

SERVICE_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = SERVICE_DIR.parent

load_dotenv(PROJECT_DIR / ".env")
load_dotenv(SERVICE_DIR / ".env", override=True)


@dataclass(frozen=True)
class Settings:
    """OpenCode Go speaks the OpenAI Chat Completions protocol."""

    base_url: str
    api_key: str | None
    model: str
    org_id: str | None
    request_timeout: float
    service_token: str | None
    searxng_url: str
    searxng_auth: str | None
    http_timeout: float
    searxng_results: int
    fetch_max_chars: int
    project_dir: Path
    demo_db_dir: Path
    demo_sql_max_rows: int
    demo_sql_max_chars: int
    demo_sql_timeout: float


def _float_env(name: str, default: float) -> float:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


settings = Settings(
    base_url=os.getenv(
        "OPENCODE_BASE_URL", "https://opencode.ai/inference/go/openai/v1"
    ).rstrip("/"),
    # A personal API key or a service account key from the OpenCode Console.
    api_key=os.getenv("OPENCODE_API_KEY") or None,
    model=os.getenv("AGENT_MODEL", "hy4-flash-free"),
    org_id=os.getenv("OPENCODE_ORG_ID") or None,
    request_timeout=_float_env("AGENT_REQUEST_TIMEOUT", 120.0),
    # Shared secret between the Node API and this service. Without it the
    # service accepts loopback callers only; set it whenever the two run on
    # different hosts.
    service_token=os.getenv("AGENT_SERVICE_TOKEN") or None,
    # Self-hosted SearXNG with the json format enabled in settings.yml.
    searxng_url=os.getenv("SEARXNG_URL", "").rstrip("/"),
    # Optional HTTP basic auth for a private instance: `user:password`.
    searxng_auth=os.getenv("SEARXNG_AUTH") or None,
    http_timeout=_float_env("SEARXNG_TIMEOUT", 15.0),
    searxng_results=_int_env("SEARXNG_RESULTS", 5),
    fetch_max_chars=_int_env("FETCH_MAX_CHARS", 6000),
    # Same demo databases the Node seed writes; relative paths resolve from
    # the project root, exactly like the root `.env` does.
    project_dir=PROJECT_DIR,
    demo_db_dir=Path(os.getenv("DEMO_DB_DIR", "./data/demo")),
    demo_sql_max_rows=max(1, _int_env("DEMO_SQL_MAX_ROWS", 200)),
    demo_sql_max_chars=max(1000, _int_env("DEMO_SQL_MAX_CHARS", 12_000)),
    demo_sql_timeout=_float_env("DEMO_SQL_TIMEOUT", 5.0),
)
