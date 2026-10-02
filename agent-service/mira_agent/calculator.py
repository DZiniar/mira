"""Safe arithmetic for the web agents.

`calculate` evaluates a small arithmetic expression without `eval`: it walks
the Python AST and allows only numbers, arithmetic operators, parentheses, a
few functions and constants. Everything else is rejected with a short message
the model can correct, so a bad expression never breaks the run.
"""

from __future__ import annotations

import ast
import math
import operator
from typing import Final

from langchain_core.tools import tool

MAX_EXPRESSION_CHARS: Final = 500
MAX_EXPONENT: Final = 1000
MAX_ABS_RESULT: Final = 1e100
MAX_DEPTH: Final = 40

_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}
_FUNCTIONS = {
    "sqrt": math.sqrt,
    "abs": abs,
    "round": round,
    "min": min,
    "max": max,
    "floor": math.floor,
    "ceil": math.ceil,
}
_CONSTANTS = {"pi": math.pi, "e": math.e, "tau": math.tau}


class _Rejected(ValueError):
    """The expression uses something outside the allowed arithmetic."""


def _check_number(value: float | int, depth: int) -> float | int:
    if depth > MAX_DEPTH:
        raise _Rejected("the expression is nested too deeply")
    if isinstance(value, float) and not math.isfinite(value):
        raise _Rejected("the result is not a finite number")
    if abs(value) > MAX_ABS_RESULT:
        raise _Rejected(f"the result is larger than {MAX_ABS_RESULT:g}")
    return value


def _eval(node: ast.AST, depth: int) -> float | int:
    """Evaluate one allowed AST node, rejecting everything else."""
    if depth > MAX_DEPTH:
        raise _Rejected("the expression is nested too deeply")

    if isinstance(node, ast.Constant):
        # bool is a subclass of int, so compare the exact type.
        if type(node.value) not in (int, float):
            raise _Rejected("only numbers are allowed")
        return _check_number(node.value, depth)

    if isinstance(node, ast.Name):
        if node.id not in _CONSTANTS:
            raise _Rejected(f"unknown name `{node.id}`")
        return _CONSTANTS[node.id]

    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        value = _eval(node.operand, depth + 1)
        return _check_number(-value if isinstance(node.op, ast.USub) else value, depth)

    if isinstance(node, ast.BinOp):
        operation = _BIN_OPS.get(type(node.op))
        if operation is None:
            if isinstance(node.op, ast.BitXor):
                raise _Rejected("use `**` for powers, not `^`")
            raise _Rejected("that operator is not supported")
        left = _eval(node.left, depth + 1)
        right = _eval(node.right, depth + 1)
        if isinstance(node.op, ast.Pow) and abs(right) > MAX_EXPONENT:
            raise _Rejected(f"the exponent is larger than {MAX_EXPONENT}")
        if isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod)) and right == 0:
            raise _Rejected("division by zero")
        try:
            result = operation(left, right)
        except (ArithmeticError, ValueError) as error:
            raise _Rejected(str(error)) from error
        return _check_number(result, depth)

    if isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name) or node.func.id not in _FUNCTIONS:
            raise _Rejected("only sqrt, abs, round, min, max, floor and ceil can be called")
        if node.keywords:
            raise _Rejected("keyword arguments are not supported")
        function = _FUNCTIONS[node.func.id]
        arguments = [_eval(argument, depth + 1) for argument in node.args]
        try:
            result = function(*arguments)
        except (ArithmeticError, ValueError, TypeError) as error:
            raise _Rejected(str(error)) from error
        return _check_number(result, depth)

    raise _Rejected("only arithmetic, parentheses, a few functions and pi/e are allowed")


def _format(value: float | int) -> str:
    if isinstance(value, int):
        return str(value)
    if value == 0:
        return "0"
    if value.is_integer() and abs(value) < 1e15:
        return str(int(value))
    return f"{value:.12g}"


@tool
def calculate(expression: str) -> str:
    """Evaluate one arithmetic expression and return the result.

    Supports `+ - * / // % **`, parentheses, unary minus, the functions
    `sqrt`, `abs`, `round`, `min`, `max`, `floor`, `ceil` and the constants
    `pi`, `e`, `tau`. Use `**` for powers, not `^`. Pass a single expression:
    `(1200 * 1.2) / 4`, `sqrt(144)`, `max(3, 8, 5)`. Use it instead of doing
    arithmetic in your head whenever the numbers matter.
    """
    raw = expression.strip()
    if not raw:
        return "No expression was given. Pass an arithmetic expression, for example `(1200 * 1.2) / 4`."
    if len(raw) > MAX_EXPRESSION_CHARS:
        return f"Could not calculate: the expression is longer than {MAX_EXPRESSION_CHARS} characters."

    try:
        tree = ast.parse(raw, mode="eval")
        value = _eval(tree.body, 0)
    except SyntaxError:
        return f"Could not calculate `{raw}`: the expression is not valid arithmetic."
    except _Rejected as error:
        return f"Could not calculate `{raw}`: {error}."
    except (ArithmeticError, ValueError) as error:
        return f"Could not calculate `{raw}`: {error}."

    return f"{raw} = {_format(value)}"


CALCULATOR_TOOLS = [calculate]
