interface Queryable {
  query<Row extends Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: Row[] }>;
}

interface CatalogDefinition {
  label: string;
  from: string;
  name: string;
  summary?: string;
  image?: string;
  content: string[];
  join?: string;
  category?: string;
  categoryNames?: string[];
  table?: {
    mode: "entry" | "expand";
    nameLabel?: string;
    summaryLabel?: string;
    columns?: { key: string; label: string }[];
    expandFields?: string[];
    expandContent?: string[];
  };
}

interface CatalogQueryRow extends Record<string, unknown> {
  id: string;
  name: string;
  data: Record<string, unknown>;
  summary: string | null;
  image_url: string | null;
  category_name: string | null;
}

export interface CatalogMetadata {
  key: string;
  label: string;
  value: string;
}

export interface CatalogContent {
  key: string;
  label: string;
  markdown: string;
}

export interface CatalogRecord {
  id: string;
  name: string;
  slug: string;
  url: string;
  summary: string;
  imageUrl: string;
  fields: Record<string, string>;
  metadata: CatalogMetadata[];
  content: CatalogContent[];
}

const categoryFilter = `
  regexp_replace(lower(category.value), '[^a-z0-9]+', '_', 'g') = ANY($1::text[])
`;

const definitions: Record<string, CatalogDefinition> = {
  species: {
    label: "Species",
    from: "c_character_species AS t",
    name: "t.value",
    summary: "t.distinctions",
    image: "t.image_url",
    content: ["flavortext", "traits"],
  },
  classes: {
    label: "Classes",
    from: "c_character_class AS t",
    name: "t.value",
    summary: "t.summary",
    image: "t.image_url",
    content: ["flavortext", "features", "level_changes", "starting_equipment"],
  },
  archetypes: {
    label: "Archetypes",
    from: "c_character_archetype AS t",
    name: "t.value",
    image: "t.image_url",
    content: ["flavortext", "level_table"],
  },
  backgrounds: {
    label: "Backgrounds",
    from: "c_backgrounds AS t",
    name: "t.name",
    content: [
      "flavortext",
      "flavor_description",
      "suggested_characteristics",
      "feature_text",
      "feats",
      "personality",
      "ideal",
      "flaw",
      "bond",
    ],
  },
  feats: {
    label: "Feats",
    from: "feats AS t",
    name: "t.name",
    content: ["text"],
    table: {
      mode: "expand",
      nameLabel: "Feat",
      columns: [
        { key: "attributes", label: "Attributes" },
        { key: "prerequisite", label: "Prerequisite" },
      ],
      expandFields: [],
      expandContent: ["text"],
    },
  },
  maneuvers: {
    label: "Maneuvers",
    from: "maneuvers AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_maneuver_type AS category ON category.id = t.type",
    category: "category.value",
    content: ["description"],
  },
  fighting_styles: {
    label: "Fighting Styles",
    from: "customizations AS t",
    name: "t.name",
    join: "JOIN c_customization_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["fighting_style", "fighting_styles"],
    content: ["text"],
  },
  fighting_masteries: {
    label: "Fighting Masteries",
    from: "customizations AS t",
    name: "t.name",
    join: "JOIN c_customization_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["fighting_mastery", "fighting_masteries"],
    content: ["text"],
  },
  lightsaber_forms: {
    label: "Lightsaber Forms",
    from: "customizations AS t",
    name: "t.name",
    join: "JOIN c_customization_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["lightsaber_form", "lightsaber_forms"],
    content: ["text"],
  },
  weapon_focus: {
    label: "Weapon Focus",
    from: "customizations AS t",
    name: "t.name",
    join: "JOIN c_customization_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["weapon_focus"],
    content: ["text"],
  },
  weapon_supremacies: {
    label: "Weapon Supremacies",
    from: "customizations AS t",
    name: "t.name",
    join: "JOIN c_customization_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["weapon_supremacy", "weapon_supremacies"],
    content: ["text"],
  },
  class_improvements: {
    label: "Class Improvements",
    from: "improvements AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_improvement_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["class_improvement", "class_improvements"],
    content: ["text"],
  },
  multiclass_improvements: {
    label: "Multiclass Improvements",
    from: "improvements AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_improvement_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["multiclass_improvement", "multiclass_improvements"],
    content: ["text"],
  },
  splashclass_improvements: {
    label: "Splashclass Improvements",
    from: "improvements AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_improvement_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["splashclass_improvement", "splashclass_improvements"],
    content: ["text"],
  },
  weapons: {
    label: "Weapons",
    from: "equipment AS t",
    name: "t.name",
    summary: "t.description",
    join: "JOIN c_equipment_category AS category ON category.id = t.category",
    category: "category.value",
    categoryNames: ["weapon", "weapons"],
    content: ["description"],
  },
  armor: {
    label: "Armor",
    from: "equipment AS t",
    name: "t.name",
    summary: "t.description",
    join: "JOIN c_equipment_category AS category ON category.id = t.category",
    category: "category.value",
    categoryNames: ["armor", "armour"],
    content: ["description"],
  },
  adventuring: {
    label: "Adventuring Gear",
    from: "equipment AS t",
    name: "t.name",
    summary: "t.description",
    join: "JOIN c_equipment_category AS category ON category.id = t.category",
    category: "category.value",
    categoryNames: ["adventuring", "adventuring_gear"],
    content: ["description"],
  },
  consumables: {
    label: "Consumables",
    from: "equipment AS t",
    name: "t.name",
    summary: "t.description",
    join: "JOIN c_equipment_category AS category ON category.id = t.category",
    category: "category.value",
    categoryNames: ["consumable", "consumables"],
    content: ["description"],
  },
  item_modifications: {
    label: "Item Modifications",
    from: "enhanced_items AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_enhanced_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["item_modification", "item_modifications"],
    content: ["text"],
  },
  droid_customizations: {
    label: "Droid Customizations",
    from: "enhanced_items AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_enhanced_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["droid_customization", "droid_customizations"],
    content: ["text"],
  },
  cybernetic_augmentation: {
    label: "Cybernetic Augmentations",
    from: "enhanced_items AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_enhanced_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["cybernetic_augmentation", "cybernetic_augmentations"],
    content: ["text"],
  },
  enhanced_items: {
    label: "Enhanced Items",
    from: "enhanced_items AS t",
    name: "t.name",
    summary: "t.prerequisite",
    content: ["text"],
  },
  tech_powers: {
    label: "Tech Powers",
    from: "powers AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_power_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["tech", "tech_power", "tech_powers"],
    content: ["description"],
  },
  force_powers: {
    label: "Force Powers",
    from: "powers AS t",
    name: "t.name",
    summary: "t.prerequisite",
    join: "JOIN c_power_type AS category ON category.id = t.type",
    category: "category.value",
    categoryNames: ["force", "force_power", "force_powers"],
    content: ["description"],
  },
};

