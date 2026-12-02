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

  /* ----- Heading line masks: wrap once; harmless static markup if motion is off ----- */
  const headings = [...document.querySelectorAll(".section__title")];
  headings.forEach((h) => {
    if (h.querySelector(".line-mask")) return;
    const inner = document.createElement("span");
    inner.className = "line-mask__inner";
    while (h.firstChild) inner.appendChild(h.firstChild);
    const mask = document.createElement("span");
    mask.className = "line-mask";
    mask.appendChild(inner);
    h.appendChild(mask);
  });

  /* ----- Kinetic type strip: duplicate the group so xPercent -50 loops seamlessly ----- */
  const stripTrack = document.getElementById("marquee-track");
  const stripGroup = stripTrack && stripTrack.querySelector(".marquee__group");
  if (stripGroup && stripTrack.children.length === 1) stripTrack.appendChild(stripGroup.cloneNode(true));

  /* ----- Scroll depth (strip, parallax, heading reveals): motion-OK users only ----- */
  let teardownDepth = () => {};
  function buildDepth() {
    teardownDepth = () => {};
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
      gsap.utils.toArray(".about__img img, .gallery__item img").forEach((img) => {
        gsap.set(img, { scale: 1.18 }); // overscan so the drift never shows an edge
        gsap.fromTo(img, { yPercent: -8 }, {
          yPercent: 8,
          ease: "none",
          scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true },
        });
      });

      // 3. Section headings rise out of an overflow mask as they enter the lower 80%
      headings.forEach((h) => {
        gsap.from(h.querySelector(".line-mask__inner"), {
          yPercent: 110,
          duration: 1.1,
          ease: "expo.out",
          scrollTrigger: { trigger: h, start: "top 80%", once: true },
        });
      });
    });
    const t = teardownDepth;
    teardownDepth = () => { t(); ctx.revert(); };
  }

  /* ----- Hero entrance: masked line reveals + clip-path frame (plays once the preloader lifts) ----- */
  function buildHeroIntro() {
    const hero = document.querySelector(".hero");
    if (!hero) return () => {};
    const lines = hero.querySelectorAll(".hero__copy .line-mask__inner");
    const frame = hero.querySelector(".hero__frame");
    const frameInner = hero.querySelector(".hero__frame-inner");
    const fades = hero.querySelectorAll(".hero__cta, .hero__nowplaying");
    let observer = null, timer = 0;

    const ctx = gsap.context(() => {
      // Hidden states are set here (not in CSS), so reduced-motion and no-JS visitors see everything
      gsap.set(lines, { yPercent: 110 });
      if (frame) gsap.set(frame, { clipPath: "inset(100% 0% 0% 0%)" });
      if (frameInner) gsap.set(frameInner, { scale: 1.25 });
      gsap.set(fades, { opacity: 0, y: 16 });

      const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
      if (frame) tl.to(frame, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.6, ease: "expo.inOut" }, 0);
      if (frameInner) tl.to(frameInner, { scale: 1, duration: 2.2 }, 0.2);
      tl.to(lines, { yPercent: 0, duration: 1.3, stagger: 0.09 }, 0.45);
      tl.to(fades, { opacity: 1, y: 0, duration: 1, stagger: 0.1 }, 0.9);

      const play = () => { if (observer) observer.disconnect(); clearTimeout(timer); tl.play(); };
      if (hero.classList.contains("is-revealed")) play();
      else {
        observer = new MutationObserver(() => { if (hero.classList.contains("is-revealed")) play(); });
        observer.observe(hero, { attributes: true, attributeFilter: ["class"] });
        timer = setTimeout(play, 4500); // never leave the hero hidden if the photo is slow
      }
    });
    return () => { if (observer) observer.disconnect(); clearTimeout(timer); ctx.revert(); };
  }

  /* ----- Physical hover layer: fine pointers with motion allowed ----- */
  const FINE_POINTER = "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)";

  // Labels appear only over cards and photos; links and buttons keep the plain dot so their own text stays readable
  function cursorLabelFor(el) {
    if (el.closest("a, button:not(.gallery__item)")) return "";
    if (el.closest(".gallery__item, .about__img")) return "VIEW";
    if (el.closest(".track--featured")) return "LISTEN";
    if (el.closest(".track")) return "PLAY";
    return "";
  }

  function buildPointer() {
    const listeners = [];
    const on = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); listeners.push(() => el.removeEventListener(type, fn, opts)); };
    const added = [];

    /* 1. Release cards and the cover: 3D tilt (max 5deg) + pointer-following sheen */
    gsap.utils.toArray(".track, .about__img").forEach((card) => {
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

    /* 3. Follower dot -> labeled pill */
    const cursor = document.createElement("div");
    cursor.className = "cursor is-hidden";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<span class="cursor__pill"><span class="cursor__label"></span></span>';
    document.body.appendChild(cursor);
    added.push(cursor);
    const label = cursor.querySelector(".cursor__label");
    const cx = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3" });
    const cy = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3" });
    let placed = false;

    on(window, "pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      if (e.target.tagName === "IFRAME") { cursor.classList.add("is-hidden"); return; } // players show their own cursor
      if (!placed) { gsap.set(cursor, { x: e.clientX, y: e.clientY }); placed = true; }
      cx(e.clientX); cy(e.clientY);
      const text = cursorLabelFor(e.target);
      if (text) label.textContent = text;
      cursor.classList.toggle("is-label", !!text);
      cursor.classList.remove("is-hidden");
    }, { passive: true });
    on(document.documentElement, "mouseleave", () => cursor.classList.add("is-hidden"));
    document.querySelectorAll("iframe").forEach((f) => on(f, "mouseenter", () => cursor.classList.add("is-hidden")));

    return () => {
      listeners.forEach((off) => off());
      added.forEach((el) => el.remove());
    };
  }

  /* ----- Weighted smooth scroll: motion-OK users only ----- */
  const mm = gsap.matchMedia();
  mm.add(FINE_POINTER, () => buildPointer());
  mm.add(MOTION_OK, () => {
    buildDepth();
    const teardownHero = buildHeroIntro();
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

    // In-page links glide instead of jumping (skip link stays native for keyboard users)
    const onAnchorClick = (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link || link.classList.contains("skip-link")) return;
      const id = link.getAttribute("href");
      if (id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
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
      lockObserver.disconnect();
      gsap.ticker.remove(raf);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      window.lenis = undefined;
    };
  });
})();
