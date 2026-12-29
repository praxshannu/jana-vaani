#!/usr/bin/env python3
"""Keeps the Sarvam knowledge bases in step with data/inbox/.

    python3 updater/agent.py          # check every 60 seconds
    python3 updater/agent.py --once   # check once, then stop (GitHub Actions runs this)

data/inbox/ goes to KB_ID (Andhra Pradesh) and data/inbox/national/ to KB_ID_NATIONAL.
Needs SARVAM_API_KEY, ORG_ID, WORKSPACE_ID and KB_ID, from the environment or from .env at
the repo root. The key is a Voice Agents key (Settings > API Key), not the api.sarvam.ai key.
What was uploaded is remembered in updater/state/, which is committed: no key is in it.
API reference: https://docs.sarvam.ai/voice-agents/api/knowledge-bases/overview.md
"""

import argparse
import hashlib
import http.client
import json
import logging
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import urlencode, urlsplit

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://apps.sarvam.ai/api/sarvam-kb/v1"
CHECK_EVERY = 60  # seconds
MAX_BYTES = 100 * 1024 * 1024
REQUIRED = ("SARVAM_API_KEY", "ORG_ID", "WORKSPACE_ID", "KB_ID")
MIME_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".csv": "text/csv",
    ".txt": "text/plain",
    ".md": "text/markdown",
}
CONTAINER_KEYS = ("records", "items", "data", "works", "updates")
VILLAGE_KEYS = {"village", "villagename", "gramam", "place", "grampanchayat",
                "grampanchayatname", "gpname", "panchayat", "panchayatname"}

SECRETS = set()


class MaskSecrets(logging.Filter):
    """Replaces the API key with *** in anything that gets logged."""

    def filter(self, record):
        message = record.getMessage()
        for secret in SECRETS:
            message = message.replace(secret, "***")
        record.msg, record.args = message, ()
        return True


log = logging.getLogger("updater")
log.setLevel(logging.INFO)
log.addFilter(MaskSecrets())


# --- settings ---------------------------------------------------------------

def load_env(path):
    values = {}
    path = Path(path)
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line.startswith("#") or "=" not in line:
            continue
        key, value = (part.strip() for part in line.split("=", 1))
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        else:
            value = value.split(" #")[0].rstrip()
        values[key.removeprefix("export ").strip()] = value
    return values


# --- turning inbox files into uploads ---------------------------------------

def _plain(key):
    return key.lower().replace("_", "").replace("-", "").replace(" ", "")


def _label(value):
    """A short readable name from a string or from something like {"te": .., "en": ..}."""
    if isinstance(value, dict):
        value = value.get("en") or value.get("name") or next(
            (v for v in value.values() if isinstance(v, str) and v), None)
    return value.strip() if isinstance(value, str) else None


def _village(record):
    for key, value in record.items():
        if _plain(key) in VILLAGE_KEYS and _label(value):
            return _label(value)
    return None


def _text(value):
    if isinstance(value, bool):
        return "true" if value else "false"
    return " ".join(str(value).split())


def _fields(value, name=""):
    """Flattens nested JSON into (name, text) pairs. Empty values are left out."""
    if isinstance(value, dict):
        for key, inner in value.items():
            yield from _fields(inner, f"{name} {key}".strip())
    elif isinstance(value, list):
        if any(isinstance(item, (dict, list)) for item in value):
            for number, inner in enumerate(value, 1):
                yield from _fields(inner, f"{name} {number}")
        elif value:
            yield name, ", ".join(_text(item) for item in value if item is not None)
    elif value is not None and value != "":
        yield name, _text(value)


