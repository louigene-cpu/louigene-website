# louigene. — Project Rules

Official artist site for **louigene.** (Paul Louigene, singer-songwriter, Lexington KY).
Live at https://bylouigene.com (old https://louigene.netlify.app 301-redirects there; canonical URL is `CONFIG.siteUrl`) — deployed by Netlify on every push to `main`
of github.com/louigene-cpu/louigene-website (`publish = "."`, no build command).

## 1. Architecture (strict)

- **Zero-build static site.** Plain semantic HTML5, modern CSS3, vanilla ES6+ JS.
- **No npm, no bundlers, no frameworks** (no React, Vite, Next, Tailwind build, etc.). No `package.json`.
- Third-party libraries (GSAP, ScrollTrigger, Lenis) load as `<script defer>` tags from a pinned-version CDN URL (cdnjs or jsDelivr), never `@latest`.
- Files: `index.html` (all sections), `css/style.css` (one stylesheet), `js/main.js` (site features, `build*()` functions called from `init()`), `js/motion.js` (Lenis + GSAP/ScrollTrigger engine and all scroll animations; exposes `window.lenis`), `404.html`, `assets/`, `qr/`, `netlify.toml`.
- Links and handles live in the `CONFIG` object at the top of `js/main.js`. Edit there, not in markup.

## 2. Aesthetic

Inspiration: **locomotive.ca**. Bold editorial typography, high-contrast negative space,
weighted smooth-scroll inertia, velocity-reactive text, subtle spatial parallax.

Brand constants:
- Dark cinematic and mysterious by default, with a light theme via `:root[data-theme="light"]`.
- Colors come only from the CSS tokens on `:root`: `--bg --card --cream --muted --gold --line --nav-bg`, plus the photo-drawn band colors `--emerald --emerald-hi --clay --sand`. Color bands (About = emerald, kinetic strip = clay, Signup = sand) re-scope `--bg/--cream/--muted/--line` on the section.
- Type: Cormorant Garamond (thin display serif and the wordmark), Space Grotesk / Inter (UI and body).
- The wordmark is `louigene` + a gold `.` (the period "breathes").
- Restraint over noise: one bold move per section.

## 3. Performance

- Animate **only** GPU-composited properties: `transform`, `opacity`, `clip-path`.
- **Never** animate `width`, `height`, `top`, `left`, `right`, `bottom`, or `margin`/`padding`.
- Throttle scroll and pointer handlers with `requestAnimationFrame`, and use `{ passive: true }` listeners.
- Images: responsive `<picture>` with AVIF, WebP, and JPEG fallback plus `srcset`/`sizes`. `loading="lazy"` below the fold, and `fetchpriority="high"` only for the hero.
- The old legacy exceptions (`.hero__reveal` filter, `breathe` text-shadow) are resolved: the hero reveal is GSAP clip-path/transform and `breathe` animates opacity only.

## 4. Accessibility

- Wrap **all** spatial/GSAP animations in `gsap.matchMedia()` with the condition `(prefers-reduced-motion: no-preference)`. Non-GSAP code checks `window.matchMedia("(prefers-reduced-motion: reduce)")`.
- With reduced motion, content must be fully visible and static. Never hide content that only an animation reveals.
- Keep the skip link, visible `:focus-visible` styles, `aria-*` on toggles and dialogs, and alt text on meaningful images.
- Custom cursors and hover effects must not remove native behavior on touch devices.

## 5. Workflow (owner's standing rules)

- **Batch deploys.** Every push costs Netlify build credits. Build and verify locally with a static server (`python3 -m http.server`), get the owner's approval, then push **once**. No empty "redeploy" commits.
- Before pushing:
  - `node --check js/main.js`
  - Check that CSS braces are balanced.
  - Confirm no console errors at desktop and mobile widths.
- **New release checklist:**
  - Add a row at the top of `#releases` (`li.release`) with `data-apple` (album path), `data-spotify` (track ID), `data-title`, `data-cover`, plus its number, title, and genre/year meta. Renumber the rows below it.
  - Save the cover art to `assets/covers/<slug>-{300,600}.{avif,webp,jpg}`; point `data-cover` at the 600 WebP and copy a row's `<picture class="release__pic">` block. Never hotlink artwork.
  - Update the hero "New:" line.
  - Update `LATEST` in `netlify/functions/submission-created.js` (the fan-list welcome email's featured song).
  - Add the title to the kinetic strip: the single `.marquee__group` in `index.html`. JS clones it for the seamless loop, so never add a second group by hand.
- Never expose the owner's personal email on the site.
- Commit email: `237675177+louigene-cpu@users.noreply.github.com`.

## 6. Page map (`index.html`, top to bottom)

| Order | Section | Selector / ID | Purpose |
|---|---|---|---|
| — | Global chrome | `.skip-link`, `#scroll-progress`, `#preloader` | Skip link, top progress bar, logo preloader |
| 1 | Nav | `header.nav#top` | Fixed bar, `mix-blend-mode: difference`: wordmark, location/status, Work / About / Listen |
| 2 | Hero | `section.hero#main` | 100svh full-bleed video loop: one pre-composited grid of 6 staggered copies (`assets/video/hero-grid.{webm,mp4}` 2560×1440 3×2 on landscape screens, `hero-grid-m.{webm,mp4}` 1080×1920 2×3 on portrait; poster `hero-poster.jpg`; face cropped below the eyes), wordmark across cols 1–8, tagline, CTAs, "New:" line, Pause motion button. Shutter-slat entrance (leaves 2px slits, `.hero__slits`) and scroll parallax in `js/motion.js`; playback in `buildHeroVideo()` |
| 3 | Music | `section#music` | Apple Music / Spotify switch, one shared player (`#player`), Selected Releases Index (`ol#releases`: hairline rows, floating cover on hover) |
| 4 | About | `section.section--about#about` | Emerald band. Asymmetric bio: pull-quote cols 1–7 + photo, body copy and `#bio-links` (from `CONFIG`) in cols 9–12 |
| 5 | Kinetic strip | `section.marquee` | Endless type loop (louigene. / titles / R&B / neo-soul); speed and direction follow scroll velocity (decorative, `aria-hidden`) |
| 6 | Gallery | `section.section--gallery#gallery` | 18 photos (responsive AVIF/WebP/JPEG in `assets/gallery/<name>-{sm,lg}`) plus lightbox; photos open with the gold cursor scan (`cursorReveal()` in `js/motion.js`) |
| 7 | FAQ | `section.section--faq#faq` | Expandable `<details>` Q&A |
| 8 | Signup | `section.signup-band#signup` | Netlify Form `fanlist` (AJAX, honeypot) |
| 9 | Connect | `section.section--connect#connect` | 6 social cards from `CONFIG`, plus QR code |
| 10 | Footer | `footer.footer` | Footer nav, theme toggle, last-updated date |
| — | Overlays | `#cookie`, `.grain`, `#lightbox`, `.fab` buttons | Storage notice, film grain, photo viewer, contact and back-to-top buttons |
