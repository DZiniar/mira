"""Tests for chart validation and number extraction."""

from __future__ import annotations

from mira_agent.charts import (
    ChartEvidence,
    chart_problem,
    normalize_chart,
    numbers_in,
    use_chart_evidence,
)


def test_numbers_in_plain_and_grouped_values() -> None:
    assert numbers_in("Revenue grew 12.5% to 1,250") == {12.5, 1250.0}


def test_numbers_in_accepts_decimal_commas() -> None:
    assert numbers_in("0,5 of 1,250") == {0.5, 1250.0}


def test_normalize_bar_chart_wire_shape() -> None:
    chart, error = normalize_chart(
        {
            "kind": "bar",
            "title": " Sales ",
            "labels": ["Q1", "Q2"],
            "series": [{"label": "Revenue", "values": [10, 20]}],
        }
    )
    assert error == ""
    assert chart == {
        "kind": "bar",
        "title": "Sales",
        "labels": ["Q1", "Q2"],
        "series": [{"label": "Revenue", "values": [10, 20]}],
    }


def test_normalize_bar_chart_rejects_length_mismatch() -> None:
    chart, error = normalize_chart(
        {
            "kind": "bar",
            "labels": ["Q1", "Q2"],
            "series": [{"label": "Revenue", "values": [10]}],
        }
    )
    assert chart is None
    assert error == "series 'Revenue' has 1 values but there are 2 labels"


def test_normalize_pie_rejects_empty_total() -> None:
    chart, error = normalize_chart(
        {"kind": "pie", "slices": [{"label": "Free", "value": 0}]}
    )
    assert chart is None
    assert error == "pie slice values must add up to more than zero"


def test_normalize_kpi_keeps_optional_fields() -> None:
    chart, error = normalize_chart(
        {
            "kind": "kpi",
            "items": [
                {
                    "label": "Response time",
                    "value": "1.2 s",
                    "delta": -8,
                    "deltaUnit": "%",
                    "positiveIsGood": False,
                }
            ],
        }
    )
    assert error == ""
    assert chart == {
        "kind": "kpi",
        "items": [
            {
                "label": "Response time",
                "value": "1.2 s",
                "delta": -8.0,
                "deltaUnit": "%",
                "positiveIsGood": False,
            }
        ],
    }


def test_normalize_chart_reports_the_invalid_field() -> None:
    chart, error = normalize_chart({"kind": "radar"})
    assert chart is None
    assert error.startswith("kind:")


def test_chart_problem_flags_numbers_no_tool_returned() -> None:
    use_chart_evidence(ChartEvidence([10, 20]))
    try:
        problem = chart_problem(
            {
                "kind": "bar",
                "labels": ["a", "b"],
                "series": [{"label": "values", "values": [10, 99]}],
            }
        )
    finally:
        use_chart_evidence(None)
    assert "99" in problem
    assert "not returned by any tool" in problem


def test_chart_problem_allows_known_numbers() -> None:
    use_chart_evidence(ChartEvidence([10, 20]))
    try:
        problem = chart_problem(
            {"kind": "pie", "slices": [{"label": "a", "value": 10}]}
        )
    finally:
        use_chart_evidence(None)
    assert problem == ""
