"""Download the road works in a village's approved plan from eGramSwaraj.

Setup (once):
    python3 -m venv .venv
    .venv/bin/pip install -r scripts/requirements.txt
    .venv/bin/python -m playwright install chromium

Run:
    .venv/bin/python scripts/fetch_village.py Thotlapalem Chebrol

A visible Chromium window opens. The raw result goes to data/inbox/, a screenshot
of each road work to evidence/, and data/roads.json is updated. If anything fails,
data/roads.json is left as it was. "Download to Spreadsheet" is never used, because
it repeats one activity's details.
"""
import argparse
import copy
import datetime as dt
import json
import os
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOME_URL = "https://egramswaraj.gov.in/"
REPORT_URL = "https://egramswaraj.gov.in/planWiseActivitiesDetails.do"
PLAN_YEAR = "2025-2026"
STATE = "Andhra Pradesh"

# Each request the site makes for one activity, and the section it fills.
SECTION_REQUESTS = {
    "activitySectionData.do": "Activity Details",
    "technicalApprovalSectionData.do": "Technical Approval Details",
    "admApprovalSectionData.do": "Administrative Approval Details",
    "physicalProgressSectionData.do": "Physical Progress Details",
    "expenditureDetails.do": "Expenditure Details",
}
PAYMENT_STATES = ("Credited", "Rejected", "Initiated", "Approved")

READ_SECTIONS_JS = """panel => [...panel.querySelectorAll(':scope > div > [id^=accordion-] > .card')].map(card => ({
    title: card.querySelector('h5 button').textContent.trim(),
    tables: [...card.querySelectorAll('table')].map(table => ({
        head: [...table.querySelectorAll('thead th')].map(c => c.textContent.trim()),
        rows: [...table.querySelectorAll('tbody tr')].map(r => [...r.cells].map(c => c.textContent.trim()))
    })),
    text: [...card.querySelectorAll('.card-body > div:not(.table-responsive)')]
        .map(d => d.textContent.trim()).join(' ')
}))"""


class SiteError(Exception):
    """The site did not give what was expected, so nothing may be saved."""


# ---------- reading what the page shows ----------

def is_road(name):
    # A word starting with "road", so that "Broadband" does not count.
    return bool(re.search(r"\broad", name, re.IGNORECASE))


def parse_title(title):
    match = re.match(r"^\s*(?:Activity\s+\d+\s+-\s+)?(.*?)\s*\((\d+)\)\s*$", title)
    if not match:
        raise SiteError(f"cannot read the activity title {title!r}")
    return match.group(1), match.group(2)


def parse_amount(text):
    cleaned = text.strip().replace(",", "")
    if cleaned in ("", "No Data Found"):
        return None
    if not re.fullmatch(r"\d+(\.\d+)?", cleaned):
        raise SiteError(f"not an amount: {text!r}")
    return _whole(float(cleaned))


def _whole(number):
    number = round(number, 2)
    return int(number) if number == int(number) else number


def section(sections, title):
    for found in sections:
        if found["title"] == title:
            return found
    raise SiteError(f"the page has no {title!r} section")


def detail_value(sections, column):
    for table in section(sections, "Activity Details")["tables"]:
        if column in table["head"] and table["rows"]:
            return table["rows"][0][table["head"].index(column)].strip()
    raise SiteError(f"the detail table has no {column!r} column")


def spent_from(sections):
    """Money actually paid: credited expenditure vouchers. Unknown is None, never 0."""
    paid = []
    for table in section(sections, "Expenditure Details")["tables"]:
        head = table["head"]
        for row in table["rows"]:
            if len(row) != len(head):
                return None
            voucher = dict(zip(head, row))
            status = voucher.get("Post Office Type")
            if voucher.get("Voucher Type") != "Expenditure" or status not in PAYMENT_STATES:
                return None
            if status == "Credited":
                paid.append(parse_amount(voucher.get("Expenditure", "")))
    if not paid or None in paid:
        return None
    return _whole(sum(paid))