const omittedMetadata = new Set([
  "id",
  "name",
  "value",
  "image_url",
  "source",
  "type",
  "category",
  "sub_category",
  "subtype",
  "rarity",
  "alignment",
  "caster_type",
  "parent",
]);

function formatValue(value: unknown): string {
  if (value == null) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map(formatValue).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

function formatLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function makeSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getCatalogSections() {
  return Object.entries(definitions).map(([key, definition]) => ({
    key,
    label: definition.label,
    table: definition.table ?? { mode: "entry" },
  }));
}

export class ResoluteCatalogModel {
  constructor(private readonly database: Queryable) {}

  async list(section: string): Promise<CatalogRecord[]> {
    const definition = definitions[section];
    if (!definition) {
      throw new Error(`Unknown Resolute catalog section: ${section}`);
    }

    const query = `
      SELECT
        t.id::text AS id,
        COALESCE(${definition.name}::text, '') AS name,
        to_jsonb(t) AS data,
        ${definition.summary ? `NULLIF(${definition.summary}::text, '')` : "NULL::text"} AS summary,
        ${definition.image ? `NULLIF(${definition.image}::text, '')` : "NULL::text"} AS image_url,
        ${definition.category ?? "NULL::text"} AS category_name
      FROM ${definition.from}
      ${definition.join ?? ""}
      ${definition.categoryNames ? `WHERE ${categoryFilter}` : ""}
      ORDER BY lower(COALESCE(${definition.name}::text, '')), t.id::text
    `;
    const values = definition.categoryNames ? [definition.categoryNames] : undefined;
    const result = await this.database.query<CatalogQueryRow>(query, values);
    const entries = result.rows.map((row) => this.toRecord(row, definition, section));
    const baseSlugCounts = new Map<string, number>();
    for (const entry of entries) {
      baseSlugCounts.set(entry.slug, (baseSlugCounts.get(entry.slug) ?? 0) + 1);
    }

    const slugs = entries.map((entry) => (
      baseSlugCounts.get(entry.slug) === 1 ? entry.slug : `${entry.slug}--${entry.id}`
    ));
    let collisions = true;
    while (collisions) {
      const slugCounts = new Map<string, number>();
      for (const slug of slugs) {
        slugCounts.set(slug, (slugCounts.get(slug) ?? 0) + 1);
      }
      collisions = false;
      for (let index = 0; index < entries.length; index += 1) {
        if ((slugCounts.get(slugs[index]) ?? 0) > 1) {
          slugs[index] = `${slugs[index]}--${entries[index].id}`;
          collisions = true;
        }
      }
    }

    return entries.map((entry, index) => ({
      ...entry,
      slug: slugs[index],
      url: `/${section}/${encodeURIComponent(slugs[index])}/`,
    }));
  }

  async find(section: string, slug: string): Promise<CatalogRecord | null> {
    const records = await this.list(section);
    return records.find((record) => record.slug === slug) ?? null;
  }

  private toRecord(
    row: CatalogQueryRow,
    definition: CatalogDefinition,
    section: string
  ): CatalogRecord {
    const data = row.data;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error(`Invalid row data returned for Resolute catalog "${section}".`);
    }

    const contentKeys = new Set(definition.content);
    const fields: Record<string, string> = {};
    const metadata: CatalogMetadata[] = [];

    for (const [key, value] of Object.entries(data)) {
      if (omittedMetadata.has(key) || contentKeys.has(key)) {
        continue;
      }
      const displayValue = formatValue(value).trim();
      if (!displayValue) {
        continue;
      }
      fields[key] = displayValue;
      metadata.push({ key, label: formatLabel(key), value: displayValue });
    }

    if (row.category_name) {
      const value = row.category_name.trim();
      if (value) {
        fields.category_name = value;
        metadata.push({ key: "category_name", label: "Category", value });
      }
    }

    const content = definition.content
      .map((key) => ({
        key,
        label: formatLabel(key),
        markdown: typeof data[key] === "string" ? data[key].trim() : "",
      }))
      .filter((item) => item.markdown.length > 0);
    const name = row.name.trim();
    const baseSlug = makeSlug(name) || `entry-${row.id}`;

    return {
      id: row.id,
      name,
      slug: baseSlug,
      url: "",
      summary: row.summary?.trim() ?? "",
      imageUrl: row.image_url?.trim() ?? "",
      fields,
      metadata,
      content,
    };
  }
}
