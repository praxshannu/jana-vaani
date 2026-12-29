"""Tests for updater/agent.py against a fake Sarvam on localhost. No credits are used.

Run:  python3 -m unittest discover -s updater -v
"""

import contextlib
import hashlib
import io
import json
import os
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock
from urllib.parse import parse_qs, urlsplit

import agent

KEY = "sk_test_secret_123"
KB_PATH = "/api/sarvam-kb/v1/orgs/org1/workspaces/ws1/kb"


class FakeSarvam:
    """Behaves like the documented knowledge base API, in memory."""

    def __init__(self):
        self.files = {}  # id -> dict(filename, content_hash, status, data, ...)
        self.requests = []  # (method, path, headers, body)
        self.counter = 0
        self.polls_before_ready = 0
        self.fail_ingest = set()  # filenames that end up 'failed'
        self.stuck = set()  # filenames that stay 'ingesting'
        self.put_status = 200
        self.delete_status = 204
        self.init_error = None  # (status, message)
        self.page_cap = 100

        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _handle(self):
                length = int(self.headers.get("Content-Length") or 0)
                body = self.rfile.read(length) if length else b""
                headers = {k.lower(): v for k, v in self.headers.items()}
                fake.requests.append((self.command, self.path, headers, body))
                status, payload = fake.route(self.command, self.path, headers, body)
                raw = b"" if payload is None else json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

            do_GET = do_POST = do_PUT = do_DELETE = _handle

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = "http://127.0.0.1:%d" % self.server.server_address[1]
        # Looks for shutdown often, or every test waits half a second at its end.
        threading.Thread(target=self.server.serve_forever, args=(0.01,), daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()

    def add(self, filename, data, status="ready"):
        self.counter += 1
        file_id = "file_%d" % self.counter
        self.files[file_id] = {
            "filename": filename,
            "content_hash": "sha256:" + hashlib.sha256(data).hexdigest(),
            "status": status,
            "data": data,
            "polls": 0,
        }
        return file_id

    def names(self):
        return sorted(f["filename"] for f in self.files.values())

    def calls(self, method, suffix=""):
        return [r for r in self.requests if r[0] == method and urlsplit(r[1]).path.endswith(suffix)]

    def route(self, method, target, headers, body):
        parts = urlsplit(target)
        path = parts.path
        if path.startswith("/storage/"):
            if not headers.get("user-agent"):  # as Sarvam's storage does
                return 403, None
            if self.put_status >= 300:
                return self.put_status, {"error": {"message": "storage failed"}}
            self.files[path.rsplit("/", 1)[1]]["data"] = body
            return 200, None
        if headers.get("x-api-key") != KEY:
            return 401, {"error": {"message": "bad key"}}
        if not path.startswith(KB_PATH):
            return 404, {"error": {"message": "unknown path"}}
        rest = path[len(KB_PATH):].strip("/").split("/")
        if rest == ["search"]:
            query = json.loads(body)
            hits = [
                {"doc_id": "chunk_1", "kb_id": "kb1", "file_id": fid, "score": 0.87,
                 "filename": f["filename"], "content": f["data"].decode("utf-8", "replace")}
                for fid, f in self.files.items()
                if query.get("file_id") in (None, fid)
            ]
            return 200, {"results": hits, "count": len(hits)}
        if rest == ["kb1", "files"] and method == "POST":
            if self.init_error:
                return self.init_error[0], {"error": {"message": self.init_error[1]}}
            spec = json.loads(body)
            if any(f["content_hash"] == spec["content_hash"] for f in self.files.values()):
                return 409, {"error": {"message": "duplicate"}}
            self.counter += 1
            file_id = "file_%d" % self.counter
            self.files[file_id] = {
                "filename": spec["filename"], "content_hash": spec["content_hash"],
                "status": "queued", "data": b"", "polls": 0, "spec": spec,
            }
            return 201, {
                "file_id": file_id,
                "upload": {"url": "%s/storage/%s" % (self.url, file_id), "method": "PUT",
                           "headers": {"Content-Type": spec["mime_type"], "X-Signed": "yes"}},
                "upload_token": "token_" + file_id,
            }
        if rest == ["kb1", "files"] and method == "GET":
            query = parse_qs(parts.query)
            offset = int(query.get("offset", ["0"])[0])
            limit = min(int(query.get("limit", ["10"])[0]), self.page_cap)
            items = [{"id": fid, "filename": f["filename"], "status": f["status"]}
                     for fid, f in self.files.items()]
            return 200, {"items": items[offset:offset + limit], "total": len(items),
                         "limit": limit, "offset": offset}
        if len(rest) >= 3 and rest[:2] == ["kb1", "files"]:
            file_id = rest[2]
            if file_id not in self.files:
                return 404, {"error": {"message": "no such file"}}
            record = self.files[file_id]
            if rest[3:] == ["complete"]:
                if json.loads(body) != {"upload_token": "token_" + file_id}:
                    return 422, {"error": {"message": "wrong token"}}
                record["status"] = "ingesting"
                return 200, {"file_id": file_id, "status": "queued"}
            if method == "DELETE":
                if self.delete_status >= 300:
                    return self.delete_status, {"error": {"message": "cannot delete"}}
                del self.files[file_id]
                return 204, None
            record["polls"] += 1
            if record["status"] == "ingesting" and record["filename"] not in self.stuck:
                if record["polls"] > self.polls_before_ready:
                    record["status"] = "failed" if record["filename"] in self.fail_ingest else "ready"
            error = {"message": "could not parse"} if record["status"] == "failed" else None
            return 200, {"id": file_id, "filename": record["filename"],
                         "status": record["status"], "error": error}
        return 404, {"error": {"message": "unknown route"}}


class AgentCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.inbox = self.root / "inbox"
        self.inbox.mkdir()
        self.state = self.root / "state.json"
        self.fake = FakeSarvam()
        self.addCleanup(self.fake.close)

    def make_agent(self, **overrides):
        options = dict(
            api_key=KEY, org_id="org1", workspace_id="ws1", kb_id="kb1",
            inbox=self.inbox, state_path=self.state,
            base_url=self.fake.url + "/api/sarvam-kb/v1",
            poll_seconds=0, max_wait=5, min_age=0,
        )
        options.update(overrides)
        return agent.Agent(**options)

    def put(self, name, content):
        path = self.inbox / name
        path.write_bytes(content.encode() if isinstance(content, str) else content)
        return path

    def scan(self, **overrides):
        with self.assertLogs(agent.log, level="INFO") as logs:
            self.make_agent(**overrides).scan_once()
        return "\n".join(logs.output)

    def saved(self, name):
        return json.loads(self.state.read_text())["files"][name]


class UploadTests(AgentCase):
    def test_new_file_is_started_put_completed_and_polled_until_ready(self):
        self.fake.polls_before_ready = 2
        self.put("note.txt", "Village road note")

        output = self.scan()

        init = self.fake.calls("POST", "/kb1/files")[0]
        self.assertEqual(json.loads(init[3]), {
            "filename": "note.txt",
            "size_bytes": 17,
            "content_hash": "sha256:" + hashlib.sha256(b"Village road note").hexdigest(),
            "mime_type": "text/plain",
        })
        put = self.fake.calls("PUT")[0]
        self.assertEqual(put[3], b"Village road note")
        self.assertEqual(put[2]["content-type"], "text/plain")
        self.assertEqual(put[2]["x-signed"], "yes")
        self.assertNotIn("x-api-key", put[2])
        self.assertEqual(len(self.fake.calls("POST", "/complete")), 1)
        self.assertEqual(len(self.fake.calls("GET", "/files/file_1")), 3)
        self.assertEqual(self.saved("note.txt")["status"], "ready")
        self.assertIn("ready", output)

    def test_unchanged_file_is_not_uploaded_again(self):
        self.put("note.txt", "same")
        self.scan()
        before = len(self.fake.requests)

        self.scan()

        self.assertEqual(len(self.fake.requests), before)

    def test_each_accepted_type_gets_its_mime_type(self):
        for name in ("a.pdf", "b.docx", "c.csv", "d.txt", "e.md", "F.PDF"):
            self.put(name, "content of " + name)

        self.scan()

        sent = {f["filename"]: f["spec"]["mime_type"] for f in self.fake.files.values()}
        self.assertEqual(sent, {
            "a.pdf": "application/pdf",
            "b.docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "c.csv": "text/csv",
            "d.txt": "text/plain",
            "e.md": "text/markdown",
            "F.PDF": "application/pdf",
        })

    def test_unsupported_hidden_and_temporary_files_are_not_uploaded(self):
        self.put("photo.jpg", "x")
        self.put(".DS_Store", "x")
        self.put("~$open.docx", "x")

        output = self.scan()

        self.assertEqual(self.fake.requests, [])
        self.assertIn("photo.jpg", output)

    def test_file_still_being_written_waits_for_the_next_check(self):
        path = self.put("note.txt", "half")

        self.scan(min_age=30)
        self.assertEqual(self.fake.requests, [])

        os.utime(path, (time.time() - 60, time.time() - 60))
        self.scan(min_age=30)
        self.assertEqual(self.fake.names(), ["note.txt"])

    def test_empty_file_is_rejected_without_calling_the_api(self):
        self.put("empty.txt", "")

        output = self.scan()

        self.assertEqual(self.fake.requests, [])
        self.assertIn("empty", output)

    def test_content_already_in_the_kb_is_skipped(self):
        self.fake.add("other-name.txt", b"already there")
        self.put("note.txt", "already there")

        output = self.scan()
        self.scan()

        self.assertEqual(self.fake.calls("PUT"), [])
        self.assertEqual(len(self.fake.calls("POST", "/kb1/files")), 1)
        self.assertEqual(self.saved("note.txt")["status"], "duplicate")
        self.assertIn("skip", output)

    def test_one_failing_file_does_not_stop_the_others(self):
        self.put("a.txt", "")
        self.put("b.json", "{not json")
        self.put("c.txt", "good")

        self.scan()

        self.assertEqual(self.fake.names(), ["c.txt"])

    def test_interrupted_upload_is_cleared_and_sent_again(self):
        self.put("note.txt", "content")
        self.fake.put_status = 500
        output = self.scan()
        self.assertIn("500", output)
        self.assertEqual(self.saved("note.txt")["status"], "uploading")

        self.fake.put_status = 200
        self.scan()

        self.assertEqual(self.saved("note.txt")["status"], "ready")
        self.assertEqual([f["data"] for f in self.fake.files.values()], [b"content"])

    def test_slow_ingestion_is_resumed_without_uploading_again(self):
        self.put("note.txt", "content")
        self.fake.stuck.add("note.txt")
        self.scan(max_wait=0)
        self.assertEqual(self.saved("note.txt")["status"], "ingesting")

        self.fake.stuck.clear()
        self.scan()

        self.assertEqual(self.saved("note.txt")["status"], "ready")
        self.assertEqual(len(self.fake.calls("PUT")), 1)


class ReplaceTests(AgentCase):
    def test_new_content_is_ready_before_the_old_file_is_deleted(self):
        path = self.put("note.txt", "version 1")
        self.scan()
        path.write_text("version 2")
        self.fake.requests.clear()
        self.fake.polls_before_ready = 2

        output = self.scan()

        order = [(m, urlsplit(p).path.rsplit("/", 1)[1]) for m, p, _, _ in self.fake.requests]
        delete_at = order.index(("DELETE", "file_1"))
        last_poll_at = max(i for i, call in enumerate(order) if call == ("GET", "file_2"))
        self.assertLess(last_poll_at, delete_at)
        self.assertEqual(list(self.fake.files), ["file_2"])
        self.assertIn("deleted old file file_1", output)

    def test_old_file_is_kept_when_the_new_one_fails_to_ingest(self):
        path = self.put("note.txt", "version 1")
        self.scan()
        path.write_text("version 2")
        self.fake.fail_ingest.add("note.txt")

        output = self.scan()
        self.scan()

        self.assertEqual(self.fake.calls("DELETE"), [])
        self.assertIn("could not parse", output)
        self.assertEqual(len(self.fake.calls("PUT")), 2)

        self.fake.fail_ingest.clear()
        path.write_text("version 3")
        self.scan()
        self.assertEqual([f["data"] for f in self.fake.files.values()], [b"version 3"])

    def test_old_file_is_found_by_name_when_state_was_lost(self):
        self.fake.page_cap = 2
        for i in range(3):
            self.fake.add("unrelated%d.txt" % i, b"u%d" % i)
        old = self.fake.add("note.txt", b"version 1")
        self.put("note.txt", "version 2")

        self.scan()

        self.assertNotIn(old, self.fake.files)
        self.assertEqual(self.fake.names(),
                         ["note.txt", "unrelated0.txt", "unrelated1.txt", "unrelated2.txt"])

    def test_failed_delete_is_tried_again_at_the_next_check(self):
        path = self.put("note.txt", "version 1")
        self.scan()
        path.write_text("version 2")
        self.fake.delete_status = 500
        self.scan()
        self.assertIn("file_1", self.fake.files)

        self.fake.delete_status = 204
        self.scan()

        self.assertEqual(list(self.fake.files), ["file_2"])

    def test_file_removed_from_the_inbox_stays_in_the_kb(self):
        path = self.put("note.txt", "version 1")
        self.scan()
        path.unlink()

        output = self.scan()
        again = self.scan()

        self.assertEqual(self.fake.calls("DELETE"), [])
        self.assertIn("kept", output)
        self.assertNotIn("kept", again)

    def test_renamed_file_is_not_uploaded_again_and_a_later_change_replaces_it(self):
        path = self.put("old.txt", "version 1")
        self.scan()
        renamed = path.rename(self.inbox / "new.txt")

        self.scan()
        self.assertEqual(len(self.fake.calls("PUT")), 1)

        renamed.write_text("version 2")
        self.scan()
        self.assertEqual([f["data"] for f in self.fake.files.values()], [b"version 2"])

    def test_copy_is_uploaded_when_the_original_it_duplicated_is_replaced(self):
        original = self.put("a.txt", "shared")
        self.put("b.txt", "shared")
        self.scan()
        self.assertEqual(len(self.fake.files), 1)

        original.write_text("changed")
        self.scan()
        self.scan()

        self.assertEqual(sorted(f["data"] for f in self.fake.files.values()),
                         [b"changed", b"shared"])


RECORDS = {
    "village": "Rampur",
    "records": [
        {"id": "road-1", "title": {"te": "సీసీ రోడ్డు", "en": "CC road"},
         "planned": 500000, "spent": 320000.50, "phone": None,
         "source": {"issuer": "Team NDG (sample)", "isDemo": True}},
        {"id": "road-2", "title": "Drain", "place": "Sitapur", "planned": 100},
    ],
}


class JsonTests(AgentCase):
    def upload_json(self, value):
        self.put("works.json", json.dumps(value, ensure_ascii=False))
        output = self.scan()
        return output, [f for f in self.fake.files.values()]

    def test_json_is_uploaded_as_markdown_with_the_village_in_every_record(self):
        _, files = self.upload_json(RECORDS)

        self.assertEqual(files[0]["filename"], "works.json.md")
        self.assertEqual(files[0]["spec"]["mime_type"], "text/markdown")
        sections = files[0]["data"].decode().split("\n## ")[1:]
        self.assertEqual(len(sections), 2)
        self.assertIn("Village: Rampur", sections[0])
        self.assertIn("Village: Sitapur", sections[1])
        self.assertNotIn("Rampur", sections[1])

    def test_values_are_copied_exactly_and_missing_ones_are_left_out(self):
        _, files = self.upload_json(RECORDS)

        text = files[0]["data"].decode()
        self.assertIn("- planned: 500000", text)
        self.assertIn("- spent: 320000.5", text)
        self.assertIn("సీసీ రోడ్డు", text)
        self.assertIn("- source issuer: Team NDG (sample)", text)
        self.assertNotIn("phone", text)
        self.assertNotIn("None", text)

    def test_demo_records_stay_marked_demo(self):
        _, files = self.upload_json(RECORDS)

        sections = files[0]["data"].decode().split("\n## ")[1:]
        self.assertIn("DEMO DATA", sections[0])
        self.assertNotIn("DEMO DATA", sections[1])

    def test_village_dump_becomes_one_record_per_road_each_naming_the_village(self):
        # The shape scripts/fetch_village.py writes into the inbox.
        dump = {
            "village": "Thotlapalem", "planYear": "2025-2026",
            "activityList": ["Fencing of Ponds (1)", "Construction of roads (2)"],
            "roadActivities": [
                {"code": "2", "name": "Construction of roads", "sections": [{"title": "Activity Details"}]},
                {"code": "3", "name": "Repair of roads", "sections": []},
            ],
        }

        markdown, query = agent.json_to_markdown(json.dumps(dump))

        sections = markdown.split("\n## ")[1:]
        self.assertEqual([s.split("\n")[0] for s in sections], [
            "Village: Thotlapalem - Construction of roads",
            "Village: Thotlapalem - Repair of roads",
            "Village: Thotlapalem - other details",
        ])
        for section in sections:
            self.assertIn("- Village: Thotlapalem", section)
            self.assertIn("- planYear: 2025-2026", section)
        self.assertNotIn("Fencing of Ponds", sections[0])
        self.assertIn("- activityList: Fencing of Ponds (1), Construction of roads (2)", sections[2])
        self.assertEqual(query, "Thotlapalem Construction of roads")

    def test_plain_list_and_single_record_are_accepted(self):
        markdown, _ = agent.json_to_markdown('[{"village": "A", "x": 1.50}]')
        self.assertIn("Village: A", markdown)
        self.assertIn("- x: 1.50", markdown)
        markdown, _ = agent.json_to_markdown('{"village_name": "B", "tags": ["a", "b"]}')
        self.assertIn("Village: B", markdown)
        self.assertIn("- tags: a, b", markdown)

    def test_record_without_a_village_name_is_refused_not_guessed(self):
        output, files = self.upload_json([{"village": "A"}, {"id": "doc-rti-fee"}])
        again = self.scan()

        self.assertEqual(files, [])
        self.assertIn("record 2 (doc-rti-fee) has no village name", output)
        self.assertNotIn("no village", again)


class SearchTests(AgentCase):
    def test_one_search_runs_after_an_upload_and_shows_the_passage(self):
        self.put("works.json", json.dumps(RECORDS))

        output = self.scan()

        searches = self.fake.calls("POST", "/kb/search")
        self.assertEqual(len(searches), 1)
        self.assertEqual(json.loads(searches[0][3]),
                         {"query": "Rampur CC road", "kb_ids": ["kb1"], "file_id": "file_1", "top_k": 3})
        self.assertIn("score=0.87", output)
        self.assertIn("works.json.md", output)

    def test_text_file_search_uses_its_first_line(self):
        self.put("note.md", "\n# Road works in Rampur\n\nMore text")

        self.scan()

        query = json.loads(self.fake.calls("POST", "/kb/search")[0][3])["query"]
        self.assertEqual(query, "Road works in Rampur")


class ConfigTests(AgentCase):
    def write_env(self, text):
        path = self.root / ".env"
        path.write_text(text)
        return path

    def test_env_file_is_read(self):
        path = self.write_env('# note\nexport SARVAM_API_KEY="abc"\nORG_ID = o1 \nKB_ID=\'k\'\nBAD LINE\n')
        self.assertEqual(agent.load_env(path), {"SARVAM_API_KEY": "abc", "ORG_ID": "o1", "KB_ID": "k"})

    def test_missing_settings_are_named_and_the_key_is_not_printed(self):
        path = self.write_env("SARVAM_API_KEY=%s\nORG_ID=o1\n" % KEY)
        err = io.StringIO()

        with contextlib.redirect_stderr(err), contextlib.redirect_stdout(err):
            code = agent.main(["--once"], env_path=path)

        self.assertEqual(code, 2)
        self.assertIn("WORKSPACE_ID", err.getvalue())
        self.assertIn("KB_ID", err.getvalue())
        self.assertNotIn(KEY, err.getvalue())

    def test_a_refused_key_stops_the_check_after_one_call(self):
        self.put("a.txt", "one")
        self.put("b.txt", "two")

        with self.assertRaises(agent.KeyRefused):
            self.make_agent(api_key="sk_wrong_key_999").scan_once()

        self.assertEqual(len(self.fake.requests), 1)

    def test_storage_is_told_what_is_calling_as_it_refuses_a_caller_with_no_name(self):
        self.put("note.txt", "Village road note")
        self.scan()
        self.assertTrue(self.fake.calls("PUT")[0][2]["user-agent"].startswith("JanaVaani"))
        self.assertEqual(self.saved("note.txt")["status"], "ready")

    def test_when_time_is_up_the_rest_waits_for_the_next_run(self):
        for name in ("a.txt", "b.txt", "c.txt"):
            self.put(name, "text of " + name)
        clock = iter([0, 5, 20])  # before a, before b, before c
        with mock.patch.object(agent, "now", lambda: next(clock, 99)):
            output = self.scan(stop_at=10)
        self.assertEqual(self.fake.names(), ["a.txt", "b.txt"])
        self.assertIn("1 file(s) left for the next run", output)
        self.scan()
        self.assertEqual(self.fake.names(), ["a.txt", "b.txt", "c.txt"])

    def test_state_of_another_knowledge_base_is_not_used(self):
        self.put("a.txt", "one")
        self.scan()

        self.assertEqual(self.make_agent().files["a.txt"]["status"], "ready")
        self.assertEqual(self.make_agent(kb_id="kb2").files, {})

    def test_once_sends_each_folder_to_its_own_kb_and_a_second_run_sends_nothing(self):
        for folder, name in (("data/inbox", "ap.md"), ("data/inbox/national", "india.md")):
            (self.root / folder).mkdir(parents=True, exist_ok=True)
            (self.root / folder / name).write_text("text of " + name)
        (self.root / "updater").mkdir()
        settings = {"SARVAM_API_KEY": KEY, "ORG_ID": "org1", "WORKSPACE_ID": "ws1",
                    "KB_ID": "kb1", "KB_ID_NATIONAL": "kb_missing"}
        run = lambda: agent.main(["--once"], env_path=self.root / "none",
                                 base_url=self.fake.url + "/api/sarvam-kb/v1")
        with mock.patch.dict(os.environ, settings), mock.patch.object(agent, "ROOT", self.root):
            with contextlib.redirect_stderr(io.StringIO()):
                run()
                self.assertEqual(self.fake.names(), ["ap.md"])  # just checked out, still sent
                sent = [path for _, path, _, _ in self.fake.requests]
                self.assertTrue(any("/kb_missing/files" in path for path in sent))
                self.fake.requests.clear()
                run()
        self.assertFalse(any("/kb1/" in path for _, path, _, _ in self.fake.requests))
        saved = (self.root / "updater/state/ap.json").read_text()
        self.assertIn('"kb_id": "kb1"', saved)
        self.assertNotIn(KEY, saved)

    def test_key_is_masked_even_if_the_server_sends_it_back(self):
        self.fake.init_error = (422, "bad value " + KEY)
        self.put("note.txt", "content")

        output = self.scan()

        self.assertNotIn(KEY, output)
        self.assertIn("***", output)

    def test_default_address_is_the_documented_one(self):
        built = agent.Agent("k", "o", "w", "kb", self.inbox, self.state)
        self.assertEqual(built.kb_root,
                         "https://apps.sarvam.ai/api/sarvam-kb/v1/orgs/o/workspaces/w/kb")


if __name__ == "__main__":
    unittest.main()
