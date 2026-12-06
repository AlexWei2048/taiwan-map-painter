#!/usr/bin/env python3
"""Check the 2009 council election-night printout plus the signed-result gazette."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import csv
import json
import re
from subprocess import check_output
import unicodedata

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
NFKC=lambda t:unicodedata.normalize("NFKC",t).replace("巿","市")
def name_key(t):
    return "".join(re.sub(r"[.·‧．・]",".",NFKC(t)).split())
page_glyphs=dict(zip("\ue771\ue11e\ue279\ue7ed\ue6b4\ue0f5\ue0a2\uedfb\uefe1\uf4f4\ue764",
                     "羣𨶒栢凃炉伃㨗蒓恊双叁"))
gazette_visual_names={(1,6056):"江聰淵",(4,10608):"𨶒中傑",(16,3235):"歐中慨",(19,6190):"蔡貴絲"}
gazette_glyph_variants=str.maketrans("温寳鳯眞姸","溫寶鳳真妍")
MARK={"◎":"*","●":"!","-":"","":""}
info=json.loads((HERE/"sources.json").read_text())
raw=json.loads((ROOT/"assets/history-local-2009.json").read_text())
county=lambda t:NFKC(t).replace("台","臺")
cs={(county(r["county_name_official"]),r["district_number"]):r for r in raw["contests"] if r["election_id"]=="2009-council"}
cid_to_info={c["contest_id"]:k for k,c in cs.items()}
baseline={(r["contest_id"],int(r["ballot_number"])):r for r in raw["candidacies"] if r["contest_id"] in cid_to_info}

def results(path):
    body=NFKC(check_output(["pdftotext","-layout",str(path),"-"],text=True))
    rows=[]
    empty=[]
    towns={k[0] for k in cs}
    district_pattern=r"第\s*(\d+)\s*選舉區(?:\((山原|平原)\))?"
    rx=re.compile(r"\s*(?P<mark>[◎●-]?)\s*(?P<rank>\d+)\s+(?P<ballot>\d+)\s+(?P<name>\D.*?)\s*\((?P<sex>[男女])\)\s+(?P<party>.*?)\s*(?P<votes>[\d,]+)\s*")
    for page,chunk in enumerate(body.split("\f"),1):
        if not 4<=page<=41:
            continue
        assert "中表1-2" in chunk
        for i,line in enumerate(chunk.splitlines(),1):
            if m:=re.search(district_pattern,line):
                prev=county("".join(line[:m.start()].split()))
                if prev in towns: c=prev
                num=int(m[1])
                contest=cs[(c,num)]
                vote_kind={"平原":"plains","山原":"mountain",None:"regional"}[m[2]]
                assert contest["electorate"]==vote_kind
                line=re.sub(r"^\s*\d+名(?:\s*\(其中應有婦女當選\d+名\))?","",line[m.end():])
                line=re.sub(r"^\s*\([平山]原合計應有婦女當選\d+名\)","",line)
            if m:=rx.fullmatch(line):
                name=m["name"]
                pretty="".join(name.split()) if not re.search("[A-Za-z]",name) else name.strip()
                raw_pua=" ".join(f"U+{ord(ch):04X}" for ch in name if ch in page_glyphs)
                normalized="".join(page_glyphs.get(ch,ch) for ch in pretty)
                assert not any(0xE000<=ord(ch)<=0xF8FF for ch in normalized)
                rows.append(dict(contest_id=contest["contest_id"],ballot_number=m["ballot"],
                  rank_as_printed=m["rank"],name_as_printed=normalized,font_mapping_codes=raw_pua,sex=m["sex"],
                  party_as_printed="".join(m["party"].split()),votes=m["votes"].replace(",",""),
                  result_mark_as_printed=m["mark"],result_pdf_page=str(page),result_line=str(i),
                  announcement_pdf_page="",announcement_printed_page="",announcement_name=""))
            elif m:=re.fullmatch(r"\s*(\d+)\s+(\d+)\s+(0)\s*",line):
                empty.append(dict(contest_id=contest["contest_id"],rank=int(m[1]),ballot_number=int(m[2]),votes_as_printed=0,pdf_page=page,line=i,
                                  name=None,sex=None,scope="unnamed zero row, not a named candidacy"))
            else:
                assert not re.search(r"\([男女]\)",line),(page,i,line)
    assert len(rows)==935 and len(empty)==3
    return rows,empty

def gazette(path):
    body=NFKC(check_output(["pdftotext","-layout",str(path),"-"],text=True))
    rx=re.compile(r"^(.+?)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(.*?)\s*([\d,]+)\s*$")
    dx=r"第\s*(\d+)\s*選舉區"
    by=defaultdict(list)
    marks={}
    c=None
    for page,p in enumerate(body.split("\f"),1):
        for i,line in enumerate(p.splitlines(),1):
            if m:=re.fullmatch(r"\s*[一二三四五六七八九十]+、(\S+[市縣])議會第\s*\d+\s*屆議員選舉當選人名單[:：]\s*",line):
                c=county(m[1])
            if c and (m:=re.search(dx,line)):
                marks[(c,int(m[1]))]=(page,i)
            if c and (m:=rx.fullmatch(line)):
                v=int(m[4].replace(",",""))
                name="".join(re.sub(dx,"",m[1]).split())
                name=gazette_visual_names.get((page,v),name)
                by[c].append((page,i,name,m[2],"".join(m[3].split()),v))
    result={}
    for k,contest in cs.items():
        # The asset orders some electorates separately; consume in the signed notice's district order.
        assert k in marks
    for k in sorted(cs,key=lambda z:marks[z]):
        c,num=k
        contest=cs[k]
        rows=by[c][:contest["seats"]]
        by[c]=by[c][contest["seats"]:]
        assert len(rows)==contest["seats"]
        start,end=rows[0],rows[-1]
        assert (start[0],start[1]-2)<=marks[k]<=(end[0],end[1]+2),(k,marks[k])
        result[contest["contest_id"]]=rows
    assert sum(map(len,result.values()))==592 and not any(by.values())
    return result

a=ArgumentParser(description=__doc__)
a.add_argument("--originals",type=Path)
a.add_argument("--generate",action="store_true")
opt=a.parse_args()
dataset=HERE/"candidate-evidence.csv"
if opt.originals:
    for f,s in info["sources"].items():
        assert sha256((opt.originals/f).read_bytes()).hexdigest()==s["sha256"]
    rows,empty=results(opt.originals/"all.pdf")
    by_gaz=gazette(opt.originals/"gazette.pdf")
    for r in rows:
        if MARK[r["result_mark_as_printed"]]:
            cid=r["contest_id"]
            name=name_key(r["name_as_printed"])
            matches=[g for g in by_gaz[cid] if name_key(g[2].translate(gazette_glyph_variants))==name]
            assert len(matches)==1,(r,by_gaz[cid])
            page,_,actual,sex,party,v=matches[0]
            assert (sex,party,str(v))==(r["sex"],r["party_as_printed"],r["votes"])
            r.update(announcement_pdf_page=str(page),announcement_printed_page=str(34857+page),announcement_name=actual)
    if opt.generate:
        with dataset.open("w",encoding="utf-8",newline="") as f:
            w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n")
            w.writeheader()
            w.writerows(rows)
        (HERE/"unassigned-zero-slots.json").write_text(json.dumps(empty,ensure_ascii=False,indent=2)+"\n")

with dataset.open(encoding="utf-8",newline="") as f:
    evidence=list(csv.DictReader(f))
empty_rows=json.loads((HERE/"unassigned-zero-slots.json").read_text())
if opt.originals:
    assert rows==evidence and empty==empty_rows
assert len(evidence)==len(baseline)==935
seen=set()
tallies=Counter()
winning=Counter()
markers=Counter()
blank=0
for c in evidence:
    cid=c["contest_id"]
    k=(cid,int(c["ballot_number"]))
    assert k not in seen
    seen.add(k)
    r=baseline[k]
    assert name_key(r["candidate_name_official"])==name_key(c["name_as_printed"]),(k,r["candidate_name_official"],c["name_as_printed"])
    assert r["gender"]==c["sex"] and r["votes"]==int(c["votes"])
    mark=MARK[c["result_mark_as_printed"]]
    assert r["elected_official"]==bool(mark) and r["elected_mark"]==mark
    if c["party_as_printed"]:
        assert r["party_name_official"]==c["party_as_printed"]
    else:
        assert r["party_name_official"] in {"無","無黨籍","無黨籍及未經政黨推薦"}
        blank+=1
    assert bool(mark)==bool(c["announcement_pdf_page"])
    markers[c["result_mark_as_printed"]]+=1
    tallies[cid]+=int(c["votes"])
    winning[cid]+=bool(mark)
assert seen==set(baseline)
for cid,k in cid_to_info.items():
    assert tallies[cid]==cs[k]["valid_votes"] and winning[cid]==cs[k]["seats"],cid
assert sum(winning.values())==592 and markers=={"◎":578,"●":14,"-":14,"":329}
assert all((r["contest_id"],r["ballot_number"]) not in seen and r["name"] is None for r in empty_rows)
assert {(r["contest_id"],r["ballot_number"]) for r in empty_rows}=={
    (r["contest_id"],r["ballot_number"]) for r in info["verified_non_candidate_slots"]}
assert all(not r["include_in_result"] and r["valid_candidate_votes"] is None
           for r in info["verified_non_candidate_slots"])
print(f"935 named candidates, 592 formally announced winners, 144 reconciled districts; {935-blank} printed recommendations, {blank} blank; three unnamed zero slots excluded.")
