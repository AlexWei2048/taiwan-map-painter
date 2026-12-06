#!/usr/bin/env python3
"""Verify official-bulletin scope/quotas and magazine winner rows against the current repository."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from subprocess import check_output

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--originals",type=Path,help="Optionally validate the PDF hashes and retranscribe page 41 with pdftotext")
args=parser.parse_args()
e=json.loads((HERE/"evidence.json").read_text())
archive=json.loads((ROOT/"assets/history-local-2005.json").read_text())
contests={r["district_number"]:r for r in archive["contests"] if r["county_name"]=="南投县" and r["election_id"]=="2005-council"}
by_id={r["contest_id"]:i for i,r in contests.items()}
candidates={(by_id[r["contest_id"]],r["candidate_name_official"]):r for r in archive["candidacies"] if r["contest_id"] in by_id}
assert len(contests)==7 and len(candidates)==66
map_town={"名間鄉":"名间乡","草屯鎮":"草屯镇","中寮鄉":"中寮乡","水里鄉":"水里乡","魚池鄉":"鱼池乡","集集鎮":"集集镇","信義鄉":"信义乡","竹山鎮":"竹山镇","鹿谷鄉":"鹿谷乡","埔里鎮":"埔里镇","國姓鄉":"国姓乡","仁愛鄉":"仁爱乡","南投市":"南投市"}

for s in e["districts"]:
    r=contests[s["number"]]
    assert set(map_town[t] for t in s["scope_names_as_printed"])==set(r["scope_names"])
    assert r["election_date"]==e["election_date"] and r["electorate"]==s["electorate"]
    assert r["seats"]==s["seats_in_current_data"]
    assert s["proposed_reserved_seats"]==r["seats"]//4
    assert r.get("reserved_seats") in (None,s["proposed_reserved_seats"])
assert sum(s["proposed_reserved_seats"] for s in e["districts"])==8
assert sum(s["seats_in_current_data"] for s in e["districts"])==37
assert [s["number"] for s in e["districts"] if s["quota_direct_contemporaneous_confirmation_page"]] == [3,5]
winner_keys=set()
for w in e["winners_from_county_magazine"]:
    key=(w["district"],w["name"])
    assert key not in winner_keys
    winner_keys.add(key)
    c=candidates[key]
    assert (c["gender"],c["votes"],c["elected_official"])==(w["gender"],w["votes"],True),key
    if w["recommendation_as_printed"] is not None:
        assert c["party_name_official"]==w["recommendation_as_printed"],key
assert winner_keys=={k for k,v in candidates.items() if v["elected_official"]}
assert Counter(w["gender"] for w in e["winners_from_county_magazine"])=={"男":28,"女":9}
assert len([w for w in e["winners_from_county_magazine"] if w["recommendation_as_printed"]])==18
assert sum(v["incumbent_at_election"] is True for v in candidates.values())==29
assert sum(v["incumbent_at_election"] is True and v["elected_official"] for v in candidates.values())==22
for k in e["named_incumbent_nonwinners_print_39"]:
    r=candidates[(k["district"],k["name_in_current_data"])]
    assert r["incumbent_at_election"] is True and r["elected_official"] is False
if args.originals:
    for info in [*e["bulletins"].values(),e["county_magazine"]]:
        assert sha256((args.originals/info["filename"]).read_bytes()).hexdigest()==info["sha256"]
    out=check_output(["pdftotext","-f","41","-l","41","-layout",str(args.originals/e["county_magazine"]["filename"]),"-"],text=True)
    rx=r"^([1-7])\s+(\S+)\s+([男女])\s+\d+\s*(中國國民黨|民主進步黨|親民黨)?\s*([\d,]+)\s+☆+\s*$"
    parsed=[dict(district=int(d),name=n,gender=g,recommendation_as_printed=p or None,votes=int(v.replace(",","")))
            for d,n,g,p,v in re.findall(rx,out,re.M)]
    assert parsed==e["winners_from_county_magazine"]
print("7 legal textual scopes; seven quota values (total 8); 37 winners and 18 printed recommendations agree; 7 explicitly named non-winning incumbents agree.")
