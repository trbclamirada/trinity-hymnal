# TRBC hymnal

The public hymnal for <https://hymnal.trbclamirada.org>: the public-domain songs of the Trinity Hymnal (Baptist Edition), as a static
[Astro](https://astro.build) site. `data/` has the hymns and their notation, `site/` the pages.

**`data/` is written by `public_export.py` in the hymnal workshop project, which is private. Don't edit it here:** the next export
overwrites it. To add or remove a song, fill in `decision` in the workshop's `books/trinity-baptist/publish.tsv` and export again. Songs
left out are only named (`data/trinity-baptist/left-out.json`). `site/` is worked on here; the export doesn't touch it.

```bash
cd site
npm ci
npm run dev       # or: npm run build && npm run preview
npm run deploy    # build and publish to Cloudflare (the church's account)
```

`npm run dev:private`, `build:private` and `preview:private` (port 4330) show `private/data/` instead of `data/`: every hymn, with the page
scans, for checking on one computer. The workshop's `private_export.py` writes it. All of `private/` is ignored by git, its build goes to
`private/dist` rather than the `dist` that is deployed (`--ignore-lock` lets them run beside the public ones), and a pre-push hook which that script installs refuses a push with any of it.

To try the private copy on a phone: `npm run build:private && npm run preview:private`, then open one of the network addresses it prints
(local network or Tailscale) on the phone. Anyone on those networks can open it while it runs. The download for offline use needs https,
so it is not offered there.

To publish on every push instead: Cloudflare → Workers & Pages → trbc-hymnal → Settings → Build → Connect this repository, with root
directory `site`, build command `npm run build` and deploy command `npx wrangler deploy`. (Deploy once by hand first, so the Worker exists.)