def status_from(sections):
    activity = detail_value(sections, "Activity Status").upper()
    if re.search(r"\bONGOING\b", activity):
        return "inProgress"
    if re.search(r"\bCOMPLETED?\b", activity):
        return "completed"
    if "not started" in section(sections, "Physical Progress Details")["text"].lower():
        return "notStarted"
    return None


def page_shows(sections, responses, code):
    """True once every section on screen matches the server's replies for this activity."""
    try:
        if detail_value(sections, "Activity Code") != code:
            return False
        cost = json.loads(responses["activitySectionData.do"]).get("totalCost")
        if parse_amount(detail_value(sections, "Activity Cost")) != cost:
            return False
        for request, title in SECTION_REQUESTS.items():
            if request == "activitySectionData.do":
                continue
            body = responses[request].strip()
            sent = json.loads(body) if body else []
            shown = section(sections, title)
            rows = sum(len(table["rows"]) for table in shown["tables"])
            if not sent and (rows or not shown["text"]):
                return False
            if sent and not rows:
                return False
            if sent and request == "expenditureDetails.do" and rows != len(sent):
                return False
    except SiteError:
        return False
    return True


# ---------- the saved records ----------

def build_record(code, name, sections, village, block, plan_year, checked_on):
    shown = detail_value(sections, "Activity Code")
    if shown != code:
        raise SiteError(f"asked for activity {code}, the page shows {shown}")
    start, end = plan_year.split("-")
    return {
        "id": f"work-road-{code}",
        "type": "work",
        "title": {"te": None, "en": name},
        "text": "",
        "place": f"{village} Gram Panchayat, {block}",
        "year": f"{start}-{end[2:]}",
        "planned": parse_amount(detail_value(sections, "Activity Cost")),
        "spent": spent_from(sections),
        "status": status_from(sections),
        "agency": None,
        "source": {
            "title": "eGramSwaraj, Approved Plan Wise Activity Details, "
                     f"{village} {plan_year}, activity {code}",
            "issuer": "Ministry of Panchayati Raj, eGramSwaraj",
            "url": REPORT_URL,
            "checkedOn": checked_on,
            # Stays true until a second person has checked the figures (PRD section 7).
            "isDemo": True,
        },
    }


def _field_names(record):
    if not isinstance(record, dict):
        return None
    return (set(record),
            set(record["title"]) if isinstance(record.get("title"), dict) else None,
            set(record["source"]) if isinstance(record.get("source"), dict) else None)


def merge_records(existing, fresh, place, year):
    """Replace this village's records for this year with the fresh ones."""
    if not fresh:
        return existing
    if not isinstance(existing, list) or any(
            _field_names(r) != _field_names(fresh[0]) for r in existing):
        raise SiteError("data/roads.json uses different field names than this script writes")
    by_id = {record["id"]: record for record in existing}
    merged = []
    for new in copy.deepcopy(fresh):
        old = by_id.get(new["id"])
        if old:
            new["title"]["te"] = old["title"]["te"] or new["title"]["te"]
            unchanged = (old["title"]["en"] == new["title"]["en"]
                         and all(old[k] == new[k] for k in ("planned", "spent", "status")))
            if unchanged:
                new["source"]["isDemo"] = old["source"]["isDemo"]
        merged.append(new)
    ids = {record["id"] for record in merged}
    kept = [r for r in existing
            if r["id"] not in ids and not (r["place"] == place and r["year"] == year)]
    return kept + merged


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


# ---------- driving the site ----------

