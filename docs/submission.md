## Inspiration

A handout is the most common learning object a teacher makes. The Grade 8 science handout in our demo is ordinary: a title, three dense paragraphs, an all-caps label, a numbered list. On paper it looks fine. On a screen it quietly shuts out the students who need it most — a low-vision student who zooms to 300%, a student using a screen reader, a newcomer still learning English, a reader with dyslexia.

The barriers are not exotic. The all-caps label is not a heading, so a screen reader has nothing to jump to. A 30-word sentence with two clauses arrives as one unbroken line of speech. Words like *utilize*, *approximately*, *subsequently* and *responsible for* push the reading grade to 12 for a Grade 8 class. Terms like *photosynthesis* and *stomata* are never defined. And a printed page cannot get bigger, wider-spaced, higher-contrast, or read aloud.

Teachers do not have time to learn accessibility standards or rewrite every handout. **PlainPage takes the text they already have and does the pass for them in one paste.**

Intended users: secondary-school teachers (any subject) who write plain-text handouts, and the learners in their room who read on a screen — with low vision, a screen reader, dyslexia, or a second language. The tool is English-first and needs no account, no install, and no internet.

## One concrete before-and-after

Take the Grade 8 Photosynthesis handout in the app.

**Before — the handout as written:** reading grade **12.0** (Flesch–Kincaid), **20.3** words per sentence, **7** sentences over 20 words, one **88-word** paragraph, **0** headings a screen reader can jump to, **5** long words flagged, **0** terms explained.

**After one paste — the reading copy:** reading grade **8.3**, **13.3** words per sentence, **0** sentences over 20 words, **4** headings (title + sections), a **9-term glossary**, **27** edits listed one by one. The first sentence becomes: "Plants can use light energy from the sun to make their own food in a process that is called photosynthesis." A 30-word sentence about carbon dioxide splits at its own ", and" into two sentences of 13 and 17 words. "utilize" becomes "use"; "in order to" becomes "to"; "subsequently" becomes "later"; "atmosphere" becomes "air".

**And the file itself** (measured in Chromium): one HTML file of **9.5 KB**; **1** network request, which is the file itself; Tab order skip link → A− → A+ → More space → High contrast → Read aloud → Print; two presses of A+ take the base text from 18 px to 23.4 px; High contrast takes body contrast from 14.7:1 to **18.4:1**; at 320 px width with large text there is no horizontal overflow.

The other two samples: Grade 5 Water Cycle — grade **10.1 → 5.4**, long sentences **6 → 0**; Grade 7 First Aid for burns — grade **13.2 → 5.2**, long sentences **4 → 0**, and its four bullets stay a list.

## What it does

1. **Barrier report (before).** Reading grade, words per sentence, sentences over 20 words, longest paragraph, hard words (4+ syllables), and the flagged words themselves.
2. **Rebuild with fixed, listed rules.**
   - a plain-word lexicon (*utilize → use*, *in order to → to*, *an additional → another*, *subsequently → later*, …);
   - long sentences split only at the text's own punctuation: `;`, `, and`, `, but`, `, so`, `, because`. If a sentence has no listed connector it is left alone and still counted as long;
   - all-caps or numbered labels become real `<h1>` / `<h2>` headings; bullets and numbered steps stay `<ul>` / `<ol>`;
   - glossary terms found in the text become a **Words to know** definition list.
3. **Every change, in order.** A change log shows each swap and split (red → green) so the teacher can check the meaning is still right before handing it out. PlainPage does not paraphrase and does not invent.
4. **The reading copy.** One self-contained HTML file with `lang="en"`, one `<h1>`, `<h2>` sections, lists, a `<dl>` glossary, `<main>`, a skip link, and reading controls: **A− / A+**, **More space** (line, letter and word spacing), **High contrast**, **Read aloud** (browser speech with a moving highlight), **Print**. CSS and JS are inline; there are no fonts, images or trackers. It opens from a USB stick or a school laptop with no internet. Settings persist with localStorage.

## How we built it

- `src/engine.js` — the whole engine, about 750 lines, no dependencies, no clock, no network, no model: sentence splitter (abbreviation-, initialism- and decimal-aware), syllable counter, Flesch–Kincaid, the plain-word lexicon, long-sentence splitter, outline parser, glossary finder, lesson HTML builder, a self-audit of the exported file, and WCAG contrast.
- `src/app.js` — sample chips, textarea, report, change log, preview iframe via `srcdoc` (the preview **is** the file you download), download and copy.
- `src/style.css`, `data/samples.js` (three synthetic handouts written for this project).
- **Tests:** `python3 tests/run_tests.py` — **79 tests, 479 assertions** against the shipped engine and app in QuickJS: sentence rules, every lexicon rule and case handling, each split connector and its guards, outline parsing, glossary order, sample numbers, exported-file audit (one `<h1>`, `lang`, viewport, no external requests, escaping; catches an injected external script and a second `<h1>`), WCAG contrast for both palettes, a DOM-stub UI run, and wiring checks on `index.html`. GitHub Actions runs the suite on every push — CI is green.
- **Real-browser checks:** `tools/shots.py` and `tools/a11y_audit.py` drive Chromium (Playwright): screenshots, keyboard Tab order, toggles, computed contrast, 320 px viewport, network requests.
- No build step, no libraries, no server.

