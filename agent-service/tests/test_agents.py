"""Tests for agent profiles and the custom agent tool allowlist."""

from __future__ import annotations

from mira_agent.agents import (
    AGENT_TOOL_IDS,
    CALC_GUIDANCE,
    CHART_GUIDANCE,
    DATABASE,
    DOCUMENT_GUIDANCE,
    NO_DOCUMENTS_GUIDANCE,
    WEB_GUIDANCE,
    agent_profile,
    custom_system_prompt,
    custom_tools,
)


def test_tool_ids_match_the_client_contract() -> None:
    assert AGENT_TOOL_IDS == (
        "web_search",
        "fetch_page",
        "calculate",
        "charts",
        "sql",
        "documents",
    )


def test_custom_tools_follow_registry_order_and_ignore_unknown_ids() -> None:
    names = [tool.name for tool in custom_tools(["charts", "web_search"])]
    assert names == ["search_web", "render_chart"]
    assert custom_tools(["unknown", "__import__"]) == []


def test_custom_system_prompt_includes_instructions_and_selected_guidance() -> None:
    prompt = custom_system_prompt(
        "Quarterly analyst",
        "Compare the last two quarters.",
        ["sql", "calculate"],
        documents_available=False,
    )
    assert prompt.startswith("You are Quarterly analyst")
    assert "Compare the last two quarters." in prompt
    assert CALC_GUIDANCE in prompt
    assert WEB_GUIDANCE not in prompt
    assert CHART_GUIDANCE not in prompt


def test_custom_system_prompt_switches_document_guidance() -> None:
    with_documents = custom_system_prompt("Doc", "Read files", ["documents"], True)
    without_documents = custom_system_prompt("Doc", "Read files", ["documents"], False)
    assert DOCUMENT_GUIDANCE in with_documents
    assert NO_DOCUMENTS_GUIDANCE not in with_documents
    assert NO_DOCUMENTS_GUIDANCE in without_documents
    assert DOCUMENT_GUIDANCE not in without_documents


def test_agent_profile_falls_back_to_the_analyst() -> None:
    assert agent_profile(None).id == "analyst"
    assert agent_profile("missing").id == "analyst"
    assert agent_profile("database") is DATABASE