def pick_row(page, table_id, column, wanted, what):
    """The one row of a searched table whose cell in `column` names `wanted`."""
    pager = page.locator(f"#{table_id}_next")
    if pager.count() and "disabled" not in (pager.get_attribute("class") or ""):
        raise SiteError(f"matches for {wanted!r} continue on another page; "
                        f"type the full {what} name")
    table = page.locator(f"#{table_id}")
    rows = [[cell.strip() for cell in row.locator("td").all_inner_texts()]
            for row in table.locator("tbody tr").all()]
    names = [row[column] if len(row) > column else "" for row in rows]
    target = wanted.casefold()
    hits = [i for i, name in enumerate(names) if name.casefold() == target]
    if not hits:
        hits = [i for i, name in enumerate(names) if name and target in name.casefold()]
    if len(hits) != 1:
        found = ", ".join(n for n in names if n) or "nothing"
        raise SiteError(f"expected one {what} matching {wanted!r}, the site shows: {found}")
    return table.locator("tbody tr").nth(hits[0]), rows[hits[0]]


def open_village_list(page):
    # Target the card's click handler: a dead card with the same label shows until counts load.
    page.locator('[data-ng-click="getZpData(3)"]').click()


def open_activity_list(page, village, block):
    page.goto(HOME_URL, wait_until="domcontentloaded")
    page.locator('a[href="planningDashBoard.do"]').first.click()
    page.wait_for_url("**/planningDashBoard.do")
    page.get_by_text("Planning", exact=True).first.click()
    page.get_by_role("link", name="Approved Plan Wise Activity Details").click()

    # The State list stays empty until a plan year is chosen.
    page.select_option("#planYear", PLAN_YEAR)
    page.wait_for_function("document.querySelector('#stateCode').options.length > 1")
    page.select_option("#stateCode", label=STATE)
    open_village_list(page)

    blocks = page.locator("#bpTable")
    blocks.locator("tbody td[data-ng-click]").first.wait_for()
    page.locator('input[aria-controls="bpTable"]').fill(block)
    row, cells = pick_row(page, "bpTable", 4, block, "block")
    district, block_name = cells[2], cells[4]
    row.locator("td[data-ng-click]").click()

    villages = page.locator("#vpTable")
    villages.locator("tbody td[data-ng-click]").first.wait_for()
    page.locator('input[aria-controls="vpTable"]').fill(village)
    row, cells = pick_row(page, "vpTable", 2, village, "village plan")
    where = {"district": district, "block": block_name, "village": cells[2],
             "villageCode": cells[1], "planType": cells[3]}

    with page.expect_response(lambda r: "getActivityList.do" in r.url) as listing:
        row.locator("td[data-ng-click]").click()
    if not listing.value.ok:
        raise SiteError(f"the activity list failed with HTTP {listing.value.status}")
    titles = [title.strip() for title in listing.value.json()]
    if not titles:
        raise SiteError("the plan has an empty activity list")
    return where, titles


def read_activity(page, code):
    """Open one activity and return what its detail panel shows, plus the server replies."""
    replies = {}

    def keep(response):
        url = response.url
        for request in SECTION_REQUESTS:
            if f"/{request}?" in url and f"activityCd={code}" in url:
                replies[request] = response

    page.on("response", keep)
    try:
        button = page.locator("#accordion button", has_text=f"({code})")
        panel = page.locator(button.get_attribute("data-target"))
        button.click()
        deadline = time.monotonic() + 90
        bodies, sections = {}, []
        while time.monotonic() < deadline:
            if len(replies) == len(SECTION_REQUESTS):
                if not bodies:
                    for request, response in replies.items():
                        if not response.ok:
                            raise SiteError(f"{request} failed with HTTP {response.status}")
                        bodies[request] = response.text()
                sections = panel.evaluate(READ_SECTIONS_JS)
                if page_shows(sections, bodies, code):
                    return sections, bodies
            page.wait_for_timeout(300)
        raise SiteError(f"activity {code} did not finish loading "
                        f"({len(replies)} of {len(SECTION_REQUESTS)} replies)")
    finally:
        page.remove_listener("response", keep)


