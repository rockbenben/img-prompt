// 独立按旧版规则穷举排序，比较原始标签对象（包括同名的不同来源）和顺序。
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { normalizeString } from "../src/app/utils/normalizeString.ts";
import { searchTags, suggestTags } from "../src/app/utils/tagSearch.ts";

function reference(entries, query) {
  const fields = ["dn", "ln"];
  const exact = fields.map(key => entries.findLast(row => row[key] === query)?.tag).find(Boolean) ?? null;
  const suggestions = [];
  const results = new Map();
  for (const { tag, dn, ln } of entries) {
    for (const [offset, name] of [ln, dn].entries()) {
      if (tag !== exact && name !== query && name.includes(query)) {
        suggestions.push({ tag, name, rank: offset * 2 + Number(!name.startsWith(query)) });
      }
    }
    if (results.has(tag.displayName)) continue;
    const rank = [ln === query || dn === query, ln.startsWith(query), dn.startsWith(query),
      ln.includes(query), dn.includes(query)].indexOf(true);
    if (rank >= 0) results.set(tag.displayName, { tag, rank, name: rank === 0 ? query : rank % 2 ? ln : dn });
  }
  const compare = (a, b) => a.rank - b.rank || a.name.length - b.name.length || a.name.localeCompare(b.name);
  const unique = new Map();
  for (const { tag } of suggestions.sort(compare)) {
    if (!unique.has(tag.displayName)) unique.set(tag.displayName, tag);
  }
  return {
    exact,
    tags: [...unique.values()].slice(0, 10),
    search: [...results.values()].sort(compare).slice(0, 120).map(row => row.tag),
  };
}

let count = 0;
function check(label, tags, queries) {
  const entries = tags.map(tag => ({ tag, dn: normalizeString(tag.displayName), ln: normalizeString(tag.langName) }));
  for (const q of new Set(queries.map(normalizeString).filter(Boolean))) {
    const expected = reference(entries, q);
    const actual = suggestTags(entries, q);
    const context = JSON.stringify([label, q]);
    assert.equal(actual.exact, expected.exact, context);
    for (const [got, want] of [[actual.tags, expected.tags], [searchTags(entries, q), expected.search]]) {
      assert.equal(got.length, want.length, context);
      want.forEach((tag, i) => assert.equal(got[i], tag, context));
    }
    count++;
  }
}

const dir = new URL("../src/app/data/prompt/", import.meta.url);
const files = readdirSync(dir).filter(name => /^prompt-.*\.json$/.test(name));
assert.equal(files.length, 18);
for (const file of files) {
  const tags = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
  const queries = ["a", "hair", "女性", "light", "微笑", "zzqx", "red", "hair_style", "blue-eye", "👩"];
  for (let i = 0; i < tags.length; i += 97) {
    const { langName, displayName } = tags[i];
    queries.push(langName, displayName.slice(0, 3), langName.slice(1, 3));
  }
  check(file, tags, queries);
}

const local = [
  ["smile", "微笑"], ["seductive_smile", "迷人的微笑"], ["SMILE", "笑"],
  ["smile", "自定义微笑"], ["other", "smile"], ["red,blue", "双色"], ["微笑", "笑脸"],
].map(([displayName, langName], i) => ({ displayName, langName, localLibraryId: i >= 3 ? "custom" : undefined }));
for (const size of [0, 2, local.length]) {
  check("local-" + size, local.slice(0, size), ["smile", "微笑", "自定义", "笑", "red,blue", "Seductive - smile", "i"]);
}
console.log(`${files.length} locales, ${count} queries, search and suggestions matched`);
