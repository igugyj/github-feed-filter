# AGENTS.md

Tampermonkey userscript for GitHub. TypeScript sources in `src/` are bundled by esbuild into one IIFE. Single package; no framework, linter, formatter, or test runner. Requires Node.js 20+.

## Commands

- `npm ci` - install from the committed lockfile.
- `npm test` - build, typecheck, unit + source tests, then DOM tests. Run before committing.
- `npm run build` - writes `github-feed-filter.user.js` at the repo root (gitignored). esbuild does not typecheck; run `npm run typecheck` separately.
- `npm run watch` - rebuild on change.
- `npm run typecheck` - `tsc --noEmit`; `tsconfig.json` also includes `test/`.
- `npm run test:unit` / `test:coverage` / `test:dom` - individual suites. `test:coverage` is the source-module suite, not a coverage report; `npm run coverage` runs `test:all` under c8 and writes `coverage/coverage-summary.json`.

## Testing gotchas

- Tests are standalone `tsx` scripts using an `ok()` helper, not a framework. There is no single-test flag; isolate by editing/skipping tests in the file.
- `test/dom.test.ts` reads `github-feed-filter.user.js` from the repo root at import time. Run `npm run build` first (`npm test` does).
- `test/coverage.test.ts` imports `src/` modules directly because the bundled eval contributes no source coverage. It installs jsdom globals before importing `src/ui/panel.ts` (module-scope `document` listener) and imports `src/main.ts` last (boots observers and menu commands).
- Both DOM and source suites end with `process.exit(0)` to stop the Stargazers interval. Keep it last; tests added after it will not run.
- jsdom 24 `File`/`Blob` objects have no `.text()`; read uploads with `FileReader`. Stub `URL.createObjectURL` and anchor clicks when testing exports.
- `scripts/gen-readme.mjs` parses the summary lines `N unit tests passed.`, `N source tests passed.`, and `N DOM tests passed.`; keep that wording or update its regexes.

## Build and release

- `build/build.mjs` bundles `src/main.ts` with the banner from `build/banner.txt` (`{{VERSION}}` defaults to `package.json`). `--version`/`GFF_VERSION` and `--outfile`/`GFF_OUTFILE` override.
- The banner `@match` is all of `https://github.com/*`, so features must self-gate via `features.*.urls`. Add a matching `@grant` in `build/banner.txt` for any new `GM_*` API; tests stub only `GM_getValue`, `GM_setValue`, and `GM_registerMenuCommand`.
- `master` is the source/default branch. The `release` branch is generated and contains only `main.js` and `README.md`; never edit it by hand.
- `.github/workflows/release.yml` runs on `v*` tags or manual dispatch: builds the root bundle, copies it to `dist/main.js`, writes coverage + DOM test logs to `.ci/`, generates `dist/README.md`, then pushes the two artifacts to `release`.
- `scripts/gen-readme.mjs` reads `dist/main.js`, `coverage/coverage-summary.json`, `.ci/tests.log`, and `.ci/dom.log`; it throws if the bundle or coverage summary is missing, while missing logs only warn. `npm run build` does not create `dist/main.js`; the workflow copies the root bundle there.
- `README.md` is the source README; `README.template.md` is only the template for the generated release README.
- The artifact is named `main.js`, so Tampermonkey does not auto-open its install page. The banner carries `@downloadURL`/`@updateURL` for the release branch.

## Repo conventions

- UI copy and docs are English, no emoji. DOM tests assert specific IDs/classes/copy (`gff-*`, `#gff-overlay`, `#gff-count`, labels), so update tests when changing the UI.
- Config is schema v2 at `gff-config-v2`; `gff-config-v1` is migrated on load and left in place. The org cache key is `gff-orgs-v1` (24h TTL). `normalizeConfig` rebuilds field-by-field from `cloneDefault()`, so new config fields must be added there or saved values are dropped.
- Config import/export lives in `src/config/transfer.ts`; imports must go through `normalizeConfig`, and only `Config` is transferred (never the org cache). The panel confirms before replacing settings.
- URL gating uses `matchesUrl`: `*` matches any characters including `/`; no wildcard means exact match (trailing slash tolerated). Defaults: feed `https://github.com/feed*`, right column `https://github.com/`, Stargazers `https://github.com/*/*`, auto-load `https://github.com/*`.
- Auto-load is independent of the feed URL gate. It clicks only the bottom-most visible `form.js-ajax-pagination` button, preferring `button[data-disable-with]` over `button.ajax-pagination-btn`, and skips Issue/PR timeline forms (`timeline_more_items` or inside `#js-progressive-timeline-item-container`). It pauses at disabled buttons and stops at the feed time cutoff, hidden tabs, and `maxPages`; keep the current form while it is valid instead of falling back to another list.
- The time filter uses each card's own visible `relative-time`; cards without one (recommendations, trending) are ignored instead of falling back to `created_at`, which can be a batch/creation date.
- Keyword matching is case-insensitive substring only (no regex); keyword mode overrides the category mode.
- Feature modules are idempotent and rerun on DOM mutations. The MutationObserver watches the whole body, so guard DOM writes; collapsed cards/items are wrapped by `src/core/collapse.ts`, and header/end-marker text goes through the local `setText()` guards to avoid feedback loops.
- Adding a feed category requires updating `src/types.ts` (`CategoryKey`/`Modes`), `src/config/defaults.ts`, `src/core/labels.ts`, and both classifiers in `src/core/classify.ts` (`classifyCard`/`classifyByText`).
- Settings live in a full-screen overlay opened from the bottom-right badge or the single Tampermonkey `Settings` menu command; reset stays in the panel footer.
- The Stargazers button requires `meta[name="user-login"]`, the repo NWO meta, and the repo header actions; there is no logged-out fallback.
- `github-feed-filter.user.js`, `dist/`, `coverage/`, `.ci/`, `example`, and `r.js` are gitignored/local-only.

## Entry points

- `src/main.ts` - config load, styles, menu commands, navigation listeners, MutationObserver, initial apply.
- `src/types.ts` - config shape (`Config`, `Modes`, `CategoryKey`).
- `src/config/` - defaults/normalization, config import/export transfer helpers, and GM/localStorage persistence.
- `src/core/auto-load.ts` - native `Load more` auto-clicking, page counter, URL gating and observer lifecycle.
- `src/core/` - classification, collapse wrapper, feed filtering, right column, URL scope, keywords, ownership, stargazers.
- `src/ui/` - injected styles, the bottom-right badge, and the settings overlay.
