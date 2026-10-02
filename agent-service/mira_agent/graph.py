"""LangGraph graph for the chat agent.

The model answers with the selected agent's system prompt and the thread so
far. Its tools run through a normal tool-calling loop: the model asks, the tool
node executes, the model continues with the results. The caller picks the tool
set, so the web agents never see SQL tools and the database agent never sees a
web tool.
"""

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import SystemMessage
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import MessagesState
from langgraph.prebuilt import ToolNode, tools_condition

from .agents import WEB_SYSTEM_PROMPT
from .config import Settings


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
        # A custom base URL turns LangChain's automatic usage streaming off, so
        # ask for it explicitly: the final chunk then carries the provider's
        # real input/output token counts for billing.
        stream_usage=True,
    )


def build_graph(
    model: BaseChatModel,
    tools: list[BaseTool] | None = None,
    system_prompt: str = WEB_SYSTEM_PROMPT,
):
    """Compile the graph for one run.

    Building per request is cheap and keeps the model bound to the thread's
    session header. `tools` is exactly what the selected agent may call.
    """
    tools = tools or []
    bound = model.bind_tools(tools) if tools else model

    async def answer(state: MessagesState) -> dict:
        response = await bound.ainvoke(
            [SystemMessage(content=system_prompt), *state["messages"]]
        )
        return {"messages": [response]}

    graph = StateGraph(MessagesState)
    graph.add_node("answer", answer)
    graph.add_edge(START, "answer")

    if tools:
        graph.add_node("tools", ToolNode(tools))
        graph.add_conditional_edges(
            "answer", tools_condition, {"tools": "tools", END: END}
        )
        graph.add_edge("tools", "answer")
    else:
        graph.add_edge("answer", END)

    return graph.compile()
