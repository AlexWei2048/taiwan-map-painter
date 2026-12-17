#!/usr/bin/env python3
import json, sys
from hashlib import sha256
from pathlib import Path
d=json.loads(Path(__file__).with_name("evidence.json").read_text())
c=d["contest"]
v=d["officialWinnerRows"]
s=d["secondaryProvisionalClues"]
main, prod=(json.loads(Path(p).read_text()) for p in sys.argv[1:3])
[previous]=[x for x in main["records"] if x["date"]==c["date"] and x["county"]==c["county"]]
assert not previous["candidates"] and all(x is None for x in previous["statistics"].values())
assert not any(x.get("date")==c["date"] and x.get("office")==c["office"] for x in prod["contests"])
assert c["election_notice_date"] < c["date"] < c["winner_notice_date"]
assert len(v)==previous["seats"]==c["confirmed_winner_count"]
assert all(x["elected_official"] and x["ballot_number"] is None and x["incumbent_at_election"] is None for x in v)
numerals=str.maketrans("〇一二三四五六七八九、","0123456789,")
assert [int(x["votes_as_printed"].translate(numerals).replace(",","")) for x in v] == [x["votes"] for x in v] == [36278,34566]
assert s["notForProductionImport"] and all(c[k] is None for k in ("registered_voters","ballots_cast","valid_votes","invalid_votes","townVotes"))
assert [(r[0],r[2]) for r in s["rosterForComparison"][:2]]==[(x["candidate_name"],x["votes"]) for x in v]
assert sum(r[2] for r in s["rosterForComparison"])==s["valid_votes"]
assert s["valid_votes"]+s["invalid_votes"]==s["computed_ballots_cast"]
assert round(100*s["computed_ballots_cast"]/s["registered_voters"],2)==s["printed_turnout_pct_secondary"]
assert len(sys.argv)==5
for p,m in zip(sys.argv[3:],d["sources"]):
    assert sha256(Path(p).read_bytes()).hexdigest()==m["sha256"]
print("OK: two new official winner rows, two original file hashes, secondary material kept separate")
