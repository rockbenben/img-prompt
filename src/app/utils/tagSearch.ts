import type { TagItem } from "../components/types";
import type { ScanEntry } from "../hooks/useFullTagsData";

// 全局搜索按首次命中的 displayName 去重，再按精确、前缀、包含排序。
export function searchTags(entries: readonly ScanEntry[], q: string): TagItem[] {
  const scored: { tag: TagItem; rank: number; len: number; norm: string }[] = [];
  const seen = new Set<string>();

  for (const { tag, dn, ln } of entries) {
    if (seen.has(tag.displayName)) continue;
    let rank = -1;
    let matchedNorm = dn;
    if (ln === q || dn === q) {
      rank = 0;
      matchedNorm = ln === q ? ln : dn;
    } else if (ln.startsWith(q)) {
      rank = 1;
      matchedNorm = ln;
    } else if (dn.startsWith(q)) {
      rank = 2;
      matchedNorm = dn;
    } else if (ln.includes(q)) {
      rank = 3;
      matchedNorm = ln;
    } else if (dn.includes(q)) {
      rank = 4;
      matchedNorm = dn;
    }
    if (rank < 0) continue;
    seen.add(tag.displayName);
    scored.push({ tag, rank, len: matchedNorm.length, norm: matchedNorm });
  }

  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.len !== b.len) return a.len - b.len;
    return a.norm.localeCompare(b.norm);
  });

  return scored.slice(0, 120).map((s) => s.tag);
}

// 推荐的精确匹配取同字段最后一条，优先英文名。其余候选先排母语，再补英文。
export function suggestTags(entries: readonly ScanEntry[], q: string) {
  const computeMatches = (key: "dn" | "ln") => {
    let exact: TagItem | null = null;
    const matches: { tag: TagItem; norm: string }[] = [];
    for (const entry of entries) {
      const norm = entry[key];
      if (norm === q) {
        exact = entry.tag;
      } else if (norm.includes(q)) {
        matches.push({ tag: entry.tag, norm });
      }
    }
    return { exact, matches };
  };

  // 双字段都搜再合并：langName（母语，主路径）命中排前，displayName 命中补后。
  // 旧的两段式「displayName 有结果就跳过 langName」会让中文查询撞到
  // 成品范例 displayName 里的噪音命中后，把真正的母语词条整组跳过。
  const dn = computeMatches("dn");
  const ln = computeMatches("ln");
  const exact = dn.exact ?? ln.exact;
  const seen = new Set<string>();
  const merged: TagItem[] = [];
  // 两个字段都要查精确匹配。母语推荐已满时，跳过英文候选的排序。
  for (const matches of [ln.matches, dn.matches]) {
    matches.sort((a, b) => {
      const aS = a.norm.startsWith(q);
      const bS = b.norm.startsWith(q);
      if (aS !== bS) return aS ? -1 : 1;
      // 短词条相关性更高；几百字的成品范例模板自然沉底
      if (a.norm.length !== b.norm.length) return a.norm.length - b.norm.length;
      return a.norm.localeCompare(b.norm);
    });
    for (const { tag } of matches) {
      if (tag === exact || seen.has(tag.displayName)) continue;
      seen.add(tag.displayName);
      merged.push(tag);
      if (merged.length === 10) return { tags: merged, exact };
    }
  }
  return { tags: merged, exact };
}
