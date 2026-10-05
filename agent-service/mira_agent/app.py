"""HTTP surface of the agent service.

`POST /run` streams the same newline-delimited JSON events the Node API already
forwards to the browser: `status`, `text` and `usage`, one JSON object per line.
Keeping the shapes identical means the transport and the client stay untouched.
"""

import asyncio
import hmac
import ipaddress
import json
import logging
import re
from collections.abc import AsyncIterator
from typing import Any, Literal
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from langchain_core.messages import (
    AIMessage,
    AIMessageChunk,
    HumanMessage,
    SystemMessage,
)
from pydantic import BaseModel, Field, field_validator

from .agents import (
    AGENT_TOOL_IDS,
    agent_profile,
    custom_system_prompt,
    custom_tools,
)
from .charts import (
    CHART_TOOL_NAME,
    ChartEvidence,
    chart_from_args,
    chart_problem,
    numbers_in,
    use_chart_evidence,
)
from .config import settings
from .database_tools import DATABASE_TOOL_NAMES
from .document_tools import (
    DOCUMENT_TOOL_NAMES,
    KnowledgeBase,
    KnowledgeSource,
    build_document_tools,
)
from .graph import build_graph, build_model

logger = logging.getLogger("mira_agent")

app = FastAPI(title="Mira agent service", version="0.1.0")


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class KnowledgeDocument(BaseModel):
    """One project file, already converted to Markdown by the Node API."""

    id: str = ""
    name: str
    markdown: str = ""
    truncated: bool = False


class KnowledgePayload(BaseModel):
    """The project the conversation belongs to, with the documents it holds."""

    id: str | None = None
    name: str | None = None
    documents: list[KnowledgeDocument] = Field(default_factory=list)
    truncated: bool = False


class AgentConfig(BaseModel):
    """A user-built agent, sent by the Node API with every run.

    The Node side owns storage and ownership; this mirrors only the fields the
    service needs, with the same limits, so a direct call cannot exceed them.
    """

    name: str = Field(min_length=2, max_length=40)
    systemPrompt: str = Field(min_length=20, max_length=8000)
    tools: list[str] = Field(min_length=1, max_length=6)

    @field_validator("tools")
    @classmethod
    def known_tools(cls, tools: list[str]) -> list[str]:
        unknown = sorted(set(tools) - set(AGENT_TOOL_IDS))
        if unknown:
            raise ValueError(f"Unknown tool ids: {', '.join(unknown)}")
        return tools


class RunRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[Turn] = Field(default_factory=list)
    agentId: str | None = None
    threadId: str | None = None
    # Only the Document Analyst receives project documents; other agents get
    # `null` so their prompts cannot reach them.
    knowledge: KnowledgePayload | None = None
    # Present for agents built in the marketplace; built-in agents omit it.
    agentConfig: AgentConfig | None = None


class TitleRequest(BaseModel):
    """First exchange of a new conversation, for naming it."""

    message: str = Field(min_length=1, max_length=4000)
    # The answer gives the model enough context to name the topic instead of
    # echoing the prompt. Absent when the reply was cancelled or empty.
    reply: str | None = Field(default=None, max_length=8000)
    agentId: str | None = None


TITLE_SYSTEM_PROMPT = (
    "You name chat conversations from their first exchange. Write a title that "
    "describes the topic, not a copy of the user's message. Rules: 2 to 6 words, "
    "at most 60 characters, no quotes, no trailing punctuation, no prefixes "
    "like 'Chat about' or 'Conversation about'. Keep the language of the user "
    "message. Never repeat the user's wording verbatim when a shorter topic "
    "phrase fits. Reply with the title only: do not answer the message and do "
    "not explain the title."
)


def clean_title(text: str) -> str:
    """A one-line title no longer than the one the API makes from a prompt."""
    line = " ".join(text.split()).strip().strip("\"'`“”‘’").strip()
    line = line.rstrip(" .,:;!?")
    if len(line) <= 60:
        return line
    return f"{line[:57].rstrip()}…"


def knowledge_base(payload: KnowledgePayload | None) -> KnowledgeBase:
    """Turns the run payload into the searchable document set of one project."""
    if payload is None:
        return KnowledgeBase([])
    return KnowledgeBase(
        project_name=(payload.name or "").strip(),
        truncated=payload.truncated,
        sources=[
            KnowledgeSource(
                id=document.id,
                name=document.name,
                text=document.markdown,
                truncated=document.truncated,
            )
            for document in payload.documents
        ],
    )


