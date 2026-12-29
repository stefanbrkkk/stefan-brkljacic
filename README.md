# Stefan Brkljačić

Portfolio at https://stefan-brkljacic.vercel.app: one day on an invented Belgrade street, drawn live with Three.js. Scrolling walks a camera down the street from morning to night while GLAS AI, Spremni and a new website each solve somebody's problem. English and Serbian.

## Run

```sh
npm ci
npm run dev        # http://127.0.0.1:4173
npm run build      # writes dist/
npm run test:e2e
```

Vercel builds every push and publishes `main`.

## Where things are

- `index.html`: all English text, layout and styles
- `src/words.js`: Serbian text, price lists, the sample call and the tasks
- `src/story.js`: maps scroll position to a camera shot, an hour and the state of the street; runs the panels
- `src/street.js`: the street, its people and the ink pass
- `src/kit.js`: geometry batches, the painted material, people, trees and lettering

Prices live in `src/words.js` (`gPlans`, `sPlans`) and `index.html` (the website price and the GLAS AI trial).

## The previous site

The 3D book portfolio is on the branch `arhiva/knjiga-2026-10`. Its files in `assets`, `scripts`, `styles`, `tools`, `docs` and the older tests are still here but are not part of the build.
