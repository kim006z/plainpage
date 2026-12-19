/* PlainPage UI: wires the handout box to the engine and paints the audit + reading copy. */
(function () {
  'use strict';

  var PP = globalThis.PlainPage;
  var SAMPLES = globalThis.PLAINPAGE_SAMPLES || [];

  var handoutEl = document.getElementById('handout');
  var chipsEl = document.getElementById('sample-chips');
  var reportEl = document.getElementById('report');
  var changesEl = document.getElementById('changes');
  var previewEl = document.getElementById('preview');
  var factsEl = document.getElementById('file-facts');
  var hintEl = document.getElementById('build-hint');
  var btnBuild = document.getElementById('btn-build');
  var btnDownload = document.getElementById('btn-download');
  var btnCopy = document.getElementById('btn-copy');

  var activeSample = SAMPLES.length ? SAMPLES[0] : null;
  var result = null;
  var html = '';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmt1(n) {
    return (Math.round(Number(n) * 10) / 10).toFixed(1);
  }

  function clip(s, n) {
    s = String(s);
    return s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
  }

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'handout';
  }

  /* ---------- sample chips ---------- */

  function paintChips() {
    chipsEl.innerHTML = '';
    var buttons = [];
    SAMPLES.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('data-sample', s.id);
      b.setAttribute('aria-pressed', activeSample && s.id === activeSample.id ? 'true' : 'false');
      b.innerHTML = '<span class="chip-when">' + esc(s.label) + '</span>' +
        '<span class="chip-name">' + esc(s.short) + '</span>';
      buttons.push(b);
      chipsEl.appendChild(b);
    });
    for (var j = 0; j < buttons.length; j++) {
      (function (btn, idx) {
        btn.addEventListener('click', function () { pickSample(idx); });
      })(buttons[j], j);
    }
  }

  function pickSample(idx) {
    var s = SAMPLES[idx];
    if (!s) return;
    activeSample = s;
    handoutEl.value = s.text;
    paintChips();
    run();
  }

  /* ---------- report ---------- */

  function metricRow(label, before, after, lowerIsBetter) {
    var b = Number(before), a = Number(after);
    var better = lowerIsBetter ? a < b : a > b;
    var arrow = better ? (lowerIsBetter ? '&#8595; ' : '&#8593; ') : '';
    return '<div class="duel-row" role="row">' +
      '<span class="k" role="cell">' + esc(label) + '</span>' +
      '<span class="v before" role="cell">' + esc(before) + '</span>' +
      '<span class="v after' + (better ? ' better' : '') + '" role="cell">' + arrow + esc(after) + '</span>' +
      '</div>';
  }

  function paintReport(res) {
    var b = res.before, a = res.after;
    var rows = [];
    rows.push('<div class="duel-row duel-head" role="row">' +
      '<span role="columnheader">Measure</span>' +
      '<span role="columnheader">Handout</span>' +
      '<span role="columnheader">Reading copy</span></div>');
    rows.push(metricRow('Reading grade (US school)', fmt1(b.grade), fmt1(a.grade), true));
    rows.push(metricRow('Words per sentence', fmt1(b.avgSentence), fmt1(a.avgSentence), true));
    rows.push(metricRow('Sentences over 20 words', String(b.longSentences), String(a.longSentences), true));
    rows.push(metricRow('Longest paragraph (words)', String(b.maxParagraphWords), String(a.maxParagraphWords), true));
    rows.push(metricRow('Hard words (4+ syllables)', String(b.hardWords), String(a.hardWords), true));
    rows.push(metricRow('Headings a screen reader can jump to', String(0), String(a.headings), false));
    rows.push(metricRow('Glossary terms explained', String(0), String(a.glossaryTerms), false));

    var checks = [];
    res.checklist.forEach(function (c) {
      checks.push('<li class="' + (c.after ? 'pass' : 'fail') + '">' +
        '<span class="mark" aria-hidden="true">' + (c.after ? '✓' : '✕') + '</span>' +
        '<span class="cl">' + esc(c.label) + '</span>' +
        '<span class="sr-only">' + (c.after ? 'pass' : 'still to fix') + '</span>' +
        '<span class="was">' + (c.before ? 'passed before' : 'failed before') + '</span>' +
        '</li>');
    });

    var hard = '';
    if (res.beforeHard && res.beforeHard.length) {
      hard = '<p class="hard-list"><span class="hard-label">Long words flagged:</span> ' +
        res.beforeHard.slice(0, 8).map(function (w) { return '<span class="word">' + esc(w) + '</span>'; }).join(' ') +
        '</p>';
    }

    reportEl.innerHTML =
      '<div class="report-head">' +
        '<h2>What blocked a reader</h2>' +
        '<span class="edits-badge">' + res.changes.length + ' edits</span>' +
      '</div>' +
      '<div class="duel" role="table" aria-label="Before and after measures">' + rows.join('') + '</div>' +
      hard +
      '<h3 class="check-head">Access checks after rebuild</h3>' +
      '<ul class="checklist">' + checks.join('') + '</ul>';
  }

  /* ---------- changes log ---------- */

  function paintChanges(res) {
    var items = res.changes.map(function (c) {
      if (c.type === 'swap') {
        return '<li><span class="tag tag-swap">word</span><span class="from">' + esc(c.from) + '</span>' +
          '<span class="arrow" aria-hidden="true">→</span><span class="to">' + esc(c.to) + '</span></li>';
      }
      return '<li><span class="tag tag-split">split</span><span class="from">' + esc(clip(c.from, 90)) + '</span>' +
        '<span class="arrow" aria-hidden="true">→</span><span class="to">' + esc(clip(c.to, 110)) + '</span></li>';
    }).join('');

    changesEl.innerHTML =
      '<details class="changes-details">' +
      '<summary>Every change, in order (' + res.changes.length + ') — check that the meaning is still right</summary>' +
      '<ol class="change-list">' + items + '</ol>' +
      '<p class="changes-note">PlainPage applies fixed, listed rules (sentence split at <em>, and / , but / , so / , because / ;</em> and a plain-word lexicon). It does not paraphrase or invent facts. If a split reads awkwardly, edit the handout and rebuild.</p>' +
      '</details>';
  }

  /* ---------- preview ---------- */

  function paintPreview(res, lessonHtml) {
    var audit = PP.auditLessonHtml(lessonHtml);
    previewEl.srcdoc = lessonHtml;
    previewEl.setAttribute('title', 'Accessible reading copy of: ' + res.title);
    factsEl.textContent = 'single file · ' + (audit.bytes / 1024).toFixed(1) + ' KB · 0 network requests' + (audit.ok ? ' · self-audit pass' : '');
    factsEl.className = 'badge' + (audit.ok ? ' ok' : ' warn');
  }

  /* ---------- build ---------- */

  function run() {
    var text = handoutEl.value;
    if (!text || !text.trim()) {
      reportEl.innerHTML = '<p class="empty">Paste a handout above, or pick a sample, to see the barriers and the reading copy.</p>';
      changesEl.innerHTML = '';
      previewEl.srcdoc = '';
      factsEl.textContent = 'waiting for a handout';
      hintEl.textContent = '';
      result = null;
      return;
    }
    result = PP.transform(text, activeSample ? activeSample.glossary : null);
    html = PP.buildLessonHtml(result);
    paintReport(result);
    paintChanges(result);
    paintPreview(result, html);
    hintEl.textContent = result.changes.length + ' edits · grade ' + fmt1(result.before.grade) + ' → ' +
      fmt1(result.after.grade) + ' · ' + result.glossary.length + ' glossary terms';
    return result;
  }

  /* ---------- actions ---------- */

  function download() {
    if (!result) return;
    var name = 'plainpage-' + slug(result.title) + '.html';
    try {
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      flip(btnDownload, 'Downloaded ✓', 'Download accessible HTML');
    } catch (e) {
      flip(btnDownload, 'Download failed', 'Download accessible HTML');
    }
  }

  function copy() {
    if (!result) return;
    var text = result.readableText;
    try {
      if (globalThis.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      }
    } catch (e) {}
    flip(btnCopy, 'Copied', 'Copy reading text');
  }

  function flip(btn, now, later) {
    if (!btn) return;
    btn.textContent = now;
    setTimeout(function () { btn.textContent = later; }, 1600);
  }

  if (btnBuild) btnBuild.addEventListener('click', run);
  if (btnDownload) btnDownload.addEventListener('click', download);
  if (btnCopy) btnCopy.addEventListener('click', copy);
  if (handoutEl) {
    handoutEl.addEventListener('input', function () {
      if (activeSample && handoutEl.value !== activeSample.text) {
        activeSample = null;
        paintChips();
      }
    });
  }

  function boot() {
    if (SAMPLES.length) {
      activeSample = SAMPLES[0];
      handoutEl.value = SAMPLES[0].text;
    }
    paintChips();
    run();
  }

  // expose a few handles for the QuickJS UI smoke tests
  globalThis.__plainpage = {
    run: run,
    pickSample: pickSample,
    download: download,
    copy: copy,
    current: function () { return result; },
    currentHtml: function () { return html; }
  };

  boot();
})();
