"""Extract exact candidate sex rows from official CEC registers and bulletins."""
import concurrent.futures, hashlib, json, re, subprocess, tempfile, urllib.request, urllib.parse
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
CEC="https://web.cec.gov.tw/api/file/"
B="https://bulletin.cec.gov.tw/"
paths=[
(2008,CEC+"59ef7cde-7a45-4d26-a1c0-dc12fa86a90a.pdf","roster"),
(2020,CEC+"3aec5c18-93c0-4ff5-963d-acf4d0bb9789.pdf","registration"),
(2024,CEC+"4386c806-34a2-4e00-8de3-47684cd95ac1.pdf","registration"),
(2016,CEC+"491efa2f-3b11-4f7f-b28a-5672224883d7.pdf","registration"),
(2016,CEC+"864fd27c-a81c-48b4-bce8-4ae1b8bdf154.pdf","registration"),
(2016,CEC+"3a41e95a-c8e8-4a17-87df-2edcc0953bdf.pdf","registration"),
(2020,B+urllib.parse.quote("01選舉公報/02立法委員/109年第10屆/03全國不分區立法委員/全國不分區及僑居國外國民立法委員選舉.pdf",safe="/"),"bulletin"),
(2024,CEC+"9cdda387-4bb9-4939-8825-1d1a8cd66684.pdf","bulletin"),
]
reg=re.compile(r"^\s*\d{2,3}/\d{1,2}/\d{1,2}\s+(.+?)\s+(\d{1,2})\s+(.+?)\s+([男女])\s+(?:全國不分區|僑居國外國民)")
roster=re.compile(r"立法委員選舉.{0,35}?[（(]?全國不分區[）)]?\s+(\d{1,2})\s+(.+?)\s+([男女])\s+(.+?)\s*$")
name=r"[\u3400-\u9fffA-Za-z·‧．・.'’\- \t]{2,65}?"
inline=re.compile(r"(?<![\d/])(\d{1,2})[ \t]+("+name+r")[ \t]+性別\s*[:：]\s*([男女])(?=\s|$)")
dated=re.compile(r"(?<![\d/])(\d{1,2})[ \t]+("+name+r")[ \t]+(\d{1,3}\s*[/／.]\s*\d{1,2}\s*[/／.]\s*\d{1,2})[ \t]+([男女])(?=\s|$)")
def extract(item):
    year,url,kind=item
    out={"year":year,"url":url,"kind":kind,"rows":[]}
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0"}),timeout=25) as r:
            raw=r.read(45_000_001)
        if len(raw)>45_000_000 or not raw.startswith(b"%PDF"):raise ValueError("not valid PDF or size limit")
        out["sha256"]=hashlib.sha256(raw).hexdigest()
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"doc.pdf";p.write_bytes(raw)
            txt=subprocess.run(["pdftotext","-layout",str(p),"-"],capture_output=True,check=True,timeout=35).stdout.decode("utf-8","replace")
        out["text_length"]=len(txt);out["preview"]=[]
        def add(page,rank,n,g,evidence,party=None):
            row={"rank":int(rank),"name":re.sub(r"\s+","",n),"gender":g,"page":page,"evidence":evidence.strip()}
            if party:row["party"]=re.sub(r"\s+","",party)
            out["rows"].append(row)
        for page,pt in enumerate(txt.split("\f"),1):
            for line in pt.splitlines():
                if kind=="registration":
                    m=reg.search(line)
                    if m:
                        party,rank,n,g=m.groups();add(page,rank,n,g,m.group(),party)
                elif kind=="roster":
                    m=roster.search(line)
                    if m:
                        rank,n,g,party=m.groups();add(page,rank,n,g,m.group(),party)
                else:
                    for m in inline.finditer(line):
                        rank,n,g=m.groups();add(page,rank,n,g,m.group())
                    for m in dated.finditer(line):
                        rank,n,d,g=m.groups();add(page,rank,n,g,m.group())
                if len(out["preview"])<16 and re.search(r"[男女]|性別",line):
                    out["preview"].append({"page":page,"text":line[:350]})
    except Exception as e:out["error"]=str(e)
    return out
def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        sources=list(pool.map(extract,paths))
    (ROOT/"reports/party-list-gender-source-batch3-20261130.json").write_text(json.dumps({"sources":sources,"method":"Official explicit sex fields only; registration rows accepted only for matching final candidates."},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print([(s["year"],s["kind"],len(s["rows"]),s.get("error")) for s in sources])
if __name__=="__main__":main()
