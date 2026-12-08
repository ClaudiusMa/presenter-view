/*!
 * presenter-view.js — presenter view and audience view for any HTML deck.
 * MIT licence. https://github.com/ClaudiusMa/presenter-view
 *
 * Include it in your deck. Every open copy of the deck (the audience window,
 * the copy inside presenter.html, a second tab) then shows the same slide and
 * the same press. The slide is kept in the address (#3 or #3.1), so a reload
 * comes back to it.
 *
 * Simple mode: mark slides with data-slide, presses inside a slide with
 * data-build="1", data-build="2"… The script adds classes; your CSS decides
 * what they look like. See AGENTS.md.
 *
 * Custom mode: call PresenterView.init({ count, builds, show }) yourself.
 */
(function () {
  "use strict";

  var NEXT_KEYS = ["ArrowRight", "ArrowDown", " ", "Enter", "PageDown"];
  var PREV_KEYS = ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"];
  var params = new URLSearchParams(location.search);
  var embedded = params.has("presenter-embed");
  var started = false;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function init(opts) {
    if (started) return window.__deck;
    started = true;
    opts = opts || {};

    var custom = typeof opts.show === "function";
    var slides = [];
    var count, buildsOf, render;

    if (custom) {
      count = typeof opts.count === "function" ? opts.count : function () { return Number(opts.count) || 0; };
      buildsOf = typeof opts.builds === "function"
        ? function (n) { return Number(opts.builds(n)) || 0; }
        : Array.isArray(opts.builds) ? function (n) { return Number(opts.builds[n]) || 0; }
        : function () { return 0; };
      render = opts.show;
    } else {
      slides = Array.prototype.slice.call(document.querySelectorAll(opts.selector || "[data-slide]"));
      count = function () { return slides.length; };
      buildsOf = function (n) {
        var s = slides[n];
        if (!s) return 0;
        if (s.hasAttribute("data-builds")) return Number(s.getAttribute("data-builds")) || 0;
        var max = 0, steps = s.querySelectorAll("[data-build]");
        for (var i = 0; i < steps.length; i++) max = Math.max(max, Number(steps[i].getAttribute("data-build")) || 0);
        return max;
      };
      render = function (n, b, info) {
        for (var i = 0; i < slides.length; i++) {
          var s = slides[i], cur = i === n;
          s.classList.toggle("pv-current", cur);
          s.classList.toggle("pv-past", i < n);
          s.classList.toggle("pv-future", i > n);
          if (cur) { s.setAttribute("data-step", String(b)); s.removeAttribute("aria-hidden"); }
          else { s.removeAttribute("data-step"); s.setAttribute("aria-hidden", "true"); }
          var steps = s.querySelectorAll("[data-build]");
          for (var j = 0; j < steps.length; j++) {
            var k = Number(steps[j].getAttribute("data-build")) || 0;
            steps[j].classList.toggle("pv-built", cur && b >= k);
          }
        }
        // Videos: pause the ones on the slide we left; restart [autoplay] ones on the slide we arrived at.
        if (info.previous !== n) {
          var left = slides[info.previous];
          if (left) { var lv = left.querySelectorAll("video"); for (var x = 0; x < lv.length; x++) lv[x].pause(); }
          var here = slides[n].querySelectorAll("video[autoplay]");
          for (var y = 0; y < here.length; y++) { try { here[y].currentTime = 0; var p = here[y].play(); if (p && p.catch) p.catch(function () {}); } catch (_) {} }
        }
      };
      // Videos on other slides should not play in the background.
      for (var v = 0; v < slides.length; v++) {
        var vids = slides[v].querySelectorAll("video[autoplay]");
        for (var w = 0; w < vids.length; w++) vids[w].pause();
      }
    }

    var at = -1, step = 0;
    var listeners = [];
    var id = Math.random().toString(36).slice(2);
    var role = embedded ? "presenter" : "audience";
    var channelName = opts.channel || "presenter-view:" + location.pathname;
    var channel = null;
    try { channel = new BroadcastChannel(channelName); } catch (_) { channel = null; }

    function post(msg) {
      if (!channel) return;
      msg.pv = 1; msg.from = id;
      try { channel.postMessage(msg); } catch (_) {}
    }

    function show(n, b, source) {
      var total = count();
      if (!total) return;
      n = clamp(Math.floor(Number(n) || 0), 0, total - 1);
      b = clamp(Math.floor(Number(b) || 0), 0, buildsOf(n));
      if (n === at && b === step) return;
      var previous = at;
      at = n; step = b;
      var info = { previous: previous, source: source || "local", embedded: embedded };
      render(n, b, info);
      // The copy inside presenter.html stays silent, so sound is heard once, from the audience window.
      if (embedded) { var media = document.querySelectorAll("video, audio"); for (var i0 = 0; i0 < media.length; i0++) media[i0].muted = true; }
      try { history.replaceState(null, "", "#" + (n + 1) + (b ? "." + b : "")); } catch (_) {}
      if (info.source === "local") post({ type: "state", n: n, b: b });
      for (var i = 0; i < listeners.length; i++) { try { listeners[i](n, b, info); } catch (e) { console.error(e); } }
      if (typeof api.onchange === "function") { try { api.onchange(n, b, info); } catch (e) { console.error(e); } }
      document.dispatchEvent(new CustomEvent("presenter-view:change", { detail: { n: n, b: b, info: info } }));
    }

    function next() { return step < buildsOf(at) ? show(at, step + 1) : show(at + 1, 0); }
    function prev() {
      if (step > 0) return show(at, step - 1);
      if (at > 0) return show(at - 1, opts.backToLastBuild ? buildsOf(at - 1) : 0);
    }

    if (channel) {
      channel.onmessage = function (e) {
        var m = e.data || {};
        if (m.pv !== 1 || m.from === id) return;
        if (m.type === "ask") { if (at >= 0) post({ type: "state", n: at, b: step }); return; }
        if (m.type === "state" && typeof m.n === "number") show(m.n, m.b || 0, "remote");
      };
      // Presence, so the presenter can see an audience window is connected.
      var hello = function () { post({ type: "hello", role: role }); };
      setInterval(hello, 1500);
      addEventListener("pagehide", function () { post({ type: "bye", role: role }); });
      setTimeout(hello, 0);
    }

    if (!embedded && opts.keyboard !== false) {
      addEventListener("keydown", function (e) {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
        var t = e.target;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        if (NEXT_KEYS.indexOf(e.key) >= 0) { e.preventDefault(); next(); }
        else if (PREV_KEYS.indexOf(e.key) >= 0) { e.preventDefault(); prev(); }
        else if (e.key === "Home") { e.preventDefault(); show(0, 0); }
        else if (e.key === "End") { e.preventDefault(); show(count() - 1, 0); }
        else if (e.key === "f" && opts.fullscreenKey !== false && document.documentElement.requestFullscreen) {
          if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {});
        }
      });
    }
    if (!embedded && opts.clickToAdvance) addEventListener("click", function (e) { if (!e.target.closest("a, button, input, textarea, select, video[controls]")) next(); });

    if (embedded) document.documentElement.classList.add("pv-embedded");

    var api = {
      next: next,
      prev: prev,
      show: function (n, b) { show(n, b || 0); },
      state: function () { return { n: at, b: step, builds: buildsOf(at), total: count(), channel: channelName, connected: !!channel }; },
      builds: function (n) { return buildsOf(n); },
      subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (f) { return f !== fn; }); }; },
      onchange: null,
      embedded: embedded
    };
    window.__deck = api;

    // Start on the slide in the address; a window that just opened does not move the others.
    var m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash);
    show(m ? Number(m[1]) - 1 : 0, m && m[2] ? Number(m[2]) : 0, "load");
    // Then it asks where the others are, and follows them.
    post({ type: "ask" });
    return api;
  }

  window.PresenterView = { init: init, version: "1.0.0" };

  // Simple mode starts by itself once the page is parsed, unless the deck called init first.
  function autoStart() { if (!started && document.querySelector("[data-slide]")) init(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoStart);
  else setTimeout(autoStart, 0);
})();
