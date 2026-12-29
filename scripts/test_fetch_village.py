"""Tests for the pure parts of fetch_village.py. Values were read from eGramSwaraj on 29 Dec 2026."""
import json

import pytest

import fetch_village as fv

EXPENDITURE_HEAD = ["Scheme Name", "Component Name", "Voucher No.", "Expenditure",
                    "Voucher Type", "Payment done by", "Post Office Type"]


def voucher(amount, status="Credited", kind="Expenditure"):
    return ["XV Finance Commission", "Tied Grant", "XVFC/2026-27/P/1", amount, kind,
            "Thotlapalem", status]


def sections(cost="30010", activity_status="Activity Approved",
             physical="Physical Progress not started", expenditure_rows=None,
             code="122277206"):
    spending = ({"title": "Expenditure Details", "tables": [], "text": "No Data Found"}
                if expenditure_rows is None else
                {"title": "Expenditure Details", "text": "",
                 "tables": [{"head": EXPENDITURE_HEAD, "rows": expenditure_rows}]})
    return [
        {"title": "Activity Details", "text": "", "tables": [
            {"head": ["Activity Code", "Activity Name"],
             "rows": [[code, "Repairing and maintenance of roads"]]},
            {"head": ["Focus Area", "Activity Status", "Activity Cost"],
             "rows": [["Water Conservation", activity_status, cost]]}]},
        {"title": "Technical Approval Details", "tables": [], "text": "Technical Approval not done"},
        {"title": "Administrative Approval Details", "tables": [], "text": "Admin Approval not done"},
        {"title": "Physical Progress Details", "tables": [], "text": physical},
        spending,
    ]


def record(**over):
    args = dict(code="122277206", name="Repairing and maintenance of roads",
                sections=sections(), village="Thotlapalem", block="Chebrole",
                plan_year="2025-2026", checked_on="2026-12-29")
    args.update(over)
    return fv.build_record(**args)


@pytest.mark.parametrize("name,expected", [
    ("Construction of roads", True),
    ("Repairing and maintenance of roads", True),
    ("CC Road works", True),
    ("Roadside drain", True),
    ("Broadband connectivity to Gram Panchayat", False),
    ("Repair of pipe drinking water", False),
])
def test_is_road(name, expected):
    assert fv.is_road(name) is expected


def test_parse_title_splits_name_and_code():
    title = "Activity 37 - Repairing and maintenance of roads (122277206) "
    assert fv.parse_title(title) == ("Repairing and maintenance of roads", "122277206")


def test_parse_title_keeps_brackets_inside_the_name():
    title = "Activity 12 - VPRP Demand (by eligible HH) (122284245)"
    assert fv.parse_title(title) == ("VPRP Demand (by eligible HH)", "122284245")


@pytest.mark.parametrize("text,expected", [
    ("30010", 30010), ("11,53,000", 1153000), ("130840.0", 130840), ("12.5", 12.5),
    ("0", 0), ("", None), ("No Data Found", None),
])
def test_parse_amount(text, expected):
    assert fv.parse_amount(text) == expected


def test_parse_amount_rejects_text_it_does_not_understand():
    with pytest.raises(fv.SiteError):
        fv.parse_amount("approx 30000")


def test_no_data_found_means_spent_is_null_not_zero():
    assert record()["spent"] is None


def test_blank_expenditure_section_means_spent_is_null():
    blank = sections()
    blank[-1]["text"] = ""
    assert record(sections=blank)["spent"] is None


def test_spent_adds_only_credited_vouchers():
    rows = [voucher("130840"), voucher("18000"), voucher("999", status="Rejected"),
            voucher("500", status="Initiated"), voucher("700", status="Approved")]
    assert record(sections=sections(expenditure_rows=rows))["spent"] == 148840


def test_spent_is_null_when_nothing_is_credited_yet():
    rows = [voucher("500", status="Initiated")]
    assert record(sections=sections(expenditure_rows=rows))["spent"] is None


@pytest.mark.parametrize("row", [
    voucher("500", kind="Receipt"),
    voucher("500")[:6],  # the site shows no payment status cell
])
def test_spent_is_null_when_a_voucher_cannot_be_classified(row):
    assert record(sections=sections(expenditure_rows=[voucher("100"), row]))["spent"] is None


@pytest.mark.parametrize("activity_status,physical,expected", [
    ("Activity Approved", "Physical Progress not started", "notStarted"),
    ("WORK ONGOING", "", "inProgress"),
    ("WORK COMPLETED", "", "completed"),
    ("Activity Approved", "", None),
])
def test_status(activity_status, physical, expected):
    made = record(sections=sections(activity_status=activity_status, physical=physical))
    assert made["status"] == expected


