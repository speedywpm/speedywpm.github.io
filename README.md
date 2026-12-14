# speedywpm.github.io

Website for my browser extensions: <https://speedywpm.github.io>

Plain static HTML, built by one Node script with no dependencies. GitHub Pages
serves the `docs/` folder.

## Add a new extension

1. Copy `extensions/_template/` to `extensions/<slug>/` (the slug becomes the URL,
   e.g. `/my-extension/`).
2. Edit `extension.json`: name, tagline, summary, accent colour, features,
   screenshots, shortcuts, FAQ, store link. Remove `"draft": true` when it is ready.
3. Write `privacy.md` (shown at `/<slug>/privacy/`; use that URL as the store's
   privacy policy link).
4. Put images in `assets/`: `logo.png` (256×256), screenshots (1280×800, WebP is
   smallest), `social.png` (1200×630 link preview) and, with a YouTube video,
   `video-poster.jpg`.
5. Build and publish:

   ```
   node build.mjs
   git add -A && git commit -m "Add <name>" && git push
   ```

The home page, support page, footer and sitemap pick the new extension up
automatically. Site-wide text and the support email are in `site.json`; the look
is in `theme/style.css`.

## Notes

* The YouTube video only loads after a visitor clicks play, from
  youtube-nocookie.com, so the site itself sets no cookies and loads nothing
  from other domains.
* When an extension goes live, put its store link in `store.url` and rebuild:
  the "Coming soon" button becomes a real "Get it" button.
