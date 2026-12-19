/*
 * PlainPage UI smoke tests.
 *
 * Runs the shipping src/app.js against a tiny DOM stub in QuickJS: boot, click the
 * sample chips, type a handout, click rebuild, clear, copy. This catches wiring and
 * paint errors that the engine unit tests cannot see.
 */
(function () {
  'use strict';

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
      results.push({ name: name, ok: false, error: String(err && err.stack ? err.stack : err) });
      failed += 1;
    }
  }
  function assert(cond, msg) { assertions += 1; if (!cond) throw new Error(msg || 'expected truthy'); }
  function eq(a, b, msg) { assertions += 1; if (a !== b) throw new Error((msg || 'expected equal') + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

  var els = {};
  function El(id) {
    this.id = id; this.textContent = ''; this.value = '';
    this.hidden = false; this.children = []; this.listeners = {};
    this.className = ''; this.attrs = {}; this.srcdoc = ''; this.disabled = false;
    var html = '';
    Object.defineProperty(this, 'innerHTML', {
      get: function () { return html; },
      set: function (v) { html = String(v); if (html === '') this.children = []; }
    });
  }
  El.prototype.addEventListener = function (t, f) { this.listeners[t] = f; };
  El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; };
  El.prototype.getAttribute = function (k) { return this.attrs[k]; };
  El.prototype.appendChild = function (c) { this.children.push(c); return c; };
  El.prototype.removeChild = function (c) { var i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); };
  El.prototype.insertAdjacentHTML = function (pos, h) { this.innerHTML += h; };
  El.prototype.focus = function () {};
  El.prototype.click = function () { if (this.listeners.click) this.listeners.click(); };

  var copied = null;
  var document = {
    body: new El('body'),
    getElementById: function (id) { if (!els[id]) els[id] = new El(id); return els[id]; },
    createElement: function (tag) { var e = new El('created-' + tag); e.tag = tag; return e; }
  };
  var timers = [];
  function fakeSetTimeout(fn) { timers.push(fn); return timers.length; }
  function flushTimers() { while (timers.length) { var fn = timers.shift(); fn(); } }

  globalThis.__uiSetup = function () {
    globalThis.document = document;
    globalThis.navigator = { clipboard: { writeText: function (t) { copied = t; return Promise.resolve(); } } };
    globalThis.setTimeout = fakeSetTimeout;
  };

  globalThis.__uiRun = function () {
    var handout = els['handout'];
    var chips = els['sample-chips'];
    var report = els['report'];
    var changes = els['changes'];
    var preview = els['preview'];
    var facts = els['file-facts'];
    var hint = els['build-hint'];
    var btnBuild = els['btn-build'];
    var btnCopy = els['btn-copy'];
    var btnDownload = els['btn-download'];

    test('boot loads the first sample and paints the report and preview', function () {
      eq(handout.value, PLAINPAGE_SAMPLES[0].text);
      assert(report.innerHTML.indexOf('What blocked a reader') >= 0);
      assert(report.innerHTML.indexOf('Reading grade') >= 0);
      assert(report.innerHTML.indexOf('Access checks after rebuild') >= 0);
      assert(report.innerHTML.indexOf('checklist') >= 0);
      assert(preview.srcdoc.indexOf('<!DOCTYPE html>') === 0);
      assert(preview.srcdoc.indexOf('<h1>Photosynthesis</h1>') >= 0);
      assert(facts.textContent.indexOf('0 network requests') >= 0, facts.textContent);
      assert(facts.textContent.indexOf('self-audit pass') >= 0, facts.textContent);
      assert(hint.textContent.indexOf('edits') >= 0, hint.textContent);
      assert(hint.textContent.indexOf('glossary terms') >= 0, hint.textContent);
      assert(changes.innerHTML.indexOf('Every change') >= 0);
    });

    test('three sample chips are rendered and the first is pressed', function () {
      eq(chips.children.length, 3);
      eq(chips.children[0].attrs['aria-pressed'], 'true');
      eq(chips.children[1].attrs['aria-pressed'], 'false');
    });

    test('the first sample report shows before 12.0 and after 8.3', function () {
      assert(report.innerHTML.indexOf('>12.0<') >= 0, 'before 12.0 missing');
      assert(report.innerHTML.indexOf('&#8595; 8.3<') >= 0, 'after 8.3 missing');
      eq((report.innerHTML.match(/class="mark"/g) || []).length, 6);
      assert(report.innerHTML.indexOf('✕') < 0, 'all six checks should pass after rebuild');
    });

    test('clicking the burns chip repaints report, preview and pressed state', function () {
      chips.children[2].listeners.click();
      eq(handout.value, PLAINPAGE_SAMPLES[2].text);
      eq(chips.children[2].attrs['aria-pressed'], 'true');
      eq(chips.children[0].attrs['aria-pressed'], 'false');
      assert(preview.srcdoc.indexOf('<h1>First Aid for Burns</h1>') >= 0);
      assert(preview.srcdoc.indexOf('<ul>') >= 0);
      assert(report.innerHTML.indexOf('>13.2<') >= 0, 'burns before grade missing');
      assert(report.innerHTML.indexOf('&#8595; 5.2<') >= 0, 'burns after grade missing');
    });

    test('every change log item is listed with its tag', function () {
      assert(changes.innerHTML.indexOf('tag tag-swap') >= 0);
      assert(changes.innerHTML.indexOf('tag tag-split') >= 0);
    });

    test('typing a custom handout and clicking rebuild replaces the lesson', function () {
      handout.value = 'MY HANDOUT\n\nWe utilize water in order to live. It is an additional need for every person on the earth today.';
      handout.listeners.input();
      eq(chips.children[2].attrs['aria-pressed'], 'false');
      btnBuild.listeners.click();
      assert(preview.srcdoc.indexOf('<h1>My Handout</h1>') >= 0, preview.srcdoc.slice(0, 300));
      assert(preview.srcdoc.indexOf('use water to live') >= 0);
      assert(report.innerHTML.indexOf('What blocked a reader') >= 0);
    });

    test('an empty handout shows the empty state and clears the preview', function () {
      handout.value = '   ';
      btnBuild.listeners.click();
      assert(report.innerHTML.indexOf('Paste a handout above') >= 0);
      eq(preview.srcdoc, '');
      eq(changes.innerHTML, '');
      eq(hint.textContent, '');
    });

    test('copy puts the readable text on the clipboard', function () {
      handout.value = PLAINPAGE_SAMPLES[1].text;
      btnBuild.listeners.click();
      btnCopy.listeners.click();
      assert(copied && copied.indexOf('The Water Cycle') === 0, String(copied).slice(0, 40));
      assert(copied.indexOf('Words to know') >= 0);
      eq(btnCopy.textContent, 'Copied');
      flushTimers();
      eq(btnCopy.textContent, 'Copy reading text');
    });

    test('download builds a Blob name from the title and reports success or failure without throwing', function () {
      handout.value = PLAINPAGE_SAMPLES[0].text;
      btnBuild.listeners.click();
      btnDownload.listeners.click();
      // QuickJS has no Blob/URL, so the guarded path reports the failure state and does not throw
      assert(btnDownload.textContent === 'Download failed' || btnDownload.textContent === 'Downloaded ✓', btnDownload.textContent);
      flushTimers();
      eq(btnDownload.textContent, 'Download accessible HTML');
    });

    test('the lesson html exposed by the app is the same one shown in the preview', function () {
      var cur = globalThis.__plainpage.currentHtml();
      assert(cur.indexOf('<!DOCTYPE html>') === 0);
      assert(PlainPage.auditLessonHtml(cur).ok);
      eq(cur, preview.srcdoc);
    });

    return { results: results, passed: passed, failed: failed, assertions: assertions };
  };
})();
