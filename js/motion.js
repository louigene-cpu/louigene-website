/* ============================================================
   louigene. — motion engine
   Lenis smooth scroll synced to GSAP's ticker + ScrollTrigger,
   and the top-edge scroll progress hairline.
   Element animations live here later; keep them inside
   mm.add(MOTION_OK, ...) so reduced-motion users get a static page.
   ============================================================ */

(function () {
  const MOTION_OK = "(prefers-reduced-motion: no-preference)";
  const bar = document.getElementById("scroll-progress");
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  // If the CDN failed, keep the progress bar working with a plain scroll listener
  if (!hasGSAP) {
    if (!bar) return;
    let ticking = false;
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${h > 0 ? Math.min(1, window.scrollY / h) : 0})`;
      ticking = false;
    };
    window.addEventListener("scroll", () => { if (!ticking) { requestAnimationFrame(update); ticking = true; } }, { passive: true });
    update();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  /* ----- Scroll progress hairline (scaleX only; an indicator, not motion) ----- */
  if (bar) {
    const setBar = gsap.quickSetter(bar, "scaleX");
    ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => setBar(self.progress),
    });
  }

  /* ----- Headings split into letters inside word masks (static markup is harmless if motion is off).
     The heading keeps its full text as an aria-label so screen readers read words, not letters. ----- */
  const headings = [...document.querySelectorAll(".section__title, .bio__heading")];
  headings.forEach((h) => {
    if (h.dataset.split) return;
    const text = h.textContent.replace(/\s+/g, " ").trim();
    h.dataset.split = "1";
    h.setAttribute("aria-label", text);
    h.textContent = "";
    text.split(" ").forEach((word, i, words) => {
      const w = document.createElement("span");
      w.className = "split-word";
      w.setAttribute("aria-hidden", "true");
      [...word].forEach((ch) => {
        const c = document.createElement("span");
        c.className = "split-char";
        c.textContent = ch;
        w.appendChild(c);
      });
      h.appendChild(w);
      if (i < words.length - 1) h.appendChild(document.createTextNode(" "));
    });
  });

  /* ----- Cursor scan (after 2xa.studio's typing cursor): a solid gold block steps across the photo
     row by row like text being typed, leaving the photo behind it. Rows overlap so it stays quick.
     Drawn on a canvas overlay that is removed when done. ----- */
  function cursorReveal(box) {
    const canvas = document.createElement("canvas");
    canvas.className = "cursor-veil";
    canvas.setAttribute("aria-hidden", "true");
    box.appendChild(canvas);
    const c2 = canvas.getContext("2d");
    const css = getComputedStyle(box);
    const bg = css.getPropertyValue("--bg").trim() || "#0A0A0B";
    const ink = css.getPropertyValue("--gold").trim() || "#f2b705";
    let W = 1, H = 1, dpr = 1, rows = 1, rowH = 1, cw = 1, steps = 1;
    const ROW_DUR = 0.34, TOTAL = 1.25;

    function layout() {
      W = box.clientWidth || 1; H = box.clientHeight || 1;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      rows = Math.max(6, Math.min(14, Math.round(H / 44)));
      rowH = H / rows;
      cw = Math.max(8, rowH * 0.55);   // cursor is a tall block, like a terminal caret
      steps = Math.ceil(W / cw);       // it moves in character-sized jumps
    }
    function draw(t) {
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.globalCompositeOperation = "source-over";
      c2.fillStyle = bg;
      c2.fillRect(0, 0, W, H);
      const stagger = (TOTAL - ROW_DUR) / Math.max(1, rows - 1);
      for (let r = 0; r < rows; r++) {
        const q = Math.max(0, Math.min(1, (t - r * stagger) / ROW_DUR));
        if (!q) continue;
        const x = Math.round(q * steps) * cw;   // typed so far
        const y = r * rowH;
        c2.globalCompositeOperation = "destination-out";
        c2.fillRect(0, y - 0.5, Math.min(W, x), rowH + 1);
        if (q < 1) {
          c2.globalCompositeOperation = "source-over";
          c2.fillStyle = ink;
          c2.fillRect(x, y + rowH * 0.12, cw, rowH * 0.76);
        }
      }
    }
    layout();
    draw(0);
    const state = { t: 0 };
    const run = () => {
      layout();
      gsap.to(state, { t: TOTAL + 0.02, duration: TOTAL + 0.02, ease: "none", onUpdate: () => draw(state.t), onComplete: () => canvas.remove() });
    };
    ScrollTrigger.create({ trigger: box, start: "top 88%", once: true, onEnter: run });
    return canvas;
  }

  /* ----- Kinetic type strip: duplicate the group so xPercent -50 loops seamlessly ----- */
  const stripTrack = document.getElementById("marquee-track");
  const stripGroup = stripTrack && stripTrack.querySelector(".marquee__group");
  if (stripGroup && stripTrack.children.length === 1) stripTrack.appendChild(stripGroup.cloneNode(true));

  /* ----- Scroll depth (strip, parallax, heading reveals): motion-OK users only ----- */
  let teardownDepth = () => {};
  function buildDepth() {
    teardownDepth = () => {};
    const veils = [];
    const ctx = gsap.context(() => {
      // 1. Endless drift; scroll velocity boosts speed, scroll direction sets direction
      if (stripTrack) {
        const loop = gsap.to(stripTrack, { xPercent: -50, ease: "none", duration: 38, repeat: -1 });
        loop.totalTime(loop.duration() * 100); // headroom so reversing never hits time 0
        let dir = 1, boost = 0;
        ScrollTrigger.create({
          start: 0,
          end: "max",
          onUpdate: (self) => {
            dir = self.direction;
            boost = Math.max(boost, Math.min(Math.abs(self.getVelocity()) / 260, 6));
          },
        });
        const drive = () => {
          boost *= 0.93;
          const target = dir * (1 + boost);
          loop.timeScale(loop.timeScale() + (target - loop.timeScale()) * 0.12);
        };
        gsap.ticker.add(drive);
        ScrollTrigger.create({
          trigger: ".marquee",
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => (self.isActive ? loop.resume() : loop.pause()),
        });
        teardownDepth = () => gsap.ticker.remove(drive);
      }

      // 2. Imagery drifts against the text: photos glide -8% -> 8% inside their frames
      gsap.utils.toArray(".bio__photo img, .gallery__item img").forEach((img) => {
        gsap.set(img, { scale: 1.18 }); // overscan so the drift never shows an edge
        gsap.fromTo(img, { yPercent: -8 }, {
          yPercent: 8,
          ease: "none",
          scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true },
        });
      });

      // 3. Index rows: hairline draws left-to-right, title rises from its mask, metadata follows
      gsap.utils.toArray(".player, .release").forEach((row) => {
        const rule = row.querySelector(":scope > .release__rule");
        const title = row.querySelector(".line-mask__inner");
        const bits = row.querySelectorAll(".release__num, .release__meta, .release__actions, .player__label, .player__title, iframe");
        const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: "top 88%", once: true } });
        if (rule) tl.from(rule, { scaleX: 0, duration: 1.2, ease: "expo.inOut" }, 0);
        if (title) tl.from(title, { yPercent: 110, duration: 1.1, ease: "expo.out" }, 0.15);
        if (bits.length) tl.from(bits, { opacity: 0, y: 14, duration: 0.8, stagger: 0.05, ease: "power3.out" }, 0.3);
      });

      // 4. Bio blocks: quote wipes up, photo opens from below, body copy and links settle in
      const quote = document.querySelector(".bio__quote");
      if (quote) gsap.from(quote, {
        clipPath: "inset(0% 0% 100% 0%)", y: 40, duration: 1.4, ease: "expo.out",
        scrollTrigger: { trigger: quote, start: "top 80%", once: true },
      });
      gsap.utils.toArray(".bio__photo, .gallery__item").forEach((box) => {
        veils.push(cursorReveal(box));
      });
      // Children are read when the block enters: #bio-links is filled by main.js after this file runs
      gsap.utils.toArray(".bio__body, .bio__links").forEach((block) => {
        gsap.set(block, { opacity: 0 }); // hold the block back until its children can be staggered in
        ScrollTrigger.create({
          trigger: block, start: "top 82%", once: true,
          onEnter: () => {
            gsap.set(block, { opacity: 1 });
            if (block.children.length) gsap.from(block.children, { opacity: 0, y: 24, duration: 0.9, stagger: 0.07, ease: "power3.out" });
          },
        });
      });

      // 5. Section headings rise out of an overflow mask as they enter the lower 80%
      headings.forEach((h) => {
        gsap.from(h.querySelectorAll(".split-char"), {
          yPercent: 118,
          rotate: 4,
          duration: 1.05,
          ease: "expo.out",
          stagger: 0.028,
          scrollTrigger: { trigger: h, start: "top 85%", once: true },
        });
      });

      // 6. Footer: the content holds still while the page slides off it, and the giant wordmark rises letter by letter
      const footer = document.querySelector(".footer");
      if (footer) {
        const tl = gsap.timeline({ scrollTrigger: { trigger: footer, start: "top bottom", end: "bottom bottom", scrub: true } });
        tl.fromTo(footer.querySelectorAll(":scope > *"), { y: () => -footer.offsetHeight * 0.45 }, { y: 0, ease: "none" }, 0);
        const chars = footer.querySelectorAll(".footer__mark .split-char");
        if (chars.length) tl.from(chars, { yPercent: 105, ease: "power2.out", stagger: 0.04, duration: 0.6 }, 0.3);
      }
    });
    const t = teardownDepth;
    teardownDepth = () => { t(); ctx.revert(); veils.forEach((v) => v.remove()); };
  }

  /* ----- Hero entrance (shutter slats): nine horizontal slats open one after another from top to
     bottom, like blinds tilting open, each closing down to a thin slit that stays (.hero__slits), while the video settles from a slow zoom; then the wordmark
     lines rise. Slats are drawn on a canvas overlay that is removed when done. Plays once the
     preloader lifts. ----- */
  function buildHeroIntro() {
    const hero = document.querySelector(".hero");
    if (!hero) return () => {};
    const lines = hero.querySelectorAll(".hero__copy .line-mask__inner");
    const frame = hero.querySelector(".hero__frame");
    const frameInner = hero.querySelector(".hero__frame-inner");
    const fades = hero.querySelectorAll(".hero__cta, .hero__nowplaying, .hero__vidtoggle");
    let observer = null, timer = 0, canvas = null;

    const SLATS = 9, TOTAL = 1.6, SLAT_DUR = 0.7, SLIT = 2; // SLIT matches .hero__slits in style.css
    const easeOut = (t) => 1 - Math.pow(1 - t, 4);
    let W = 1, H = 1, dpr = 1, c2 = null;
    function size() {
      W = frame.clientWidth || 1; H = frame.clientHeight || 1;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    function draw(t) {
      if (!c2) return;
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.clearRect(0, 0, W, H);
      c2.fillStyle = "#0A0A0B";
      const sh = H / SLATS, stagger = (TOTAL - SLAT_DUR) / (SLATS - 1);
      for (let i = 0; i < SLATS; i++) {
        const q = easeOut(Math.max(0, Math.min(1, (t - i * stagger) / SLAT_DUR)));
        const h = SLIT + (sh - SLIT) * (1 - q); // each slat closes down to the thin slit that stays
        c2.fillRect(0, i * sh + (sh - h) / 2, W, h);
      }
    }

    const ctx = gsap.context(() => {
      // Hidden states are set here (not in CSS), so reduced-motion and no-JS visitors see everything
      gsap.set(lines, { yPercent: 110 });
      gsap.set(fades, { opacity: 0, y: 16 });
      const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
      if (frame) {
        canvas = document.createElement("canvas");
        canvas.className = "hero__slats";
        canvas.setAttribute("aria-hidden", "true");
        frame.appendChild(canvas);
        c2 = canvas.getContext("2d");
        size();
        draw(0);
        const state = { t: 0 };
        tl.add(() => { size(); draw(0); }, 0)
          .to(state, { t: TOTAL + 0.02, duration: TOTAL + 0.02, ease: "none", onUpdate: () => draw(state.t) }, 0)
          .add(() => { if (canvas) { canvas.remove(); canvas = null; c2 = null; } }, TOTAL + 0.05);
      }
      if (frameInner) {
        gsap.set(frameInner, { scale: 1.1 });
        tl.to(frameInner, { scale: 1, duration: 2.8, ease: "expo.out" }, 0);
      }
      tl.to(lines, { yPercent: 0, duration: 1.3, stagger: 0.09 }, 1.2);
      tl.to(fades, { opacity: 1, y: 0, duration: 1, stagger: 0.1 }, 1.6);

      const play = () => { if (observer) observer.disconnect(); clearTimeout(timer); tl.play(); };
      if (hero.classList.contains("is-revealed")) play();
      else {
        observer = new MutationObserver(() => { if (hero.classList.contains("is-revealed")) play(); });
        observer.observe(hero, { attributes: true, attributeFilter: ["class"] });
        timer = setTimeout(play, 4500); // never leave the hero hidden if the video is slow
      }
    });
    return () => { if (observer) observer.disconnect(); clearTimeout(timer); ctx.revert(); if (canvas) canvas.remove(); };
  }

  /* ----- Hero on scroll: the video drifts slower than the page and dims as the next section arrives ----- */
  function buildHeroScroll() {
    const hero = document.querySelector(".hero");
    const inner = hero && hero.querySelector(".hero__frame-inner");
    if (!inner) return () => {};
    const shade = hero.querySelector(".hero__shade");
    const ctx = gsap.context(() => {
      const st = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
      gsap.to(inner, { yPercent: 22, ease: "none", scrollTrigger: st });
      if (shade) gsap.to(shade, { opacity: 0.65, ease: "none", scrollTrigger: { ...st } });
    });
    return () => ctx.revert();
  }

  /* ----- Physical hover layer: fine pointers with motion allowed ----- */
  const FINE_POINTER = "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)";

  // Labels appear only over cards and photos; links and buttons keep the plain dot so their own text stays readable
  function cursorLabelFor(el) {
    if (el.closest("a, button:not(.gallery__item)")) return "";
    if (el.closest(".gallery__item, .bio__photo")) return "VIEW";
    if (el.closest(".release[data-apple]")) return "PLAY";
    return "";
  }

  function buildPointer() {
    const listeners = [];
    const on = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); listeners.push(() => el.removeEventListener(type, fn, opts)); };
    const added = [];

    /* 1. Bio photo: 3D tilt (max 5deg) + pointer-following sheen */
    gsap.utils.toArray(".bio__photo").forEach((card) => {
      const wrap = document.createElement("span");
      wrap.className = "tilt-sheen-wrap";
      const sheen = document.createElement("span");
      sheen.className = "tilt-sheen";
      wrap.appendChild(sheen);
      card.appendChild(wrap); // appended, never moved: iframes are not reloaded
      added.push(wrap);

      let primed = false;
      const rx = gsap.quickTo(card, "rotationX", { duration: 0.6, ease: "power3" });
      const ry = gsap.quickTo(card, "rotationY", { duration: 0.6, ease: "power3" });
      const sx = gsap.quickTo(sheen, "x", { duration: 0.45, ease: "power3" });
      const sy = gsap.quickTo(sheen, "y", { duration: 0.45, ease: "power3" });
      const level = () => { rx(0); ry(0); gsap.to(sheen, { opacity: 0, duration: 0.5, overwrite: "auto" }); };

      on(card, "pointerenter", () => {
        // First hover: hand the transform to GSAP (the scroll fade-in has finished by now)
        if (!primed) { gsap.set(card, { transformPerspective: 900, y: 0 }); primed = true; }
        card.style.transition = "translate 0.2s ease, border-color 0.2s ease"; // keep CSS from easing GSAP's transform
        gsap.to(sheen, { opacity: 1, duration: 0.4, overwrite: "auto" });
      });
      on(card, "pointermove", (e) => {
        if (e.target.tagName === "IFRAME") return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;   // 0..1
        const py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * 10);   // ±5deg
        rx((0.5 - py) * 10);
        sx(e.clientX - r.left);
        sy(e.clientY - r.top);
      });
      on(card, "pointerleave", level);
      // The cursor inside an embedded player is invisible to this page: settle level while it's there
      card.querySelectorAll("iframe").forEach((f) => on(f, "mouseenter", level));
    });

    /* 2. Streaming links + player buttons: magnetic pull (max 10px) */
    gsap.utils.toArray(".stream-btn, .social, .platform-switch__btn, .hero__cta .btn, .hero__nowplaying a").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
      const my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      on(el, "pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);   // -1..1
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        mx(gsap.utils.clamp(-1, 1, dx) * 10);
        my(gsap.utils.clamp(-1, 1, dy) * 10);
      });
      on(el, "pointerleave", () => { mx(0); my(0); });
    });

    /* 3. Releases index: cover art floats beside the pointer and opens with a clip-path */
    let refreshFloat = () => {};
    const list = document.getElementById("releases");
    if (list) {
      const float = document.createElement("div");
      float.className = "release-float";
      float.setAttribute("aria-hidden", "true");
      float.innerHTML = '<img alt="" width="600" height="600" decoding="async">';
      document.body.appendChild(float);
      added.push(float);
      const art = float.querySelector("img");
      gsap.set(float, { xPercent: -50, yPercent: -50 });
      const fx = gsap.quickTo(float, "x", { duration: 0.6, ease: "power3" });
      const fy = gsap.quickTo(float, "y", { duration: 0.6, ease: "power3" });
      const fr = gsap.quickTo(float, "rotation", { duration: 0.8, ease: "power3" });
      let warmed = false, placed = false, lastX = 0;
      on(list, "pointerenter", () => {
        if (warmed) return;
        list.querySelectorAll(".release[data-cover]").forEach((r) => { new Image().src = r.dataset.cover; });
        warmed = true;
      });
      on(list, "pointermove", (e) => {
        const row = e.target.closest(".release");
        const cover = row && row.dataset.cover;
        if (!cover) { float.classList.remove("is-on"); return; }
        if (art.getAttribute("src") !== cover) art.src = cover;
        if (!placed) { gsap.set(float, { x: e.clientX, y: e.clientY }); placed = true; }
        fx(e.clientX + 40); fy(e.clientY);
        fr(gsap.utils.clamp(-8, 8, (e.clientX - lastX) * 0.6));
        lastX = e.clientX;
        float.classList.add("is-on");
      }, { passive: true });
      on(list, "pointerleave", () => { float.classList.remove("is-on"); placed = false; fr(0); });
      // Scrolling moves rows under a still pointer: follow whatever row is there now
      refreshFloat = (el) => {
        const row = el && el.closest("#releases .release");
        const cover = row && row.dataset.cover;
        if (!cover) { float.classList.remove("is-on"); placed = false; return; }
        if (art.getAttribute("src") !== cover) art.src = cover;
        if (placed) float.classList.add("is-on");
      };
    }

    /* 4. Follower dot -> labeled pill */
    const cursor = document.createElement("div");
    cursor.className = "cursor is-hidden";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<span class="cursor__pill"><span class="cursor__label"></span></span>';
    document.body.appendChild(cursor);
    added.push(cursor);
    const label = cursor.querySelector(".cursor__label");
    const cx = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3" });
    const cy = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3" });
    let placed = false, px = -1, py = -1, scrollQueued = false;
    const setLabel = (el) => {
      const text = el ? cursorLabelFor(el) : "";
      if (text) label.textContent = text;
      cursor.classList.toggle("is-label", !!text);
    };

    on(window, "pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX; py = e.clientY;
      if (e.target.tagName === "IFRAME") { cursor.classList.add("is-hidden"); return; } // players show their own cursor
      if (!placed) { gsap.set(cursor, { x: e.clientX, y: e.clientY }); placed = true; }
      cx(e.clientX); cy(e.clientY);
      setLabel(e.target);
      cursor.classList.remove("is-hidden");
    }, { passive: true });
    // Content scrolls under a resting pointer: re-read what's beneath it once per frame
    on(window, "scroll", () => {
      if (scrollQueued || px < 0) return;
      scrollQueued = true;
      requestAnimationFrame(() => {
        scrollQueued = false;
        const el = document.elementFromPoint(px, py);
        setLabel(el);
        refreshFloat(el);
      });
    }, { passive: true });
    on(document.documentElement, "mouseleave", () => cursor.classList.add("is-hidden"));
    document.querySelectorAll("iframe").forEach((f) => on(f, "mouseenter", () => cursor.classList.add("is-hidden")));

    return () => {
      listeners.forEach((off) => off());
      added.forEach((el) => el.remove());
    };
  }

  /* ----- Digitized text (locomotive-style): letters flicker through glyphs and resolve left to right.
     Runs on hover for links/labels and once as small text scrolls into view. Final text is always the
     original string, and nothing is hidden before it plays. ----- */
  const GLYPHS_UP = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>_+=*";
  const GLYPHS_LO = "abcdefghijklmnopqrstuvwxyz0123456789#%&/<>_+=*";
  const LETTERS_UP = "ABCDEGHKNOPRSTUVXYZ"; // mid-width letters: no I/J/L/M/W extremes
  const LETTERS_LO = "abcdeghknopqrsuvxyz";
  const scrambleState = new WeakMap(); // element -> { nodes: [[textNode, original]], raf }
  function textNodesOf(el) {
    const out = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue.trim() && !n.parentElement.closest("svg, .split-char") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    while (walk.nextNode()) out.push(walk.currentNode);
    return out;
  }
  function scramble(el, duration, soft) {
    let st = scrambleState.get(el);
    if (!st) {
      st = { nodes: textNodesOf(el).map((n) => [n, n.nodeValue]), raf: 0 };
      if (!st.nodes.length) return;
      if (!el.dataset.text) el.dataset.text = el.textContent.trim();
      scrambleState.set(el, st);
    }
    cancelAnimationFrame(st.raf);
    const total = st.nodes.reduce((a, [, t]) => a + t.length, 0) || 1;
    const ms = duration || (soft ? Math.min(420, 220 + total * 6) : Math.min(900, 320 + total * 14));
    // Hold the box at its resting size while glyphs change width, so the text can never wrap onto
    // an extra line and push the layout around (the "Play latest single" jump). Measured once per run,
    // before any glyph changes; a re-hover mid-run keeps the already-locked size.
    if (!st.locked) {
      const r = el.getBoundingClientRect();
      const inline = getComputedStyle(el).display === "inline";
      // Count the real rendered text lines (distinct line tops), so wrapped text is never squeezed
      const range = document.createRange();
      range.selectNodeContents(el);
      const tops = new Set([...range.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
      range.detach && range.detach();
      st.locked = true;
      st.singleLine = tops.size <= 1;
      st.inline = inline;
      el.classList.add("is-scrambling");
      if (inline) {
        // Inline links stay inline (a box would change the line height); they only refuse to wrap
        // and use mid-width letters, so the sentence around them can't jump
        el.classList.add("is-scrambling--nowrap");
      } else {
        el.style.width = r.width + "px";
        // Fix the height both ways. A box with block children only gets max-height: a fixed height
        // would stop their margins collapsing and nudge it (the 1.4px "Singer · Songwriter" shift)
        const hasBlockKids = [...el.children].some((k) => !/^inline/.test(getComputedStyle(k).display));
        if (hasBlockKids) el.style.maxHeight = r.height + "px";
        else el.style.height = r.height + "px";
        if (st.singleLine) el.classList.add("is-scrambling--nowrap");
        // Clip stray glyph overflow only on block/flex boxes: on an inline-block, overflow:hidden moves
        // the text baseline and makes the surrounding line taller
        if (soft && !/inline-block|inline-flex/.test(getComputedStyle(el).display)) el.classList.add("is-scrambling--clip");
      }
    }
    const t0 = performance.now();
    const frame = (now) => {
      const p = Math.min(1, (now - t0) / ms);
      let i = 0;
      st.nodes.forEach(([node, orig]) => {
        let out = "";
        for (const ch of orig) {
          const settle = (i++ / total) * 0.75 + 0.25; // each letter locks in after its turn
          // Soft mode (buttons, links): only the few letters just ahead of the settling edge flicker
          if (p >= settle || !/[A-Za-z0-9À-ž]/.test(ch) || (soft && settle - p > 0.18)) out += ch;
          else {
            const lower = ch === ch.toLowerCase() && ch !== ch.toUpperCase();
            // Soft mode uses letters only (no wide symbols), so the word keeps nearly the same width
            const set = soft || st.inline ? (lower ? LETTERS_LO : LETTERS_UP) : (lower ? GLYPHS_LO : GLYPHS_UP);
            out += set[(Math.random() * set.length) | 0];
          }
        }
        node.nodeValue = out;
      });
      if (p < 1) st.raf = requestAnimationFrame(frame);
      else {
        st.nodes.forEach(([node, orig]) => (node.nodeValue = orig));
        el.classList.remove("is-scrambling", "is-scrambling--nowrap", "is-scrambling--clip");
        el.style.width = "";
        el.style.maxHeight = "";
        el.style.height = "";
        st.locked = false;
      }
    };
    st.raf = requestAnimationFrame(frame);
  }
  function buildScramble() {
    const offs = [];
    // Interactive items get the soft, shorter flicker; labels and meta text keep the full one
    const SOFT = ".nav__links a, .btn, .footer a, .bio__links a, .social, .platform-btn, .hero__vidtoggle, .hero__nowplaying a, summary";
    const HOVER = SOFT + ", .nav__status, .eyebrow, .release__meta";
    const REVEAL = ".eyebrow, .section__sub, .release__meta, .bio__signature, .footer__copy, .player__label";
    if (window.matchMedia("(hover: hover)").matches) {
      document.querySelectorAll(HOVER).forEach((el) => {
        const soft = el.matches(SOFT);
        const fn = () => scramble(el, 0, soft);
        el.addEventListener("mouseenter", fn, { passive: true });
        offs.push(() => el.removeEventListener("mouseenter", fn));
      });
    }
    const triggers = gsap.utils.toArray(REVEAL).map((el) =>
      ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => scramble(el, 1100) })
    );
    return () => {
      offs.forEach((off) => off());
      triggers.forEach((t) => t.kill());
    };
  }

  /* ----- Weighted smooth scroll: motion-OK users only ----- */
  const mm = gsap.matchMedia();
  mm.add(FINE_POINTER, () => buildPointer());
  mm.add(MOTION_OK, () => {
    const teardownExpand = buildHeroScroll();
    buildDepth();
    const teardownHero0 = buildHeroIntro();
    const teardownScramble = buildScramble();
    const teardownHero = () => { teardownHero0(); teardownExpand(); teardownScramble(); };
    if (typeof window.Lenis === "undefined") return () => { teardownHero(); teardownDepth(); };

    const lenis = new Lenis({ lerp: 0.075, smoothWheel: true });
    window.lenis = lenis;

    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // Pause smooth scroll while an overlay (lightbox, mobile menu) locks the page
    const syncLock = () => {
      if (document.body.style.overflow === "hidden") lenis.stop();
      else lenis.start();
    };
    const lockObserver = new MutationObserver(syncLock);
    lockObserver.observe(document.body, { attributes: true, attributeFilter: ["style"] });

    // Nav links: an ivory curtain sweeps up with the section name, the page jumps underneath, the curtain lifts away
    const curtain = document.createElement("div");
    curtain.className = "curtain";
    curtain.setAttribute("aria-hidden", "true");
    curtain.innerHTML = '<span class="curtain__label"><span class="curtain__inner"></span></span>';
    document.body.appendChild(curtain);
    const curtainText = curtain.querySelector(".curtain__inner");
    let curtainBusy = false;
    const curtainTo = (target, label) => {
      if (curtainBusy) return;
      curtainBusy = true;
      curtainText.innerHTML = "";
      curtainText.append(label.replace(/\.$/, ""));
      const dot = document.createElement("span");
      dot.textContent = ".";
      curtainText.appendChild(dot);
      gsap.timeline({ onComplete: () => { curtainBusy = false; gsap.set(curtain, { visibility: "hidden" }); } })
        .set(curtain, { visibility: "visible", clipPath: "inset(100% 0% 0% 0%)" })
        .set(curtainText, { yPercent: 110 })
        .to(curtain, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.75, ease: "expo.inOut" })
        .to(curtainText, { yPercent: 0, duration: 0.7, ease: "expo.out" }, 0.4)
        .add(() => {
          lenis.scrollTo(target, { immediate: true, force: true });
          ScrollTrigger.update();
        }, 0.8)
        .to(curtainText, { yPercent: -110, duration: 0.5, ease: "expo.in" }, 1.25)
        .to(curtain, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.85, ease: "expo.inOut" }, 1.45);
    };

    // In-page links glide instead of jumping (skip link stays native for keyboard users)
    const onAnchorClick = (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link || link.classList.contains("skip-link")) return;
      const id = link.getAttribute("href");
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (link.closest(".nav")) {
        curtainTo(target, link.dataset.text || link.textContent.trim());
        history.pushState(null, "", id);
        return;
      }
      // Re-aim on arrival in case lazy content above the target changed the layout mid-scroll
      lenis.scrollTo(target, {
        force: true,
        onComplete: () => {
          if (Math.abs(target.getBoundingClientRect().top) > 4) lenis.scrollTo(target, { force: true });
        },
      });
      history.pushState(null, "", id);
    };
    document.addEventListener("click", onAnchorClick);

    // Cleanup runs automatically if the user turns on reduced motion mid-visit
    return () => {
      teardownHero();
      teardownDepth();
      document.removeEventListener("click", onAnchorClick);
      curtain.remove();
      lockObserver.disconnect();
      gsap.ticker.remove(raf);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      window.lenis = undefined;
    };
  });
})();