def test_record_uses_the_prd_field_names_and_stays_demo_until_checked():
    assert record() == {
        "id": "work-road-122277206",
        "type": "work",
        "title": {"te": None, "en": "Repairing and maintenance of roads"},
        "text": "",
        "place": "Thotlapalem Gram Panchayat, Chebrole",
        "year": "2025-26",
        "planned": 30010,
        "spent": None,
        "status": "notStarted",
        "agency": None,
        "source": {
            "title": "eGramSwaraj, Approved Plan Wise Activity Details, "
                     "Thotlapalem 2025-2026, activity 122277206",
            "issuer": "Ministry of Panchayati Raj, eGramSwaraj",
            "url": "https://egramswaraj.gov.in/planWiseActivitiesDetails.do",
            "checkedOn": "2026-12-29",
            "isDemo": True,
        },
    }


def test_record_refuses_details_of_another_activity():
    with pytest.raises(fv.SiteError):
        record(sections=sections(code="999"))


PLACE = "Thotlapalem Gram Panchayat, Chebrole"


def test_merge_keeps_other_villages_and_replaces_this_villages_year():
    other = record(code="1", sections=sections(code="1"), village="Vejendla")
    stale = record(code="2", sections=sections(code="2"))
    fresh = record()
    merged = fv.merge_records([other, stale], [fresh], PLACE, "2025-26")
    assert merged == [other, fresh]


def test_merge_keeps_a_human_check_when_figures_are_unchanged():
    old = record()
    old["source"]["isDemo"] = False
    old["title"]["te"] = "రోడ్డు పని"
    merged = fv.merge_records([old], [record()], PLACE, "2025-26")
    assert merged[0]["source"]["isDemo"] is False
    assert merged[0]["title"]["te"] == "రోడ్డు పని"


def test_merge_marks_demo_again_when_a_figure_changes():
    old = record()
    old["source"]["isDemo"] = False
    old["planned"] = 1
    merged = fv.merge_records([old], [record()], PLACE, "2025-26")
    assert merged[0]["source"]["isDemo"] is True


def test_merge_refuses_a_file_with_different_field_names():
    theirs = [{"id": "x", "plannedAmount": 5}]
    with pytest.raises(fv.SiteError):
        fv.merge_records(theirs, [record()], PLACE, "2025-26")


def responses(cost=30010, expenditure="[]", physical=""):
    """The five server replies for one activity, as the site sends them."""
    return {
        "activitySectionData.do": json.dumps({"activityCd": 122277206, "totalCost": cost}),
        "technicalApprovalSectionData.do": "",
        "admApprovalSectionData.do": "[]",
        "physicalProgressSectionData.do": physical,
        "expenditureDetails.do": expenditure,
    }


def test_page_is_ready_when_it_shows_what_the_server_sent():
    assert fv.page_shows(sections(), responses(), "122277206")


@pytest.mark.parametrize("shown,sent", [
    (sections(code="999"), responses()),                   # still the old activity
    (sections(cost="5"), responses()),                     # cost not updated yet
    (sections(), responses(expenditure='[{"a":1}]')),      # expenditure table not drawn
    (sections(physical=""), responses()),                  # progress section not drawn
])
def test_page_is_not_ready_while_it_differs_from_the_server(shown, sent):
    assert not fv.page_shows(shown, sent, "122277206")


# ---------- picking a row, against a small local copy of the site's table ----------

def table_html(names, more_pages=False):
    rows = "".join(f"<tr><td>{i}.</td><td>20000{i}</td><td>{n}</td></tr>"
                   for i, n in enumerate(names, 1))
    next_class = "paginate_button next" + ("" if more_pages else " disabled")
    return (f"<table id='vpTable'><tbody>{rows}</tbody></table>"
            f"<a id='vpTable_next' class='{next_class}'>Next</a>")


@pytest.fixture(scope="module")
def browser_page():
    sync_api = pytest.importorskip("playwright.sync_api")
    with sync_api.sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        yield browser.new_page()
        browser.close()


def pick(page, html, wanted):
    page.set_content(html)
    return fv.pick_row(page, "vpTable", 2, wanted, "village plan")[1][2]


def test_pick_row_prefers_the_exact_name(browser_page):
    html = table_html(["Chebrolu", "Old Chebrolu"])
    assert pick(browser_page, html, "chebrolu") == "Chebrolu"


