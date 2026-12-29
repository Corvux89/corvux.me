# Resolute database site

Resolute's public catalogs are rendered from PostgreSQL at request time. The TypeScript model layer in `db/models.ts` reads the legacy game-data tables and serves the existing catalog sections and entry URLs; Nunjucks templates remain in `templates/`.

## Running locally

- Set `DATABASE_URL` to a PostgreSQL connection string.
- Run `npm run db:migrate` to apply unapplied schema migrations.
- Run `npm run build` to build the main static site and compile the Resolute TypeScript models.
- Run `npm start` to serve the main site and database-backed Resolute site. Set `RESOLUTE_HOST=localhost` to preview Resolute locally.
- Run `npm run test:resolute` to type-check the models and run their focused tests.
- Run `npm run watch:resolute` to recompile the models as you edit them.

The schema migrations create tables but do not seed or import legacy records. Catalog pages will therefore be empty until the lookup and game-data tables have content. Database connection failures are reported as server errors rather than falling back to stale static pages.
