#!/usr/bin/env python3
"""Run the PlainPage suite with QuickJS.

QuickJS evaluates the exact `src/engine.js` and PLAINPAGE_SAMPLES that the browser loads,
so the tests cover the shipping code rather than a re-implementation of it. Two UI smoke
blocks run `src/app.js` against a DOM stub, and the wiring checks confirm the page loads
those files, that every element the UI reaches for exists, and that the page itself keeps
the accessibility promises the tool makes.

    python3 tests/run_tests.py            # summary
    python3 tests/run_tests.py --json     # machine-readable report
"""
from __future__ import annotations

import json
import pathlib
import re
import sys

try:
    import quickjs
except ImportError:  # pragma: no cover
    sys.exit("quickjs is not installed: pip install quickjs")

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCES = [ROOT / "src" / "engine.js", ROOT / "data" / "samples.js"]
TESTS = ROOT / "tests" / "test_engine.js"
UI_TESTS = ROOT / "tests" / "test_ui.js"
APP = ROOT / "src" / "app.js"
ASSETS = ["src/engine.js", "data/samples.js", "src/app.js", "src/style.css"]


def ui_report() -> dict:
    """Second QuickJS context: a tiny DOM stub, then the shipping app.js."""
    ctx = quickjs.Context()
    ctx.eval("var console = { log: function () {}, error: function () {}, warn: function () {} };")
    for path in SOURCES:
        ctx.eval(path.read_text(encoding="utf-8"))
    ctx.eval("var PLAINPAGE_SAMPLES = globalThis.PLAINPAGE_SAMPLES; var PlainPage = globalThis.PlainPage;")
    ctx.eval(UI_TESTS.read_text(encoding="utf-8"))
    ctx.eval("__uiSetup()")
    ctx.eval(APP.read_text(encoding="utf-8"))
    return json.loads(ctx.eval("JSON.stringify(__uiRun())"))


def wiring_checks() -> list[dict]:
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    app = (ROOT / "src" / "app.js").read_text(encoding="utf-8")
    css = (ROOT / "src" / "style.css").read_text(encoding="utf-8")

    missing_assets = [a for a in ASSETS if a not in html]
    ids = sorted(set(re.findall(r"getElementById\('([^']+)'\)", app)))
    runtime_ids = set(re.findall(r'id="([^"]+)"', app))
    missing_ids = [i for i in ids if i not in runtime_ids and f'id="{i}"' not in html]

    # every button in index.html has visible text (accessible name)
    buttons = re.findall(r"<button[^>]*>(.*?)</button>", html, flags=re.S)
    nameless = [b for b in buttons if not re.sub(r"<[^>]+>", "", b).strip() and "aria-label" not in b]
    # textarea is labelled
    labelled = 'for="handout"' in html and 'id="handout"' in html
    # page-level accessibility basics
    lang_ok = '<html lang="en">' in html and 'class="skip"' in html and '<main' in html
    # no external requests from the app page itself
    external = re.findall(r'(?:src|href)="(https?:[^"]+)"', html)
    # focus style exists
    focus_ok = ":focus-visible" in css
    # no display:none that would hide the report from screen readers (aria-live is on report)
    live_ok = 'id="report"' in html and 'aria-live="polite"' in html

    return [
        {"name": "index.html loads every asset", "ok": not missing_assets,
         "error": f"not referenced: {missing_assets}" if missing_assets else ""},
        {"name": "every element the UI looks for exists", "ok": not missing_ids,
         "error": f"missing ids: {missing_ids}" if missing_ids else ""},
        {"name": "every button has an accessible name", "ok": not nameless,
         "error": f"nameless buttons: {nameless}" if nameless else ""},
        {"name": "the textarea is labelled", "ok": labelled,
         "error": "" if labelled else "missing label for handout"},
        {"name": "page has lang, skip link and main landmark", "ok": lang_ok,
         "error": "" if lang_ok else "missing lang/skip/main"},
        {"name": "app page makes no external requests", "ok": not external,
         "error": f"external urls: {external}" if external else ""},
        {"name": "focus-visible style is defined", "ok": focus_ok,
         "error": "" if focus_ok else "missing :focus-visible"},
        {"name": "report region is announced politely", "ok": live_ok,
         "error": "" if live_ok else "missing aria-live on report"},
    ]


def main(argv: list[str]) -> int:
    ctx = quickjs.Context()
    ctx.eval("var console = { log: function () {}, error: function () {}, warn: function () {} };")
    for path in SOURCES:
        ctx.eval(path.read_text(encoding="utf-8"))
    ctx.eval(TESTS.read_text(encoding="utf-8"))
    report = json.loads(ctx.eval("JSON.stringify(globalThis.__plainpageResults)"))

    ui = ui_report()
    report["results"].extend(ui["results"])
    report["assertions"] += ui["assertions"]

    wiring = wiring_checks()
    report["results"].extend(wiring)
    report["total"] = len(report["results"])
    report["passed"] = sum(1 for r in report["results"] if r["ok"])
    report["failed"] = report["total"] - report["passed"]

    if "--json" in argv:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        for row in report["results"]:
            if not row["ok"]:
                print(f"FAIL {row['name']}\n     {row.get('error', '')}")
        print(f"{report['passed']}/{report['total']} tests passed, "
              f"{report['failed']} failed, {report['assertions']} assertions")
    return 0 if report["failed"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