def json_to_markdown(text):
    """Returns (markdown, search query). Every record repeats its village name.

    Raises ValueError rather than guessing when a record has no village name.
    """
    # Numbers are kept as written, so no digit changes on the way through.
    value = json.loads(text, parse_int=str, parse_float=str)
    shared = {}
    if isinstance(value, list):
        records = value
    elif isinstance(value, dict):
        # A file may be one record, or a wrapper around a list of them.
        lists = [k for k, v in value.items()
                 if isinstance(v, list) and v and all(isinstance(i, dict) for i in v)]
        others_are_plain = all(not isinstance(v, (dict, list))
                               for k, v in value.items() if k not in lists)
        if len(lists) == 1 and (lists[0] in CONTAINER_KEYS or others_are_plain or _village(value)):
            records = value[lists[0]]
            shared = {k: v for k, v in value.items() if k != lists[0]}
        else:
            records = [value]
    else:
        raise ValueError("expected a JSON object or a list of objects")
    if not records:
        raise ValueError("there are no records in it")

    shared_village = _village(shared)
    shared = {k: v for k, v in shared.items() if _plain(k) not in VILLAGE_KEYS}
    # Plain values describe every record. Anything bigger is written once, at the end.
    extra = {k: v for k, v in shared.items() if isinstance(v, (dict, list))}
    shared = {k: v for k, v in shared.items() if k not in extra}
    sections, query = ["# Village records"], None
    for number, record in enumerate(records, 1):
        if not isinstance(record, dict):
            raise ValueError(f"record {number} is not an object")
        ident = _label(record.get("id"))
        village = _village(record) or shared_village
        if not village:
            which = f"record {number}" + (f" ({ident})" if ident else "")
            raise ValueError(f'{which} has no village name; add a "village" field')
        title = (_label(record.get("title")) or _label(record.get("name"))
                 or ident or f"record {number}")
        lines = [f"## Village: {village} - {title}", "", f"- Village: {village}"]
        if any(_text(part.get("isDemo")).lower() == "true"
               for part in (shared, record, record.get("source")) if isinstance(part, dict)):
            lines.append("- DEMO DATA: sample figures, not a real government record")
        lines += [f"- {name}: {content}" for name, content in _fields({**shared, **record})]
        sections.append("\n".join(lines))
        query = query or f"{village} {title}"
    if extra and shared_village:
        lines = [f"## Village: {shared_village} - other details", "",
                 f"- Village: {shared_village}"]
        lines += [f"- {name}: {content}" for name, content in _fields({**shared, **extra})]
        sections.append("\n".join(lines))
    elif extra:  # no single village to put on it, so keep it unlabelled
        sections.append("\n".join(f"- {name}: {content}" for name, content in _fields(extra)))
    return "\n\n".join(sections) + "\n", query


def prepare(name, raw):
    """Returns (upload name, bytes, mime type, search query) for an inbox file."""
    if not raw:
        raise ValueError("the file is empty")
    suffix = Path(name).suffix.lower()
    data, query = raw, ""
    if suffix == ".json":
        markdown, query = json_to_markdown(raw.decode("utf-8-sig"))
        name, data, suffix = name + ".md", markdown.encode(), ".md"
    elif suffix in (".txt", ".md", ".csv"):
        lines = [line.strip("# \t") for line in raw.decode("utf-8-sig", "replace").splitlines()]
        lines = [line for line in lines if line]
        if suffix == ".csv":
            lines = lines[1:] or lines  # skip the header row
        query = lines[0] if lines else ""
    if len(data) > MAX_BYTES:
        raise ValueError("it is larger than 100 MiB")
    query = query or Path(name).stem.replace("_", " ").replace("-", " ")
    return name, data, MIME_TYPES[suffix], query[:200]


# --- the Sarvam knowledge base API ------------------------------------------

class ApiError(Exception):
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status


# Sarvam's storage answers 403 to a caller that does not say what it is.
USER_AGENT = "JanaVaani-Updater/1.0"
now = time.monotonic


