import hashlib, json, re, subprocess, sys
from pathlib import Path

def digest(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def readpdf(p): return subprocess.check_output(["pdftotext","-layout",p,"-"],text=True)
def load(p): return json.loads(Path(p).read_text())

def extract(p):
    page_text=readpdf(p).split("\f")[:5]
    rows=[]
    columns="votes1 votes2 votes3 votes4 valid invalid ballots issuedNotCast issued unused electorate".split()
    tail=re.compile(r"(?<!\S)" + r"\s+".join([r"([\d,]+)"]*11) + r"\s+([\d.]+)%\s*$")
    for page,body in enumerate(page_text,1):
        seq=[]; records=[]
        for line in body.splitlines():
            m=re.match(r"^(\d{1,2})\s+",line)
            if m: seq.append(int(m[1]))
            m=tail.search(line)
            if not m: continue
            nums=[int(k.replace(",","")) for k in m.groups()[:11]]
            row=dict(zip(columns,nums))
            row["issuedTurnoutPercentPrinted"]=m.group(12)
            if "合計" in line: printed=row; continue
            records.append(row)
        assert seq==list(range((page-1)*13+1,min(page*13,61)+1))
        assert len(seq)==len(records)
        for n,row in zip(seq,records): rows.append(dict(precinct=n,pdfPage=page,**row))
    assert len(rows)==61
    for row in rows:
        assert sum(row[k] for k in columns[:4])==row["valid"]
        assert row["valid"]+row["invalid"]==row["ballots"]
        assert row["ballots"]+row["issuedNotCast"]==row["issued"]
        assert row["issued"]+row["unused"]==row["electorate"]
    for k in columns: assert sum(row[k] for row in rows)==printed[k]
    return rows,printed

def main(pdf,caotun,renai,base):
    contests={c["id"]:c for c in load(base)["contests"]}
    first="by:township:2011-01-08:南投县:草屯鎮"
    rows,total=extract(pdf)
    c=contests[first]
    for k in ("valid","invalid","ballots","electorate"): assert c["turnout"][k]==total[k]
    for x in c["candidates"]: assert x["votes"]==total[f'votes{x["number"]}']
    assert not c.get("precinctReturnEvidence")
    winners=[]
    for file,cid,date,doc,name,v,party,url in [
        (caotun,first,"2011-01-15","1003150006","洪國浩",15809,"民主進步黨","9807f0c8-fa97-4dae-895b-46f447bcefcc"),
        (renai,"by:township:2016-08-06:南投县:仁愛鄉","2016-08-10","1053150197","江子信",3616,"無","d3c86806-c862-4c6f-9906-45d788cbb1d2")
    ]:
        s=readpdf(file)
        assert all(t in s for t in (doc,name,"男","黨籍",format(v,","),party))
        _,mm,dd=date.split("-")
        assert re.search(fr'{int(date[:4])-1911}\s+年\s+0?{int(mm)}\s+月\s+0?{int(dd)}\s+日',s)
        c=contests[cid]; assert not c.get("winnerAnnouncement")
        w=next(x for x in c["candidates"] if x["elected"])
        assert (w["name"],w["gender"],w["votes"])==(name,"男",v)
        winners.append(dict(contestId=cid,date=date,documentNumber=f"投選一字第{doc}號",name=name,gender="男",votes=v,partyHeadingRaw="黨籍",partyRaw=party,pdfPage=1,source=f"https://web.cec.gov.tw/api/file/{url}.pdf#page=1",sha256=digest(file)))
    print(json.dumps(dict(precinctReturn=dict(contestId=first,source="https://web.cec.gov.tw/api/file/49698363-46d4-4de7-91e9-80788a2d7112.pdf",sha256=digest(pdf),pdfPages=[1,2,3,4,5],candidateOrder=["李合吉","賴忠政","洪國浩","簡景賢"],rows=rows,printedTotal=total),winnerNotices=winners), ensure_ascii=False,indent=2))
if __name__=="__main__": main(*sys.argv[1:])
