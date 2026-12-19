"""Read-only replay of exactly the two proposed 1991 national-list identity corrections."""
import csv, hashlib, json, sys
from pathlib import Path

def check(value, why):
    if not value:
        raise SystemExit(why)
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def data(p):
    return json.loads(p.read_text(encoding="utf-8"))
def rows(p):
    with p.open(encoding="utf-8", newline="") as r:
        return list(csv.DictReader(r))
def at(data, ptr):
    for k in ptr.strip("/").split("/"):
        data = data[int(k)] if isinstance(data, list) else data[k]
    return data

bundle = data(Path(__file__).with_name("candidate-name-corrections.json"))
repo, web, raw = map(Path, sys.argv[1:4])
blobs = {}
for f in bundle["targets"]:
    ref = repo / f["path"]
    check(sha(ref) == f["sha256"] == sha(web / f["path"]), "source base or Pages drift: " + f["path"])
    blobs[f["path"]] = data(ref)
for e in bundle["originals"]:
    check(sha(raw / e["file"]) == e["sha256"], "original mismatch: " + e["file"])
for f, expected in bundle["pinnedTranscriptions"].items():
    check(sha(raw / f) == expected, "pinned transcription changed: " + f)
ns = {}
for f in ["165/nominations.csv", "166/nominations.csv"]:
    for r in rows(raw / f):
        key = (r["ballot"], r["party"], int(r["nomination_rank"]))
        check(key not in ns, "duplicate nominations")
        ns[key] = r
notice = {}
for f in ["167/initial-elected.csv","167/not-listed-in-initial-notice.csv"]:
    for r in rows(raw / f):
        key = (r["ballot"], r["party"], int(r["nomination_rank"]))
        check(key not in notice, "duplicate initial announcement key")
        notice[key] = r
check(len(ns) == 160 and len(notice) == 160 and ns.keys() == notice.keys(), "nomination/notice join")
current = blobs[bundle["targets"][0]["path"]]
joined = {}
for ballot, label in [("national","officialNationalNominationEvidence"),("overseas","officialOverseasNominationEvidence")]:
    for x in current[label]["records"]:
        key = (ballot,x["recommendedParty"],x["nominationRank"])
        check(key not in joined, "duplicate official nomination")
        joined[key] = x
check(joined.keys() == ns.keys(), "lost keys")
check(all(x["elected"] is (notice[k]["elected_at_initial_notice"] == "1") and x["votes"] is None for k,x in joined.items()), "initial results/votes drift")
check(sum(x["elected"] for x in joined.values()) == 100, "initial count")
for x in bundle["corrections"]:
    k = ("national",x["party"],x["nominationRank"])
    n, w = ns[k], notice[k]
    check(n["name_as_printed"] == w["name_in_elected_notice"] == x["proposed"] and n["gender_as_printed"] == w["gender_in_elected_notice"] == "男", "pinned transcription disagreement")
    check(int(n["pdf_page"]) == x["nominationPdfPage"] and int(w["pdf_page"]) == x["announcementPdfPage"], "raw locator changed")
    for t in x["mirrorDiff"]:
        check(at(blobs[t["path"]],t["pointer"]) == x["expected"], "old scalar changed: "+str(t))
print(json.dumps({"rosterKeys":160,"initiallyElected":100,"initiallyNotListed":60,"candidateNameCorrections":len(bundle["corrections"]),"mirroredScalars":sum(len(x["mirrorDiff"]) for x in bundle["corrections"]),"productionWrites":0},sort_keys=True))
