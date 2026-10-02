"""Web tools for the agent, backed by a self-hosted SearXNG instance.

`search_web` asks SearXNG for JSON results; `fetch_page` downloads one result
and reduces it to readable text. Both are plain LangChain tools, so the graph
stays a normal tool-calling loop and the model decides when to use them.
"""

from __future__ import annotations

import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

import httpx
from langchain_core.tools import tool

from .config import settings

# The instance's limiter rejects non-browser clients (curl defaults get 429),
# so every request carries the headers a real browser sends.
BROWSER_UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
)
SEARCH_HEADERS = {
    "User-Agent": BROWSER_UA,
    "Accept": "text/html, application/json;q=0.9",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-Dest": "empty",
}
FETCH_HEADERS = {
    "User-Agent": BROWSER_UA,
    "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-Dest": "document",
}

# Tags whose contents are never part of the readable page.
SKIP_TAGS = {
    "script",
    "style",
    "noscript",
    "svg",
    "template",
    "iframe",
    "head",
    "form",
    "nav",
    "footer",
}
# Void tags never get a closing tag, so they must not open a skip block.
VOID_TAGS = {"br", "img", "hr", "meta", "link", "input", "source", "wbr"}
BLOCK_TAGS = {
    "p",
    "div",
    "section",
    "article",
    "h1",
    "h2",
    "h3",
    "h4",
    "li",
    "tr",
    "blockquote",
    "pre",
}


def _auth() -> httpx.BasicAuth | None:
    raw = settings.searxng_auth
    if not raw:
        return None
    username, _, password = raw.partition(":")
    return httpx.BasicAuth(username, password)


def _unreachable(url: str, error: str) -> str:
    return (
        f"Web access failed for {url}: {error}. "
        "Tell the user the tool did not return data instead of inventing an answer."
    )


class _TextExtractor(HTMLParser):
    """Readable text of an HTML document, without scripts and navigation."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.title: list[str] = []
        self._skip_depth = 0
        self._in_title = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "title":
            self._in_title = True
            return
        if tag in SKIP_TAGS and tag not in VOID_TAGS:
            self._skip_depth += 1
            return
        if tag in BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
            return
        if tag in SKIP_TAGS and tag not in VOID_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if tag in BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title.append(data)
            return
        if self._skip_depth:
            return
        self.parts.append(data)

    def text(self) -> str:
        return re.sub(r"[ \t\r\f\v]+", " ", "".join(self.parts))

    def heading(self) -> str:
        return re.sub(r"\s+", " ", "".join(self.title)).strip()


def _clean(text: str) -> str:
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.split("\n")]
    return "\n".join(line for line in lines if line)


def _host(url: str) -> str:
    return urlsplit(url).hostname or url


@tool
async def search_web(query: str) -> str:
    """Search the web for current facts, news, prices, releases and sources.

    Use it before answering anything that may have changed since training.
    Returns numbered results with title, URL and snippet. Follow up with
    `fetch_page` when the snippet is not enough.
    """
    if not settings.searxng_url:
        return "Web search is not configured on this server (SEARXNG_URL is empty)."

    url = f"{settings.searxng_url}/search"
    try:
        async with httpx.AsyncClient(
            timeout=settings.http_timeout,
            headers=SEARCH_HEADERS,
            auth=_auth(),
            follow_redirects=True,
        ) as client:
            response = await client.get(
                url,
                params={"q": query, "format": "json", "safesearch": "0"},
            )
    except httpx.HTTPError as error:
        return _unreachable(settings.searxng_url, str(error))

    if response.status_code == 429:
        return (
            "Web search failed: the SearXNG instance is rate limiting requests "
            "(HTTP 429). Ask the user to retry in a minute."
        )
    if response.status_code >= 400:
        return (
            f"Web search failed: SearXNG returned HTTP {response.status_code}. "
            "Check SEARXNG_URL, the JSON format setting and access rules."
        )

    try:
        payload = response.json()
    except ValueError:
        return (
            "Web search failed: SearXNG did not return JSON. "
            "Enable the json format in searxng settings.yml (search.formats)."
        )

    results = payload.get("results") or []
    limit = max(1, settings.searxng_results)
    lines: list[str] = []
    for index, result in enumerate(results[:limit], start=1):
        if not isinstance(result, dict):
            continue
        title = str(result.get("title") or "Untitled").strip()
        link = str(result.get("url") or "").strip()
        snippet = re.sub(r"\s+", " ", str(result.get("content") or "")).strip()
        if not link:
            continue
        lines.append(f"{index}. {title}\n   {link}")
        if snippet:
            lines.append(f"   {snippet}")

    if not lines:
        return f"No results for {query!r}."

    return f"Search results for {query!r}:\n\n" + "\n".join(lines)


@tool
async def fetch_page(url: str) -> str:
    """Open one search result and return its readable text.

    Use it on the most relevant URLs from `search_web` before citing them.
    """
    parsed = urlsplit(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return "fetch_page needs an absolute http(s) URL."

    try:
        async with httpx.AsyncClient(
            timeout=settings.http_timeout,
            headers=FETCH_HEADERS,
            follow_redirects=True,
        ) as client:
            response = await client.get(url)
    except httpx.HTTPError as error:
        return _unreachable(url, str(error))

    if response.status_code >= 400:
        return f"Fetching {url} failed: HTTP {response.status_code}."

    content_type = response.headers.get("content-type", "")
    raw = response.text

    if "html" in content_type or raw.lstrip().startswith("<"):
        extractor = _TextExtractor()
        try:
            extractor.feed(raw)
        except Exception:
            # Malformed markup should not fail the whole run.
            pass
        title = extractor.heading()
        body = _clean(extractor.text())
    else:
        title = ""
        body = _clean(raw)

    if not body:
        return f"Fetched {url}, but no readable text was found."

    limit = max(500, settings.fetch_max_chars)
    truncated = len(body) > limit
    body = body[:limit]
    if truncated:
        body += "\n\n[truncated]"

    header = f"Page: {url}\nSite: {_host(url)}"
    if title:
        header += f"\nTitle: {title}"
    return f"{header}\n\n{body}"


WEB_TOOLS = [search_web, fetch_page]
