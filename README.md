# TRBC hymnal

The public hymnal for <https://hymnal.trbclamirada.org>: the public-domain songs of the Trinity Hymnal (Baptist Edition), as a static
[Astro](https://astro.build) site. `data/` has the hymns and their notation, `site/` the pages.

**`data/` and `site/` are written by `public_export.py` in the hymnal workshop project, which is private. Don't edit them here:** the next
export overwrites them. To add or remove a song, fill in `decision` in the workshop's `books/trinity-baptist/publish.tsv` and export again.

```bash
cd site
npm ci
npm run dev       # or: npm run build && npm run preview
npm run deploy    # build and publish to Cloudflare (the church's account)
```

To publish on every push instead: Cloudflare → Workers & Pages → trbc-hymnal → Settings → Build → Connect this repository, with root
directory `site`, build command `npm run build` and deploy command `npx wrangler deploy`. (Deploy once by hand first, so the Worker exists.)
