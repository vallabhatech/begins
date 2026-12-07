"""Test the built browser application, including the same-origin Python runtime."""

from playwright.sync_api import sync_playwright
from pathlib import Path
import os

base = os.environ.get("SCRN_BROWSER_URL", "http://127.0.0.1:8821")
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.getenv("SCRN_CHROMIUM"),
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
    )
    ctx = browser.new_context(ignore_https_errors=True)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: print("Error", e, flush=True))
    pg.on(
        "console",
        lambda e: (
            print("console", e.text[:240], flush=True) if e.type == "error" else None
        ),
    )
    pg.goto(base + "/ingest")
    pg.get_by_text("Load fictional bank A example").click()
    try:
        pg.get_by_text("1 candidate qualifies for review.").wait_for(timeout=60000)
    except Exception:
        print(pg.locator("body").inner_text())
        raise
    pg.get_by_role("button", name="Receipts", exact=False).click()
    for _ in range(5):
        pg.get_by_role("button", name="Next", exact=True).click()
    pg.get_by_text("No cash-out is present in the disclosed records.").wait_for()
    pg.get_by_text("Add fictional bank B response").click()
    pg.get_by_text("0 records linked").wait_for()
    for _ in range(5):
        pg.get_by_role("button", name="Next", exact=True).click()
    assert "B-ATM-1" not in pg.locator("body").inner_text()
    pg.get_by_role("button", name="Next", exact=True).click()
    pg.get_by_text("540 seconds before cash-out.", exact=False).wait_for()
    pg.get_by_role("button", name="Previous", exact=True).click()
    assert "B-ATM-1" not in pg.locator("body").inner_text()
    pg.get_by_label("Queue policy").select_option("fixed")
    pg.get_by_text("9 candidates qualify for review.").wait_for()
    print(
        "Browser replay, bank boundary, partner rollback, lead time, and policy switch passed."
    )
    mixed = os.getenv("SCRN_MIXED_DEMO")
    if mixed:
        pg.get_by_label("Home bank").fill("070")
        pg.get_by_label("Source bank").fill("070")
        pg.locator("input[type=file]").set_input_files(mixed)
        pg.get_by_role("button", name="Import " + Path(mixed).name).click()
        pg.get_by_label("Queue policy").select_option("behavioral")
        pg.get_by_role("button", name="DEMO-RECEIPTS-1", exact=False).wait_for(
            timeout=60000
        )
        pg.get_by_role("button", name="DEMO-RECEIPTS-2", exact=False).wait_for()
        print(
            "Mixed IBM import:",
            pg.get_by_role("status").inner_text(),
            pg.get_by_text("candidates qualify for review.", exact=False).inner_text(),
        )
    browser.close()
