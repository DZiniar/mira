"""Project-document tools for the Document Analyst agent.

The Node API already checks that the conversation belongs to the user's
project, turns the uploads into Markdown and sends that text with the run. The
service never reads the auth database: it only sees the documents of the
project the chat lives in.

Long files are split into parts. `search_documents` scores those parts by
keyword overlap, so the model reads the passages that matter instead of the
whole project; `read_document` opens one part when a match needs more context.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from langchain_core.tools import BaseTool, tool

# A part is small enough to stay cheap in the prompt and large enough to keep
# a heading with its paragraph.
PART_CHARS = 1000
# Search returns the best passages, not the whole project.
DEFAULT_MATCHES = 5
MAX_MATCHES = 10
# Words shorter than this are mostly articles and prepositions.
MIN_TERM_CHARS = 3


@dataclass(frozen=True)
class KnowledgeSource:
    """One project file exactly as the API sent it."""

    id: str
    name: str
    text: str
    truncated: bool = False


@dataclass(frozen=True)
class Part:
    source: KnowledgeSource
    number: int
    text: str


class KnowledgeBase:
    """The project documents of one conversation, split into searchable parts."""

    def __init__(
        self,
        sources: list[KnowledgeSource],
        project_name: str = "",
        truncated: bool = False,
    ) -> None:
        self.project_name = project_name
        self.truncated = truncated
        # Files with no readable text would only add noise to the catalog.
        self.sources = [source for source in sources if source.text.strip()]
        self.parts = [
            part
            for source in self.sources
            for part in _split_source(source)
        ]

    def is_empty(self) -> bool:
        return not self.sources

    def catalog(self) -> str:
        if self.is_empty():
            return (
                "No documents are attached to this project conversation. "
                "Ask the user to upload files to the project, then try again."
            )

        heading = (
            f'Project "{self.project_name}" has {len(self.sources)} '
            f"{'document' if len(self.sources) == 1 else 'documents'}:"
            if self.project_name
            else f"{len(self.sources)} project "
            f"{'document' if len(self.sources) == 1 else 'documents'}:"
        )
        lines = [heading]
        for source in self.sources:
            count = sum(1 for part in self.parts if part.source.id == source.id)
            line = f"- `{source.name}` — {count} {'part' if count == 1 else 'parts'}"
            if source.truncated:
                line += " (only the beginning was sent to the agent)"
            lines.append(line)
        if self.truncated:
            lines.append(
                "Some files were left out or cut because the project is larger "
                "than the agent can load at once."
            )
        return "\n".join(lines)

    def search(self, query: str, limit: int = DEFAULT_MATCHES) -> str:
        if self.is_empty():
            return self.catalog()

        terms = _terms(query)
        if not terms:
            return f"Search needs a word or two, not {query!r}."

        phrase = " ".join(query.casefold().split())
        scored: list[tuple[float, Part]] = []
        for part in self.parts:
            haystack = part.text.casefold()
            name = part.source.name.casefold()
            score = float(sum(haystack.count(term) for term in terms))
            # A file name match is a stronger hint than a passing mention.
            score += 3 * sum(name.count(term) for term in terms)
            if len(phrase) >= 4 and phrase in haystack:
                score += 5
            if score > 0:
                scored.append((score, part))

        if not scored:
            return (
                f"No passages in the project documents match {query!r}. "
                "Try fewer or different keywords, or call `list_documents`."
            )

        scored.sort(key=lambda item: (-item[0], item[1].source.name, item[1].number))
        limit = max(1, min(limit, MAX_MATCHES))
        lines = [f"Passages matching {query!r}:"]
        for rank, (_, part) in enumerate(scored[:limit], start=1):
            lines.append("")
            lines.append(
                f"{rank}. `{part.source.name}` · part {part.number}:"
            )
            lines.append(part.text)
        if len(scored) > limit:
            lines.append("")
            lines.append(
                f"{len(scored) - limit} more matching part(s); narrow the query "
                "or use `read_document` for a specific file."
            )
        return "\n".join(lines)

    def read(self, document: str, part: int = 1) -> str:
        if self.is_empty():
            return self.catalog()

        source = self._resolve(document)
        if source is None:
            names = ", ".join(f"`{item.name}`" for item in self.sources)
            return f"Unknown document {document!r}. Available: {names}."

        parts = [item for item in self.parts if item.source.id == source.id]
        if not parts:
            return f"`{source.name}` has no readable text."

        part = max(1, part)
        if part > len(parts):
            return (
                f"`{source.name}` has {len(parts)} "
                f"{'part' if len(parts) == 1 else 'parts'}; "
                f"part {part} does not exist."
            )

        current = parts[part - 1]
        header = f"`{source.name}` — part {part} of {len(parts)}"
        if source.truncated:
            header += " (the file was cut when it was sent to the agent)"
        lines = [header, "", current.text]
        if part < len(parts):
            lines.extend(
                [
                    "",
                    f"Next: `read_document(document={source.name!r}, part={part + 1})`.",
                ]
            )
        return "\n".join(lines)

    def _resolve(self, reference: str) -> KnowledgeSource | None:
        wanted = reference.strip().casefold()
        if not wanted:
            return None

        for source in self.sources:
            if source.name.casefold() == wanted:
                return source

        # Models often drop the extension or use a short title instead of the
        # full file name.
        wanted_stem = wanted.rsplit(".", 1)[0]
        for source in self.sources:
            stem = source.name.casefold().rsplit(".", 1)[0]
            if stem == wanted_stem:
                return source

        matches = [
            source for source in self.sources if wanted in source.name.casefold()
        ]
        return matches[0] if len(matches) == 1 else None


def _terms(query: str) -> list[str]:
    """Distinct search terms, case-folded and without very short words."""
    words = re.findall(r"\w+", query.casefold())
    return list(dict.fromkeys(word for word in words if len(word) >= MIN_TERM_CHARS))


def _split_source(source: KnowledgeSource) -> list[Part]:
    """Splits one document into paragraph-aligned parts of bounded size."""
    blocks = [
        block.strip()
        for block in re.split(r"\n\s*\n", source.text)
        if block.strip()
    ]

    texts: list[str] = []
    current = ""
    for block in blocks:
        for piece in _wrap(block):
            candidate = f"{current}\n\n{piece}" if current else piece
            if len(candidate) <= PART_CHARS:
                current = candidate
                continue
            if current:
                texts.append(current)
            current = piece
    if current:
        texts.append(current)

    return [
        Part(source=source, number=number, text=text)
        for number, text in enumerate(texts, start=1)
    ]


def _wrap(block: str) -> list[str]:
    """Breaks one oversized paragraph by words, keeping every piece bounded."""
    if len(block) <= PART_CHARS:
        return [block]

    pieces: list[str] = []
    current: list[str] = []
    length = 0
    for word in block.split():
        extra = len(word) + (1 if current else 0)
        if current and length + extra > PART_CHARS:
            pieces.append(" ".join(current))
            current = [word]
            length = len(word)
        else:
            current.append(word)
            length += extra
    if current:
        pieces.append(" ".join(current))
    return pieces


def build_document_tools(base: KnowledgeBase) -> list[BaseTool]:
    """The Document Analyst tool set, bound to this conversation's project."""

    @tool
    def list_documents() -> str:
        """List the files uploaded to this project.

        Call it when the question is broad, or when you do not know which file
        holds the answer, before searching.
        """
        return base.catalog()

    @tool
    def search_documents(query: str, limit: int = DEFAULT_MATCHES) -> str:
        """Find the project passages that best match a short keyword query.

        Returns the matching passages with the document name and part number.
        Cite them as `[document, part N]` and use `read_document` when a
        passage needs more context. Search with keywords, not a full sentence.
        """
        return base.search(query, limit)

    @tool
    def read_document(document: str, part: int = 1) -> str:
        """Read one part of a project document.

        `document` is a file name from `list_documents` or a search result.
        Long files are split into parts; read them in order only as needed.
        """
        return base.read(document, part)

    return [list_documents, search_documents, read_document]


DOCUMENT_TOOL_NAMES = frozenset(
    {"list_documents", "search_documents", "read_document"}
)