def http_call(method, url, body=None, headers=None, timeout=60):
    """Sends the given headers and our name. Redirects are not followed."""
    parts = urlsplit(url)
    secure = parts.scheme == "https"
    connection = (http.client.HTTPSConnection if secure else http.client.HTTPConnection)(
        parts.netloc, timeout=timeout)
    try:
        target = parts.path + (f"?{parts.query}" if parts.query else "")
        connection.request(method, target, body=body,
                           headers={"User-Agent": USER_AGENT, **(headers or {})})
        response = connection.getresponse()
        return response.status, response.read()
    except (OSError, http.client.HTTPException) as error:
        raise ApiError(f"{method} could not connect: {type(error).__name__}: {error}") from None
    finally:
        connection.close()


def _error_detail(raw):
    try:
        error = json.loads(raw)["error"]
        return str((error.get("data") or {}).get("details") or error.get("message"))[:300]
    except (ValueError, KeyError, TypeError, AttributeError):
        return ""


def _storage_detail(raw):
    """Why storage refused: the XML code and message, else the start of the body."""
    text = raw.decode("utf-8", "replace")[:4000]
    found = [re.search(rf"<{tag}>([^<]{{1,120}})</{tag}>", text) for tag in ("Code", "Message")]
    named = " ".join(match.group(1) for match in found if match)
    # Anything after "?" is dropped, so a signed address is never logged.
    return named or " ".join(re.sub(r"\?\S+", "?...", text).split())[:150]


class KeyRefused(ApiError):
    """Every other call would fail the same way, so the check stops here."""


class KnowledgeBase:
    def __init__(self, api_key, org_id, workspace_id, kb_id, base_url=BASE_URL):
        self.api_key = api_key
        self.kb_id = kb_id
        self.root = f"{base_url}/orgs/{org_id}/workspaces/{workspace_id}/kb"

    def _call(self, method, path, payload=None):
        headers = {"X-API-Key": self.api_key}
        body = None
        if payload is not None:
            body = json.dumps(payload).encode()
            headers["Content-Type"] = "application/json"
        status, raw = http_call(method, self.root + path, body, headers)
        if status >= 300:
            route = path.split("?")[0]
            kind = KeyRefused if status in (401, 403) else ApiError
            raise kind(f"{method} {route}: HTTP {status} {_error_detail(raw)}", status)
        return json.loads(raw) if raw else None

    def start(self, filename, data, mime_type):
        return self._call("POST", f"/{self.kb_id}/files", {
            "filename": filename,
            "size_bytes": len(data),
            "content_hash": "sha256:" + hashlib.sha256(data).hexdigest(),
            "mime_type": mime_type,
        })

    def send(self, upload, data):
        # A signed storage address: it gets the listed headers and never the API key.
        status, raw = http_call(upload.get("method") or "PUT", upload["url"], data,
                                dict(upload.get("headers") or {}), timeout=600)
        if status >= 300:
            raise ApiError(f"sending the bytes: HTTP {status} {_storage_detail(raw)}", status)

    def complete(self, file_id, upload_token):
        return self._call("POST", f"/{self.kb_id}/files/{file_id}/complete",
                          {"upload_token": upload_token})

    def get(self, file_id):
        return self._call("GET", f"/{self.kb_id}/files/{file_id}")

    def ids_named(self, filename):
        ids, offset = [], 0
        while True:
            page = self._call("GET", f"/{self.kb_id}/files?"
                              + urlencode({"offset": offset, "limit": 100}))
            ids += [item["id"] for item in page["items"] if item["filename"] == filename]
            offset += len(page["items"])
            if not page["items"] or offset >= page["total"]:
                return ids

    def delete(self, file_id):
        self._call("DELETE", f"/{self.kb_id}/files/{file_id}")

    def search(self, query, file_id):
        return self._call("POST", "/search", {
            "query": query, "kb_ids": [self.kb_id], "file_id": file_id, "top_k": 3})


# --- keeping the two in step ------------------------------------------------

