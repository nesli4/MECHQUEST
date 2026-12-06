"""Full browser playthrough of the static web version (headless Chromium).
Usage: python tests/e2e_web.py <path-to-mq-gradio-source> [url]   (default url: file:// index.html)"""
import os, re, sys
from playwright.sync_api import sync_playwright

SRC = sys.argv[1]
sys.path.insert(0, SRC)
from mechquest import engine as E  # noqa: E402
from mechquest.text import t  # noqa: E402
from tests.solutions import correct_answer, wrong_answer  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = sys.argv[2] if len(sys.argv) > 2 else "file://" + os.path.join(ROOT, "index.html")
SHOTS = os.path.join(ROOT, "tests", "screenshots"); os.makedirs(SHOTS, exist_ok=True)
log, errors = [], []
KEYISH = re.compile(r"\b(?:m\d{1,2}\.(?:s\d|ex|c\d)|ui|fb|ev|ach|item|end|log)\.[a-z_0-9.]+\b")

def ok(name, cond, detail=""):
    log.append(f"{'PASS' if cond else 'FAIL'}  {name}{('  — ' + str(detail)) if detail else ''}"); return cond

def vis(pg, sel): l = pg.locator(sel); return l.count() > 0 and l.first.is_visible()

def answer(pg, node, value, L):
    k = node["kind"]
    if k in ("choice", "tool"): pg.locator(f'input[name="choice"][value="{value}"]').check()
    elif k == "numeric": pg.fill("#number", str(value).replace(".", ",") if L != "en" else str(value))
    else:
        for i, v in enumerate(value): pg.select_option(f"#dd{i}", v)
    pg.click("#btn-submit")

def play(pg, plan):
    s = E.act(E.act(E.new_state("tr"), {"type": "new_game"}), {"type": "begin"})
    pg.click("#btn-begin")
    done_wrong, steps = set(), 0
    while not s["finished"]:
        steps += 1
        if steps > 800: return ok("loop guard", False)
        if s["screen"] == "chapter":
            ok(f"chapter card {s['chapter_done']}", vis(pg, "#screen-chapter"))
            pg.screenshot(path=f"{SHOTS}/chapter_{s['chapter_done']}.png")
            pg.click("#btn-next-chapter"); s = E.act(s, {"type": "next_chapter"}); continue
        if s["mission"] in plan and s.get("_l") != s["mission"]:
            pg.click(f'.lang-btn[data-lang="{plan[s["mission"]]}"]'); s = E.act(s, {"type": "set_lang", "lang": plan[s["mission"]]}); s["_l"] = s["mission"]
        L, m, node = s["lang"], E.mission_def(s), E.node_def(s)
        if not ok(f"HUD {m['id']}", pg.inner_text("#mission-title") == t(m["id"] + ".title", L)): return s
        if node["type"] == "story":
            pg.click("#btn-continue-story"); s = E.act(s, {"type": "continue"})
        elif node["type"] == "explore":
            ok(f"{node['key']} proceed locked", pg.locator("#btn-proceed").is_disabled())
            for h in node["hotspots"]:
                pg.click(f'[data-hotspot="{h["id"]}"]'); s = E.act(s, {"type": "investigate", "hotspot": h["id"]})
                ok(f"{node['key']}.{h['id']} text", t(f"{node['key']}.r.{h['id']}", L)[:30] in pg.inner_text("#feedback"))
            ok(f"{node['key']} proceed unlocked", not pg.locator("#btn-proceed").is_disabled())
            pg.click("#btn-proceed"); s = E.act(s, {"type": "proceed"})
        else:
            cid = node["id"]
            if m["id"] not in done_wrong:
                wa = wrong_answer(node, s); answer(pg, node, wa, L); s = E.act(s, {"type": "submit", "answer": wa})
                fb = pg.inner_text("#feedback")
                ok(f"{cid} wrong: consequence+principle+hint", t("fb.wrong", L) in fb and t(cid + ".principle", L)[:25] in fb and t(cid + ".hint", L)[:20] in fb)
                pg.screenshot(path=f"{SHOTS}/wrong_{node['kind']}_{L}.png", full_page=True)
                done_wrong.add(m["id"])
            ca = correct_answer(node); answer(pg, node, ca, L); s = E.act(s, {"type": "submit", "answer": ca})
            if not ok(f"{cid} correct accepted", t("fb.ok", L) in pg.inner_text("#feedback")):
                pg.screenshot(path=f"{SHOTS}/FAIL_{cid}.png", full_page=True); return s
            raw = sorted(set(KEYISH.findall(pg.inner_text("main"))))
            ok(f"{cid} no raw keys", raw == [], raw)
            ok(f"{cid} integrity matches reference engine", pg.inner_text(".hud .stat .val") == f"{s['integrity']}%")
            pg.click("#btn-continue-story"); s = E.act(s, {"type": "continue"})
    return s

