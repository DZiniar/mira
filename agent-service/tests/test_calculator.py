"""Tests for the safe arithmetic tool used by the web agents."""

from __future__ import annotations

from mira_agent.calculator import MAX_EXPRESSION_CHARS, calculate


def run(expression: str) -> str:
    return calculate.invoke(expression)


def test_operator_precedence() -> None:
    assert run("2 + 3 * 4") == "2 + 3 * 4 = 14"


def test_parentheses_and_floats() -> None:
    assert run("(1200 * 1.2) / 4") == "(1200 * 1.2) / 4 = 360"


def test_functions_and_constants() -> None:
    assert run("sqrt(144)") == "sqrt(144) = 12"
    assert run("max(3, 8, 5)") == "max(3, 8, 5) = 8"
    assert run("round(pi, 2)") == "round(pi, 2) = 3.14"


def test_floor_division_and_modulo() -> None:
    assert run("17 // 5") == "17 // 5 = 3"
    assert run("17 % 5") == "17 % 5 = 2"


def test_rejects_division_by_zero() -> None:
    assert run("1 / 0") == "Could not calculate `1 / 0`: division by zero."


def test_rejects_code_execution() -> None:
    assert run("__import__('os').system('id')") == (
        "Could not calculate `__import__('os').system('id')`: "
        "only sqrt, abs, round, min, max, floor and ceil can be called."
    )
    assert run("os.system('id')") == (
        "Could not calculate `os.system('id')`: only sqrt, abs, round, min, "
        "max, floor and ceil can be called."
    )


def test_rejects_caret_with_a_hint() -> None:
    assert run("2 ^ 3") == "Could not calculate `2 ^ 3`: use `**` for powers, not `^`."


def test_rejects_huge_exponent() -> None:
    assert run("2 ** 1001") == (
        "Could not calculate `2 ** 1001`: the exponent is larger than 1000."
    )


def test_rejects_long_expressions() -> None:
    result = run("1 + " * (MAX_EXPRESSION_CHARS // 4 + 1) + "1")
    assert result.startswith("Could not calculate: the expression is longer than ")


def test_rejects_empty_input() -> None:
    assert run("   ").startswith("No expression was given.")


def test_rejects_invalid_syntax() -> None:
    assert run("2 +") == (
        "Could not calculate `2 +`: the expression is not valid arithmetic."
    )


def test_formats_whole_floats_as_integers() -> None:
    assert run("4.0 * 2") == "4.0 * 2 = 8"
