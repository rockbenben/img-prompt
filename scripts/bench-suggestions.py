"""在 yarn build 后运行。只访问本地 out，测量输入事件到推荐按钮插入 DOM 的时间。"""
from pathlib import Path
from statistics import median
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

OUT = Path("out").resolve()
CHUNKS = len(list((OUT / "data/prompt-chunks/zh").glob("*.json")))
QUERIES = ["hair", "a", "light", "red", "blue", "black"] * 6


def serve(route):
    url = urlparse(route.request.url)
    path = (OUT / ("zh.html" if url.path == "/zh" else url.path.lstrip("/"))).resolve()
    if url.hostname == "localhost" and path.is_relative_to(OUT) and path.is_file():
        route.fulfill(path=path)
    else:
        route.abort()


MEASURE = """
(input, query) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => {
    observer.disconnect()
    reject(Error("推荐超时 " + query))
  }, 2000)
  const observer = new MutationObserver(() => {
    if (document.querySelectorAll(".pp-sug").length < 10) return
    observer.disconnect()
    clearTimeout(timer)
    resolve(performance.now() - start)
  })
  observer.observe(document.body, {childList: true, subtree: true})
  const start = performance.now()
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(input, query)
  input.dispatchEvent(new Event("input", {bubbles: true}))
})
"""


def measure(browser, rate):
    page = browser.new_page()
    page.route("**/*", serve)
    page.goto("http://localhost/zh")
    prompt = page.locator("textarea").first
    page.wait_for_timeout(900)
    prompt.focus()
    page.wait_for_function("""n => performance.getEntriesByType("resource")
        .filter(r => r.name.includes("/data/prompt-chunks/zh/") && r.decodedBodySize > 0).length >= n""",
        arg=CHUNKS, timeout=10000)
    page.wait_for_timeout(200)
    page.context.new_cdp_session(page).send("Emulation.setCPUThrottlingRate", {"rate": rate})
    times = []
    for query in QUERIES:
        prompt.fill("")
        page.locator(".pp-sug").first.wait_for(state="detached")
        page.wait_for_timeout(60)
        times.append(round(prompt.evaluate(MEASURE, query), 2))
    page.close()
    print("CPU", rate, "samples (ms)", times)
    print("median/p95 (ms)", median(times), sorted(times)[int(len(times) * 0.95)])


if __name__ == "__main__":
    if not CHUNKS:
        raise SystemExit("请先运行 yarn build")
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        print(chrome.version)
        for slowdown in (1, 4):
            measure(chrome, slowdown)
        chrome.close()
