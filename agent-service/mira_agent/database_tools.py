"""Read-only SQL tools over the three bundled demo databases.

The Database Investigator agent has no web access. It starts from the seed
manifest (database purpose and table names), inspects `sqlite_master` for exact
schemas, then runs single read-only statements against one known file. Database
names are resolved through the manifest, so the model cannot open arbitrary
paths on the server.
"""

from __future__ import annotations

import asyncio
import json
import re
import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path

from langchain_core.tools import tool

from .config import settings

# Statements that can only read. Anything else is rejected before SQLite sees
# it, even though the connection itself is also opened read-only.
READ_ONLY_KEYWORDS = ("SELECT", "WITH")
MAX_CELL_CHARS = 160


@dataclass(frozen=True)
class DemoDatabase:
    key: str
    name: str
    file: str
    purpose: str
    tables: dict[str, int]
    path: Path


def _database_directory() -> Path:
    directory = settings.demo_db_dir
    return directory if directory.is_absolute() else settings.project_dir / directory


def _load_databases() -> list[DemoDatabase]:
    """Reads the manifest produced by `npm run seed:demo`, if it exists."""
    directory = _database_directory()
    manifest_file = directory / "manifest.json"
    try:
        payload = json.loads(manifest_file.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []

    databases: list[DemoDatabase] = []
    for entry in payload.get("databases") or []:
        if not isinstance(entry, dict):
            continue
        file = str(entry.get("file") or "").strip()
        name = str(entry.get("name") or "").strip()
        if not file or not name:
            continue
        path = (directory / file).resolve()
        try:
            path.relative_to(directory.resolve())
        except ValueError:
            # A manifest entry must stay inside DEMO_DB_DIR.
            continue
        tables = entry.get("tables")
        databases.append(
            DemoDatabase(
                key=Path(file).stem.lower(),
                name=name,
                file=file,
                purpose=str(entry.get("purpose") or "").strip(),
                tables={
                    str(table): int(count)
                    for table, count in (tables or {}).items()
                    if isinstance(count, int)
                },
                path=path,
            )
        )
    return databases


def _resolve_database(reference: str) -> DemoDatabase | None:
    """Matches an id, display name or file name, case-insensitively."""
    wanted = Path(reference.strip()).name.lower()
    if wanted.endswith(".db"):
        wanted = wanted[:-3]

    for database in _load_databases():
        candidates = {
            database.key,
            database.name.lower(),
            Path(database.file).stem.lower(),
        }
        if wanted in candidates:
            return database
    return None


def _available(databases: list[DemoDatabase]) -> str:
    return ", ".join(f"`{database.key}`" for database in databases)


def _missing_databases() -> str:
    return (
        "No demo databases are available on this server. "
        "Run `npm run seed:demo` to create them in the configured DEMO_DB_DIR."
    )


def _leading_keyword(statement: str) -> str:
    """First SQL keyword, skipping whitespace and leading comments."""
    rest = statement.lstrip()
    while True:
        if rest.startswith("--"):
            newline = rest.find("\n")
            if newline == -1:
                return ""
            rest = rest[newline + 1 :].lstrip()
            continue
        if rest.startswith("/*"):
            end = rest.find("*/", 2)
            if end == -1:
                return ""
            rest = rest[end + 2 :].lstrip()
            continue
        break
    match = re.match(r"[A-Za-z]+", rest)
    return match.group(0).upper() if match else ""


def _clean_statement(query: str) -> str | None:
    """One read-only statement, or `None` when the input is not allowed."""
    statement = query.strip()
    while statement.endswith(";"):
        statement = statement[:-1].rstrip()
    if not statement:
        return None
    # The driver only takes one statement anyway; rejecting extra semicolons
    # also catches stacked queries after a read-only prefix.
    if ";" in statement:
        return None
    if _leading_keyword(statement) not in READ_ONLY_KEYWORDS:
        return None
    return statement


def _cell(value: object) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bytes):
        return f"<{len(value)} bytes>"
    text = str(value).replace("\r", " ").replace("\n", " ").replace("\t", " ")
    text = text.replace("|", "\\|")
    if len(text) > MAX_CELL_CHARS:
        return text[: MAX_CELL_CHARS - 1] + "…"
    return text


def _format_result(
    database: DemoDatabase,
    statement: str,
    columns: list[str],
    rows: list[tuple[object, ...]],
    truncated: bool,
) -> str:
    lines = [
        f"Database: {database.name} ({database.file})",
        f"SQL: {statement}",
        "",
        "| " + " | ".join(columns) + " |",
        "| " + " | ".join("---" for _ in columns) + " |",
    ]
    for row in rows:
        lines.append("| " + " | ".join(_cell(value) for value in row) + " |")

    if not rows:
        lines.append("")
        lines.append("(no rows)")
    if truncated:
        lines.append("")
        lines.append(
            f"Showing the first {settings.demo_sql_max_rows} rows; "
            "add WHERE or aggregate in SQL for the rest."
        )

    result = "\n".join(lines)
    if len(result) > settings.demo_sql_max_chars:
        result = (
            result[: settings.demo_sql_max_chars].rstrip()
            + "\n\n[truncated: narrow the selected columns or add LIMIT]"
        )
    return result