class Agent:
    """State is one entry per inbox file name:

    sha      SHA-256 of the inbox file that the entry describes
    status   uploading, ingesting, ready, failed, duplicate or rejected
    file_id  the knowledge base file made from that content, if any
    old      earlier file ids to delete once a newer one is ready
    """

    def __init__(self, api_key, org_id, workspace_id, kb_id,
                 inbox=ROOT / "data" / "inbox", state_path=ROOT / "updater" / "state.json",
                 base_url=BASE_URL, poll_seconds=5, max_wait=600, min_age=5,
                 stop_at=None):
        if len(api_key) >= 8:
            SECRETS.add(api_key)
        self.kb = KnowledgeBase(api_key, org_id, workspace_id, kb_id, base_url)
        self.kb_root = self.kb.root
        self.inbox = Path(inbox)
        self.state_path = Path(state_path)
        self.poll_seconds = poll_seconds
        self.max_wait = max_wait
        self.min_age = min_age
        self.stop_at = stop_at  # no file is started after this moment
        self.ignored = set()
        self.files = {}
        if self.state_path.exists():
            state = json.loads(self.state_path.read_text(encoding="utf-8"))
            if state.get("kb_id", kb_id) == kb_id:  # a new knowledge base starts empty
                self.files = state["files"]

    def _save(self):
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.state_path.with_name(self.state_path.name + ".tmp")
        temporary.write_text(json.dumps({"kb_id": self.kb.kb_id, "files": self.files},
                                        indent=2, ensure_ascii=False) + "\n",
                             encoding="utf-8")
        os.replace(temporary, self.state_path)

    def scan_once(self):
        self.inbox.mkdir(parents=True, exist_ok=True)
        present = sorted(p for p in self.inbox.iterdir()
                         if p.is_file() and not p.name.startswith((".", "~$")))
        log.info("checking %s: %d file(s)", self.inbox, len(present))
        for at, path in enumerate(present):
            if self.stop_at is not None and now() > self.stop_at:
                log.info("time is up: %d file(s) left for the next run", len(present) - at)
                break
            try:
                self._handle(path)
            except KeyRefused:
                self._save()
                raise
            except Exception as error:  # one bad file must not stop the others
                log.error("%s: %s (will try again at the next check)", path.name, error)
            self._save()
        for name, entry in self.files.items():
            if not entry.get("removed") and not (self.inbox / name).exists():
                entry["removed"] = True
                log.info("%s: no longer in the inbox; anything uploaded from it is kept "
                         "in the knowledge base", name)
        self._save()

    def _handle(self, path):
        name = path.name
        if path.suffix.lower() not in (*MIME_TYPES, ".json"):
            if name not in self.ignored:
                self.ignored.add(name)
                log.warning("%s: skipped, only PDF, DOCX, CSV, TXT, MD and JSON are accepted", name)
            return
        if self.min_age and time.time() - path.stat().st_mtime < self.min_age:
            log.info("%s: changed moments ago, waiting for the next check", name)
            return

        raw = path.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        entry = self.files.get(name) or self._adopt_renamed(name, digest)
        if entry and entry["sha"] == digest:
            entry.pop("removed", None)
            self._resume(name, raw, entry)
            return
        old = []
        if entry:
            old = entry["old"] + ([entry["file_id"]] if entry["file_id"] else [])
            log.info("%s: %s", name, "content changed" if entry["sha"] else "uploading again")
        else:
            log.info("%s: new file", name)
        self._upload(name, raw, digest, old)

    def _adopt_renamed(self, name, digest):
        for other, entry in self.files.items():
            if entry["sha"] == digest and entry["file_id"] and not (self.inbox / other).exists():
                log.info("%s: renamed from %s, same content, not uploaded again", name, other)
                self.files[name] = self.files.pop(other)
                return self.files[name]
        return None

    def _has_ready_copy(self, name, digest):
        return any(entry["sha"] == digest and entry["status"] == "ready"
                   for other, entry in self.files.items() if other != name)

    def _resume(self, name, raw, entry):
        status = entry["status"]
        if status == "ready":
            self._remove_old(name)
        elif status == "duplicate" and self._has_ready_copy(name, entry["sha"]):
            self._remove_old(name)
        elif status == "ingesting":
            self._finish(name)
        elif status == "uploading":
            log.info("%s: the last upload did not finish, removing %s and sending again",
                     name, entry["file_id"])
            try:
                self.kb.delete(entry["file_id"])
            except ApiError as error:
                if error.status != 404:
                    raise
            self._upload(name, raw, entry["sha"], entry["old"])

    def _upload(self, name, raw, digest, old):
        entry = {"sha": digest, "status": "rejected", "file_id": None, "old": old}
        try:
            upload_name, data, mime_type, query = prepare(name, raw)
        except ValueError as error:
            self.files[name] = entry
            log.error("%s: not uploaded, %s", name, error)
            return

        log.info("%s: starting upload as %s (%d bytes)", name, upload_name, len(data))
        try:
            started = self.kb.start(upload_name, data, mime_type)
        except ApiError as error:
            if error.status != 409:
                raise
            entry["status"] = "duplicate"
            self.files[name] = entry
            log.info("%s: this content is already in the knowledge base, skipped", name)
            if self._has_ready_copy(name, digest):
                self._remove_old(name)
            elif old:
                log.warning("%s: the earlier version (%s) is still in the knowledge base",
                            name, ", ".join(old))
            return

        entry.update(status="uploading", file_id=started["file_id"],
                     upload_name=upload_name, query=query)
        self.files[name] = entry
        self._save()
        self.kb.send(started["upload"], data)
        log.info("%s: bytes sent", name)
        self.kb.complete(entry["file_id"], started["upload_token"])
        log.info("%s: upload completed, waiting for ingestion", name)
        entry["status"] = "ingesting"
        self._save()
        self._finish(name)

    def _wait(self, file_id):
        """Polls until ready or failed. Returns None if that takes longer than max_wait."""
        deadline = time.monotonic() + self.max_wait
        last = None
        while True:
            try:
                info = self.kb.get(file_id)
            except ApiError as error:
                if error.status is not None and error.status != 429 and error.status < 500:
                    raise
                log.warning("%s: could not check status: %s", file_id, error)
            else:
                stage = (info.get("progress") or {}).get("stage_label")
                seen = info["status"] + (f" ({stage})" if stage else "")
                if seen != last:
                    log.info("%s: %s", file_id, seen)
                    last = seen
                if info["status"] in ("ready", "failed"):
                    return info
            if time.monotonic() >= deadline:
                return None
            time.sleep(self.poll_seconds)

    def _finish(self, name):
        entry = self.files[name]
        try:
            info = self._wait(entry["file_id"])
        except ApiError as error:
            if error.status != 404:
                raise
            log.warning("%s: %s is gone from the knowledge base, will upload again",
                        name, entry["file_id"])
            entry.update(sha=None, file_id=None, status="gone")
            return
        if info is None:
            log.info("%s: still ingesting, will check again", name)
            return
        if info["status"] == "failed":
            entry["status"] = "failed"
            reason = (info.get("error") or {}).get("message") or "no reason given"
            log.error("%s: ingestion failed: %s. No older version was deleted.", name, reason)
            return

        entry.update(status="ready", sweep=True)
        log.info("%s: ready as %s", name, entry["file_id"])
        self._save()
        try:
            self._remove_old(name)
        except ApiError as error:
            log.error("%s: could not remove the old version: %s (will try again)", name, error)
        self._search(name)

    def _remove_old(self, name):
        """Deletes earlier versions. Only call once the current content is ready."""
        entry = self.files[name]
        if entry.get("sweep"):
            # Same file name uploaded earlier, even if state.json never knew about it.
            current = {other["file_id"] for other in self.files.values()}
            entry["old"] += [i for i in self.kb.ids_named(entry["upload_name"])
                             if i not in current and i not in entry["old"]]
            entry["sweep"] = False
        deleted = False
        for file_id in list(entry["old"]):
            try:
                self.kb.delete(file_id)
            except ApiError as error:
                if error.status != 404:
                    raise
            entry["old"].remove(file_id)
            deleted = True
            log.info("%s: deleted old file %s", name, file_id)
        if deleted:
            self._recheck_duplicates()

    def _recheck_duplicates(self):
        """A skipped copy may have relied on a file that was just deleted."""
        ready = {entry["sha"] for entry in self.files.values() if entry["status"] == "ready"}
        for entry in self.files.values():
            if entry["status"] == "duplicate" and entry["sha"] not in ready:
                entry["sha"] = None

    def _search(self, name):
        entry = self.files[name]
        log.info('%s: searching the knowledge base for "%s"', name, entry["query"])
        try:
            results = self.kb.search(entry["query"], entry["file_id"])["results"]
        except ApiError as error:
            log.error("%s: search failed: %s", name, error)
            return
        if not results:
            log.warning("%s: the search returned no passages", name)
        for number, hit in enumerate(results, 1):
            passage = " ".join((hit.get("content") or "").split())[:300]
            log.info("  result %d: score=%s file=%s | %s",
                     number, hit.get("score"), hit.get("filename"), passage)


