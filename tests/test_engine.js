/*
 * PlainPage engine tests.
 *
 * Run against the shipped src/engine.js and data/samples.js inside QuickJS
 * (tests/run_tests.py), so the code under test is exactly what the browser loads.
 */
(function () {
  'use strict';
  var P = globalThis.PlainPage;
  var SAMPLES = globalThis.PLAINPAGE_SAMPLES;
  var results = [];
  var passed = 0;
  var failed = 0;
  var assertions = 0;

  function test(name, fn) {
    try {
      fn();
      results.push({ name: name, ok: true });
      passed += 1;
    } catch (err) {
      results.push({ name: name, ok: false, error: String(err && err.message ? err.message : err) });
      failed += 1;
    }
  }
  function assert(cond, msg) { assertions += 1; if (!cond) throw new Error(msg || 'expected truthy'); }
  function eq(a, b, msg) { assertions += 1; if (a !== b) throw new Error((msg || 'expected equal') + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }
  function close(a, b, tol, msg) {
    assertions += 1;
    var t = tol === undefined ? 1e-9 : tol;
    if (!(Math.abs(a - b) <= t)) throw new Error((msg || 'expected close') + ': got ' + a + ', want ' + b);
  }

  /* ------------------------------------------------ splitSentences */

  test('splitSentences splits two plain sentences', function () {
    eq(P.splitSentences('The cat sat. The dog ran.').length, 2);
    eq(P.splitSentences('The cat sat. The dog ran.')[1], 'The dog ran.');
  });

  test('splitSentences keeps titles and abbreviations inside the sentence', function () {
    eq(P.splitSentences('Dr. Smith went home. He slept.').length, 2);
    eq(P.splitSentences('Plants need food, e.g. glucose, to grow. They also need water.').length, 2);
  });

  test('splitSentences keeps dotted initialisms together', function () {
    eq(P.splitSentences('The U.S. team won. Everyone cheered.').length, 2);
    eq(P.splitSentences('J. K. Rowling wrote the book. It sold well.').length, 2);
  });

  test('splitSentences does not break decimals', function () {
    var s = P.splitSentences('Pi is about 3.14 and that is all. Next sentence.');
    eq(s.length, 2);
    assert(s[0].indexOf('3.14') >= 0);
  });

  test('splitSentences splits questions and exclamations', function () {
    eq(P.splitSentences('What is photosynthesis? Why does it matter?').length, 2);
    eq(P.splitSentences('Stop! Look at that.').length, 2);
  });

  test('splitSentences keeps a closing quote with its sentence', function () {
    var s = P.splitSentences('She shouted "Stop." Then she left.');
    eq(s.length, 2);
    eq(s[0], 'She shouted "Stop."');
  });

  test('splitSentences returns [] for empty text', function () {
    eq(P.splitSentences('').length, 0);
    eq(P.splitSentences('   ').length, 0);
  });

  /* ------------------------------------------------ syllables */

  test('syllables handles simple words', function () {
    eq(P.syllables('cat'), 1);
    eq(P.syllables('water'), 2);
    eq(P.syllables('a'), 1);
    eq(P.syllables(''), 0);
    eq(P.syllables('123'), 0);
  });

  test('syllables is at least 1 for any word with letters', function () {
    ['sky', 'the', 'through', 'rhythm'].forEach(function (w) {
      assert(P.syllables(w) >= 1, w + ' must have at least one syllable');
    });
  });

  test('syllables counts longer words higher', function () {
    assert(P.syllables('photosynthesis') >= 4);
    assert(P.syllables('electron') > P.syllables('cat'));
  });

  /* ------------------------------------------------ textStats */

  test('textStats returns zeros for empty text', function () {
    var s = P.textStats('');
    eq(s.words, 0); eq(s.sentences, 0); eq(s.grade, 0); eq(s.avgSentence, 0); eq(s.longSentences, 0);
  });

  test('textStats clamps the reading grade at 0 and ease at 100 for easy text', function () {
    var s = P.textStats('The cat sat on the mat. The dog ran to the park.');
    eq(s.grade, 0);
    eq(s.ease, 100);
    eq(s.words, 12);
    eq(s.sentences, 2);
    eq(s.avgSentence, 6);
  });

  test('textStats follows the Flesch-Kincaid formula', function () {
    var text = 'Photosynthesis happens in the chloroplasts of leaves. It turns light energy into chemical energy.';
    var s = P.textStats(text);
    var expect = 0.39 * (s.words / s.sentences) + 11.8 * (s.syllables / s.words) - 15.59;
    close(s.grade, Math.max(0, Math.round(expect * 10) / 10), 1e-9);
  });

  test('textStats counts sentences over 20 words', function () {
    var short = 'One two three four five. Six seven eight nine ten.';
    eq(P.textStats(short).longSentences, 0);
    var twentyOne = new Array(22).join('word ');
    eq(P.textStats(twentyOne + '.').longSentences, 1);
    eq(P.textStats(twentyOne + '.').longest.words, 21);
  });

  /* ------------------------------------------------ word swaps */

  test('swapWords swaps utilize → use and records the change', function () {
    var r = P.swapWords('Plants utilize sunlight.');
    eq(r.text, 'Plants use sunlight.');
    eq(r.changes.length, 1);
    eq(r.changes[0].type, 'swap');
    eq(r.changes[0].from, 'utilize');
    eq(r.changes[0].to, 'use');
  });

  test('swapWords keeps the capital letter', function () {
    eq(P.swapWords('Utilizes light.').text, 'Uses light.');
    eq(P.swapWords('UTILIZE it.').text, 'USE it.');
  });

  test('swapWords handles multi-word phrases', function () {
    eq(P.swapWords('We did it in order to help.').text, 'We did it to help.');
    eq(P.swapWords('It is due to the fact that rain fell.').text, 'It is because rain fell.');
    eq(P.swapWords('Plants are able to grow.').text, 'Plants can grow.');
  });

  test('swapWords uses "another" for "an additional"', function () {
    var r = P.swapWords('It is an additional way.');
    eq(r.text, 'It is another way.');
    assert(r.text.indexOf('an more') < 0);
  });

  test('swapWords does not touch words that merely contain the key', function () {
    var r = P.swapWords('This is useful and beautiful.');
    eq(r.text, 'This is useful and beautiful.');
    eq(r.changes.length, 0);
  });

  test('swapWords leaves plain sentences alone', function () {
    var r = P.swapWords('The cat sat on the mat.');
    eq(r.text, 'The cat sat on the mat.');
    eq(r.changes.length, 0);
  });

  test('swapWords has no duplicate keys and no empty replacements', function () {
    var seen = {};
    P.SWAPS.forEach(function (pair) {
      assert(pair.length === 2, 'pair shape');
      assert(pair[1].length > 0, 'replacement for ' + pair[0]);
      assert(!seen[pair[0]], 'duplicate key ' + pair[0]);
      seen[pair[0]] = 1;
    });
  });

  /* ------------------------------------------------ long-sentence splitting */

  function wc(s) { return P.wordTokens(s).length; }

  test('splitLongSentence leaves a short sentence untouched', function () {
    var made = [];
    var s = 'Plants make food.';
    eq(P.splitLongSentence(s, made), s);
    eq(made.length, 0);
  });

  test('splitLongSentence splits on a semicolon', function () {
    var made = [];
    var s = 'The light reactions happen in the thylakoids and they need light energy and water to run well; the dark reactions happen without direct light and they use carbon dioxide to make glucose for the plant.';
    assert(wc(s) > 20);
    var out = P.splitLongSentence(s, made);
    assert(out.indexOf(';') < 0, out);
    assert(made.length >= 1);
    assert(P.splitSentences(out).length >= 2);
  });

  test('splitLongSentence splits ", and" and capitalises what follows', function () {
    var made = [];
    var s = 'During photosynthesis plants use carbon dioxide and water to produce glucose and oxygen, and the oxygen is later released into the air through tiny openings in the leaves called stomata.';
    assert(wc(s) > 20);
    var out = P.splitLongSentence(s, made);
    assert(P.splitSentences(out).length >= 2, out);
    assert(/\. The oxygen|\. Oxygen/.test(out), out);
    assert(wc(out) < wc(s) + 6);
  });

  test('splitLongSentence keeps "But" and "So" as sentence openers', function () {
    var made = [];
    var a = 'The first test was long and it took a long time to finish but the second test was very much easier to complete by every student here.';
    var outA = P.splitLongSentence(a.replace(', but', ' but'), made);
    assert(outA.length > 0);
    var made2 = [];
    var b = 'The rain fell all morning on the field, but the game went on and the players kept running until the final whistle blew for everyone.';
    var outB = P.splitLongSentence(b, made2);
    assert(outB.indexOf('. But ') >= 0, outB);
    var made3 = [];
    var c = 'The water needed more time to warm up in the sun, so the class waited another ten minutes before they started the next part of the test.';
    var outC = P.splitLongSentence(c, made3);
    assert(outC.indexOf('. So ') >= 0, outC);
  });

  test('splitLongSentence turns ", because" into "This is because"', function () {
    var made = [];
    var s = 'The water cycle is important for every living thing on the planet, because it provides about ninety percent of the fresh water that people and animals need to live.';
    var out = P.splitLongSentence(s, made);
    assert(out.indexOf('This is because') >= 0, out);
    assert(P.splitSentences(out).length === 2, out);
  });

  test('splitLongSentence does not split when the left part is too short', function () {
    var made = [];
    var s = 'The water cycle is important, because it provides about ninety percent of the fresh water that people, plants and animals need to live in.';
    var out = P.splitLongSentence(s, made);
    // left = "The water cycle is important" = 5 words → allowed; shorter than 5 must not split
    assert(P.wordTokens(out.split(', because')[0]).length >= 5);
    var made2 = [];
    var t = 'It froze, because the air was very cold and the wind was strong and the whole lake turned to ice over two long nights.';
    var out2 = P.splitLongSentence(t, made2);
    eq(out2, t);
  });

  test('splitLongSentence leaves a long sentence without connectors intact', function () {
    var made = [];
    var s = 'The tiny drops of water in the cloud slowly join together with many other tiny drops until the cloud becomes so heavy that the drops finally fall back down to the ground.';
    assert(wc(s) > 20);
    eq(P.splitLongSentence(s, made), s);
    eq(made.length, 0);
  });

  test('rewriteParagraph combines swaps and splits', function () {
    var src = 'Plants are able to utilize light energy in order to make food, and the oxygen is subsequently released into the atmosphere through tiny openings in the leaves called stomata.';
    var r = P.rewriteParagraph(src);
    assert(r.text.indexOf('can use') >= 0, r.text);
    assert(r.text.indexOf('subsequently') < 0, r.text);
    assert(r.text.indexOf('air') >= 0, r.text);
    assert(P.textStats(r.text).longSentences === 0, r.text);
    assert(r.changes.length >= 3);
  });

  /* ------------------------------------------------ structure */

  test('isHeadingLine recognises ALL CAPS labels and rejects sentences', function () {
    assert(P.isHeadingLine('WHY IT MATTERS'));
    assert(P.isHeadingLine('The Water Cycle:'));
    assert(P.isHeadingLine('2. What is photosynthesis'));
    assert(!P.isHeadingLine('The sun heats up water in oceans, lakes and rivers.'));
    assert(!P.isHeadingLine('A very long all caps label that runs on for way too many words to be a heading here'));
  });

  test('titleCase turns ALL CAPS into sentence case', function () {
    eq(P.titleCase('WHY IT MATTERS'), 'Why It Matters');
    eq(P.titleCase('LIGHT AND DARK REACTIONS'), 'Light and Dark Reactions');
    eq(P.titleCase('PHOTOSYNTHESIS'), 'Photosynthesis');
    eq(P.titleCase('What to do:'), 'What to do');
  });

  test('parseBlocks finds the title, sections, paragraphs and a numbered list', function () {
    var text = 'THE WATER CYCLE\n\nWater moves.\n\nWHY IT MATTERS\n\nIt is important.\n\n1. First step\n2. Second step';
    var blocks = P.parseBlocks(text);
    eq(blocks[0].type, 'h1'); eq(blocks[0].text, 'The Water Cycle');
    eq(blocks[1].type, 'p');
    eq(blocks[2].type, 'h2'); eq(blocks[2].text, 'Why It Matters');
    eq(blocks[3].type, 'p');
    eq(blocks[4].type, 'ol'); eq(blocks[4].items.length, 2);
  });

  test('parseBlocks finds bullet lists', function () {
    var blocks = P.parseBlocks('FIRST AID\n\nWHAT TO DO\n\n- Stop the burning.\n- Cool the burn.\n- Cover the burn.');
    eq(blocks[2].type, 'ul');
    eq(blocks[2].items.length, 3);
    eq(blocks[2].items[0], 'Stop the burning.');
  });

  test('parseBlocks joins wrapped lines into one paragraph and skips blank lines', function () {
    var blocks = P.parseBlocks('A TITLE\n\nThis is line one\nand this is line two.\n\n\nNext paragraph.');
    eq(blocks.length, 3);
    eq(blocks[1].type, 'p');
    eq(blocks[1].text, 'This is line one and this is line two.');
  });

  /* ------------------------------------------------ glossary */

  test('findGlossaryTerms finds terms in the order they first appear', function () {
    var found = P.findGlossaryTerms('Plants use photosynthesis in the chloroplasts. Chlorophyll catches light.', P.DICTIONARY);
    var keys = found.map(function (f) { return f.term; });
    eq(keys.indexOf('photosynthesis') >= 0, true);
    assert(keys.indexOf('photosynthesis') < keys.indexOf('chlorophyll'), keys.join(','));
  });

  test('findGlossaryTerms is case-insensitive and needs whole words', function () {
    var a = P.findGlossaryTerms('OXYGEN is here.', P.DICTIONARY).map(function (f) { return f.term; });
    eq(a.indexOf('oxygen') >= 0, true);
    var b = P.findGlossaryTerms('The oxygenated blood.', P.DICTIONARY).map(function (f) { return f.term; });
    eq(b.indexOf('oxygen'), -1);
  });

  test('a custom dictionary wins over the built-in one', function () {
    var r = P.transform('A BURN needs a DRESSING.', { 'burn': 'a custom burn definition' });
    var g = r.glossary;
    var burn = g.filter(function (x) { return x.term === 'burn'; })[0];
    eq(burn.definition, 'a custom burn definition');
  });

  /* ------------------------------------------------ transform (samples) */

  function runSample(i) {
    var s = SAMPLES[i];
    return P.transform(s.text, s.glossary);
  }

  test('there are three synthetic handouts with distinct ids', function () {
    eq(SAMPLES.length, 3);
    var ids = {};
    SAMPLES.forEach(function (s) { ids[s.id] = 1; assert(s.text.length > 100); });
    eq(Object.keys(ids).length, 3);
  });

  test('photosynthesis sample: grade drops at least 2 grades and long sentences disappear', function () {
    var r = runSample(0);
    eq(r.title, 'Photosynthesis');
    assert(r.before.grade >= 11, 'before grade ' + r.before.grade);
    assert(r.after.grade <= r.before.grade - 2, 'after grade ' + r.after.grade);
    eq(r.after.longSentences, 0);
    assert(r.after.headings >= 4);
  });

  test('water cycle sample: grade drops below 7 and glossary has 8 terms', function () {
    var r = runSample(1);
    eq(r.title, 'The Water Cycle');
    assert(r.after.grade <= 7, 'after grade ' + r.after.grade);
    eq(r.glossary.length, 8);
    eq(r.after.longSentences, 0);
  });

  test('burns sample: list items stay a list and sentences shrink', function () {
    var r = runSample(2);
    eq(r.title, 'First Aid for Burns');
    eq(r.after.listItems, 4);
    assert(r.before.avgSentence > 30, 'before avg ' + r.before.avgSentence);
    assert(r.after.avgSentence <= 15, 'after avg ' + r.after.avgSentence);
    eq(r.after.longSentences, 0);
  });

  test('every sample passes every after-check', function () {
    for (var i = 0; i < SAMPLES.length; i++) {
      var r = runSample(i);
      r.checklist.forEach(function (c) {
        assert(c.after === true, SAMPLES[i].id + ' check failed: ' + c.id);
      });
    }
  });

  test('before the rebuild at least three checks fail on every sample', function () {
    for (var i = 0; i < SAMPLES.length; i++) {
      var r = runSample(i);
      var failing = r.checklist.filter(function (c) { return !c.before; }).length;
      assert(failing >= 3, SAMPLES[i].id + ' failing before: ' + failing);
    }
  });

  test('transform records both swap and split changes', function () {
    var r = runSample(0);
    var types = {};
    r.changes.forEach(function (c) { types[c.type] = 1; });
    assert(types.swap === 1, 'swap changes expected');
    assert(types.split === 1, 'split changes expected');
  });

  test('transform never adds facts: word count does not grow by more than the split glue', function () {
    for (var i = 0; i < SAMPLES.length; i++) {
      var r = runSample(i);
      assert(r.after.words <= r.before.words + Math.max(8, r.changes.length), SAMPLES[i].id);
      assert(r.after.words >= r.before.words - 60, SAMPLES[i].id + ' lost too many words');
    }
  });

  test('transform is deterministic', function () {
    var a = JSON.stringify(runSample(0));
    var b = JSON.stringify(runSample(0));
    eq(a, b);
  });

  test('transform on empty text returns an empty document without throwing', function () {
    var r = P.transform('', null);
    eq(r.blocks.length, 0);
    eq(r.glossary.length, 0);
    eq(r.before.words, 0);
  });

  test('readableText includes the title, body and the glossary', function () {
    var r = runSample(1);
    assert(r.readableText.indexOf('The Water Cycle') === 0, r.readableText.slice(0, 40));
    assert(r.readableText.indexOf('Words to know') >= 0);
    assert(r.readableText.indexOf('evaporation:') >= 0);
  });

  /* ------------------------------------------------ lesson html */

  function lesson(i) { return P.buildLessonHtml(runSample(i)); }

  test('lesson html passes the self-contained audit', function () {
    for (var i = 0; i < SAMPLES.length; i++) {
      var a = P.auditLessonHtml(lesson(i));
      assert(a.ok, SAMPLES[i].id + ': ' + a.problems.join('; '));
      assert(a.bytes < 40000, 'bytes ' + a.bytes);
    }
  });

  test('lesson html declares language, charset, viewport and exactly one h1', function () {
    var h = lesson(0);
    assert(/<html lang="en">/.test(h));
    assert(/<meta charset="utf-8">/.test(h));
    assert(/name="viewport"/.test(h));
    eq((h.match(/<h1[\s>]/g) || []).length, 1);
  });

  test('lesson html has every reading control and the skip link', function () {
    var h = lesson(1);
    ['t-smaller', 't-bigger', 't-space', 't-contrast', 't-read', 't-print'].forEach(function (id) {
      assert(h.indexOf('id="' + id + '"') >= 0, id);
    });
    assert(h.indexOf('class="skip-link"') >= 0);
    assert(h.indexOf('<main id="lesson">') >= 0);
    assert(h.indexOf('aria-pressed="false"') >= 0);
  });

  test('lesson html never loads anything from the network', function () {
    var h = lesson(2);
    assert(!/<script[^>]+src=/i.test(h));
    assert(!/<link[^>]+href=/i.test(h));
    assert(!/<img/i.test(h));
    assert(!/https?:\/\//i.test(h));
  });

  test('lesson html escapes characters from the handout', function () {
    var r = P.transform('A TITLE\n\nThis is <script>alert(1)</script> & "quoted".', null);
    var h = P.buildLessonHtml(r);
    assert(h.indexOf('<script>alert(1)') < 0);
    assert(h.indexOf('&lt;script&gt;') >= 0);
    assert(h.indexOf('&amp;') >= 0);
  });

  test('auditLessonHtml catches an injected external script', function () {
    var h = lesson(0).replace('</body>', '<script src="https://tracker.example/x.js"></script></body>');
    var a = P.auditLessonHtml(h);
    assert(!a.ok);
    assert(a.problems.indexOf('external script') >= 0);
  });

  test('auditLessonHtml catches a second h1', function () {
    var h = lesson(0).replace('<main id="lesson">', '<main id="lesson"><h1>Extra</h1>');
    var a = P.auditLessonHtml(h);
    assert(!a.ok);
    assert(a.problems.indexOf('expected exactly one h1') >= 0);
  });

  test('lesson html renders the glossary as a definition list', function () {
    var h = lesson(0);
    assert(h.indexOf('id="glossary-title"') >= 0);
    assert(h.indexOf('<dt>photosynthesis</dt>') >= 0);
    assert(h.indexOf('<dd>') >= 0);
    assert(h.indexOf('Words to know') >= 0);
  });

  test('lesson html includes the reading controls script and high-contrast CSS', function () {
    var h = lesson(0);
    assert(h.indexOf('speechSynthesis') >= 0);
    assert(h.indexOf('data-theme="high"') >= 0 || h.indexOf('html[data-theme="high"]') >= 0);
    assert(h.indexOf('@media print') >= 0);
    assert(h.indexOf('--lh:2') >= 0 || h.indexOf('data-space') >= 0);
  });

  /* ------------------------------------------------ contrast */

  test('contrastRatio knows black on white is 21', function () {
    close(P.contrastRatio('#000000', '#ffffff'), 21, 0.01);
    close(P.contrastRatio('#ffffff', '#ffffff'), 1, 0.01);
    close(P.contrastRatio('#fff', '#000'), 21, 0.01);
  });

  test('the app palette meets WCAG AA (4.5) for text pairs', function () {
    var pairs = [
      ['#18222e', '#f3eee1', 'ink on page background'],
      ['#18222e', '#fffdf7', 'ink on paper'],
      ['#55606e', '#fffdf7', 'muted on paper'],
      ['#0a4f44', '#dcefe9', 'accent-dark on accent-soft'],
      ['#ffffff', '#0e6b5c', 'white on accent'],
      ['#8f4406', '#fdf0d5', 'amber on amber-soft'],
      ['#b03a2e', '#f8e2df', 'red on red-soft']
    ];
    pairs.forEach(function (p) {
      var r = P.contrastRatio(p[0], p[1]);
      assert(r >= 4.5, p[2] + ' contrast ' + r);
    });
  });

  test('the lesson palette meets WCAG AA for body text and the high contrast theme', function () {
    assert(P.contrastRatio('#1c2430', '#fbf8f1') >= 7, 'body ink on paper');
    assert(P.contrastRatio('#4b5563', '#fbf8f1') >= 4.5, 'muted on paper');
    assert(P.contrastRatio('#f8fafc', '#0b0f14') >= 7, 'high contrast ink');
    assert(P.contrastRatio('#ffd23f', '#0b0f14') >= 7, 'high contrast accent');
    assert(P.contrastRatio('#0b0f14', '#ffd23f') >= 7, 'high contrast button text');
  });

  test('the exported lesson CSS keeps focus outlines visible', function () {
    assert(P.LESSON_CSS.indexOf(':focus-visible') >= 0);
    assert(P.LESSON_CSS.indexOf('outline:3px solid') >= 0);
  });

  globalThis.__plainpageResults = { results: results, passed: passed, failed: failed, assertions: assertions };
})();
