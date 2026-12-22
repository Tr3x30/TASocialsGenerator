# The Archives Graphic Generator

This is the merged production/static web version.

## Files

- `index.html`: markup and links to dependencies, CSS, and the JavaScript module.
- `styles.css`: styling and interactive preview overlays.
- `app.js`: SVG rendering, logos, CORS fallback, editing, drag-and-drop, wrapping, and exports.
- `template.svg`: original Affinity artboard template (first 3 artboards exported).
- `thumbnail.svg`: original 1920×1080 Affinity thumbnail template.

## Deploy

Place the application files, including `api.js`, in the same web directory, replacing existing HTML, CSS, and JS and adding `thumbnail.svg`. Retain the already-deployed proxy configuration, favicon and Apple touch icon. The generated HTML contains query strings on CSS/JS to reduce stale Cloudflare/browser caching. Serve via HTTPS or local HTTP, not `file://`.

Dependencies: Bebas Neue from Google Fonts; canvg 4 via jsDelivr ESM; JSZip 3.10.1 via jsDelivr. Internet access is required unless those are bundled locally.

## Logo URL CORS fallback

The generator retains the existing server-side logo proxy fallback. Archives icons also support the restricted API proxy described below. A direct image fetch is attempted first. If it fails, the app requests `./logo-proxy/<host><path><query>` as a same-origin URL. **It does not create that endpoint:** it must already exist on the web server and must allowlist permitted image hosts. A host not allowlisted may return 403. Hosting only these four files on a new server does not provide the proxy. Uploading or dropping a local logo does not require a proxy.

## Interaction

- Preview buttons select Matchup, Spoiler Warning, Results, or Thumbnail.
- Click a preview text hotspot for an inline editor; results can edit both score fields.
- Click or drop an image onto a logo hotspot. File uploads take priority over typed URLs.
- Team names longer than 18 characters wrap to two centred lines, breaking near the middle at word boundaries.
- Stage text appears on matchup and spoiler, and centres on the entire graphic.
- Split text is editable and centred on all graphics. The thumbnail combines the shared division and stage and the shared split with its optional year.
- The thumbnail also supports editing its headline and series format, and shares team names and logos with the other graphics.
- Thumbnail output is 1920×1080; the other graphics remain 1024×1024.
- Results automatically show the higher-scoring team, and tied scores are invalid only for results.
- Export PNGs individually or all four as a ZIP.

If browser caching shows the old app, hard refresh or increment the `?v=5` query value on `styles.css` and `app.js` in `index.html`.

## Archives API integration

Deploy `api.js` alongside `app.js`. Include `api-proxy.nginx.conf` in the existing HTTPS server configuration (adjust the relative URL prefix for subdirectory hosting and use the server's DNS resolver). It restricts GET requests to the documented API routes and PNG icons on the fixed production host. Retain the existing logo proxy for other image hosts. The browser can also use the production API directly when CORS permits it. No server changes are applied by this repository.

Selectors use the latest configured regular split of the current year, including completed tournaments. Search and division/stream filters apply to both lists. Reload lists bypasses the five-minute request cache. Refresh results updates scores and game options while preserving other edits and team order. Select an individual game for a game-specific thumbnail headline and filename. Stage and series format remain editable. If the API is unavailable, the manual input, upload, preview and export controls remain available.