def test_pick_row_accepts_one_partial_match(browser_page):
    assert pick(browser_page, table_html(["Chebrole"]), "Chebrol") == "Chebrole"


def test_pick_row_lists_the_names_when_it_cannot_choose(browser_page):
    with pytest.raises(fv.SiteError, match="Sekuru, Selapadu"):
        pick(browser_page, table_html(["Sekuru", "Selapadu"]), "Se")


def test_pick_row_refuses_when_matches_continue_on_another_page(browser_page):
    with pytest.raises(fv.SiteError, match="another page"):
        pick(browser_page, table_html(["Chebrolu"], more_pages=True), "Chebrolu")


def test_village_list_waits_past_the_empty_placeholder_card(browser_page):
    # The site first shows a card with 0 that does nothing, then swaps in the real one.
    browser_page.set_content("""
        <div id="cards"><div><p>Village Panchayat and Equivalent</p></div></div>
        <script>
          setTimeout(() => cards.innerHTML =
            '<div data-ng-click="getZpData(3)" onclick="window.opened = true">'
            + '<p>Village Panchayat and Equivalent</p></div>', 400);
        </script>""")
    fv.open_village_list(browser_page)
    assert browser_page.evaluate("window.opened === true")


def test_evidence_screenshot_is_not_cut_off_by_the_scrolling_list(browser_page, tmp_path):
    browser_page.set_content("""
        <style>#last{display:none} #last.show{display:block}</style>
        <div id="box" style="height:100px; overflow:auto">
          <div id="accordion">
            <button data-target="#collapse-0">Activity 1 - Construction of roads (1)</button>
            <div id="collapse-0"><div style="height:600px">figures</div>
              <div id="last" class="collapse">Expenditure Details: No Data Found</div></div>
          </div>
        </div>""")
    fv.screenshot_activity(browser_page, "1", tmp_path / "shot.png")
    cut_by = browser_page.evaluate("""() => {
        const found = [];
        for (let e = document.querySelector('#collapse-0').parentElement; e; e = e.parentElement)
            if (e.id && getComputedStyle(e).overflowY !== 'visible'
                    && e.scrollHeight > e.clientHeight + 1) found.push(e.id);
        return found;
    }""")
    assert cut_by == []
    assert browser_page.locator("#last").is_visible()


# ---------- what a whole run writes (the website itself is replaced) ----------

WHERE = {"village": "Thotlapalem", "block": "Chebrole", "district": "Guntur"}
INBOX_NAME = "thotlapalem-chebrole-2025-2026.json"


def run_main(monkeypatch, tmp_path, fetch=None):
    monkeypatch.setattr(fv, "ROOT", tmp_path)
    monkeypatch.setattr(fv, "fetch", fetch or (lambda v, b: (WHERE, [record()], dict(WHERE))))
    return fv.main(["Thotlapalem", "Chebrol"])


def inbox(tmp_path):
    return {p.name: json.loads(p.read_text()) for p in (tmp_path / "data" / "inbox").iterdir()}


def test_each_village_has_one_raw_file_and_it_is_marked_demo(monkeypatch, tmp_path):
    assert run_main(monkeypatch, tmp_path) == 0
    assert run_main(monkeypatch, tmp_path) == 0
    saved = inbox(tmp_path)
    assert list(saved) == [INBOX_NAME]
    assert saved[INBOX_NAME]["isDemo"] is True
    assert saved[INBOX_NAME]["village"] == "Thotlapalem"


def test_raw_file_drops_the_demo_mark_after_a_human_check(monkeypatch, tmp_path):
    run_main(monkeypatch, tmp_path)
    roads = tmp_path / "data" / "roads.json"
    roads.write_text(roads.read_text().replace('"isDemo": true', '"isDemo": false'))
    run_main(monkeypatch, tmp_path)
    assert inbox(tmp_path)[INBOX_NAME]["isDemo"] is False


def test_a_site_failure_leaves_everything_as_it_was(monkeypatch, tmp_path, capsys):
    roads = tmp_path / "data" / "roads.json"
    roads.parent.mkdir()
    roads.write_text("[]\n")

    def broken(village, block):
        raise fv.SiteError("the activity list failed with HTTP 500")

    assert run_main(monkeypatch, tmp_path, fetch=broken) == 1
    assert roads.read_text() == "[]\n"
    assert not (tmp_path / "data" / "inbox").exists()
    assert "HTTP 500" in capsys.readouterr().err
