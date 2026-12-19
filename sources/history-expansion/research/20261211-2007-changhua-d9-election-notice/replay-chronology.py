"""Replay narrow archival candidates only. No production writes."""
import hashlib, json, re, subprocess, sys
from pathlib import Path
from html.parser import HTMLParser

p = Path(__file__).with_name("chronology-intake.json")
d = json.loads(p.read_text())
baseline, live, originals = map(Path, sys.argv[1:4])
def require(v, why):
    if not v:
        raise SystemExit(why)
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
require(sha(baseline) == sha(live), "formal and live bytes differ")
require(sha(baseline) == d["formalAndPagesSha256"], "formal base changed: re-review")
contests = json.loads(baseline.read_text())["contests"]
by_id = {r["id"]: r for r in contests}
require(len(by_id) == len(contests), "duplicate contests")
files = {x["id"]: originals / x["file"] for x in d["evidence"]}
for source in d["evidence"]:
    require(sha(files[source["id"]]) == source["sha256"], "irreproducible source: " + source["id"])
class Reader(HTMLParser):
    parts = None
    def handle_data(self, data):
        self.parts.append(data)
for row in d["candidateMetadata"]:
    contest = by_id[row["contestId"]]
    require(contest["date"] == row["pollDate"] and contest["office"] == row["office"], "scope mismatch")
    require(row["field"] not in contest, "target field no longer absent")
    if "pdfPage" in row:
        for source in row["sourceIds"]:
            page = str(row["pdfPage"])
            text = subprocess.check_output(["pdftotext", "-f", page, "-l", page, "-layout", files[source], "-"], text=True)
            compact = lambda s: re.sub(r"\s+", "", s)
            for clue in row["rawControls"]:
                require(compact(clue) in compact(text), f"raw row not observed: {source}/{page}/{clue}")
    else:
        reader = Reader(); reader.parts = []
        reader.feed(files["county244"].read_bytes().decode("cp950", errors="strict"))
        joined = re.sub(r"\s+", "", "".join(reader.parts))
        for clue in row["rawControls"]:
            require(re.sub(r"\s+", "", clue) in joined, "missing county minute value")
        require(contest["turnout"] is None, "core stats changed")
        require("60.79%" in contest["source_notes"], "printed percent missing in existing notes")
        winner = next(c for c in contest["partial_candidate_returns"]["rows"] if c["name"] == "陳榮妹")
        require(winner["votes"] == 283 and winner["elected"] is True, "vote control mismatch")
for row in d["alreadyAdopted"]:
    matches = [c for c in by_id[row["contestId"]]["partial_candidate_returns"]["rows"] if c["name"] == row["name"]]
    require(len(matches) == 1, "name not unique")
    for f, v in row["fields"].items():
        require(matches[0][f] == v and type(matches[0][f]) is type(v), "adopted control mismatch")
print(json.dumps({"metadataRows":len(d["candidateMetadata"]), "alreadyAdoptedControls":sum(len(r["fields"]) for r in d["alreadyAdopted"]), "coreDataDelta":0,"rewroteProduction":False}, ensure_ascii=False, sort_keys=True))
