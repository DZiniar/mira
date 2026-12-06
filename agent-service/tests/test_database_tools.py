"""Tests for the read-only SQL guard."""

from __future__ import annotations

from mira_agent.database_tools import _clean_statement, _leading_keyword


def test_leading_keyword_skips_whitespace() -> None:
    assert _leading_keyword("   select 1") == "SELECT"


def test_leading_keyword_skips_line_comments() -> None:
    assert _leading_keyword("-- note\n  WITH rows AS (SELECT 1)") == "WITH"


def test_leading_keyword_skips_block_comments() -> None:
    assert _leading_keyword("/* note */ SELECT 1") == "SELECT"


def test_clean_statement_accepts_select_and_strips_semicolons() -> None:
    assert _clean_statement("  SELECT 1 ;;  ") == "SELECT 1"


def test_clean_statement_accepts_with() -> None:
    assert _clean_statement("WITH rows AS (SELECT 1) SELECT * FROM rows") == (
        "WITH rows AS (SELECT 1) SELECT * FROM rows"
    )


def test_clean_statement_rejects_writes() -> None:
    assert _clean_statement("INSERT INTO users VALUES (1)") is None
    assert _clean_statement("PRAGMA table_info(users)") is None


def test_clean_statement_rejects_stacked_queries() -> None:
    assert _clean_statement("SELECT 1; DROP TABLE users") is None