## Challenges

- **Where can a sentence be split without changing the meaning?** Only at the author's own conjunctions and semicolons, and only when the left part has at least five words. A sentence with no such point is left long and reported as long — an honest miss beats a confident rewrite.
- **Small words break grammar.** Swapping *additional → more* turned "an additional way" into "an more way". Fixed with a phrase rule (*an additional → another*) before the single-word rule, and a test for it.
- **Making the export truly offline was a rule, not a hope.** Everything is inline; `auditLessonHtml` fails the build if the file contains an external script, stylesheet, image, network URL or a second `<h1>`. The app shows "self-audit pass" next to the file size, and a Chromium test confirms exactly one network request.
- **The preview has to be the real thing.** The preview renders the generated HTML in a sandboxed iframe rather than a second renderer, so what a teacher sees is byte-for-byte what downloads.
- **High contrast plus large text broke 320 px phones** (358 px wide). Fixed with a narrow-screen CSS rule; re-measured at 320 = 320.
- **Counting "hard words" fairly.** Terms that the glossary explains are no longer counted as unexplained hard words, so the after-number reflects what a learner actually faces.

## Accomplishments

- 79 automated tests / 479 assertions, all passing, CI green.
- Three synthetic handouts with measured before/after numbers (table in the README).
- A reading copy that is one file (8.5–9.5 KB), makes zero external requests, and has keyboard-reachable controls for size, spacing, contrast, read-aloud and print.
- Real-browser evidence: Tab order, computed contrast (18.4:1 high contrast), no overflow at 320 px, self-audit pass on every export.
- The tool's own page keeps the same promises: labelled textarea, visible focus outlines, `aria-live` report, controlled-contrast palette (all text pairs ≥ 4.5:1).

## What we learned

- Most of the reading barrier in a typical handout is **structural, not vocabulary**: headings a screen reader can use and sentences short enough to pause after did more for the reading grade than any word swap.
- Splitting at the writer's own ", and / , but / , so / , because" reads naturally; any attempt to "simplify" beyond that risks changing what the teacher said.
- A visible change log turns an automated rewrite from "trust me" into something a teacher can check in a minute — and it is the feature that makes the tool believable for classroom use.
- Accessibility promises are testable. Treating "no external requests", "one h1", and contrast ratios as tests caught small failures before a judge would.

## Honest limits

- The rewrite is rule-based, not a language model. It will not paraphrase, define unknown words, or fix grammar; sentences without a listed connector stay long and are reported as long.
- Flesch–Kincaid and the syllable counter are English heuristics; Korean or other languages are not scored.
- Glossary definitions come from the built-in dictionary plus the selected sample's terms; a teacher's own text gets the built-in terms only.
- Read aloud uses the browser's Web Speech API and may be blocked inside the sandboxed preview iframe in some browsers; the downloaded file has no sandbox.
- Paste is the only input (no `.txt` / `.docx` upload yet). That is a deliberate scope cut for a one-person event.
- The three handouts are synthetic demonstration texts; no real student data is used. PlainPage is not a substitute for checking meaning with a teacher or a learner.

## Credits, AI assistance, and what was created for this event

- Everything in the repository was created for AccessED Hacks on **19 December 2026** by **KIM JUNGHYUN** (@kim006z, solo): idea, rules, lexicon, code, tests, three synthetic handouts, screenshots, thumbnail and the demo video. There is no pre-existing foundation, no reused project, and no third-party library, font, image or dataset.
- **AI assistance:** an AI coding assistant (Pickle) was used as a pair-programmer for code and copy. No generative AI is used at runtime.
- Flesch–Kincaid and WCAG contrast follow the published formulas. Read aloud uses the browser's built-in speech synthesis. Narration in the demo video was generated with a text-to-speech voice; the full transcript is in the video description.
- Licence: MIT.

## What's next

A document reader (`.txt`, `.docx`, a photo of a printout) so a teacher never has to copy-paste; a read-along highlight at word level; Korean and bilingual glossaries; per-class text-size presets saved as a link; and a printed "before/after" slip the teacher can send home with the reading copy.