with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(viewport={"width": 1366, "height": 900}); pg = ctx.new_page()
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: errors.append(str(e)))
    reqs = []; pg.on("request", lambda r: reqs.append(r.url))
    pg.goto(URL); pg.wait_for_timeout(500)
    ok("menu on load, Turkish default", vis(pg, "#screen-menu") and pg.get_attribute("html", "lang") == "tr")
    ok("continue disabled without save", pg.locator("#btn-continue").is_disabled())
    for c in ("en", "de", "tr"):
        pg.click(f'.lang-btn[data-lang="{c}"]'); ok(f"menu in {c}", t("ui.new_game", c) in pg.inner_text("#btn-new")); pg.screenshot(path=f"{SHOTS}/menu_{c}.png")
    pg.click("#btn-new"); ok("prologue", vis(pg, "#screen-prologue")); pg.screenshot(path=f"{SHOTS}/prologue.png", full_page=True)
    final = play(pg, {0: "tr", 4: "en", 8: "de"})
    ok("ending reached", vis(pg, "#screen-ending")); pg.screenshot(path=f"{SHOTS}/ending.png", full_page=True)
    ok("archive ending text", t("end.archive", "de")[:30] in pg.inner_text("#screen-ending"))
    pg.click("#btn-again"); ok("play again → prologue", vis(pg, "#screen-prologue"))
    pg.click("#btn-begin")
    for _ in range(3): pg.click("#btn-continue-story")
    pg.click("#btn-log"); ok("log opens", vis(pg, "#screen-log")); pg.screenshot(path=f"{SHOTS}/log.png", full_page=True)
    pg.click("#btn-close-log"); ok("log closes", vis(pg, "#screen-game"))
    pg.click("#btn-menu"); ok("resume offered", vis(pg, "#btn-resume")); pg.click("#btn-resume"); ok("resume to explore", vis(pg, "#hotspots"))
    pg.reload(); pg.wait_for_timeout(400)
    ok("after reload: continue enabled", not pg.locator("#btn-continue").is_disabled())
    pg.click("#btn-continue"); ok("continue restores explore step", vis(pg, "#hotspots"))
    pg.click("#btn-menu"); pg.click("#btn-new"); ok("confirm before overwrite", vis(pg, ".confirm")); pg.click("#btn-new"); ok("confirmed", vis(pg, "#screen-prologue"))
    ctx2 = br.new_context(); pg2 = ctx2.new_page(); pg2.goto(URL); pg2.wait_for_timeout(400)
    ok("second player independent (no save)", pg2.locator("#btn-continue").is_disabled()); ctx2.close()
    pg.click("#btn-begin")
    for name, vp in (("tablet", {"width": 820, "height": 1180}), ("mobile", {"width": 390, "height": 844})):
        pg.set_viewport_size(vp); pg.wait_for_timeout(200)
        sw, iw = pg.evaluate("document.documentElement.scrollWidth"), pg.evaluate("innerWidth")
        ok(f"no horizontal overflow ({name})", sw <= iw + 1, f"{sw}/{iw}"); pg.screenshot(path=f"{SHOTS}/game_{name}.png", full_page=True)
    base = URL.rsplit("/", 1)[0]
    ok("no external network requests", all(u.startswith(base) or u.startswith("data:") for u in reqs), [u for u in reqs if not u.startswith(base)][:3])
    ok("no console errors", errors == [], errors[:3])
    br.close()
print("\n".join(log)); f = sum(1 for l in log if l.startswith("FAIL")); print(f"\n{len(log)-f} passed, {f} failed"); sys.exit(1 if f else 0)
