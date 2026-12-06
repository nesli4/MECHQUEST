"""Generate random action sequences with the Python engine (reference) for the JS engine to replay."""
import json, os, random, sys
sys.path.insert(0, sys.argv[1])
from mechquest import engine as E, content as C
from tests.solutions import correct_answer, wrong_answer

def random_action(s, r):
    if s["screen"] == "prologue": return {"type": "begin"}
    if s["screen"] == "chapter": return {"type": "next_chapter"}
    if s["screen"] in ("log", "menu"): return {"type": r.choice(["toggle_log", "resume"])}
    n = E.node_def(s)
    roll = r.random()
    if roll < 0.03: return {"type": "set_lang", "lang": r.choice(["tr", "en", "de", "xx"])}
    if roll < 0.05: return {"type": r.choice(["toggle_log", "to_menu"])}
    if n["type"] == "story": return {"type": "continue"}
    if n["type"] == "explore":
        if r.random() < 0.7: return {"type": "investigate", "hotspot": r.choice(n["hotspots"])["id"]}
        return {"type": "proceed"}
    if n["id"] in s["solved"]: return {"type": "continue"}
    x = r.random()
    if x < 0.12: return {"type": "hint"}
    if x < 0.18:
        bad = {"numeric": r.choice(["abc", "", "4,59", " 12 "]), "choice": "zzz", "tool": "", "order": [None] * 5, "match": ["", "", ""]}[n["kind"]]
        return {"type": "submit", "answer": bad}
    if x < 0.45:
        return {"type": "submit", "answer": wrong_answer(n, s)}
    if n["kind"] == "numeric" and n["mistakes"] and x < 0.55:
        return {"type": "submit", "answer": str(n["mistakes"][0][0]).replace(".", ",")}
    return {"type": "submit", "answer": correct_answer(n)}

seqs = []
for seed in range(40):
    r = random.Random(seed)
    s = E.act(E.new_state(r.choice(["tr", "en", "de"])), {"type": "new_game"})
    if seed % 7 == 0: s["integrity"] = 20
    start = json.loads(json.dumps(s))
    steps = []
    for _ in range(900):
        if s["finished"]: break
        a = random_action(s, r)
        s = E.act(s, a)
        steps.append({"action": a, "state": json.loads(json.dumps(s))})
    seqs.append({"start": start, "steps": steps})
json.dump(seqs, open(os.path.join(os.path.dirname(__file__), "fixtures.json"), "w"))
print("sequences", len(seqs), "steps", sum(len(x["steps"]) for x in seqs), "finished", sum(1 for x in seqs if x["steps"][-1]["state"]["finished"]))
