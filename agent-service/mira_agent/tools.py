"""Web tools for the agent, backed by a self-hosted SearXNG instance.

`search_web` asks SearXNG for JSON results; `fetch_page` downloads one result
and reduces it to readable text. Both are plain LangChain tools, so the graph
stays a normal tool-calling loop and the model decides when to use them.
"""

from __future__ import annotations

import asyncio
import ipaddress
import re
import socket
from html.parser import HTMLParser
from urllib.parse import SplitResult, urljoin, urlsplit, urlunsplit

import httpx
from langchain_core.tools import tool

from .config import settings

# A page fetched for the model is untrusted input, so the request itself is
# constrained: only normal web ports, only public addresses, bounded redirects
# and a bounded body. Without this, `fetch_page` would be an SSRF primitive
# that reaches loopback, private networks and cloud metadata endpoints.
MAX_REDIRECTS = 3
MAX_BODY_BYTES = 2_000_000
REDIRECT_STATUSES = {301, 302, 303, 307, 308}


class _Blocked(ValueError):
    """The URL is outside what `fetch_page` is allowed to request."""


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


def _is_public_address(address: str) -> bool:
    """True only for routable public addresses.

    `is_global` already excludes loopback, private, link-local, reserved and
    multicast ranges; the explicit checks keep the intent readable and guard
    against future changes in the stdlib classification.
    """
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return False
    return ip.is_global and not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_multicast
        or ip.is_unspecified
    )


async def _resolve_public_host(host: str, port: int) -> str | None:
    """First address of a host, or `None` if any answer is not public.

    Resolving here and connecting to the returned address keeps the checked
    address and the requested address the same, so a DNS answer that changes
    between the check and the request cannot slip past the filter.
    """

    def resolve() -> list[str]:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        return [info[4][0] for info in infos]

    try:
        addresses = await asyncio.to_thread(resolve)
    except (OSError, UnicodeError):
        return None

    if not addresses:
        return None
    if not all(_is_public_address(address) for address in addresses):
        return None
    return addresses[0]


def _default_port(scheme: str) -> int:
    return 443 if scheme == "https" else 80


def _host_header(parts: SplitResult) -> str:
    host = parts.hostname or ""
    if ":" in host:
        host = f"[{host}]"
    if parts.port in (None, _default_port(parts.scheme)):
        return host
    return f"{host}:{parts.port}"


def _pinned_url(parts: SplitResult, address: str) -> str:
    """The same request, addressed by the already checked IP."""
    host = f"[{address}]" if ":" in address else address
    if parts.port not in (None, _default_port(parts.scheme)):
        host = f"{host}:{parts.port}"
    return urlunsplit((parts.scheme, host, parts.path or "/", parts.query, ""))


async def _public_target(url: str) -> tuple[SplitResult, str]:
    """Validate one hop and return its parts with the resolved public IP."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise _Blocked("an absolute http(s) URL is required")
    if parts.username or parts.password:
        raise _Blocked("URLs with embedded credentials are not allowed")
    try:
        port = parts.port
    except ValueError as error:
        raise _Blocked("the port is not valid") from error
    if port not in (None, 80, 443):
        raise _Blocked("only ports 80 and 443 are allowed")

    address = await _resolve_public_host(
        parts.hostname, port or _default_port(parts.scheme)
    )
    if address is None:
        raise _Blocked("the host does not resolve to a public address")
    return parts, address


def _decode_body(body: bytes, content_type: str) -> str:
    charset = ""
    for parameter in content_type.split(";")[1:]:
        key, _, value = parameter.strip().partition("=")
        if key.lower() == "charset":
            charset = value.strip().strip("\"'")
    try:
        return body.decode(charset or "utf-8", errors="replace")
    except LookupError:
        return body.decode("utf-8", errors="replace")


async def _read_capped(response: httpx.Response) -> tuple[bytes, bool]:
    """Reads at most `MAX_BODY_BYTES`; the rest is dropped unread."""
    chunks: list[bytes] = []
    size = 0
    truncated = False

    async for chunk in response.aiter_bytes():
        remaining = MAX_BODY_BYTES - size
        if remaining <= 0:
            truncated = True
            break
        if len(chunk) > remaining:
            chunks.append(chunk[:remaining])
            size += remaining
            truncated = True
            break
        chunks.append(chunk)
        size += len(chunk)

    return b"".join(chunks), truncated


async def _fetch_bytes(url: str) -> tuple[str, str, bytes, bool]:
    """One public page, following redirects only onto other public URLs.

    Returns `(final_url, content_type, body, truncated)`.
    """
    current = url
    async with httpx.AsyncClient(
        timeout=settings.http_timeout,
        headers=FETCH_HEADERS,
        follow_redirects=False,
    ) as client:
        for _ in range(MAX_REDIRECTS + 1):
            parts, address = await _public_target(current)
            extensions = (
                {"sni_hostname": parts.hostname}
                if parts.scheme == "https"
                else None
            )
            async with client.stream(
                "GET",
                _pinned_url(parts, address),
                headers={"Host": _host_header(parts)},
                extensions=extensions,
            ) as response:
                if response.status_code in REDIRECT_STATUSES:
                    location = response.headers.get("location")
                    if not location:
                        raise _Blocked("the redirect has no Location header")
                    current = urljoin(current, location)
                    continue
                if response.status_code >= 400:
                    raise _Blocked(f"the server returned HTTP {response.status_code}")
                body, truncated = await _read_capped(response)
                return (
                    current,
                    response.headers.get("content-type", ""),
                    body,
                    truncated,
                )

    raise _Blocked("too many redirects")


@tool
async def fetch_page(url: str) -> str:
    """Open one search result and return its readable text.

    Use it on the most relevant URLs from `search_web` before citing them.
    Only public http(s) pages on ports 80 and 443 can be opened.
    """
    try:
        final_url, content_type, body, truncated_body = await _fetch_bytes(url)
    except _Blocked as error:
        return f"Fetching {url} is not allowed: {error}."
    except httpx.HTTPError as error:
        return _unreachable(url, str(error))

    raw = _decode_body(body, content_type)

    if "html" in content_type or raw.lstrip().startswith("<"):
        extractor = _TextExtractor()
        try:
            extractor.feed(raw)
        except Exception:
            # Malformed markup should not fail the whole run.
            pass
        title = extractor.heading()
        text = _clean(extractor.text())
    else:
        title = ""
        text = _clean(raw)

    if not text:
        return f"Fetched {final_url}, but no readable text was found."

    limit = max(500, settings.fetch_max_chars)
    truncated = len(text) > limit or truncated_body
    text = text[:limit]
    if truncated:
        text += "\n\n[truncated]"

    header = f"Page: {final_url}\nSite: {_host(final_url)}"
    if title:
        header += f"\nTitle: {title}"
    return f"{header}\n\n{text}"


WEB_TOOLS = [search_web, fetch_page]
