"""Real-browser checks on PlainPage and the reading copy it exports.

Opens the local app in Chromium (Playwright), grabs the lesson HTML the app builds for the
photosynthesis sample, writes it to /tmp, opens that file on its own and measures:

  * network requests made by the reading copy (should be only the file itself)
  * heading outline, control names, keyboard Tab order
  * text-size and contrast toggles (computed style before/after)
  * overflow at a 320 px viewport

    python3 tools/a11y_audit.py
"""
from __future__ import annotations

import json
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "index.html").as_uri()
OUT = ROOT / "docs" / "a11y-audit.json"
EXPORT = pathlib.Path("/tmp/plainpage-export-photosynthesis.html")


def audit() -> dict:
    report: dict = {}
    with sync_playwright() as p:
        b = p.chromium.launch()

        # ---------- the app page itself ----------
        pg = b.new_page(viewport={"width": 1440, "height": 1000})
        pg.goto(APP)
        pg.wait_for_timeout(500)

        app_buttons = pg.evaluate("""() => [...document.querySelectorAll('button')].map(b => ({
            text: (b.textContent || '').replace(/\\s+/g, ' ').trim(), label: b.getAttribute('aria-label') || '' }))""")
        app_buttons_nameless = [x for x in app_buttons if not x["text"] and not x["label"]]

        css = pg.evaluate("""() => {
            const s = getComputedStyle(document.body);
            const btn = getComputedStyle(document.querySelector('.btn-primary'));
            const hint = getComputedStyle(document.querySelector('.hint'));
            return { bodyBg: s.backgroundColor, bodyColor: s.color, btnBg: btn.backgroundColor, btnColor: btn.color,
                     hintColor: hint.color, lang: document.documentElement.lang,
                     textareaLabelled: !!document.querySelector('label[for="handout"]') };
        }""")

        lesson_html = pg.evaluate("() => globalThis.__plainpage.currentHtml()")
        EXPORT.write_text(lesson_html, encoding="utf-8")
        report["app"] = {
            "buttons": len(app_buttons),
            "buttons_without_name": app_buttons_nameless,
            "lang": css["lang"],
            "textarea_labelled": css["textareaLabelled"],
            "colors": css,
            "exported_bytes": len(lesson_html.encode("utf-8")),
        }

        # ---------- the exported reading copy on its own ----------
        p2 = b.new_page(viewport={"width": 1100, "height": 900})
        requests: list[str] = []
        p2.on("request", lambda r: requests.append(r.url))
        p2.goto(EXPORT.as_uri())
        p2.wait_for_timeout(300)

        outline = p2.evaluate("""() => ({
            lang: document.documentElement.lang,
            h1: [...document.querySelectorAll('h1')].map(h => h.textContent.trim()),
            h2: [...document.querySelectorAll('h2')].map(h => h.textContent.trim()),
            paragraphs: document.querySelectorAll('p').length,
            listItems: document.querySelectorAll('li').length,
            glossaryTerms: document.querySelectorAll('dt').length,
            buttons: [...document.querySelectorAll('button')].map(b => ({ id: b.id, name: (b.textContent || '').trim() || b.getAttribute('aria-label') || '' })),
            skipLink: !!document.querySelector('.skip-link'),
            main: !!document.querySelector('main'),
        })""")

        # keyboard Tab order (first 10 stops)
        order = []
        for _ in range(10):
            p2.keyboard.press("Tab")
            order.append(p2.evaluate("""() => { const a = document.activeElement;
                return a ? (a.id || a.className || a.tagName) : null; }"""))

        # text size + contrast toggles
        before = p2.evaluate("""() => ({ size: getComputedStyle(document.documentElement).fontSize,
            bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color,
            lh: getComputedStyle(document.body).lineHeight })""")
        p2.click("#t-bigger"); p2.click("#t-bigger")
        p2.click("#t-space")
        p2.click("#t-contrast")
        p2.wait_for_timeout(150)
        after = p2.evaluate("""() => ({ size: getComputedStyle(document.documentElement).fontSize,
            bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color,
            lh: getComputedStyle(document.body).lineHeight,
            contrast: document.getElementById('t-contrast').getAttribute('aria-pressed') })""")

        # phone width overflow
        p2.set_viewport_size({"width": 320, "height": 700})
        p2.wait_for_timeout(150)
        overflow = p2.evaluate("() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })")

        report["reading_copy"] = {
            "network_requests": requests,
            "network_request_count": len(requests),
            "outline": outline,
            "tab_order": order,
            "before_toggle": before,
            "after_toggle": after,
            "phone_320": overflow,
        }
        b.close()

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


if __name__ == "__main__":
    r = audit()
    print(json.dumps(r, indent=2, ensure_ascii=False))
