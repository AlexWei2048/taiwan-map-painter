#!/usr/bin/env python3
"""Validate election-night paper tables and signed notices against the 2009 production snapshot."""
from argparse import ArgumentParser
from collections import Counter,defaultdict
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
from subprocess import check_output
import unicodedata

P=Path(__file__).resolve().parent
R=P.parents[3]
info=json.loads((P/"sources-and-notices.json").read_text())
def clean(t):
    return "".join(unicodedata.normalize("NFKC",t).replace("巿","市").split())
def place(t):
    return clean(t).replace("台","臺").replace("烏丘","烏坵").replace("褔","福")
def name(t):
    return re.sub(r"[‧．·.]",".",clean(t))
GLYPHS=dict(zip("\uea88\ueb5a\ue79c\uee43\ue7a9\uf082\ue779\uf04b\uf521\uec03",
                "崐濸効温烟参峯晋琼瑉"))
DATA=json.loads((R/"assets/history-local-2009.json").read_text())
ALL={r["contest_id"]:r for r in DATA["contests"]}
CS={(r["election_id"][5:],place(r["county_name_official"]),place(r["district_name_official"])):r
    for r in ALL.values() if r["election_id"] in ("2009-mayor","2009-township")}
IDS={r["contest_id"] for r in CS.values()}
COUNTIES={k[1] for k in CS}
CA={(r["contest_id"],int(r["ballot_number"])):r for r in DATA["candidacies"] if r["contest_id"] in IDS}
OFFICES=["mayor","council","township"]
NO_PARTY={"無","無黨籍","無黨籍及未經政黨推薦"}
STATS=["registered_voters","ballots_cast","valid_votes","invalid_votes"]

def textpages(path):
    return unicodedata.normalize("NFKC",check_output(["pdftotext","-layout",str(path),"-"],text=True)).split("\f")

def extract_results(path):
    result=[]
    zeros=[]
    rx=re.compile(r"\s*(?P<mark>[◎]?)\s*(?P<rank>\d+)\s+(?P<ballot>\d+)\s+(?P<name>\D.*?)\s*\((?P<sex>[男女])\)\s+(?P<party>.*?)\s*(?P<votes>[\d,]+)\s*")
    for page,part in enumerate(textpages(path),1):
        office="mayor" if page<=3 else ("township" if 42<=page<=60 else "")
        if not office: continue
        for i,line in enumerate(part.splitlines(),1):
            if m:=re.search(r"^(.*?)\s+1名",line):
                prefix=m[1].strip()
                o=re.fullmatch(r"([\u4e00-\u9fff]{2})\s*([縣市])\s*(.*)",prefix)
                if o and (key:=place(o[1]+o[2])) in COUNTIES:
                    county=key
                    town=county if office=="mayor" else place(o[3])
                else:
                    town=place(prefix)
                cid=CS[(office,county,town)]["contest_id"]
                line=line[m.end():]
            if m:=rx.fullmatch(line):
                n=clean(m["name"])
                result.append(dict(contest_id=cid,ballot=m["ballot"],rank=m["rank"],
                     name_as_printed="".join(GLYPHS.get(c,c) for c in n),
                     font_codes=" ".join(f"U+{ord(c):04X}" for c in n if c in GLYPHS),
                     sex=m["sex"],recommendation_as_printed=clean(m["party"]),
                     votes=m["votes"].replace(",",""),mark_as_printed=m["mark"],
                     pdf_page=str(page),text_line=str(i)))
            elif m:=re.fullmatch(r"\s*(\d+)\s+(\d+)\s+0\s*",line):
                zeros.append(dict(contest_id=cid,rank=int(m[1]),ballot=int(m[2]),votes_as_printed=0,pdf_page=page,text_line=i))
            else:
                assert not re.search(r"\([男女]\)",line),(page,i,line)
    return result,zeros

def extract_profiles(path):
    pages=textpages(path)
    rows=[]
    for office,pnum in [("mayor",1),("township",3)]:
        for l in pages[pnum-1].splitlines():
            if re.match(r"^\s*[\u4e00-\u9fff]{2}[縣市]\s",l):
                vals=l.split()
                nums=[int(x.replace(",","")) for x in vals[1:12]]
                rows.append(dict(office=office,county_as_printed=vals[0],pdf_page=pnum,
                    statistics=dict(zip(STATS,(nums[j] for j in (1,8,9,10)))),
                    candidates=nums[2],candidate_male=nums[3],candidate_female=nums[4],
                    winners=nums[5],winner_male=nums[6],winner_female=nums[7]))
    return rows

def extract_experience(path,printed_group):
    pages=textpages(path)
    rows=[]
    for i,office in enumerate(OFFICES):
        for l in pages[i*2].splitlines():
            if re.match(r"^\s*[\u4e00-\u9fff]{2}[縣市]\s",l):
                vals=l.split()
                current,other=map(int,vals[-2:])
                assert current+other==int(vals[1].replace(",",""))
                rows.append(dict(office=office,county_as_printed=vals[0],pdf_page=i*2+1,group=printed_group,
                                 incumbent_as_printed=current,non_incumbent_as_printed=other))
    return rows

