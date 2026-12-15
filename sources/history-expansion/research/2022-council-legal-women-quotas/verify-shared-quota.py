"""Read-only receipt: python verify-shared-quota.py ROOT NOTICE.pdf STAMPED.pdf."""
import argparse
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("root", type=Path)
parser.add_argument("notice", type=Path)
parser.add_argument("stamped", type=Path)
args = parser.parse_args()
def read(path):
    return json.loads(path.read_text(encoding="utf-8"))
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
e = read(Path(__file__).with_name("evidence.json"))
src = e["source"]
assert digest(args.notice) == src["sha256"]
assert digest(args.stamped) == src["stamped_copy_sha256"]
a = args.root / "assets/history-2022.json"
b = args.root / "assets/history-council-districts-2022.json"
contests = read(a)["contests"]
districts = read(b)["rows"]
groups = []
seen = set()
for g in e["shared_groups"]:
    assert len(g["members"]) == len(g["baseline_contest_ids"])
    members = []
    for number, cid in zip(g["members"], g["baseline_contest_ids"]):
        assert cid not in seen
        seen.add(cid)
        (i, c), = [(i,c) for i,c in enumerate(contests) if c["contest_id"] == cid]
        assert c["electorate"] == g["electorate"] and c["county_name"] == g["county_id"]
        (j, d), = [(j,d) for j,d in enumerate(districts)
                   if d["id"] == f'2022:{c["county_name_official"]}:{c["electorate"]}:{c["district_name_official"]}']
        assert d["number"] == number and c["seats"] == d["seats"]
        members.append({"districtNumber":number,"contestId":cid,"districtId":d["id"],"seats":d["seats"],
                        "currentFields":[{"path":"assets/history-2022.json","pointer":f"/contests/{i}/reserved_seats","value":c["reserved_seats"]},
                                         {"path":"assets/history-council-districts-2022.json","pointer":f"/rows/{j}/womenReserved","value":d["womenReserved"]}]})
    assert sum(m["seats"] for m in members) == g["announced_seats"]
    groups.append({"groupId":g["id"],"county":g["county_id"],"electorate":g["electorate"],
                   "members":members,"announcedSeats":g["announced_seats"],
                   "groupWomenReserved":g["reserved_seats"],"noticePages":g["notice_pages"],
                   "stampedPages":g["stamped_copy_pdf_pages"]})
assert len(groups) == 10 and len(seen) == 35
assert sum(g["announcedSeats"] for g in groups) == 42
assert sorted(g["groupWomenReserved"] for g in groups) == [0,0,0,0,0,0,1,1,2,2]
result = {"status":"blocked_no_approved_group_target","electionDate":e["date"],"document":src["document_id"],
          "originals":{key:src[key] for key in ("pdf","sha256","stamped_copy_url","stamped_copy_sha256")},
          "inputSha256":{str(p.relative_to(args.root)):digest(p) for p in (a,b)},
          "groups":groups,"productionUpdates":[],
          "constraint":"Restore quota as a group only; never apply a shared value to individual member districts."}
print(json.dumps(result,ensure_ascii=False,indent=2))
