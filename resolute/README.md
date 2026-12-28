# Resolute site content

The Resolute subdomain is generated from the Markdown files in `content/` and the Nunjucks layouts in `templates/`. No database is used.

- Add or edit a `.md` file in `content/` to publish a page. Its first Markdown `# heading` is used as the page title.
- `content/index.md` becomes `/`; another file such as `content/house_rules.md` becomes `/house_rules/`.
- Catalog records live in `catalogs/<section>/<slug>.md`; for example, `catalogs/species/twilek.md` appears in the `/species/` DataTable and links to `/species/twilek/`.
- Each catalog record starts with YAML frontmatter containing at least `name`; `summary` and any other scalar fields become searchable/sortable table columns. The Markdown body is rendered on the detail page.
- Set `image` in the entry frontmatter to an external HTTPS URL or a relative path under `assets/`, such as `image: https://images.example.net/species/twilek.webp` or `image: species/twilek.webp`. External images load directly in visitors' browsers; local assets are copied into the subdomain output. Either way, the image appears as a list thumbnail and on the detail page.
- Edit `templates/layout.html` to change the shared layout and navigation, and `templates/page.html` to change page layout.
- Run `npm run build` to generate the static output. `npm run watch:site` rebuilds when content or templates change.
- For local Resolute preview, run `npm run build` followed by `npm run debug:resolute`.
- Resolute-specific build logic is isolated in `build.mjs`; the main build and watcher invoke it separately from the corvux.me build.

The original app's database records are not included in this repository. The species catalog has been seeded from the SW5E species API; other reference catalogs still need entries added as Markdown files.

Example catalog entry:

```markdown
---
name: Example entry
summary: Short text shown in the catalog list.
size: Medium
image: https://images.example.net/species/example.webp
---

The full entry goes here. Markdown headings, lists, and tables are supported.
```

For deployment, attach `resolute.corvux.me` as an additional custom domain to the existing Heroku app and configure DNS with the Heroku-provided target. Set `RESOLUTE_HOST` to that hostname if it differs from the default. The main site remains on the same app.
