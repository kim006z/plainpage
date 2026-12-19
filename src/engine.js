/*
 * PlainPage engine — deterministic text analysis and accessible-lesson builder.
 *
 * No dependencies, no network, no clock, no language model. Everything here runs
 * identically in the browser and in the QuickJS test harness.
 *
 *   PlainPage.splitSentences(text)      → ["...", "..."]
 *   PlainPage.syllables(word)           → int
 *   PlainPage.textStats(text)           → { words, sentences, grade, ease, ... }
 *   PlainPage.parseBlocks(text)         → outline of the handout
 *   PlainPage.transform(text, glossary) → { title, blocks, changes, glossary, before, after, checklist }
 *   PlainPage.buildLessonHtml(doc)      → one self-contained HTML file
 *   PlainPage.contrastRatio(a, b)       → WCAG contrast ratio
 */
(function (root) {
  'use strict';

  var PlainPage = {};

  /* ------------------------------------------------------------------ *
   * Sentences
   * ------------------------------------------------------------------ */

  var ABBREVIATIONS = {
    'mr': 1, 'mrs': 1, 'ms': 1, 'dr': 1, 'prof': 1, 'st': 1, 'jr': 1, 'sr': 1,
    'vs': 1, 'etc': 1, 'fig': 1, 'figs': 1, 'no': 1, 'approx': 1, 'dept': 1,
    'est': 1, 'min': 1, 'max': 1, 'ca': 1, 'cf': 1, 'al': 1, 'eg': 1, 'ie': 1
  };

  function endsWithAbbreviation(candidate) {
    var m = candidate.match(/(?:^|[\s("\u201c\u2018'])((?:[A-Za-z]\.)+[A-Za-z]?|[A-Za-z]+)\.$/);
    if (!m) return false;
    var tok = m[1].toLowerCase();
    if (ABBREVIATIONS[tok]) return true;
    // dotted initialisms: e.g.  i.e.  U.S.  a.m.
    if (/^(?:[a-z]\.)+[a-z]$/.test(tok)) return true;
    // a single-letter initial: "J. K. Rowling"
    if (/^[a-z]$/.test(tok)) return true;
    return false;
  }

  function splitSentences(text) {
    var s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!s) return [];
    var out = [];
    var start = 0;
    var i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (ch === '.' || ch === '!' || ch === '?') {
        var j = i;
        while (j < s.length && /[.!?]/.test(s[j])) j++;
        while (j < s.length && /["'\u201d\u2019)\]]/.test(s[j])) j++;
        var candidate = s.slice(start, j);
        var boundary = true;
        if (ch === '.') {
          if (endsWithAbbreviation(candidate)) boundary = false;
          if (/\d$/.test(candidate.slice(0, -1)) && /\d/.test(s[j] || '')) boundary = false; // 3.14
        }
        var k = j;
        while (k < s.length && /\s/.test(s[k])) k++;
        if (k >= s.length) {
          out.push(candidate.trim());
          start = s.length;
          break;
        }
        if (!/[A-Z0-9"'\u201c\u2018(]/.test(s[k])) boundary = false;
        if (boundary) {
          out.push(candidate.trim());
          start = k;
          i = k;
          continue;
        }
        i = j;
        continue;
      }
      i++;
    }
    var tail = s.slice(start).trim();
    if (tail) out.push(tail);
    return out.filter(function (x) { return x.length > 0; });
  }

  /* ------------------------------------------------------------------ *
   * Words and syllables
   * ------------------------------------------------------------------ */

  function wordTokens(text) {
    var m = String(text == null ? '' : text).match(/[A-Za-z0-9]+(?:['\u2019][A-Za-z]+)?/g);
    return m ? m : [];
  }

  function lettersOnly(word) {
    return String(word).toLowerCase().replace(/[^a-z]/g, '');
  }

  function syllables(word) {
    var w = lettersOnly(word);
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
    w = w.replace(/^y/, '');
    var groups = w.match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups ? groups.length : 1);
  }

  function countSyllables(words) {
    var total = 0;
    for (var i = 0; i < words.length; i++) total += syllables(words[i]);
    return total;
  }

  function round1(x) {
    return Math.round(x * 10) / 10;
  }

  function clamp(x, lo, hi) {
    return Math.max(lo, Math.min(hi, x));
  }

  function readingGradeFrom(words, sentences, syls) {
    if (!words || !sentences) return 0;
    var g = 0.39 * (words / sentences) + 11.8 * (syls / words) - 15.59;
    return Math.max(0, round1(g));
  }

  function readingEaseFrom(words, sentences, syls) {
    if (!words || !sentences) return 100;
    var e = 206.835 - 1.015 * (words / sentences) - 84.6 * (syls / words);
    return round1(clamp(e, 0, 100));
  }

  function textStats(text) {
    var tokens = wordTokens(text);
    var sentences = splitSentences(text);
    var syls = countSyllables(tokens);
    var words = tokens.length;
    var nSent = sentences.length;
    var avgSentence = nSent ? round1(words / nSent) : 0;
    var longSentences = 0;
    var longest = { text: '', words: 0 };
    for (var i = 0; i < sentences.length; i++) {
      var wc = wordTokens(sentences[i]).length;
      if (wc > 20) longSentences += 1;
      if (wc > longest.words) longest = { text: sentences[i], words: wc };
    }
    return {
      words: words,
      sentences: nSent,
      syllables: syls,
      grade: readingGradeFrom(words, nSent, syls),
      ease: readingEaseFrom(words, nSent, syls),
      avgSentence: avgSentence,
      longSentences: longSentences,
      longest: longest
    };
  }

  /* ------------------------------------------------------------------ *
   * Plain-word lexicon
   * ------------------------------------------------------------------ */

  var SWAPS = [
    ['in order to', 'to'],
    ['due to the fact that', 'because'],
    ['in the event that', 'if'],
    ['a large number of', 'many'],
    ['an additional', 'another'],
    ['at this point in time', 'now'],
    ['with regard to', 'about'],
    ['despite the fact that', 'although'],
    ['as a result of', 'because of'],
    ['in the absence of', 'without'],
    ['is able to', 'can'],
    ['are able to', 'can'],
    ['was able to', 'could'],
    ['prior to', 'before'],
    ['utilizing', 'using'],
    ['utilizes', 'uses'],
    ['utilized', 'used'],
    ['utilize', 'use'],
    ['utilization', 'use'],
    ['approximately', 'about'],
    ['commencement', 'start'],
    ['commences', 'starts'],
    ['commenced', 'started'],
    ['commence', 'start'],
    ['demonstrating', 'showing'],
    ['demonstrates', 'shows'],
    ['demonstrated', 'showed'],
    ['demonstrate', 'show'],
    ['facilitates', 'helps'],
    ['facilitated', 'helped'],
    ['facilitate', 'help'],
    ['numerous', 'many'],
    ['sufficient', 'enough'],
    ['additional', 'more'],
    ['immediately', 'right away'],
    ['difficulty', 'trouble'],
    ['obtains', 'gets'],
    ['obtained', 'got'],
    ['obtain', 'get'],
    ['purchased', 'bought'],
    ['purchase', 'buy'],
    ['assists', 'helps'],
    ['assist', 'help'],
    ['requires', 'needs'],
    ['required', 'needed'],
    ['require', 'need'],
    ['indicates', 'shows'],
    ['indicated', 'showed'],
    ['indicate', 'show'],
    ['determines', 'finds out'],
    ['determine', 'find out'],
    ['subsequently', 'later'],
    ['subsequent', 'next'],
    ['frequently', 'often'],
    ['initial', 'first'],
    ['consequently', 'so'],
    ['eliminates', 'removes'],
    ['eliminate', 'remove'],
    ['maintains', 'keeps'],
    ['maintain', 'keep'],
    ['absorbing', 'taking in'],
    ['initiate', 'start'],
    ['terminate', 'end'],
    ['modify', 'change'],
    ['modifies', 'changes'],
    ['verify', 'check'],
    ['verifies', 'checks'],
    ['sufficiently', 'enough'],
    ['atmosphere', 'air'],
    ['foundation', 'base'],
    ['responsible for', 'in charge of'],
    ['consists of', 'has']
  ];

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchCase(original, replacement) {
    if (!original) return replacement;
    if (original.length > 1 && original === original.toUpperCase() && /[A-Z]/.test(original)) {
      return replacement.toUpperCase();
    }
    if (original[0] === original[0].toUpperCase() && /[A-Za-z]/.test(original[0])) {
      return replacement[0].toUpperCase() + replacement.slice(1);
    }
    return replacement;
  }

  function swapWords(text) {
    var out = String(text);
    var changes = [];
    for (var i = 0; i < SWAPS.length; i++) {
      var find = SWAPS[i][0], repl = SWAPS[i][1];
      var pattern = new RegExp('\\b' + find.replace(/\s+/g, '\\s+') + '\\b', 'gi');
      out = out.replace(pattern, function (m) {
        var r = matchCase(m, repl);
        changes.push({ type: 'swap', from: m, to: r });
        return r;
      });
    }
    return { text: out, changes: changes };
  }

  /* ------------------------------------------------------------------ *
   * Long-sentence splitting
   * ------------------------------------------------------------------ */

  var MAX_SENTENCE_WORDS = 20;

  function ucfirst(s) {
    return s ? s[0].toUpperCase() + s.slice(1) : s;
  }

  function splitLongSentence(sentence, created) {
    var s = String(sentence).trim();
    if (wordTokens(s).length <= MAX_SENTENCE_WORDS) return s;

    // 1. semicolons are always a safe sentence boundary
    if (/;\s*/.test(s)) {
      var parts = s.split(/;\s*/);
      for (var p = 0; p < parts.length; p++) {
        if (p > 0) parts[p] = ucfirst(parts[p]);
      }
      var rebuilt = [];
      for (var q = 0; q < parts.length; q++) {
        rebuilt.push(parts[q]);
      }
      var before = s;
      s = rebuilt.join('. ');
      if (s[s.length - 1] !== '.' && s[s.length - 1] !== '!' && s[s.length - 1] !== '?') s += '.';
      created.push({ type: 'split', from: before, to: s });
    }

    // 2. clause connectors: ", and", ", but", ", so", ", because", ", or"
    var guard = 0;
    while (wordTokens(s).length > MAX_SENTENCE_WORDS && guard < 8) {
      guard++;
      var m = /,\s+(and|but|so|because)\s+/i.exec(s);
      if (!m) break;
      var left = s.slice(0, m.index).trim();
      var right = s.slice(m.index + m[0].length).trim();
      if (wordTokens(left).length < 5 || wordTokens(right).length < 4) break;
      var conn = m[1].toLowerCase();
      var tail;
      if (conn === 'and') tail = ucfirst(right);
      else if (conn === 'but') tail = 'But ' + right;
      else if (conn === 'so') tail = 'So ' + right;
      else tail = 'This is because ' + right; // because
      if (!/[.!?]["'\u201d\u2019)\]]*$/.test(left)) left += '.';
      var beforeSplit = s;
      s = left + ' ' + tail;
      created.push({ type: 'split', from: beforeSplit, to: s });
    }
    return s;
  }

  function rewriteParagraph(text) {
    var changes = [];
    var swapped = swapWords(text);
    changes = changes.concat(swapped.changes);
    var sentences = splitSentences(swapped.text);
    var outSentences = [];
    for (var i = 0; i < sentences.length; i++) {
      outSentences.push(splitLongSentence(sentences[i], changes));
    }
    return { text: outSentences.join(' '), changes: changes };
  }

  /* ------------------------------------------------------------------ *
   * Outline / structure
   * ------------------------------------------------------------------ */

  function isHeadingLine(line) {
    var raw = String(line).trim();
    if (!raw) return false;
    var tokens = wordTokens(raw);
    if (!tokens.length || tokens.length > 12) return false;
    if (/[.!?,]$/.test(raw) && !/:$/.test(raw)) return false;
    var letters = raw.replace(/[^A-Za-z]/g, '');
    var upper = raw.replace(/[^A-Z]/g, '');
    if (letters.length >= 3 && upper.length / letters.length >= 0.8) return true; // ALL CAPS label
    if (/:$/.test(raw)) return true;                                               // "Why it matters:"
    if (/^\d{1,2}[.)]\s+\S/.test(raw) && tokens.length <= 10) return true;          // "1. The light reactions"
    return false;
  }

  function titleCase(label) {
    var s = String(label).trim().replace(/[:：]\s*$/, '');
    if (!s) return s;
    // ALL CAPS labels go to sentence case with small words lowercase (except first).
    var hasLower = /[a-z]/.test(s);
    var words = s.split(/\s+/);
    var small = { a: 1, an: 1, the: 1, and: 1, or: 1, of: 1, to: 1, in: 1, on: 1, for: 1, at: 1, by: 1, with: 1 };
    var out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var lw = w.toLowerCase();
      if (/^\d{1,2}[.)]$/.test(w)) { out.push(w); continue; }
      if (i === 0 || !small[lw]) {
        out.push(lw.charAt(0).toUpperCase() + lw.slice(1));
      } else {
        out.push(lw);
      }
    }
    var result = out.join(' ');
    if (!hasLower) return result;
    // mixed case label: leave its casing alone, just fix the first letter
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function parseBlocks(text) {
    var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
    var blocks = [];
    var i = 0;
    var firstHeading = true;

    function labelBlock(line) {
      var clean = line.trim().replace(/[:：]\s*$/, '');
      var isTitle = firstHeading && /^[^.!?]+$/.test(clean) && wordTokens(clean).length <= 12 &&
        (clean === clean.toUpperCase() && /[A-Z]/.test(clean));
      var type = firstHeading ? 'h1' : 'h2';
      if (firstHeading && !isTitle) type = 'h1';
      firstHeading = false;
      return { type: type, text: type === 'h1' ? titleCase(clean) : titleCase(clean) };
    }

    while (i < lines.length) {
      var raw = lines[i];
      var line = raw.trim();
      if (!line) { i++; continue; }

      // List block (bullet / numbered)
      if (/^([-*•]|\d{1,2}[.)])\s+/.test(line)) {
        var ordered = !/^[-*•]/.test(line);
        var items = [];
        while (i < lines.length) {
          var l = lines[i].trim();
          if (!l) break;
          var lm = l.match(/^([-*•]|\d{1,2}[.)])\s+(.*)$/);
          if (!lm) break;
          items.push(lm[2].trim());
          i++;
        }
        blocks.push({ type: ordered ? 'ol' : 'ul', items: items });
        continue;
      }

      // gather a blank-line-delimited group
      var group = [];
      while (i < lines.length) {
        var g = lines[i].trim();
        if (!g) break;
        if (/^([-*•]|\d{1,2}[.)])\s+/.test(g) && group.length > 0) break;
        group.push(g);
        i++;
      }

      if (group.length === 1 && isHeadingLine(group[0])) {
        blocks.push(labelBlock(group[0]));
        continue;
      }

      // If the first line of a multi-line group is a heading label, split it off.
      if (group.length > 1 && isHeadingLine(group[0]) && wordTokens(group[0]).length <= 10) {
        blocks.push(labelBlock(group[0]));
        group.shift();
      }

      var para = group.join(' ').replace(/\s+/g, ' ').trim();
      if (para) blocks.push({ type: 'p', text: para });
    }
    return blocks;
  }

  /* ------------------------------------------------------------------ *
   * Glossary
   * ------------------------------------------------------------------ */

  var DICTIONARY = {
    'photosynthesis': 'the process plants use to turn light, water and air into food',
    'chloroplast': 'the part of a plant cell where photosynthesis happens',
    'chloroplasts': 'the parts of a plant cell where photosynthesis happens',
    'chlorophyll': 'the green colour in leaves that catches light',
    'glucose': 'a simple sugar that plants make as food',
    'carbon dioxide': 'a gas in the air that plants take in to make food',
    'oxygen': 'a gas in the air that people and animals need to breathe',
    'stomata': 'tiny openings on a leaf where gases go in and out',
    'water vapor': 'water in the form of gas',
    'water vapour': 'water in the form of gas',
    'evaporation': 'when water heats up and turns into gas',
    'condensation': 'when water gas cools and turns into drops of water',
    'precipitation': 'water that falls from clouds as rain, snow, sleet or hail',
    'transpiration': 'water vapor that leaves a plant through its leaves',
    'groundwater': 'water that has soaked into the ground',
    'dressing': 'a clean cover placed over a wound',
    'blisters': 'small bubbles of skin fluid that form after a burn or rub',
    'bacteria': 'tiny living things, some of which cause illness'
  };

  function findGlossaryTerms(text, dictionary) {
    var hay = ' ' + String(text).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    var keys = Object.keys(dictionary || {}).sort(function (a, b) { return b.length - a.length; });
    var found = [];
    for (var i = 0; i < keys.length; i++) {
      var term = keys[i];
      var needle = ' ' + term.toLowerCase() + ' ';
      if (hay.indexOf(needle) >= 0) {
        found.push({ term: term, definition: dictionary[term], index: hay.indexOf(needle) });
      }
    }
    found.sort(function (a, b) { return a.index - b.index; });
    return found.map(function (f) { return { term: f.term, definition: f.definition }; });
  }

  /* ------------------------------------------------------------------ *
   * Transform
   * ------------------------------------------------------------------ */

  function countRawParagraphWords(text) {
    var paras = String(text).split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
    var max = 0;
    for (var i = 0; i < paras.length; i++) {
      var n = wordTokens(paras[i]).length;
      if (n > max) max = n;
    }
    return max;
  }

  function hardWordsIn(text, glossary) {
    var tokens = wordTokens(text);
    var known = {};
    (glossary || []).forEach(function (g) { known[g.term.toLowerCase()] = 1; });
    var seen = {};
    var list = [];
    for (var i = 0; i < tokens.length; i++) {
      var raw = tokens[i];
      var w = raw.toLowerCase();
      if (w.length < 10) continue;
      if (/\d/.test(w)) continue;
      if (known[w]) continue;
      if (seen[w]) continue;
      if (syllables(w) >= 4) {
        seen[w] = 1;
        list.push(raw);
      }
    }
    return list;
  }

  function transform(rawText, customDictionary) {
    var text = String(rawText == null ? '' : rawText).replace(/\r\n?/g, '\n');
    var dictionary = {};
    Object.keys(DICTIONARY).forEach(function (k) { dictionary[k] = DICTIONARY[k]; });
    if (customDictionary) Object.keys(customDictionary).forEach(function (k) { dictionary[k] = customDictionary[k]; });

    var blocks = parseBlocks(text);
    var changes = [];
    var title = 'Handout';
    var newBlocks = [];
    var headings = 0;
    var listItems = 0;
    var outTextParts = [];
    var bodyParts = [];

    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.type === 'h1') {
        title = b.text;
        headings += 1;
        newBlocks.push({ type: 'h1', text: b.text });
        outTextParts.push(b.text);
      } else if (b.type === 'h2') {
        headings += 1;
        newBlocks.push({ type: 'h2', text: b.text });
        outTextParts.push(b.text);
      } else if (b.type === 'p') {
        var rw = rewriteParagraph(b.text);
        changes = changes.concat(rw.changes);
        newBlocks.push({ type: 'p', text: rw.text });
        outTextParts.push(rw.text);
        bodyParts.push(rw.text);
      } else if (b.type === 'ul' || b.type === 'ol') {
        var items = [];
        for (var k = 0; k < b.items.length; k++) {
          var ri = rewriteParagraph(b.items[k]);
          changes = changes.concat(ri.changes);
          items.push(ri.text);
          listItems += 1;
          outTextParts.push(ri.text);
          bodyParts.push(ri.text);
        }
        newBlocks.push({ type: b.type, items: items });
      }
    }

    var glossary = findGlossaryTerms(text, dictionary);
    var beforeStats = textStats(text);
    var afterStats = textStats(bodyParts.join(' '));
    var beforeMaxPara = countRawParagraphWords(text);

    // paragraph-size after rebuild
    var afterMaxPara = 0;
    newBlocks.forEach(function (nb) {
      if (nb.type === 'p') afterMaxPara = Math.max(afterMaxPara, wordTokens(nb.text).length);
    });

    // headings existed in the raw text as ALL CAPS labels but the handout had no
    // semantic structure for a screen reader; count how many headings were added.
    var headingBlocks = newBlocks.filter(function (nb) { return nb.type === 'h1' || nb.type === 'h2'; }).length;

    var beforeHard = hardWordsIn(text, []);
    var afterHard = hardWordsIn(bodyParts.join(' '), glossary);

    var before = {
      grade: beforeStats.grade,
      ease: beforeStats.ease,
      words: beforeStats.words,
      sentences: beforeStats.sentences,
      avgSentence: beforeStats.avgSentence,
      longSentences: beforeStats.longSentences,
      maxParagraphWords: beforeMaxPara,
      headings: 0,
      listItems: 0,
      hardWords: beforeHard.length,
      glossaryTerms: 0
    };
    var after = {
      grade: afterStats.grade,
      ease: afterStats.ease,
      words: afterStats.words,
      sentences: afterStats.sentences,
      avgSentence: afterStats.avgSentence,
      longSentences: afterStats.longSentences,
      maxParagraphWords: afterMaxPara,
      headings: headingBlocks,
      listItems: listItems,
      hardWords: afterHard.length,
      glossaryTerms: glossary.length
    };

    var checklist = [
      { id: 'grade', label: 'Reading grade 9 or below (middle school)', before: before.grade <= 9, after: after.grade <= 9 },
      { id: 'sentence', label: 'Average sentence 15 words or less', before: before.avgSentence <= 15, after: after.avgSentence <= 15 },
      { id: 'long', label: 'No sentence over 20 words', before: before.longSentences === 0, after: after.longSentences === 0 },
      { id: 'headings', label: 'Headings split the page into sections', before: false, after: after.headings >= 2 },
      { id: 'glossary', label: 'Hard terms explained in a glossary', before: false, after: after.glossaryTerms >= 1 },
      { id: 'offline', label: 'One file: text size, spacing, contrast, read-aloud, offline', before: false, after: true }
    ];

    return {
      title: title,
      blocks: newBlocks,
      changes: changes,
      glossary: glossary,
      before: before,
      after: after,
      checklist: checklist,
      beforeHard: beforeHard,
      afterHard: afterHard,
      readableText: readableText(newBlocks, glossary)
    };
  }

  function readableText(blocks, glossary) {
    var lines = [];
    blocks.forEach(function (b) {
      if (b.type === 'p') lines.push(b.text + '\n');
      else if (b.type === 'h1' || b.type === 'h2') lines.push(b.text + '\n');
      else if (b.type === 'ul' || b.type === 'ol') lines.push(b.items.map(function (it) { return '- ' + it; }).join('\n') + '\n');
    });
    if (glossary && glossary.length) {
      lines.push('Words to know\n');
      glossary.forEach(function (g) { lines.push(g.term + ': ' + g.definition); });
      lines.push('');
    }
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* ------------------------------------------------------------------ *
   * Standalone accessible HTML
   * ------------------------------------------------------------------ */

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function blocksToHtml(blocks) {
    var html = [];
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.type === 'h1') html.push('<h1>' + escapeHtml(b.text) + '</h1>');
      else if (b.type === 'h2') html.push('<h2>' + escapeHtml(b.text) + '</h2>');
      else if (b.type === 'p') html.push('<p>' + escapeHtml(b.text) + '</p>');
      else if (b.type === 'ul' || b.type === 'ol') {
        var tag = b.type;
        var li = b.items.map(function (it) { return '<li>' + escapeHtml(it) + '</li>'; }).join('\n');
        html.push('<' + tag + '>\n' + li + '\n</' + tag + '>');
      }
    }
    return html.join('\n');
  }

  var LESSON_CSS = [
    ':root{--paper:#fbf8f1;--ink:#1c2430;--muted:#4b5563;--accent:#0e6b5c;--line:#d9d2c0;--size:1;--lh:1.6;--ls:0em;--ws:0em}',
    '*{box-sizing:border-box}',
    'html{font-size:calc(112.5% * var(--size))}',
    'body{margin:0;background:var(--paper);color:var(--ink);font-family:"Atkinson Hyperlegible","Segoe UI",Verdana,Arial,sans-serif;line-height:var(--lh);letter-spacing:var(--ls);word-spacing:var(--ws)}',
    '.skip-link{position:absolute;left:-999px;top:0;background:var(--accent);color:#fff;padding:.6rem 1rem;z-index:20}',
    '.skip-link:focus{left:.5rem;top:.5rem}',
    '.toolbar{position:sticky;top:0;z-index:10;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;padding:.6rem 1rem;background:#fffdf7;border-bottom:2px solid var(--line)}',
    '.toolbar .who{font-weight:800;font-size:.95rem;letter-spacing:.01em}',
    '.toolbar .who span{font-weight:500;color:var(--muted);margin-left:.5rem}',
    '.tools{display:flex;flex-wrap:wrap;gap:.4rem}',
    '.tools button{font:inherit;font-size:.95rem;padding:.45rem .7rem;border:2px solid var(--ink);border-radius:8px;background:#fff;color:var(--ink);cursor:pointer}',
    '.tools button:hover{background:#f0ebdd}',
    '.tools button[aria-pressed="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}',
    '.tools button:focus-visible,a:focus-visible{outline:3px solid #1d4ed8;outline-offset:2px}',
    'main{max-width:44rem;margin:0 auto;padding:1.6rem 1.25rem 3rem}',
    'article h1{font-size:2rem;line-height:1.2;margin:.2rem 0 1rem;letter-spacing:-.01em}',
    'article h2{font-size:1.35rem;line-height:1.25;margin:1.9rem 0 .5rem;padding-top:.5rem;border-top:2px solid var(--line)}',
    'article p{margin:0 0 1rem}',
    'article ul,article ol{margin:0 0 1rem;padding-left:1.4rem}',
    'article li{margin:.35rem 0}',
    'article p.reading-now{background:#fff3bf;outline:3px solid #b45309;outline-offset:4px;border-radius:4px}',
    'hr{border:0;border-top:2px solid var(--line);margin:2rem 0}',
    '.glossary h2{border-top:0}',
    '.glossary dl{display:grid;grid-template-columns:max-content 1fr;gap:.4rem 1rem;margin:0}',
    '.glossary dt{font-weight:700}',
    '.glossary dd{margin:0}',
    'footer{border-top:2px solid var(--line);padding:1rem 1.25rem 2rem;color:var(--muted);font-size:.9rem;text-align:center}',
    'html[data-space="1"]{--lh:2;--ls:.03em;--ws:.14em}',
    'html[data-theme="high"]{--paper:#0b0f14;--ink:#f8fafc;--muted:#dbe3ee;--accent:#ffd23f;--line:#48566b}',
    'html[data-theme="high"] .toolbar{background:#0b0f14}',
    'html[data-theme="high"] .tools button{background:#0b0f14;color:#f8fafc;border-color:#f8fafc}',
    'html[data-theme="high"] .tools button[aria-pressed="true"]{background:#ffd23f;color:#0b0f14;border-color:#ffd23f}',
    'html[data-theme="high"] article p.reading-now{background:#2b2a08;outline-color:#ffd23f}',
    'html[data-theme="high"] .skip-link{color:#0b0f14}',
    '@media print{.toolbar,.skip-link{display:none}main{max-width:none}}',
    '@media (max-width:480px){article h1{font-size:1.5rem}.glossary dl{grid-template-columns:1fr;gap:.15rem}.glossary dd{margin-bottom:.55rem}.toolbar .who span{display:none}}',
    'article{overflow-wrap:break-word}'
  ].join('\n');

  var LESSON_JS = [
    '(function () {',
    '  var root = document.documentElement;',
    '  var KEY = "plainpage-reading-v1";',
    '  var state = { size: 1, space: false, contrast: false };',
    '  try { var s = JSON.parse(window.localStorage.getItem(KEY) || "null"); if (s) state = { size: Number(s.size) || 1, space: !!s.space, contrast: !!s.contrast }; } catch (e) {}',
    '  function save() { try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }',
    '  function paint() {',
    '    root.style.setProperty("--size", String(state.size));',
    '    root.setAttribute("data-space", state.space ? "1" : "0");',
    '    root.setAttribute("data-theme", state.contrast ? "high" : "");',
    '    var sp = document.getElementById("t-space"); if (sp) sp.setAttribute("aria-pressed", String(state.space));',
    '    var ct = document.getElementById("t-contrast"); if (ct) ct.setAttribute("aria-pressed", String(state.contrast));',
    '  }',
    '  var smaller = document.getElementById("t-smaller"), bigger = document.getElementById("t-bigger");',
    '  if (smaller) smaller.addEventListener("click", function () { state.size = Math.max(0.85, Math.round((state.size - 0.15) * 100) / 100); paint(); save(); });',
    '  if (bigger) bigger.addEventListener("click", function () { state.size = Math.min(2.4, Math.round((state.size + 0.15) * 100) / 100); paint(); save(); });',
    '  var sp = document.getElementById("t-space");',
    '  if (sp) sp.addEventListener("click", function () { state.space = !state.space; paint(); save(); });',
    '  var ct = document.getElementById("t-contrast");',
    '  if (ct) ct.addEventListener("click", function () { state.contrast = !state.contrast; paint(); save(); });',
    '  var pr = document.getElementById("t-print");',
    '  if (pr) pr.addEventListener("click", function () { window.print(); });',
    '  var read = document.getElementById("t-read");',
    '  var speech = ("speechSynthesis" in window) && typeof window.SpeechSynthesisUtterance !== "undefined";',
    '  var speaking = false, queue = [], qi = 0;',
    '  function stopReading() { speaking = false; try { window.speechSynthesis.cancel(); } catch (e) {} var n = document.querySelectorAll(".reading-now"); for (var i = 0; i < n.length; i++) n[i].classList.remove("reading-now"); if (read) { read.setAttribute("aria-pressed", "false"); read.textContent = "Read aloud"; } }',
    '  function collect() {',
    '    var nodes = document.querySelectorAll("#lesson h1, #lesson h2, #lesson p, #lesson li");',
    '    var out = []; for (var i = 0; i < nodes.length; i++) out.push(nodes[i]); return out;',
    '  }',
    '  function next() {',
    '    if (!speaking) return;',
    '    var prev = document.querySelectorAll(".reading-now"); for (var i = 0; i < prev.length; i++) prev[i].classList.remove("reading-now");',
    '    if (qi >= queue.length) { stopReading(); return; }',
    '    var el = queue[qi++]; el.classList.add("reading-now");',
    '    var u = new window.SpeechSynthesisUtterance(el.textContent); u.lang = "en-US"; u.rate = 0.95; u.onend = next; u.onerror = next;',
    '    try { window.speechSynthesis.speak(u); } catch (e) { stopReading(); }',
    '  }',
    '  if (read) {',
    '    if (!speech) { read.disabled = true; read.title = "Read aloud is not available in this browser"; }',
    '    else read.addEventListener("click", function () {',
    '      if (speaking) { stopReading(); return; }',
    '      speaking = true; queue = collect(); qi = 0; read.setAttribute("aria-pressed", "true"); read.textContent = "Stop reading"; next();',
    '    });',
    '  }',
    '  window.addEventListener("beforeprint", stopReading);',
    '  paint();',
    '})();'
  ].join('\n');

  function buildLessonHtml(doc) {
    var headline = doc && doc.title ? doc.title : 'Reading copy';
    var body = blocksToHtml(doc && doc.blocks ? doc.blocks : []);
    var glossaryHtml = '';
    if (doc && doc.glossary && doc.glossary.length) {
      glossaryHtml = '<hr>\n<section class="glossary" aria-labelledby="glossary-title">\n' +
        '<h2 id="glossary-title">Words to know</h2>\n<dl>\n' +
        doc.glossary.map(function (g) {
          return '<dt>' + escapeHtml(g.term) + '</dt><dd>' + escapeHtml(g.definition) + '</dd>';
        }).join('\n') +
        '\n</dl>\n</section>';
    }

    return [
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<title>' + escapeHtml(headline) + ' — PlainPage reading copy</title>',
      '<style>', LESSON_CSS, '</style>',
      '</head>',
      '<body>',
      '<a class="skip-link" href="#lesson">Skip to the lesson</a>',
      '<header class="toolbar">',
      '<p class="who">Reading copy<span>PlainPage</span></p>',
      '<div class="tools" role="toolbar" aria-label="Reading tools">',
      '<button type="button" id="t-smaller" aria-label="Smaller text">A−</button>',
      '<button type="button" id="t-bigger" aria-label="Bigger text">A+</button>',
      '<button type="button" id="t-space" aria-pressed="false">More space</button>',
      '<button type="button" id="t-contrast" aria-pressed="false">High contrast</button>',
      '<button type="button" id="t-read" aria-pressed="false">Read aloud</button>',
      '<button type="button" id="t-print">Print</button>',
      '</div>',
      '</header>',
      '<main id="lesson">',
      '<article>',
      body,
      glossaryHtml,
      '</article>',
      '</main>',
      '<footer><p>PlainPage reading copy · built from a handout · works offline · no trackers</p></footer>',
      '<script>', LESSON_JS, '<\/script>',
      '</body>',
      '</html>',
      ''
    ].join('\n');
  }

  /* ------------------------------------------------------------------ *
   * Contrast (WCAG) — used by the app's own audit tests
   * ------------------------------------------------------------------ */

  function hexToRgb(hex) {
    var h = String(hex).replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function channel(c) {
    var s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function luminance(rgb) {
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  }

  function contrastRatio(hexA, hexB) {
    var la = luminance(hexToRgb(hexA));
    var lb = luminance(hexToRgb(hexB));
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }

  /* ------------------------------------------------------------------ *
   * Self-contained check for the exported file
   * ------------------------------------------------------------------ */

  function auditLessonHtml(html) {
    var problems = [];
    if (!/<html[^>]*\blang="en"/.test(html)) problems.push('missing lang attribute');
    if (!/<meta charset="utf-8">/i.test(html)) problems.push('missing charset');
    if (!/<meta name="viewport"/i.test(html)) problems.push('missing viewport');
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) problems.push('expected exactly one h1');
    if (/<script[^>]*\bsrc=/i.test(html)) problems.push('external script');
    if (/<link[^>]*\bhref=/i.test(html)) problems.push('external stylesheet');
    if (/<img[^>]*>/i.test(html)) problems.push('images would need alt text');
    if (/(?:src|href)\s*=\s*["']https?:/i.test(html)) problems.push('network URL in attribute');
    if (/@import|url\(\s*["']?https?:/i.test(html)) problems.push('network URL in CSS');
    if (!/id="t-bigger"/.test(html) || !/id="t-contrast"/.test(html) || !/id="t-read"/.test(html)) problems.push('missing reading controls');
    if (!/class="skip-link"/.test(html)) problems.push('missing skip link');
    if (!/<main\b/.test(html)) problems.push('missing main landmark');
    return { ok: problems.length === 0, problems: problems, bytes: html.length };
  }

  PlainPage.splitSentences = splitSentences;
  PlainPage.wordTokens = wordTokens;
  PlainPage.syllables = syllables;
  PlainPage.textStats = textStats;
  PlainPage.swapWords = swapWords;
  PlainPage.splitLongSentence = splitLongSentence;
  PlainPage.rewriteParagraph = rewriteParagraph;
  PlainPage.parseBlocks = parseBlocks;
  PlainPage.isHeadingLine = isHeadingLine;
  PlainPage.titleCase = titleCase;
  PlainPage.findGlossaryTerms = findGlossaryTerms;
  PlainPage.transform = transform;
  PlainPage.buildLessonHtml = buildLessonHtml;
  PlainPage.auditLessonHtml = auditLessonHtml;
  PlainPage.contrastRatio = contrastRatio;
  PlainPage.escapeHtml = escapeHtml;
  PlainPage.DICTIONARY = DICTIONARY;
  PlainPage.SWAPS = SWAPS;
  PlainPage.MAX_SENTENCE_WORDS = MAX_SENTENCE_WORDS;
  PlainPage.LESSON_CSS = LESSON_CSS;
  PlainPage.LESSON_JS = LESSON_JS;

  root.PlainPage = PlainPage;
  if (typeof module !== 'undefined' && module.exports) module.exports = PlainPage;
})(typeof globalThis !== 'undefined' ? globalThis : this);
