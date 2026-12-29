import assert from "node:assert/strict";
import test from "node:test";
import {
  getCatalogSections,
  ResoluteCatalogModel,
} from "../../dist/server/resolute/db/models.js";

test("catalog table presentation can be configured per section", () => {
  const sections = getCatalogSections();
  const feats = sections.find((section) => section.key === "feats");
  const species = sections.find((section) => section.key === "species");

  assert.equal(feats.table.mode, "expand");
  assert.equal(feats.table.nameLabel, "Feat");
  assert.deepEqual(feats.table.columns, [
    { key: "attributes", label: "Attributes" },
    { key: "prerequisite", label: "Prerequisite" },
  ]);
  assert.deepEqual(feats.table.expandFields, []);
  assert.deepEqual(feats.table.expandContent, ["text"]);
  assert.equal(species.table.mode, "entry");
});

test("catalog queries use fixed mappings and shape records for templates", async () => {
  const calls = [];
  const database = {
    async query(text, values) {
      calls.push({ text, values });
      return {
        rows: [{
          id: "1",
          name: "Human",
          data: {
            id: 1,
            value: "Human",
            size: "Medium",
            traits: "Adaptable.",
            source: 2,
          },
          summary: "Versatile",
          image_url: null,
          category_name: null,
        }],
      };
    },
  };
  const [record] = await new ResoluteCatalogModel(database).list("species");

  assert.match(calls[0].text, /FROM c_character_species AS t/);
  assert.equal(calls[0].values, undefined);
  assert.equal(record.name, "Human");
  assert.equal(record.url, "/species/human/");
  assert.equal(record.summary, "Versatile");
  assert.deepEqual(record.fields, { size: "Medium" });
  assert.deepEqual(record.content, [{ key: "traits", label: "Traits", markdown: "Adaptable." }]);
});

test("catalog type filters are parameterized", async () => {
  let call;
  const database = {
    async query(text, values) {
      call = { text, values };
      return { rows: [] };
    },
  };

  await new ResoluteCatalogModel(database).list("fighting_styles");

  assert.match(call.text, /ANY\(\$1::text\[\]\)/);
  assert.deepEqual(call.values, [["fighting_style", "fighting_styles"]]);
});

test("duplicate entry names produce unique URLs", async () => {
  const database = {
    async query() {
      return {
        rows: [
          { id: "1", name: "Human", data: { id: 1, value: "Human" }, summary: null, image_url: null, category_name: null },
          { id: "2", name: "Human", data: { id: 2, value: "Human" }, summary: null, image_url: null, category_name: null },
          { id: "3", name: "Human--1", data: { id: 3, value: "Human--1" }, summary: null, image_url: null, category_name: null },
        ],
      };
    },
  };

  const records = await new ResoluteCatalogModel(database).list("species");

  assert.equal(new Set(records.map((record) => record.slug)).size, records.length);
});

test("unknown sections fail before querying", async () => {
  let queried = false;
  const model = new ResoluteCatalogModel({
    async query() {
      queried = true;
      return { rows: [] };
    },
  });

  await assert.rejects(model.list("not-a-section"), /Unknown Resolute catalog section/);
  assert.equal(queried, false);
});
