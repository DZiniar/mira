"""HTTP surface of the agent service.

`POST /run` streams the same newline-delimited JSON events the Node API already
forwards to the browser: `status`, `text` and `usage`, one JSON object per line.
Keeping the shapes identical means the transport and the client stay untouched.
"""

import asyncio
import json
import logging
from collections.abc import AsyncIterator
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage
from pydantic import BaseModel, Field

from .config import settings
from .graph import build_graph, build_model

logger = logging.getLogger("mira_agent")

app = FastAPI(title="Mira agent service", version="0.1.0")


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class RunRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[Turn] = Field(default_factory=list)
    agentId: str | None = None
    threadId: str | None = None


def encode(event: dict[str, Any]) -> bytes:
    """One NDJSON line, UTF-8 so non-ASCII answers survive unchanged."""
    return (json.dumps(event, ensure_ascii=False) + "\n").encode()


def chunk_text(chunk: Any) -> str:
    """Text of a streamed chunk; reasoning tokens are not part of the answer."""
    content = getattr(chunk, "content", "")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, dict) and block.get("type") in (
                "text",
                "text_delta",
            ):
                parts.append(str(block.get("text", "")))
        return "".join(parts)
    return ""


def chunk_usage(value: Any) -> tuple[int, int] | None:
    """Input/output token counts reported by the model, when present."""
    usage = getattr(value, "usage_metadata", None)
    if not usage and isinstance(value, dict):
        usage = value.get("usage_metadata")
    if not usage:
        return None
    return int(usage.get("input_tokens", 0)), int(usage.get("output_tokens", 0))


async def run_agent(body: RunRequest, request: Request) -> AsyncIterator[bytes]:
    model = build_model(settings, body.threadId or "mira-new-thread")
    graph = build_graph(model)

    messages = [
        HumanMessage(content=turn.content)
        if turn.role == "user"
        else AIMessage(content=turn.content)
        for turn in body.history
    ]
    messages.append(HumanMessage(content=body.message))

    statuses: set[str] = set()
    answered = False
    usage: tuple[int, int] = (0, 0)

    try:
        async for event in graph.astream_events(
            {"messages": messages}, version="v2"
        ):
            if await request.is_disconnected():
                return

            kind = event.get("event")

            if kind == "on_chain_start" and event.get("name") == "LangGraph":
                if "planning" not in statuses:
                    statuses.add("planning")
                    yield encode({"type": "status", "status": "planning"})
                continue

            if kind == "on_chat_model_start":
                if "thinking" not in statuses:
                    statuses.add("thinking")
                    yield encode({"type": "status", "status": "thinking"})
                continue

            if kind == "on_chat_model_stream":
                text = chunk_text(event["data"]["chunk"])
                if text:
                    if not answered:
                        answered = True
                        yield encode({"type": "status", "status": "executing"})
                    yield encode({"type": "text", "delta": text})
                continue

            if kind == "on_chat_model_end":
                reported = chunk_usage(event["data"].get("output"))
                if reported:
                    usage = reported
                continue
    except asyncio.CancelledError:
        # The client went away; the partial answer is saved by the Node API.
        raise
    except Exception:
        logger.exception("Agent run failed")
        raise

    if usage[0] or usage[1]:
        yield encode(
            {
                "type": "usage",
                "inputTokens": usage[0],
                "outputTokens": usage[1],
            }
        )


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "ok": True,
        "model": settings.model,
        "configured": settings.api_key is not None,
    }


@app.post("/run")
async def run(body: RunRequest, request: Request) -> StreamingResponse:
    if not settings.api_key:
        raise HTTPException(
            status_code=503,
            detail="OPENCODE_API_KEY is not set for the agent service.",
        )

    return StreamingResponse(
        run_agent(body, request),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