a=ArgumentParser(description=__doc__)
a.add_argument("--originals",type=Path)
a.add_argument("--generate",action="store_true")
args=a.parse_args()
table=P/"candidates.csv"
support=P/"statistical-evidence.json"
if args.originals:
    for fname,src in info["sources"].items():
        assert sha256((args.originals/fname).read_bytes()).hexdigest()==src["sha256"],fname
    candidates,zeros=extract_results(args.originals/"all.pdf")
    stats=extract_profiles(args.originals/"att4")
    exp=extract_experience(args.originals/"att5","candidates")+extract_experience(args.originals/"att6","winners")
    extra=dict(official_county_profiles=stats,official_experience_counts=exp,unnamed_zero_rows=zeros)
    if args.generate:
        with table.open("w",encoding="utf-8",newline="") as f:
            w=csv.DictWriter(f,fieldnames=list(candidates[0]),lineterminator="\n")
            w.writeheader()
            w.writerows(candidates)
        support.write_text(json.dumps(extra,ensure_ascii=False,indent=2)+"\n")
with table.open(encoding="utf-8",newline="") as f:
    rows=list(csv.DictReader(f))
located=json.loads(support.read_text())
if args.originals:
    assert rows==candidates and located==extra
seen=set()
votes=Counter()
wins=Counter()
explicit=0
for c in rows:
    cid=c["contest_id"]
    k=cid,int(c["ballot"])
    assert k not in seen
    seen.add(k)
    r=CA[k]
    assert name(c["name_as_printed"])==name(r["candidate_name_official"])
    assert c["sex"]==r["gender"] and int(c["votes"])==r["votes"] and bool(c["mark_as_printed"])==r["elected_official"]
    if c["recommendation_as_printed"]:
        explicit+=1
        assert c["recommendation_as_printed"]==r["party_name_official"]
    else:
        assert r["party_name_official"] in NO_PARTY
    votes[cid]+=int(c["votes"])
    wins[cid]+=bool(c["mark_as_printed"])
assert seen==set(CA) and len(seen)==524 and sum(wins.values())==228
assert set(votes)==IDS and all(votes[k]==ALL[k]["valid_votes"] and wins[k]==1 for k in IDS)

def party(letter):
    return {"K":"中國國民黨","D":"民主進步黨","-":""}[letter]
notice_count=Counter()
for notice in info["signed_notices"]:
    for town,n,sex,p,v,pg in notice["winners_as_printed"]:
        county=notice["county"] or town
        cid=CS[(notice["office"],place(county),place(town))]["contest_id"]
        w=next(x for x in CA.values() if x["contest_id"]==cid and x["elected_official"])
        assert name(n)==name(w["candidate_name_official"]),(town,n,w["candidate_name_official"])
        assert (sex,v)==(w["gender"],w["votes"])
        assert w["party_name_official"]==party(p) if p!="-" else w["party_name_official"] in NO_PARTY
        notice_count[notice["office"]]+=1
assert notice_count=={"mayor":17,"township":45}

for r in located["official_county_profiles"]:
    cf=[c for k,c in CS.items() if k[:2]==(r["office"],place(r["county_as_printed"]))]
    assert all(sum(c[k] for c in cf)==r["statistics"][k] for k in STATS)
    assert r["statistics"]["ballots_cast"]==r["statistics"]["valid_votes"]+r["statistics"]["invalid_votes"]
    ids={c["contest_id"] for c in cf}
    rc=[c for c in CA.values() if c["contest_id"] in ids]
    rw=[c for c in rc if c["elected_official"]]
    assert [len(rc),sum(c["gender"]=="女" for c in rc),len(rw),sum(c["gender"]=="女" for c in rw)]==[r["candidates"],r["candidate_female"],r["winners"],r["winner_female"]]
assert len(located["official_county_profiles"])==31

for r in located["official_experience_counts"]:
    ids={c["contest_id"] for c in ALL.values() if c["election_id"]=="2009-"+r["office"] and place(c["county_name_official"])==place(r["county_as_printed"])}
    rc=[c for c in DATA["candidacies"] if c["contest_id"] in ids and (r["group"]=="candidates" or c["elected_official"])]
    cnt=Counter(c["incumbent_at_election"] for c in rc)
    assert (cnt[True],cnt[False],cnt[None])==(r["incumbent_as_printed"],r["non_incumbent_as_printed"],0),(r,cnt)
assert len(located["official_experience_counts"])==96
assert {(x["contest_id"],x["ballot"]) for x in located["unnamed_zero_rows"]}=={
    (x["contest_id"],x["ballot"]) for x in info["revoked_hengchun_registrants"]}
assert all((x["contest_id"],x["ballot"]) not in seen for x in info["revoked_hengchun_registrants"])
print(f"524 candidate rows with {explicit} recommendations, 228 contest totals, 62 signed winners, 31 county quad-profiles, 96 incumbent aggregates; two cancelled Hengchun ballot slots excluded.")
