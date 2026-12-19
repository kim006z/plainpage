# PlainPage

**Paste a handout. Get a page a screen reader, a low-vision reader, and a newcomer can all use — in one HTML file that works offline.**

PlainPage is a single static page (no server, no account, no build step) that takes a teacher's plain-text handout, audits the reading barriers in it, and rebuilds it as one self-contained accessible HTML lesson.

Built for **AccessED Hacks 2026** (Education · Social Good · Beginner Friendly).

- **Live app:** https://kim006z.github.io/plainpage/
- **Source:** https://github.com/kim006z/plainpage
- **Demo video:** https://youtu.be/xTd7QfUMvBs (1:25, closed captions via transcript in the description)
- **Thumbnail:** `docs/thumbnail.png` (1350 × 900)

## The barrier

A one-page handout is the most common learning object a teacher makes: a title, three or four dense paragraphs, a bold label in all caps, a bullet list. It looks structured on paper. On a screen it is not:

- the ALL-CAPS label is not a heading, so a screen reader has nothing to jump to;
- a 30-word sentence with two clauses is one line of speech before the listener can pause;
- words like *utilize*, *approximately*, *subsequently* and *responsible for* push the reading grade above the class;
- plain terms like *photosynthesis* or *precipitation* are never defined;
- the page prints fine but cannot get bigger, wider-spaced, higher-contrast or read aloud.

Teachers have no time to learn accessibility standards. PlainPage does the pass for them in one paste.

## What it does

1. **Barrier report (before).** Reading grade (Flesch–Kincaid), words per sentence, sentences over 20 words, longest paragraph, hard words (4+ syllables), and a list of the long words it flagged.
2. **Rebuild.** The handout is parsed into an outline (title, sections, paragraphs, lists) and rewritten with fixed, listed rules:
   - a plain-word lexicon (*utilize → use*, *in order to → to*, *subsequently → later*, …);
   - long sentences are split at `;`, `, and`, `, but`, `, so`, `, because` — never at words the rule does not know;
   - ALL-CAPS labels and numbered labels become real `<h1>` / `<h2>` headings;
   - glossary terms found in the text get a **Words to know** definition list.
3. **Every change, in order.** A change log shows each swap and split so the teacher can check that the meaning is still right. PlainPage does not paraphrase or invent.
4. **The reading copy.** One HTML file (~9 KB) with:
   - `lang="en"`, one `<h1>`, `<h2>` sections, `<ul>`/`<ol>` lists, `<dl>` glossary, `<main>`, skip link;
   - controls: **A− / A+**, **More space** (line, letter and word spacing), **High contrast**, **Read aloud** (Web Speech API with a moving highlight), **Print**;
   - **no external requests**: CSS and JS are inline, no fonts, images or trackers. It opens from a USB stick or a school laptop with no internet.

### Samples

| Sample | Reading grade | Avg words / sentence | Sentences > 20 words | Glossary | Edits |
|---|---|---|---|---|---|
| Grade 8 · Photosynthesis | 12.0 → 8.3 | 20.3 → 13.3 | 7 → 0 | 9 | 27 |
| Grade 5 · The Water Cycle | 10.1 → 5.4 | 23.4 → 11.9 | 6 → 0 | 8 | 12 |
| Grade 7 · First aid for burns | 13.2 → 5.2 | 32.5 → 13.5 | 4 → 0 | 4 | 13 |

All three are synthetic handouts written for this project (`data/samples.js`), not copied from a textbook.

## How it is built

- `src/engine.js` — the whole engine (~750 lines, no dependencies, no clock, no network, no model): sentence splitter, syllable counter, Flesch–Kincaid, plain-word lexicon, long-sentence splitter, outline parser, glossary finder, lesson HTML builder, lesson self-audit, WCAG contrast.
- `src/app.js` — UI wiring: sample chips, textarea, report, change log, preview iframe (`srcdoc`), download, copy.
- `src/style.css` — the app's own page styles (focus-visible outlines, labelled textarea, `aria-live` report).
- `data/samples.js` — the three synthetic handouts and their definitions.
- The preview iframe shows the exact file that "Download accessible HTML" saves.

### Tests

```bash
pip install quickjs
python3 tests/run_tests.py
```

79 tests / 479 assertions run against the shipped `src/engine.js` and `src/app.js` inside QuickJS:

- sentence splitting (abbreviations, initials, decimals, quotes), syllables, Flesch–Kincaid formula, grade/ease clamps;
- every lexicon rule, case handling, phrase rules (*an additional → another*);
- long-sentence splitting on each connector and its guards;
- outline parsing (title, ALL-CAPS headings, lists, wrapped lines);
- glossary order, whole-word matching, custom dictionaries;
- before/after numbers for all three samples and the checklist;
- exported file: one `<h1>`, `lang`, viewport, no external requests, controls, skip link, escaping;
- the audit catches an injected external script and a second `<h1>`;
- WCAG contrast for the app palette and the lesson palette (normal and high contrast);
- a DOM-stub UI run: boot, chips, typing, rebuild, empty state, copy, download guard;
- wiring checks on `index.html` (assets, ids, accessible names, no external URLs).

GitHub Actions runs the same suite on every push (`.github/workflows/ci.yml`).

### Real-browser checks

`tools/shots.py` drives the local app in Chromium (Playwright) to capture the screenshots in `screenshots/` — including the reading controls used inside the preview iframe (bigger text, more space, high contrast), the keyboard focus ring and a 390 px phone viewport. `tools/a11y_audit.py` checks the exported reading copy in Chromium: network requests, heading outline, button names, keyboard order and computed contrast.

## Known limits (honest notes)

- The rewrite is rule-based, not a language model. It will not paraphrase, define unknown words, or fix grammar; sentences with no listed connector stay long and are reported that way.
- Flesch–Kincaid and the syllable counter are English heuristics. Korean or other languages are not scored.
- Glossary definitions come from the built-in dictionary plus the selected sample's terms. A teacher's own text gets the built-in terms only.
- Read aloud depends on the browser's `speechSynthesis`. Inside the preview iframe it may be blocked by the sandbox in some browsers; the downloaded file has no sandbox.
- There is no file upload (`.txt`, `.docx`): paste is the input. That is a deliberate scope cut for one event; a document reader is next.
- PlainPage is not a substitute for checking meaning with a teacher or a learner.

## Credits and AI disclosure

- Design, code, lexicon, rules, tests and the three synthetic handouts were written for AccessED Hacks (December 2026) by KIM JUNGHYUN (`@kim006z`), with an AI coding assistant (Pickle) used as a pair-programmer. No pre-existing code or datasets were reused; the app uses no libraries, fonts, images or generative AI at runtime.
- Flesch–Kincaid grade level and WCAG contrast follow the published formulas.
- Read aloud uses the browser's built-in Web Speech API.

## Licence

MIT — see `LICENSE`.
