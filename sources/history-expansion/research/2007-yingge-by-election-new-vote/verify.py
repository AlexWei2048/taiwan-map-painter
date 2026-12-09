import hashlib, json, subprocess, sys
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
assets = json.loads(Path(sys.argv[1]).read_text())
def walk(x):
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)
matches = [o for o in walk(assets) if o.get("id") == e["contestId"] and "partial_candidate_returns" in o]
assert len(matches) == 1
c = {row["number"]: row for row in matches[0]["partial_candidate_returns"]["rows"]}
assert c[1]["name"] == "游盛政" and c[1]["votes"] is None
assert c[2]["name"] == "蘇利吟" and c[2]["votes"] is None
assert c[3]["votes"] == 13663 and c[3].get("incumbent") is None
assert matches[0]["turnout"] is None
for key, file in zip(("press","roster","minutes270","minutes271"),sys.argv[2:6],strict=True):
    p = Path(file)
    assert hashlib.sha256(p.read_bytes()).hexdigest() == e["sources"][key]["sha256"]
    if key == "press":
        doc = p.read_text()
        assert "一萬三千六百六十三票" in doc and "游盛政四千三百零八票" in doc and "他立刻辭職" in doc
    else:
        page = str(e["sources"][key]["pdfPage"])
        doc = subprocess.check_output(["pdftotext","-f",page,"-l",page,"-layout",str(p),"-"], text=True)
        assert ("蘇利昀" if key != "minutes271" else "13,663") in doc
calc = e["newFields"][0]["calculation"]
assert calc["winnerVotes"] - calc["margin"] == e["newFields"][0]["proposedValue"] == 9355
print("PASS: four source hashes and text, three production gaps, winner/margin arithmetic, no turnout estimate.")
