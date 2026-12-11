/* Arts & Culture discovery deck, as video: shared moves for every slide.
   The deck (../dac-deck/deck.js) builds slides with CSS transitions; here the
   same builds are GSAP tweens on each scene's paused timeline, so any frame
   can be seeked. Timing matches the deck:
     slide moves  640 ms, expo out
     builds       start 420 ms after a slide starts to move in, then
                  200 ms + 90 ms per element, 520 ms each, expo out
     icon parts   420 ms each, 150 ms apart
   Loaded once by index.html; scenes call DAC.scene(tl, id). */
(function () {
  const ICONS = {
    calendar: [
      '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/>',
      '<path d="M8 3v2.5"/>', '<path d="M16 3v2.5"/>',
      '<path d="M4 9.5h16"/>',
      '<path d="M9 14.5l2 2 4-4"/>'
    ],
    search: [
      '<circle cx="10.5" cy="10.5" r="6.5"/>',
      '<path d="M15.1 15.1l5.4 5.4"/>'
    ],
    stack: [
      '<path d="M7 7h12v14H7z"/>',
      '<path d="M4.5 17H4V3h12v1.5"/>',
      '<path d="M10 11h6"/>', '<path d="M10 14h6"/>', '<path d="M10 17h4"/>'
    ],
    people: [
      '<circle cx="9" cy="8.5" r="3"/>',
      '<path d="M3 20.5c0-3.9 2.7-6.5 6-6.5s6 2.6 6 6.5z"/>',
      '<circle cx="16.5" cy="6.5" r="2.5"/>',
      '<path d="M14 12.2c.8-.5 1.6-.7 2.5-.7 2.8 0 5 2.1 5 5.5v1H18"/>'
    ],
    chart: [
      '<path d="M4 4v16h16"/>',
      '<path d="M7.5 15l3.5-4 3 2.5 5-6"/>',
      '<path d="M15.5 7.5H19V11"/>'
    ],
    report: [
      '<path d="M6 3h8l5 5v13H6z"/>',
      '<path d="M14 3v5h5"/>',
      '<path d="M9 12h7"/>', '<path d="M9 15.5h7"/>', '<path d="M9 19h4"/>'
    ],
    gantt: [
      '<path d="M3.5 3.5v17"/>',
      '<path d="M6.5 7h7"/>', '<path d="M9 12h9"/>', '<path d="M12.5 17h7.5"/>'
    ],
    coin: [
      '<circle cx="12" cy="12" r="9"/>',
      '<path d="M14.5 9.3c-.5-.9-1.4-1.4-2.5-1.4-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4.2 0 1.2-1.1 2.1-2.5 2.1-1.2 0-2.2-.5-2.7-1.4"/>',
      '<path d="M12 6v1.9"/>', '<path d="M12 16.1V18"/>'
    ],
    screen: [
      '<rect x="3" y="4" width="18" height="12" rx="1.5"/>',
      '<path d="M9 21l3-5 3 5"/>',
      '<path d="M7 12.5l3-3 2.5 2 4.5-4"/>'
    ],
    talk: [
      '<path d="M5 8h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9.5L6 20v-3H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z"/>',
      '<path d="M8 5.5v-1a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2V10a2 2 0 0 1-2 2h-1.5"/>'
    ],
    layout: [
      '<rect x="3" y="4" width="18" height="16" rx="1.5"/>',
      '<path d="M3 8h18"/>',
      '<rect x="6" y="11" width="5" height="6" rx=".5"/>',
      '<path d="M14 12h4"/>', '<path d="M14 15h4"/>'
    ],
    cycle: [
      '<path d="M19.5 9.5A8 8 0 0 0 5.2 8"/>', '<path d="M5 4v4h4"/>',
      '<path d="M4.5 14.5A8 8 0 0 0 18.8 16"/>', '<path d="M19 20v-4h-4"/>'
    ],
    globe: [
      '<circle cx="12" cy="12" r="9"/>',
      '<path d="M12 3c-2.5 2.5-4 5.6-4 9s1.5 6.5 4 9c2.5-2.5 4-5.6 4-9s-1.5-6.5-4-9z"/>',
      '<path d="M3 12h18"/>'
    ],
    clock: [
      '<circle cx="12" cy="12" r="9"/>',
      '<path d="M12 7v5l3.5 2"/>'
    ],
    check: [
      '<circle cx="12" cy="12" r="9"/>',
      '<path d="M8 12.5l2.8 2.8 5.7-5.8"/>'
    ],
    /* flag: the pole grows, then the cloth slides out from behind it */
    flag: (uid) => [
      '<path d="M6 21V3.5"/>',
      `<clipPath id="fc${uid}"><rect x="6" y="0" width="18" height="24"/></clipPath>` +
      `<g clip-path="url(#fc${uid})"><path class="slideout" style="--i:1" d="M6 4.5h11l-2.5 4 2.5 4H6"/></g>`
    ]
  };


  var EASE = "expo.out";
  var SLIDE = 0.64, BUILD = 0.52, PART = 0.42, ARRIVE = 0.42;

  function host(id) { return document.querySelector('[data-composition-id="' + id + '"]'); }
  function clipLength(id, fallback) {
    var h = host(id), v = h && parseFloat(h.getAttribute("data-duration"));
    return v || fallback;
  }
  function clipStart(id, fallback) {
    var h = host(id), v = h && parseFloat(h.getAttribute("data-start"));
    return isNaN(v) || v === null ? fallback : v;
  }

  /* ---------- turn deck markup into buildable parts (as deck.js does) ---------- */
  function prepare(slide, prefix) {
    // icons: each part gets drawn in turn
    var uid = 0;
    slide.querySelectorAll("i[data-icon]").forEach(function (el) {
      var def = ICONS[el.dataset.icon];
      if (!def) return;
      var parts = typeof def === "function" ? def(prefix + "-" + ++uid) : def;
      var body = parts.map(function (p, i) {
        return p.startsWith("<clipPath") ? p
          : p.replace(/^<(\w+)/, '<$1 class="p" pathLength="1" style="--i:' + i + '"');
      }).join("");
      var span = document.createElement("span");
      for (var k = 0; k < el.attributes.length; k++) {
        var a = el.attributes[k];
        if (a.name !== "data-icon") span.setAttribute(a.name, a.value);
      }
      span.classList.add("ico");
      span.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + body + "</svg>";
      el.replaceWith(span);
    });

    // masks: text that slides up/left does so from behind an edge
    slide.querySelectorAll('[data-a="up"],[data-a="left"]').forEach(function (el) {
      var p = el.parentElement;
      if (p.classList.contains("m") || p.classList.contains("tile")) return;
      var m = document.createElement("div");
      m.className = "m";
      el.replaceWith(m);
      m.appendChild(el);
    });

    // dividing lines: borders become lines that draw along their length
    slide.querySelectorAll("*").forEach(function (el) {
      if (el.closest("[data-a], footer, aside, .weeks, svg")) return;
      var cs = getComputedStyle(el);
      var top = cs.borderTopStyle !== "none" && parseFloat(cs.borderTopWidth) > 0;
      var right = cs.borderRightStyle !== "none" && parseFloat(cs.borderRightWidth) > 0;
      if (!top && !right) return;
      var colour = top ? cs.borderTopColor : cs.borderRightColor;
      if (cs.position === "static") el.style.position = "relative";
      el.style.setProperty("--rule", colour);
      if (top) el.style.borderTopColor = "transparent";
      else el.style.borderRightColor = "transparent";
      el.dataset.a = "rule";
      // its own tag, so no deck selector (like ".it span::before") styles it
      var line = document.createElement("dac-rule");
      line.className = "rl " + (top ? "rl-t" : "rl-r");
      el.appendChild(line);
    });
  }

  /* ---------- the builds, in document order ---------- */
  /* Elements with no cue build as the slide lands, 90 ms apart, as in the deck.
     An element inside data-cue="phrase" builds when the narrator says it
     (times in cues.js, from tools/retime.py), 90 ms after the one before it
     in the same cue. A cue that isn't in cues.js builds with the slide. */
  var SPAN = 0.4; // share of a slotted window each member takes
  // A slotted group's window opens where its first member falls in the
  // slide's normal build order.
  function window_(slide, key, at, cues) {
    var order = 0, from = null, n = 0;
    slide.querySelectorAll("[data-a]").forEach(function (el) {
      var host = el.closest("[data-cue]");
      var cued = host && cues[host.dataset.cue] !== undefined;
      if (el.dataset.until === key && el.dataset.slot !== undefined) {
        if (from === null) from = at + 0.2 + order * 0.09;
        n++;
      }
      if (!cued && el.dataset.d === undefined) order++;
    });
    return { from: from, n: n };
  }

  function build(tl, slide, at, id) {
    var cues = (window.DAC_CUES || {})[id] || {};
    var order = 0, inCue = {};
    slide.querySelectorAll("[data-a]").forEach(function (el) {
      var host = el.closest("[data-cue]");
      var key = host && host.dataset.cue;
      var d;
      if (el.dataset.d !== undefined) d = at + Number(el.dataset.d) / 1000;
      else if (key && cues[key] !== undefined) {
        inCue[key] = (inCue[key] || 0) + 1;
        d = cues[key] + (inCue[key] - 1) * 0.09;
      } else d = at + 0.2 + order++ * 0.09;
      var a = el.dataset.a;
      var go = { duration: BUILD, ease: el.dataset.ease || EASE };
      // data-until="phrase": a slow build that lands as that phrase is said.
      // With data-slot, the group sharing that phrase overlaps instead: each
      // takes SPAN of the window from its own start to the phrase, starting
      // in slot order, so the last slot ends exactly on the phrase.
      var until = el.dataset.until && cues[el.dataset.until];
      if (until !== undefined && until !== null) {
        if (el.dataset.slot !== undefined) {
          var w = window_(slide, el.dataset.until, at, cues);
          var len = (until - w.from) * SPAN;
          var step = w.n > 1 ? (until - w.from - len) / (w.n - 1) : 0;
          d = w.from + Number(el.dataset.slot) * step;
          go.duration = len;
        } else go.duration = Math.max(BUILD, until - d);
      }
      if (a === "up") {
        tl.fromTo(el, { yPercent: 100, y: 20 }, Object.assign({ yPercent: 0, y: 0 }, go), d);
      } else if (a === "left") {
        tl.fromTo(el, { xPercent: -100, x: -20 }, Object.assign({ xPercent: 0, x: 0 }, go), d);
      } else if (a === "reveal") {
        // grows up from its bottom edge through a clip with rounded corners,
        // so the top corners stay round at every height
        var r = getComputedStyle(el.parentElement).borderTopLeftRadius || "0px";
        tl.fromTo(el, { clipPath: "inset(100% 0% 0% 0% round " + r + ")" },
          Object.assign({ clipPath: "inset(0% 0% 0% 0% round " + r + ")" }, go), d);
      } else if (a === "grow" || a === "growy") {
        var o = el.style.transformOrigin || (a === "grow" ? "left center" : "center bottom");
        var p = a === "grow" ? "scaleX" : "scaleY";
        var from = { transformOrigin: o }, to = Object.assign({ transformOrigin: o }, go);
        from[p] = 0; to[p] = 1;
        tl.fromTo(el, from, to, d);
      } else if (a === "draw") {
        el.querySelectorAll(".p").forEach(function (p) {
          var i = parseFloat(p.style.getPropertyValue("--i")) || 0;
          tl.fromTo(p, { strokeDashoffset: 1.1 }, { strokeDashoffset: 0, duration: PART, ease: EASE }, d + i * 0.15);
        });
        el.querySelectorAll(".slideout").forEach(function (p) {
          var i = parseFloat(p.style.getPropertyValue("--i")) || 0;
          tl.fromTo(p, { x: -12 }, { x: 0, duration: PART, ease: EASE }, d + i * 0.15);
        });
      } else if (a === "rule") {
        var line = el.querySelector(":scope > .rl");
        var axis = line.classList.contains("rl-t") ? "scaleX" : "scaleY";
        var f = {}, t = Object.assign({}, go);
        f[axis] = 0; t[axis] = 1;
        tl.fromTo(line, f, t, d);
        // timeline week lines grow down after the row's rule
        if (el.classList.contains("track")) {
          tl.fromTo(el, { backgroundSize: "14.2857% 0%" },
            { backgroundSize: "14.2857% 100%", duration: BUILD, ease: EASE }, d + 0.24);
        }
      }
    });
  }

  /* ---------- one slide = one scene ----------
     opts.enter: slide in from the right (false for the first slide)
     opts.exit:  slide out to the left as the next slide arrives (false for the last)
     opts.fallback: this scene's length when previewed on its own        */
  function scene(tl, id, opts) {
    opts = opts || {};
    var slide = document.querySelector('[data-composition-id="' + id + '"] section.slide');
    prepare(slide, id);
    var enter = opts.enter !== false;
    if (enter) {
      tl.fromTo(slide, { xPercent: 100 }, { xPercent: 0, duration: SLIDE, ease: EASE }, 0);
    } else {
      tl.set(slide, { xPercent: 0 }, 0);
    }
    build(tl, slide, enter ? ARRIVE : 0.3, id);
    if (opts.exit !== false) {
      var out = clipLength(id, opts.fallback) - SLIDE;
      tl.fromTo(slide, { xPercent: 0 },
        { xPercent: -100, duration: SLIDE, ease: EASE, immediateRender: false }, out);
    }
    return tl;
  }

  window.DAC = {
    scene: scene, prepare: prepare, build: build,
    clipStart: clipStart, clipLength: clipLength,
    EASE: EASE, SLIDE: SLIDE, BUILD: BUILD, ARRIVE: ARRIVE
  };
})();
