"""LangGraph graph for the chat agent.

One node for now: the model answers with the system prompt and the thread so
far. Tools, routing and per-marketplace-agent prompts attach here later without
changing the streaming layer in `app.py`.
"""

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import MessagesState

from .config import Settings

SYSTEM_PROMPT = (
    "You are Mira, an assistant inside a workspace product. "
    "Answer in the language the user writes in. "
    "Be concise and practical: short paragraphs, numbered steps when they help. "
    "You have no tools yet, so never claim you searched, ran code or opened a "
    "file."
)


def build_model(settings: Settings, session_id: str) -> BaseChatModel:
    """A model bound to one conversation.

    OpenCode Go routes and caches per session, so every chat thread sends a
    stable `x-opencode-session` header.
    """
    headers = {
        "User-Agent": "mira-agent/0.1",
        "x-opencode-session": session_id,
    }
    if settings.org_id:
        headers["x-opencode-org-id"] = settings.org_id

    return ChatOpenAI(
        model=settings.model,
        api_key=settings.api_key,
        base_url=settings.base_url,
        timeout=settings.request_timeout,
        default_headers=headers,
    )


def build_graph(model: BaseChatModel):
    """Compile the graph for one run.

    Building per request is cheap and keeps the model bound to the thread's
    session header.
    """

    async def answer(state: MessagesState) -> dict:
        response = await model.ainvoke(
            [SystemMessage(content=SYSTEM_PROMPT), *state["messages"]]
        )
        return {"messages": [response]}

    graph = StateGraph(MessagesState)
    graph.add_node("answer", answer)
    graph.add_edge(START, "answer")
    graph.add_edge("answer", END)
    return graph.compile()
