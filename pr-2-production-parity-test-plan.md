# Local Development Guide — Archives API + Thumbnail (PR #2)

This is a short guide for testing the generator locally without setting up Apache,
Docker, or a production clone. For final deployment checks, use the real Apache host.

## TL;DR

Run this from the repository root (Node 18+):

```bash
node tools/dev-server.mjs
```

Then open:

```text
http://127.0.0.1:8080/
```

Do not use VS Code Live Server for API or logo testing. The live Archives API rejects
other origins, and its icons send no CORS headers. A plain static server reproduces those
failures and cannot exercise the same-origin proxy path.

If port 8080 is in use:

```powershell
# PowerShell
$env:PORT=8081; node tools/dev-server.mjs
```

```bash
# bash/WSL
PORT=8081 node tools/dev-server.mjs
```

## What the dev server does

`tools/dev-server.mjs` is a zero-dependency helper that:

- serves the repo root as the static site;
- proxies `/api-proxy/...` to `https://thearchiveslol.com/...`;
- proxies `/logo-proxy/thearchiveslol.com/...` to the same host;
- applies the same API path/query restrictions proposed for production;
- allows GET requests only and keeps the proxy same-origin.

Both proxy routes are available locally, so either fix can be tested: using the existing
production `/logo-proxy` route, or adding the PR's `/api-proxy` route.

## Test checklist

Use Chrome or Edge DevTools and watch the Console and Network tabs.

| Area | Try this | Expected |
| --- | --- | --- |
| Boot | Open the dev-server URL | Page loads; four preview tabs are visible; no console errors |
| API | Click "Reload lists" | Series and teams populate; network calls are same-origin `/api-proxy/...`; no CORS errors |
| Series | Select a completed series | Team names, logos, scores, division, split, and year populate all previews |
| Filters | Search, filter by division, toggle "Streamed matches only" | Completed and upcoming lists both narrow correctly |
| Refresh | Change a team order with "Swap teams", then click "Refresh results" | Scores update; team order/edit state is preserved |
| Games | Select an individual game | Thumbnail opens; headline becomes the game headline; export filename gets `_game-N` |
| Uploads | Upload/drop a logo and edit a text hotspot | Changes apply to preview and exports |
| Exports | Export each graphic and "Export all 4 as ZIP" | 1024×1024 for the three social graphics, 1920×1080 for the thumbnail; ZIP contains all four |

If filters or selections drop the current series from the list, check that the selected
series label and "Refresh results" still agree.

The current live season has no real upcoming series, so an empty upcoming list is expected.
To test that flow, temporarily use a mock response or wait for the API to return future
non-bye matches.

## Known issues to check/fix

These are present in the current PR branch:

- **Missing icon:** `BLIGHT: Ascendant` (current Fall Split Krug) maps to
  `/icons/BLIGHT_Ascendant.png`, which returns 404. Selecting one of those series currently
  fails the preview/export. It should fall back to a default/placeholder logo or show a
  recoverable warning instead of failing.
- **Merge regression:** the inline editor lost focus restoration after Apply/Cancel/Escape
  and click-outside dismissal. The earlier `e9b8bf1` follow-ups should be restored.
- **Stage label fallback:** the app again matches the literal text "Swiss Stage"; renaming
  that artwork in the template will break rendering.

## Production notes

Local success does not prove the deployed site works. The production app is Apache at
`https://socialgen.budaslounge.com/`. Deployment configuration is maintainer-managed and is
not part of this repository. Two things still need attention before deploy:

1. **API route:** production has the existing `/logo-proxy` route, but not the PR's
   `/api-proxy` route. Reusing `/logo-proxy/thearchiveslol.com/...` is the smallest change;
   otherwise add an equivalent restricted route to the production Apache vhost.
2. **New assets:** the deployment process needs to publish `api.js` and `thumbnail.svg`
   along with the existing app files.

After those are addressed, do one smoke test on the real staging/production URL.

## If you need more production parity

The dev server reproduces the browser-visible request path, not Apache itself. For a deeper
check, use the real staging host or mirror the production Apache vhost. Local Apache is
optional and not required for day-to-day work.

## Report back

Include the commit tested, browser/version, what passed or failed, and any console/network
errors. Screenshots of the four previews and one exported ZIP are enough for visual review.
