# Markdown catalog records

Create one directory per catalog section using the route name, such as `species/` or `force_powers/`. Add one Markdown file per record; the filename becomes its URL slug.

Use YAML frontmatter for `name`, an optional `summary`, and any listing fields. Put the full detail text in the Markdown body. The section's DataTable is generated from these records during `npm run build`.

The initial 141 species records were seeded from the [SW5E species API](https://sw5eapi.azurewebsites.net/api/species). They are now ordinary editable Markdown files; builds do not contact the API. Species frontmatter contains only the name, one image URL when available, size, and content source. Other imported details are in a property table in each record's Markdown body; ability-increase arrays are omitted.
