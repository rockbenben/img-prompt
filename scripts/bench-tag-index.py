"""从项目根目录运行 python scripts/bench-tag-index.py [zh en ar]。
依赖 Python 的 playwright、brotli 和本机 Chrome。静态索引只驻留本地 HTTP 服务内存。
"""
import gzip
import json
import statistics
import subprocess
import sys
import threading
from array import array
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import brotli
from playwright.sync_api import sync_playwright

# 同一批归一化名称保留在三组实验中，只测额外的候选索引。
# 键使用 65537 进制，零作空位。三个 UTF-16 码元仍在 JS 安全整数范围。
BUILD = """
([rows, width]) => {
  if (rows.length > 65536) throw Error("标签 ID 超出 Uint16")
  const lists = new Map()
  for (const [id, names] of rows.entries()) {
    for (const s of names) {
      for (let i = 0; i < s.length; i++) {
        let key = 0
        for (let j = i; j < s.length && j < i + width; j++) {
          key = key * 65537 + s.charCodeAt(j) + 1
          if (!lists.has(key)) lists.set(key, [])
          const list = lists.get(key)
          if (list.at(-1) !== id) list.push(id)
        }
      }
    }
  }
  const keys = [...lists.keys()].sort((a, b) => a - b)
  const offsets = [0], ids = []
  for (const key of keys) {
    ids.push(...lists.get(key))
    offsets.push(ids.length)
  }
  return [keys, offsets, ids]
}
"""

LOAD = """
async width => {
  const start = performance.now()
  const r = await fetch('/' + width, {cache: 'no-store'})
  if (!r.ok) throw Error(r.status)
  const buffer = await r.arrayBuffer()
  const n = new Uint32Array(buffer, 0, 1)[0]
  const keys = new Float64Array(buffer, 8, n)
  const offsets = new Uint32Array(buffer, 8 + 8*n, n+1)
  const ids = new Uint16Array(buffer, 12 + 12*n)
  if (ids.length !== offsets[n]) throw Error("索引长度错误")
  window.lookup = q => {
    let key = 0
    for (let i = 0; i < Math.min(q.length, width); i++)
      key = key * 65537 + q.charCodeAt(i) + 1
    let lo = 0, hi = n
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (keys[mid] < key) lo = mid + 1
      else hi = mid
    }
    return keys[lo] === key ? ids.subarray(offsets[lo], offsets[lo+1]) : []
  }
  return performance.now() - start
}
"""

VERIFY = """
() => {
  const queries = new Set(['a', 'hair', '光', 'zzqx'])
  for (let i = 0; i < rows.length; i += 37)
    for (const s of rows[i]) for (const q of [s.slice(0,2), s.slice(1,5)]) if (q) queries.add(q)
  const all = rows.map((_, id) => id)
  let hits = 0
  for (const q of queries) {
    const match = id => rows[id][0].includes(q) || rows[id][1].includes(q)
    const got = Array.from(lookup(q)).filter(match)
    const expected = all.filter(match)
    if (got.join() !== expected.join()) throw Error(q)
    hits += got.length
  }
  // 比较查找阶段，不包括排序、去重和 UI 更新。
  function measure(indexed) {
    let count = 0
    const start = performance.now()
    for (const q of queries) {
      const ids = indexed ? lookup(q) : all
      for (let i = 0; i < ids.length; i++) {
        const pair = rows[ids[i]]
        if (pair[0].includes(q) || pair[1].includes(q)) count++
      }
    }
    const us = (performance.now() - start) * 1000 / queries.size
    if (count !== hits) throw Error("计时期间匹配数不一致")
    return us
  }
  measure(false)
  measure(true)
  return [queries.size, hits, measure(false), measure(true)]
}
"""


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        data = self.server.payloads.get(self.path, b'')
        self.send_response(200)
        self.send_header("Content-Type", "application/octet-stream" if data else "text/html")
        if data:
            self.send_header("Content-Encoding", "br")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


def memory(cdp):
    cdp.send("HeapProfiler.collectGarbage")
    usage = cdp.send("Runtime.getHeapUsage")
    return usage["usedSize"] + usage["backingStorageSize"]


def bench(browser, server, locale):
    source = Path(f"src/app/data/prompt/prompt-{locale}.json")
    rows = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", """
      import { normalizeString } from './src/app/utils/normalizeString.ts'
      import { readFileSync } from 'node:fs'
      const tags = JSON.parse(readFileSync(process.argv[1]))
      console.log(JSON.stringify(tags.map(t => [normalizeString(t.displayName), normalizeString(t.langName)])))
    """, str(source)]))
    page = browser.new_page()
    server.payloads = {}
    for width in [2, 3]:
        keys, offsets, ids = page.evaluate(BUILD, [rows, width])
        data = b''.join(a.tobytes() for a in (
            array('I', [len(keys), 0]), array('d', keys), array('I', offsets), array('H', ids)))
        body = brotli.compress(data, quality=6)
        server.payloads[f"/{width}"] = body
        print(locale, width, "raw/gzip6/br6 bytes", len(data), len(gzip.compress(data, 6)), len(body))
    page.close()

    samples = {2: [], 3: []}
    for trial in range(7):
        for width in ([2, 3] if trial % 2 == 0 else [3, 2]):
            page = browser.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            page.evaluate("data => { window.rows = data }", rows)
            cdp = page.context.new_cdp_session(page)
            before = memory(cdp)
            ms = page.evaluate(LOAD, width)
            retained = memory(cdp) - before
            queries, hits, scan, indexed = page.evaluate(VERIFY)
            samples[width].append((ms, retained, scan, indexed))
            page.close()
    print(locale, "queries/hits per run", queries, hits)
    for width, results in samples.items():
        for unit, values in zip(["load_ms", "retained_bytes", "scan_us", "indexed_us"], zip(*results)):
            print(locale, width, unit, "median/min/max", round(statistics.median(values), 2),
                  round(min(values), 2), round(max(values), 2))


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as http, sync_playwright() as pw:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        chrome = pw.chromium.launch(channel="chrome")
        print(chrome.version)
        for lang in sys.argv[1:] or ["zh", "en", "ar"]:
            bench(chrome, http, lang)
        chrome.close()
        http.shutdown()