def screenshot_activity(page, code, path):
    button = page.locator("#accordion button", has_text=f"({code})")
    panel = page.locator(button.get_attribute("data-target"))
    # Open the closed sections and unclip the scrolling list, so a person can check
    # every figure in one picture.
    panel.evaluate("""p => {
        p.querySelectorAll('.collapse').forEach(c => c.classList.add('show'));
        for (let e = p.parentElement; e && e !== document.body; e = e.parentElement) {
            e.style.setProperty('height', 'auto', 'important');
            e.style.setProperty('max-height', 'none', 'important');
            e.style.setProperty('overflow', 'visible', 'important');
        }
    }""")
    path.parent.mkdir(parents=True, exist_ok=True)
    panel.screenshot(path=str(path))


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.casefold()).strip("-")


def fetch(village, block):
    from playwright.sync_api import sync_playwright

    now = dt.datetime.now().astimezone()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=False)
        try:
            page = browser.new_page(viewport={"width": 1280, "height": 900}, locale="en-IN")
            page.set_default_timeout(60_000)
            page.set_default_navigation_timeout(90_000)
            # The site's translation widget can switch the page to Hindi; keep it in English.
            page.route("**/*bhashini.co.in/**", lambda route: route.abort())

            print(f"Opening the {PLAN_YEAR} plan for {village}, block {block}")
            where, titles = open_activity_list(page, village, block)
            roads = []
            for title in titles:
                name, code = parse_title(title)
                if is_road(name):
                    roads.append((name, code))
            print(f"{where['village']} ({where['villageCode']}): "
                  f"{len(titles)} activities, {len(roads)} about roads")

            records, raw_roads = [], []
            for name, code in roads:
                print(f"  reading {code} {name}")
                sections, replies = read_activity(page, code)
                records.append(build_record(
                    code, name, sections, where["village"], where["block"],
                    PLAN_YEAR, now.date().isoformat()))
                shot = f"evidence/{slug(where['village'])}-{PLAN_YEAR}-{code}.png"
                screenshot_activity(page, code, ROOT / shot)
                raw_roads.append({"code": code, "name": name, "screenshot": shot,
                                  "sections": sections, "serverReplies": replies})
        finally:
            browser.close()

    raw = {"fetchedAt": now.isoformat(timespec="seconds"), "source": REPORT_URL,
           "state": STATE, "planYear": PLAN_YEAR, **where,
           "activityList": titles, "roadActivities": raw_roads}
    return where, records, raw


def main(argv=None):
    parser = argparse.ArgumentParser(description="Fetch a village's road works from eGramSwaraj.")
    parser.add_argument("village", help="village panchayat name, e.g. Thotlapalem")
    parser.add_argument("block", help="block (mandal) name or part of it, e.g. Chebrol")
    args = parser.parse_args(argv)
    roads_path = ROOT / "data" / "roads.json"

    try:
        where, records, raw = fetch(args.village, args.block)
        merged, demo = None, True
        if records:
            existing = (json.loads(roads_path.read_text(encoding="utf-8"))
                        if roads_path.exists() else [])
            merged = merge_records(existing, records, records[0]["place"], records[0]["year"])
            ours = {record["id"] for record in records}
            demo = any(r["source"]["isDemo"] for r in merged if r["id"] in ours)
        # One file per village, so whatever reads the inbox sees an update, not a new document.
        raw_path = ROOT / "data" / "inbox" / (
            f"{slug(where['village'])}-{slug(where['block'])}-{PLAN_YEAR}.json")
        write_json(raw_path, {"isDemo": demo, **raw})
        print(f"Raw result: {raw_path.relative_to(ROOT)}")
        if not records:
            print("No activity has 'road' in its name. data/roads.json was not changed.")
            return 0
        write_json(roads_path, merged)
    except Exception as error:  # any failure must leave roads.json alone
        print(f"FAILED: {error}\ndata/roads.json was not changed.", file=sys.stderr)
        return 1

    for record in records:
        print(f"  {record['id']}: planned={json.dumps(record['planned'])} "
              f"spent={json.dumps(record['spent'])} status={record['status']}")
    print(f"Updated data/roads.json with {len(records)} road work(s). "
          "They are marked DEMO until a second person checks them.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