def encode(event: dict[str, Any]) -> bytes:
    """One NDJSON line, UTF-8 so non-ASCII answers survive unchanged."""
    return (json.dumps(event, ensure_ascii=False) + "\n").encode()


def _is_loopback(host: str) -> bool:
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return host in {"localhost", "testclient"}


def require_agent_auth(request: Request) -> None:
    """Only the Node API may start runs or name conversations.

    With `AGENT_SERVICE_TOKEN` set, every call must carry it in
    `x-agent-token`. Without it the service accepts loopback callers only,
    which keeps `npm run dev` working while a port exposed on a network cannot
    be used to spend the model key.
    """
    if settings.service_token:
        provided = request.headers.get("x-agent-token", "")
        if not hmac.compare_digest(provided, settings.service_token):
            raise HTTPException(status_code=401, detail="Unauthorized agent request.")
        return

    client = request.client.host if request.client else ""
    if not _is_loopback(client):
        raise HTTPException(
            status_code=401,
            detail=(
                "Set AGENT_SERVICE_TOKEN to call the agent service from a "
                "non-loopback client."
            ),
        )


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


def tool_args(event: dict[str, Any]) -> dict[str, Any]:
    """Arguments of a tool that is starting, across LangGraph event shapes."""
    data = event.get("data") or {}
    raw = data.get("input")
    if isinstance(raw, dict):
        nested = raw.get("args")
        return nested if isinstance(nested, dict) else raw
    if isinstance(raw, list):
        for item in raw:
            if isinstance(item, dict) and isinstance(item.get("args"), dict):
                return item["args"]
    return {}


def tool_output_text(event: dict[str, Any]) -> str:
    """Text a finished tool returned, across LangGraph event shapes."""
    output = (event.get("data") or {}).get("output")
    content = getattr(output, "content", None)
    if isinstance(content, str):
        return content
    if isinstance(output, dict) and isinstance(output.get("content"), str):
        return output["content"]
    if isinstance(output, str):
        return output
    return ""


def result_hosts(text: str, limit: int = 3) -> list[str]:
    """Unique hostnames of the links in a search result list, in order."""
    hosts: list[str] = []
    for match in re.finditer(r"https?://[^\s)\]>\"']+", text):
        host = urlsplit(match.group(0)).hostname
        if host and host not in hosts:
            hosts.append(host)
        if len(hosts) >= limit:
            break
    return hosts


def chunk_usage(value: Any) -> tuple[int, int] | None:
    """Input/output token counts reported by the provider, when present.

    Counts come from `usage_metadata`, not from an estimate, so the client can
    bill the reply against the model that actually answered.
    """
    usage = getattr(value, "usage_metadata", None)
    if not usage and isinstance(value, dict):
        usage = value.get("usage_metadata")
    if not usage:
        return None
    return int(usage.get("input_tokens", 0)), int(usage.get("output_tokens", 0))


def database_detail(name: str, args: dict[str, Any]) -> str:
    """Database label for the status line of a SQL tool call."""
    database = str(args.get("database") or "").strip()
    if database:
        return database
    return "catalog" if name == "list_databases" else "schema"


def document_status(name: str, args: dict[str, Any]) -> tuple[str, str]:
    """Status and detail for a document tool call."""
    if name == "read_document":
        return "reading", str(args.get("document") or "").strip()
    # Search and catalog both walk the project files.
    return "searching_documents", str(args.get("query") or "").strip()


