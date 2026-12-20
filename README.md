# Amirnet quick practice

Mobile-first static practice site for the Amirnet English exam (Hebrew UI, English questions).
All questions, passages and explanations are original.

- `index.html`, `css/`, `js/app.js` – the app (vanilla JS, hash routing, progress in localStorage)
- `data/*.json` – questions (`reading`, `completion`, `restatements`, `grammar`, `wordform`) and `vocab.json`
- `theory/*.html` – theory pages (Hebrew)
- `tools/build.py` – merges `tools/batches/*.json`, validates every question, balances the correct-answer position
- `sw.js`, `manifest.webmanifest`, `icons/` – PWA (Add to Home Screen, offline after first visit)

Add content: put a new batch file in `tools/batches/`, run `python tools/build.py`, commit and push.
