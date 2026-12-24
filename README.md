# Dual N-Back

A distraction-free working-memory trainer for the browser.

**Play: https://krugou.github.io/dual-n-back/**

Each trial lights one square and speaks one letter. Press `A` when the square matches the one N trials ago, and `L` when the letter does. Both can match at once.

| Key | Action |
| --- | --- |
| `A` / `L` | Position match / audio match |
| `Space` | Start, pause, resume, next session |
| `Esc` | Pause, or go back to settings |
| `1`–`9` | Set N on the settings screen |
| `M` | Mute (letters are shown on screen instead) |

## Languages

English and Finnish. The first visit follows the browser language; switch with EN / FI in the top bar. In Finnish, letters are spoken with a Finnish voice if the browser has one, otherwise with an English one. If speech does not work at all, each letter becomes a distinct tone.

## Scoring

Accuracy is `hits / (hits + misses + false alarms)`, so never pressing scores 0%. Average response time covers hits only.

In adaptive mode, N goes up by one after a session with at least 80% in both streams, and down by one when overall accuracy is below 50%.

Settings and history stay in your browser's `localStorage`.

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

Pushes to `main` deploy to GitHub Pages.