async def run_agent(body: RunRequest, request: Request) -> AsyncIterator[bytes]:
    model = build_model(settings, body.threadId or "mira-new-thread")
    knowledge = knowledge_base(body.knowledge)

    if body.agentConfig is not None:
        config = body.agentConfig
        documents_available = (
            "documents" in config.tools and not knowledge.is_empty()
        )
        tools = custom_tools(config.tools)
        if documents_available:
            tools.extend(build_document_tools(knowledge))
        prompt = custom_system_prompt(
            config.name,
            config.systemPrompt,
            config.tools,
            documents_available,
        )
    else:
        profile = agent_profile(body.agentId)
        tools = list(profile.tools)
        if profile.id == "documents":
            # The file tools close over this conversation's project, so they
            # are not part of the static profile.
            tools = build_document_tools(knowledge)
        prompt = profile.system_prompt

    graph = build_graph(model, tools, prompt)

    # Chart numbers must be traceable to something the model saw: the user's
    # own message or a tool result. Tool output is added as it arrives.
    evidence = ChartEvidence(numbers_in(body.message))
    use_chart_evidence(evidence)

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
            {"messages": messages},
            version="v2",
            config={"recursion_limit": 16},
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

            if kind == "on_tool_start":
                name = str(event.get("name") or "")
                args = tool_args(event)
                if name == "search_web":
                    yield encode({"type": "status", "status": "searching"})
                elif name == "fetch_page":
                    url = str(args.get("url") or "")
                    host = urlsplit(url).hostname or url
                    if host:
                        yield encode(
                            {
                                "type": "status",
                                "status": "fetching",
                                "detail": host,
                            }
                        )
                elif name in DATABASE_TOOL_NAMES:
                    yield encode(
                        {
                            "type": "status",
                            "status": "querying",
                            "detail": database_detail(name, args),
                        }
                    )
                elif name in DOCUMENT_TOOL_NAMES:
                    status, detail = document_status(name, args)
                    status_event: dict[str, Any] = {
                        "type": "status",
                        "status": status,
                    }
                    if detail:
                        status_event["detail"] = detail
                    yield encode(status_event)
                elif name == CHART_TOOL_NAME:
                    # Emit the chart when the call starts, so it sits between
                    # the text that introduced it and the takeaway after it.
                    # A chart with numbers no tool returned is dropped: the
                    # tool itself also refuses it, so the model can correct.
                    chart = chart_from_args(args)
                    if chart is not None and not chart_problem(chart):
                        yield encode({"type": "chart", "chart": chart})
                continue

            if kind == "on_tool_end":
                name = str(event.get("name") or "")
                if name != CHART_TOOL_NAME:
                    evidence.add_text(tool_output_text(event))
                if name == "search_web":
                    hosts = result_hosts(tool_output_text(event))
                    if hosts:
                        # Keep the sources on screen: the model reads them
                        # next, and the user should see where facts come from.
                        yield encode(
                            {
                                "type": "status",
                                "status": "searching",
                                "detail": ", ".join(hosts),
                            }
                        )
                        continue
                # The model reads the tool output next; show that it is working
                # instead of leaving the old tool status on screen.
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
                # One model per service run; the name is what the graph bound.
                # `response_metadata` is not used here: LangGraph's event
                # aggregator concatenates its string fields per chunk, which
                # produced doubled names like `hy4-flash-freehy4-flash-free`.
                "model": settings.model,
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


@app.post("/title")
async def title(body: TitleRequest, request: Request) -> dict[str, Any]:
    """Short name for a new conversation, written by the same model as replies.

    Called in parallel with `POST /run` when the user enables agent titles. A
    failure is reported to the Node API, which keeps the title from the prompt.
    """
    require_agent_auth(request)

    if not settings.api_key:
        raise HTTPException(
            status_code=503,
            detail="OPENCODE_API_KEY is not set for the agent service.",
        )

    model = build_model(settings, "mira-title")
    try:
        content = f"User message:\n{body.message}"
        if body.reply and body.reply.strip():
            content += f"\n\nAssistant reply:\n{body.reply.strip()[:4000]}"
        content += "\n\nWrite the title now."

        # No `max_tokens`: a reasoning model spends tokens on its reasoning
        # first, and a small cap can leave the actual title empty.
        response = await model.ainvoke(
            [
                SystemMessage(content=TITLE_SYSTEM_PROMPT),
                HumanMessage(content=content),
            ]
        )
    except Exception:
        logger.exception("Title generation failed")
        raise HTTPException(status_code=502, detail="Could not name the chat.")

    result = clean_title(chunk_text(response))
    if not result:
        raise HTTPException(status_code=502, detail="The model returned no title.")
    return {"title": result}


@app.post("/run")
async def run(body: RunRequest, request: Request) -> StreamingResponse:
    require_agent_auth(request)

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