def _execute(database: DemoDatabase, statement: str) -> str:
    """Runs the statement in a short-lived read-only connection."""
    if not database.path.is_file():
        return (
            f"Database file {database.file} is missing from DEMO_DB_DIR. "
            "Run `npm run seed:demo`."
        )

    uri = f"{database.path.resolve().as_uri()}?mode=ro"
    deadline = time.monotonic() + settings.demo_sql_timeout
    try:
        connection = sqlite3.connect(uri, uri=True, timeout=settings.demo_sql_timeout)
    except sqlite3.Error as error:
        return f"Could not open {database.name}: {error}"

    try:
        connection.execute("PRAGMA query_only = ON")
        # Long cross joins should stop instead of blocking the whole chat run.
        connection.set_progress_handler(
            lambda: 1 if time.monotonic() > deadline else 0,
            10_000,
        )
        cursor = connection.execute(statement)
        if cursor.description is None:
            return (
                "The statement did not return rows. Use SELECT or WITH and "
                "return a result set."
            )
        columns = [str(column[0]) for column in cursor.description]
        rows = cursor.fetchmany(settings.demo_sql_max_rows + 1)
        truncated = len(rows) > settings.demo_sql_max_rows
        rows = rows[: settings.demo_sql_max_rows]
        return _format_result(database, statement, columns, rows, truncated)
    except sqlite3.Error as error:
        message = str(error)
        if "interrupted" in message.lower():
            return (
                f"Query stopped after {settings.demo_sql_timeout:g}s. "
                "Make it smaller: filter rows, select fewer columns, or aggregate."
            )
        return f"SQL error on {database.name}: {message}. Fix the query and try again."
    finally:
        connection.close()


@tool
def list_databases() -> str:
    """List the demo databases this agent can query.

    Returns each database id, its purpose and its tables with row counts. Call
    this first when a question does not name a database, then `describe_schema`
    before writing SQL.
    """
    databases = _load_databases()
    if not databases:
        return _missing_databases()

    lines = ["Available demo databases:"]
    for database in databases:
        tables = ", ".join(
            f"`{table}` ({count:,})" for table, count in database.tables.items()
        )
        lines.append("")
        lines.append(f"- `{database.key}` — {database.name} ({database.file})")
        if database.purpose:
            lines.append(f"  {database.purpose}")
        if tables:
            lines.append(f"  Tables: {tables}")
    return "\n".join(lines)


@tool
def describe_schema(database: str) -> str:
    """Show the CREATE TABLE statements of one demo database.

    `database` is an id from `list_databases`: `recruiting`, `commerce` or
    `support`. Read this before writing SQL so table and column names are exact.
    """
    databases = _load_databases()
    if not databases:
        return _missing_databases()

    resolved = _resolve_database(database)
    if resolved is None:
        return f"Unknown database {database!r}. Available: {_available(databases)}."
    if not resolved.path.is_file():
        return (
            f"Database file {resolved.file} is missing from DEMO_DB_DIR. "
            "Run `npm run seed:demo`."
        )

    uri = f"{resolved.path.resolve().as_uri()}?mode=ro"
    try:
        connection = sqlite3.connect(uri, uri=True)
        try:
            rows = connection.execute(
                "SELECT sql FROM sqlite_master "
                "WHERE type = 'table' AND name NOT LIKE 'sqlite_%' "
                "ORDER BY name"
            ).fetchall()
        finally:
            connection.close()
    except sqlite3.Error as error:
        return f"Could not read the schema of {resolved.name}: {error}"

    statements = [str(row[0]) for row in rows if row[0]]
    if not statements:
        return f"Database {resolved.name} has no tables."

    return f"Schema for {resolved.name} ({resolved.file}):\n\n" + "\n\n".join(
        statements
    )


@tool
async def run_sql(database: str, query: str) -> str:
    """Run one read-only SQL query against one demo database.

    `database` is an id from `list_databases` (`recruiting`, `commerce` or
    `support`). `query` must be a single SELECT or WITH statement; writes,
    PRAGMA, ATTACH and multiple statements are rejected. Results are capped, so
    aggregate or use WHERE and LIMIT for large answers. Dates are ISO text
    (YYYY-MM-DD or YYYY-MM-DDTHH:MM:SSZ) and money is stored in cents.
    """
    databases = _load_databases()
    if not databases:
        return _missing_databases()

    resolved = _resolve_database(database)
    if resolved is None:
        return f"Unknown database {database!r}. Available: {_available(databases)}."

    statement = _clean_statement(query)
    if statement is None:
        return (
            "Only one read-only SELECT or WITH statement is allowed. "
            "Remove semicolons, writes and PRAGMA/ATTACH statements."
        )

    return await asyncio.to_thread(_execute, resolved, statement)


DATABASE_TOOLS = [list_databases, describe_schema, run_sql]

DATABASE_TOOL_NAMES = frozenset(tool.name for tool in DATABASE_TOOLS)
