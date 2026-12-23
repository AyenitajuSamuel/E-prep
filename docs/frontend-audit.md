# Frontend audit

**Reviewed:** 23 December 2026  
**Scope:** React/Vite frontend source, production build output, and landing and authentication pages at mobile and desktop widths.

## Summary

The frontend now has a smaller, more self-contained first load: Tailwind is compiled at build time instead of downloaded as a runtime script, page routes load on demand, the landing page's main photographs and exam logos are served locally in optimized formats, and both web fonts are self-hosted as WOFF2 files. The standalone carousel page and its PNG assets have been removed from the codebase.

The remaining largest speed opportunities are the JavaScript needed by the shared app shell, including authentication setup, and an inventory of older public assets. The production output size is a whole-site deployment size, not the amount the landing page downloads.

## Heuristic scorecard

Scores are a source and visual review, not automated Lighthouse or accessibility scores.

| Area | Score | Notes |
| --- | ---: | --- |
| Performance | 3/4 | Local optimized landing media, build-time CSS, self-hosted fonts and lazy route chunks. The shared app-shell JavaScript remains. |
| Accessibility | 3/4 | Reviewed semantics, image alternatives, form labels, focus styling and the mobile layout. No automated accessibility scan was run. |
| Responsive layout | 3/4 | Landing and authentication pages were checked at approximately 375 px and 1365 px. No horizontal overflow was observed. Authenticated routes were not visually checked end to end. |
| Visual consistency | 3/4 | Existing design is coherent and responsive. A full pass across all signed-in states and screen sizes remains useful. |
| Maintainability | 3/4 | Route splitting and compiled Tailwind make delivery clearer. The project still mixes utility classes and custom CSS. |
| **Total** | **15/20** | **Good**, with a few high-impact follow-ups. |

## Changes made

- Removed the Tailwind CDN runtime from the main page and added a local Tailwind/PostCSS build setup. This avoids a third-party script and ships only the CSS used by the app. The generated stylesheet is about 19.7 KB gzip.
- Changed route pages to lazy-loaded chunks. The production build now emits separate chunks for the landing, dashboard, quiz and tutor pages.
- Saved the landing hero image locally as AVIF and the classroom image as WebP. The classroom image was reduced from about 1.41 MB to about 65 KB. The hero is eager/high priority; below-the-fold media is lazy-loaded.
- Converted the WAEC, NECO, JAMB, TOEFL and NABTEB marks to local WebP. Restored the favicon PNG served by the last production deployment before PR #19 was merged, and retained its deployed cache-busting URL.
- Moved an unreferenced 41 MB test video out of `public/`, so it is no longer included in production output.
- Self-hosted DM Sans as a variable WOFF2 and Kodchasan at the used bold weight, with Latin and Latin Extended subsets. Added local font preloads and retained the fonts' SIL Open Font License notices.
- Removed the standalone carousel HTML page and the six carousel PNGs at the user's request.
- Added a meta description to the main HTML page.
- Updated `/api/quiz/ai` to use `gemini-3.5-flash-lite` for tutor and quiz generation after production logs showed the configured `gemini-2.5-flash` model was unavailable to this project.

## Remaining findings and recommended work

### Deployment note: AI Tutor credential

The AI Tutor endpoint at `/api/quiz/ai` reads `GEMINI_API_KEY` from Vercel's server environment; it does not read Supabase project secrets. Production runtime logs confirmed the key reached Gemini, but Gemini rejected the old `gemini-2.5-flash` model with a 404. The route now uses `gemini-3.5-flash-lite`, Google's [documented replacement](https://ai.google.dev/gemini-api/docs/deprecations#gemini-2.5-flash-models). Deploy this code change before expecting the production tutor to recover.

### 1. Reduce shared app-shell JavaScript — high impact

The build reports roughly 178 KB gzip across the main `index` and `App` JavaScript chunks before page-specific route chunks. Authentication and Supabase-related setup is in the shared app path, so public visitors may pay for code they do not need yet. Review whether auth client initialization and authenticated-only dependencies can be deferred until those routes are opened. This estimate comes from the production build report; no network waterfall or real-user timing was collected.

### 2. Review the remaining public asset inventory — medium impact

`public/` is about 7.7 MB and the current production `dist/` is about 8.7 MB. Audit older dashboard, feature and sample images against actual routes, then remove or archive only assets confirmed unused. Preserve assets that remain in use by authenticated screens.

### 3. Keep user-uploaded quiz images on an app-controlled image path — medium impact

Quiz question images are dynamically requested as Google Drive thumbnails. They are user/content data rather than fixed design assets, so they cannot be bundled with this static frontend. If Google Drive response time or availability is a problem, move those uploads to the application's own storage or image CDN and serve appropriately sized variants.

### 4. Add real support and policy destinations when available — lower impact

The landing-page footer is minimal. Add contact, privacy and terms links once their actual destinations are established; avoid placeholder links that lead nowhere.

## Verification and limits

- `npm run build` completed successfully after the changes.
- `git diff --check` reported no whitespace errors.
- Landing and authentication pages were visually checked at a narrow mobile width and a desktop width.
- The production stylesheet references only local font URLs, and all four WOFF2 subset files are present in `dist/fonts/`.
- No automated test suite, Lighthouse run, accessibility scanner or authenticated-route visual sweep was run. Those measurements should be a follow-up before setting performance or accessibility targets.
