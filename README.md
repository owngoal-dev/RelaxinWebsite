# Relaxin Website

The official website for **Relaxin**, live at <https://relaxin.owngoal.dev>.

This repository is a standalone, open-source project. It contains a pure static
[Vite](https://vite.dev/) + [React](https://react.dev/) site with no server-side
runtime; the built output in `dist/` is deployed to Cloudflare and served as
static assets.

## How downloads work

The site does not bundle or mirror release packages. `public/release.json` is a
small manifest that points directly at the **public GitHub Releases** of this
repository, [`owngoal-dev/RelaxinWebsite`](https://github.com/owngoal-dev/RelaxinWebsite).
Each package URL, size, and SHA-256 digest comes from the GitHub Release API, and
the browser downloads and verifies the package straight from GitHub.

Regenerate the manifest with:

```sh
npm run generate-release
```

This fetches the latest stable release and writes `public/release.json` with no
chunking. To target a specific release tag:

```sh
node scripts/generate-release-manifest.mjs --tag v0.5.7
```

Release packages are produced and uploaded by the iOS/tvOS/visionOS CI in the
upstream Relaxin repository; this site only links to them.

## Deployment

Deployment is **manual**, triggered through the GitHub Actions **`Deploy Website`**
workflow (`.github/workflows/deploy.yml`) via `workflow_dispatch`. The workflow:

1. Regenerates `public/release.json` from this repository's GitHub Release
   (optionally for a specific `release_tag`).
2. Runs `npm test && npm run build`.
3. Verifies a strict allowlist of `dist/` output files.
4. Deploys to Cloudflare with `wrangler deploy` (see `wrangler.toml`), serving
   the custom domain `relaxin.owngoal.dev`.

`.github/workflows/ci.yml` runs the test suite and a production build on every
push to `main` and on pull requests. It uses no secrets.

## Local development

Requires Node.js 22.

```sh
npm ci        # install dependencies from the lockfile
npm test      # run the release-package test suite
npm run dev   # start the Vite dev server
npm run build # produce the static site in dist/
npm run preview # preview the built site locally
```

## Repository layout

- `src/` — React application, shader background, terminal UI, and release helpers.
- `public/` — static assets copied verbatim into `dist/` (icons, images,
  `_headers`, `release.json`).
- `changelog/` — one Markdown file per release, rendered on the Changelog screen.
- `scripts/generate-release-manifest.mjs` — builds `public/release.json`.
- `tests/` — Node test suite for release manifest handling.
- `wrangler.toml` — Cloudflare deployment configuration.

## License

Source code is released under the [MIT License](LICENSE).

Third-party components and visual assets carry their own terms; see
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for details, including the
Apache-2.0 attribution for the Paper Shaders-derived background.
