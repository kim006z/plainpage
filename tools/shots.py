"""Capture real screenshots of PlainPage from the local file for the docs and the demo video."""
from playwright.sync_api import sync_playwright
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
url = (ROOT / "index.html").as_uri()
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
    pg.goto(url)
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(SHOTS / "01-photosynthesis.png"))
    print("01 report:", pg.inner_text("#build-hint"))

    # second sample
    pg.click("button[data-sample='water-cycle']")
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(SHOTS / "02-water-cycle.png"))
    print("02 report:", pg.inner_text("#build-hint"))

    # third sample
    pg.click("button[data-sample='burns']")
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(SHOTS / "03-burns.png"))
    print("03 report:", pg.inner_text("#build-hint"))

    # open the change log (back to photosynthesis)
    pg.click("button[data-sample='photosynthesis']")
    pg.wait_for_timeout(400)
    pg.click(".changes-details summary")
    pg.wait_for_timeout(200)
    pg.screenshot(path=str(SHOTS / "04-changes.png"), full_page=False)

    # exercise the reading controls inside the preview iframe
    frame = pg.frame_locator("#preview")
    frame.locator("#t-bigger").click()
    frame.locator("#t-bigger").click()
    frame.locator("#t-space").click()
    frame.locator("#t-contrast").click()
    pg.wait_for_timeout(400)
    pg.screenshot(path=str(SHOTS / "05-reading-controls.png"))
    state = pg.evaluate("""() => { const f = document.getElementById('preview'); return !!f; }""")
    print("iframe present:", state)

    # keyboard focus walk: Tab a few times and capture the focus ring
    pg.keyboard.press("Tab")
    pg.keyboard.press("Tab")
    pg.wait_for_timeout(150)
    pg.screenshot(path=str(SHOTS / "06-keyboard-focus.png"))

    # narrow phone-sized viewport
    pg2 = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg2.goto(url)
    pg2.wait_for_timeout(600)
    pg2.screenshot(path=str(SHOTS / "07-phone.png"))
    b.close()
print("screenshots saved in", SHOTS)