def main(argv=None, env_path=ROOT / ".env", base_url=BASE_URL):
    parser = argparse.ArgumentParser(description="Keep the knowledge base in step with data/inbox/.")
    parser.add_argument("--once", action="store_true", help="check the inbox once and stop")
    parser.add_argument("--minutes", type=float, help="start no new file after this long")
    args = parser.parse_args(argv)

    names = (*REQUIRED, "KB_ID_NATIONAL")
    settings = {**load_env(env_path), **{n: os.environ[n] for n in names if os.environ.get(n)}}
    missing = [name for name in REQUIRED if not settings.get(name)]
    if missing:
        print(f"Missing in {env_path}: {', '.join(missing)}", file=sys.stderr)
        return 2

    logging.basicConfig(format="%(asctime)s %(levelname)s %(message)s", handlers=[
        logging.StreamHandler(),
        logging.FileHandler(ROOT / "updater" / "agent.log", encoding="utf-8"),
    ])
    # A fresh checkout looks like files changed just now, and a slow file is picked up next run.
    pace = {"min_age": 0, "max_wait": 60, "poll_seconds": 2} if args.once else {}
    if args.minutes:
        pace["stop_at"] = now() + args.minutes * 60
    inbox, state = ROOT / "data" / "inbox", ROOT / "updater" / "state"
    places = [("KB_ID", inbox, state / "ap.json")]
    if settings.get("KB_ID_NATIONAL"):
        # The short list goes first, so a time limit never leaves it out.
        places.insert(0, ("KB_ID_NATIONAL", inbox / "national", state / "national.json"))
    agents = [Agent(*(settings[name] for name in REQUIRED[:3]), settings[kb],
                    inbox=folder, state_path=path, base_url=base_url, **pace)
              for kb, folder, path in places]
    try:
        while True:
            began = time.monotonic()
            for agent in agents:
                try:
                    agent.scan_once()
                except KeyRefused as error:
                    log.error("Sarvam refused the key: %s", error)
                    return 3
                except Exception as error:
                    log.error("check failed: %s", error)
            if args.once:
                waiting = [n for agent in agents for n, e in agent.files.items()
                           if e["status"] in ("uploading", "failed")]
                if waiting:
                    log.error("not uploaded: %s", ", ".join(waiting))
                return 1 if waiting else 0
            time.sleep(max(0, CHECK_EVERY - (time.monotonic() - began)))
    except KeyboardInterrupt:
        log.info("stopped")
        return 0


if __name__ == "__main__":
    sys.exit(main())
