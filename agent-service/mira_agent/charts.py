"""Chart tool for the live agent.

The model describes the chart it wants in a tool call; the tool checks the
shape against the chart contract the frontend already renders and returns a
short confirmation. The service emits the `chart` event separately while the
tool starts (see `app.py`), so the picture lands in the reply between the text
before the call and the text after it — the same place the mock puts charts.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from contextvars import ContextVar
from typing import Annotated, Any, Literal

from langchain_core.tools import tool
from pydantic import BaseModel, Field, ValidationError

CHART_TOOL_NAME = "render_chart"

# Compact charts live in a chat bubble, so the useful size is small. More
# points or series would be unreadable, not more informative.
MAX_LABELS = 24
MAX_SERIES = 4
MAX_SLICES = 8
MAX_KPI_ITEMS = 4

# A chart is the most convincing part of a reply, so it is also the part an
# injected prompt would most like to forge. Every number a chart shows must
# already appear in tool output (or in the user's message, or in a `calculate`
# result); values that come from nowhere are rejected.
EVIDENCE_TOLERANCE = 0.011
_GROUPED_NUMBER = re.compile(r"-?\d{1,3}(?:,\d{3})+(?:\.\d+)?")
_NUMBER = re.compile(r"-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:[.,]\d+)?")


def numbers_in(text: str) -> set[float]:
    """Every number in a text, accepting grouped and decimal commas."""
    values: set[float] = set()
    for match in _NUMBER.finditer(text):
        raw = match.group(0)
        if _GROUPED_NUMBER.fullmatch(raw):
            raw = raw.replace(",", "")
        else:
            raw = raw.replace(",", ".")
        try:
            values.add(float(raw))
        except ValueError:
            continue
    return values


class ChartEvidence:
    """Numbers the model has actually seen during this run."""

    def __init__(self, seed: Iterable[float] = ()) -> None:
        self._values: set[float] = set(seed)

    def add_text(self, text: str) -> None:
        self._values.update(numbers_in(text))

    def contains(self, value: float) -> bool:
        # Shares are often shown as 0.42, 42 or "42%" for the same fact.
        for candidate in (value, value / 100, value * 100):
            for known in self._values:
                tolerance = max(EVIDENCE_TOLERANCE, abs(known) * 0.005)
                if abs(candidate - known) <= tolerance:
                    return True
        return False


# Set once per run and read by `render_chart`; a ContextVar keeps concurrent
# requests from sharing evidence.
_EVIDENCE: ContextVar[ChartEvidence | None] = ContextVar(
    "chart_evidence", default=None
)


def use_chart_evidence(evidence: ChartEvidence | None) -> None:
    _EVIDENCE.set(evidence)


def _chart_values(chart: dict[str, Any]) -> list[float]:
    kind = chart.get("kind")
    if kind == "pie":
        return [float(slice_["value"]) for slice_ in chart.get("slices", [])]
    if kind in ("bar", "line"):
        return [
            float(value)
            for series in chart.get("series", [])
            for value in series.get("values", [])
        ]
    if kind == "kpi":
        numbers: list[float] = []
        for item in chart.get("items", []):
            numbers.extend(numbers_in(str(item.get("value", ""))))
        return numbers
    return []


def chart_problem(chart: dict[str, Any]) -> str:
    """Reason a chart cannot be shown, or an empty string when it may."""
    evidence = _EVIDENCE.get()
    if evidence is None:
        return ""
    missing = [
        value for value in _chart_values(chart) if not evidence.contains(value)
    ]
    if not missing:
        return ""
    preview = ", ".join(f"{value:g}" for value in missing[:4])
    return (
        f"the numbers {preview} were not returned by any tool. Use exact "
        "values from tool output, or compute a derived value with `calculate` "
        "first."
    )



class ChartSeries(BaseModel):
    """One line or bar series; `values` follows the order of `labels`."""

    label: str = Field(description="Series name, shown in the legend.")
    values: list[float] = Field(
        description="One number per label, in the same order as `labels`."
    )


class ChartSlice(BaseModel):
    """One wedge of a pie chart."""

    label: str = Field(description="Category name, shown in the legend.")
    value: float = Field(ge=0, description="Slice size; must be non-negative.")


class ChartKpiItem(BaseModel):
    """One tile of a KPI row."""

    label: str = Field(description="Metric name, e.g. 'Messages'.")
    value: str = Field(
        description="Formatted value with its unit, e.g. '1,284' or '42%'."
    )
    delta: float | None = Field(
        default=None,
        description="Change against the previous period, in percent.",
    )
    deltaUnit: str | None = Field(
        default=None, description="Suffix for the delta, usually '%'."
    )
    positiveIsGood: bool | None = Field(
        default=None,
        description="Set false when a falling number is good, as for response time.",
    )


class ChartArgs(BaseModel):
    """Everything one chart call may carry; only the fields for `kind` are used."""

    kind: Literal["bar", "line", "pie", "kpi"] = Field(
        description=(
            "bar for categories or time buckets, line for a trend over time, "
            "pie for a few parts of a whole, kpi for a row of headline numbers."
        )
    )
    title: str = Field(default="", description="Short chart title.")
    subtitle: str = Field(
        default="", description="Optional note under the title, e.g. the period."
    )
    labels: list[str] = Field(
        default_factory=list,
        description="X-axis labels for bar and line, in display order.",
    )
    series: list[ChartSeries] = Field(
        default_factory=list,
        description="Bar and line series; every series needs one value per label.",
    )
    slices: list[ChartSlice] = Field(
        default_factory=list, description="Pie wedges; values are compared by size."
    )
    items: list[ChartKpiItem] = Field(
        default_factory=list, description="KPI tiles, at most four."
    )


def _kpi_item(item: ChartKpiItem) -> dict[str, Any]:
    entry: dict[str, Any] = {"label": item.label, "value": item.value}
    if item.delta is not None:
        entry["delta"] = item.delta
    if item.deltaUnit:
        entry["deltaUnit"] = item.deltaUnit
    if item.positiveIsGood is not None:
        entry["positiveIsGood"] = item.positiveIsGood
    return entry


def normalize_chart(value: Any) -> tuple[dict[str, Any] | None, str]:
    """Checks a chart description and returns the wire shape, or a reason.

    The frontend expects exactly this object; an invalid chart is rejected here
    instead of reaching the browser and disappearing during parsing.
    """
    try:
        args = (
            value
            if isinstance(value, ChartArgs)
            else ChartArgs.model_validate(value)
        )
    except ValidationError as error:
        first = error.errors()[0]
        field = ".".join(str(part) for part in first.get("loc", ())) or "chart"
        return None, f"{field}: {first.get('msg', 'invalid value')}"

    title = args.title.strip()
    subtitle = args.subtitle.strip()

    if args.kind == "kpi":
        if not args.items:
            return None, "kpi needs at least one item"
        if len(args.items) > MAX_KPI_ITEMS:
            return None, f"kpi accepts at most {MAX_KPI_ITEMS} items"
        chart: dict[str, Any] = {
            "kind": "kpi",
            "items": [_kpi_item(item) for item in args.items],
        }
        if title:
            chart["title"] = title
        return chart, ""

    if args.kind == "pie":
        if not args.slices:
            return None, "pie needs at least one slice"
        if len(args.slices) > MAX_SLICES:
            return None, f"pie accepts at most {MAX_SLICES} slices"
        if sum(slice_.value for slice_ in args.slices) <= 0:
            return None, "pie slice values must add up to more than zero"
        chart = {
            "kind": "pie",
            "title": title or "Chart",
            "slices": [
                {"label": slice_.label, "value": slice_.value}
                for slice_ in args.slices
            ],
        }
        if subtitle:
            chart["subtitle"] = subtitle
        return chart, ""

    if not args.labels:
        return None, f"{args.kind} needs at least one label"
    if len(args.labels) > MAX_LABELS:
        return None, f"{args.kind} accepts at most {MAX_LABELS} labels"
    if not args.series:
        return None, f"{args.kind} needs at least one series"
    if len(args.series) > MAX_SERIES:
        return None, f"{args.kind} accepts at most {MAX_SERIES} series"
    for series in args.series:
        if len(series.values) != len(args.labels):
            return (
                None,
                f"series {series.label!r} has {len(series.values)} values "
                f"but there are {len(args.labels)} labels",
            )

    chart = {
        "kind": args.kind,
        "title": title or "Chart",
        "labels": args.labels,
        "series": [
            {"label": series.label, "values": series.values}
            for series in args.series
        ],
    }
    if subtitle:
        chart["subtitle"] = subtitle
    return chart, ""


def chart_from_args(args: dict[str, Any]) -> dict[str, Any] | None:
    """Wire chart for a tool call, or `None` when the arguments are invalid."""
    chart, _ = normalize_chart(args)
    return chart


@tool
def render_chart(
    kind: Annotated[
        Literal["bar", "line", "pie", "kpi"],
        Field(
            description=(
                "bar for categories or time buckets, line for a trend over "
                "time, pie for a few parts of a whole, kpi for a row of "
                "headline numbers."
            )
        ),
    ],
    title: Annotated[str, Field(description="Short chart title.")] = "",
    subtitle: Annotated[
        str,
        Field(description="Optional note under the title, e.g. the period."),
    ] = "",
    labels: Annotated[
        list[str] | None,
        Field(description="X-axis labels for bar and line, in display order."),
    ] = None,
    series: Annotated[
        list[ChartSeries] | None,
        Field(
            description=(
                "Bar and line series; every series needs one value per label."
            )
        ),
    ] = None,
    slices: Annotated[
        list[ChartSlice] | None,
        Field(description="Pie wedges; values are compared by size."),
    ] = None,
    items: Annotated[
        list[ChartKpiItem] | None,
        Field(description="KPI tiles, at most four."),
    ] = None,
) -> str:
    """Draw a chart in the reply, right where this tool is called.

    Use it when numbers are easier to compare as a picture: a bar chart for
    categories or periods, a line chart for a trend, a pie chart for a few
    parts of a whole, or a KPI row for headline numbers. Prefer `pie` whenever
    the numbers are shares of one whole (distribution, composition, top
    categories plus 'Other'); use bar or line only when order along an axis
    matters. Draw a chart even when the user did not ask for one, as long as
    the answer contains comparable numbers, and say briefly that it is there.
    Call it after the sentence that introduces the chart, then continue the
    answer with what the chart shows. Values must come from your own results
    or tool outputs, never from guesses.
    """
    chart, error = normalize_chart(
        {
            "kind": kind,
            "title": title,
            "subtitle": subtitle,
            "labels": labels or [],
            "series": series or [],
            "slices": slices or [],
            "items": items or [],
        }
    )
    if chart is None:
        return (
            f"Chart was not rendered: {error}. Fix the arguments and call "
            "render_chart again."
        )
    problem = chart_problem(chart)
    if problem:
        return f"Chart was not rendered: {problem}"
    return (
        "Chart rendered in the reply. Do not repeat its numbers as a table; "
        "continue with a short takeaway."
    )


CHART_TOOLS = [render_chart]
