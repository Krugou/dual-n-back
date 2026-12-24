# Agent instructions

Dual N-Back is a static Vite + TypeScript app with no UI framework, deployed to GitHub Pages.

## Required workflow

- **Always push all completed changes directly to the `main` branch.** Do not leave finished work on a feature branch or uncommitted.
- **Ensure changes build cleanly and deploy automatically to GitHub Pages.**
  1. Before pushing, run `npm test` and `npm run build`. Both must pass.
  2. Pushing to `main` triggers `.github/workflows/deploy.yml`, which tests, builds and deploys.
  3. After pushing, confirm the run succeeded (`gh run watch`). If it failed, fix it and push again.

## Code map

- `src/engine.ts`: sequence generation, scoring and adaptive rules. Pure, no DOM; covered by `test/engine.test.ts`.
- `src/audio.ts`: speech synthesis, with Web Audio tones as the fallback.
- `src/storage.ts`: settings and session history in `localStorage`, validated on load.
- `src/i18n.ts`: English and Finnish text, and number/date formatting.
- `src/chart.ts`: the N progression chart (SVG).
- `src/main.ts`: screens, session timing and input.

## Conventions

- Keep it light: no UI frameworks or runtime libraries beyond the bundled font.
- Keep `base: './'` in `vite.config.ts`; the site is served from a subpath.
- All visible text goes through `src/i18n.ts`, in both English and Finnish.
- Every action needs a keyboard route and a pointer/touch route.
- Trial feedback stays in the two match pads, never on the grid.
- Green, amber and red mean hit, missed and false alarm only, and always appear with a word.
