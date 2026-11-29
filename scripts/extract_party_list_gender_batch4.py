"""Extract explicit candidate sex from official election result and registration tables."""
import concurrent.futures, hashlib, json, re, subprocess, tempfile, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
base="https://web.cec.gov.tw/api/file/"
sources=[
(2004,base+"9ecb9f91-beff-44ad-9e72-e7d56be79b2a.pdf","register"),
(2016,base+"1b386169-c1d8-4cdc-80bf-6fe895c8800a.pdf","results"),
(2012,base+"ffb8f1b6-709e-40eb-aff7-ae98eb3d5da8.pdf","results"),
]
reg=re.compile(r"立法委員選舉\s*[（(]\s*(全國不分區|僑選)\s*[）)]\s+(.+?)\s+([MF男女])\s+(.+?)\s*$")
dated=re.compile(r"(?<![\d/])(\d{1,2})[ \t]+(.{2,80}?)[ \t]+([男女])[ \t]+(\d{1,3}\s*[/／.]\s*\d{1,2}\s*[/／.]\s*\d{1,2})[ \t]+([是否])(?=\s|$)")
def extract(item):
    year,url,kind=item
    out={"year":year,"url":url,"kind":kind,"rows":[]}
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0"}),timeout=25) as r:raw=r.read(60_000_001)
        if not raw.startswith(b"%PDF") or len(raw)>60_000_000:raise ValueError("not PDF or size limit")
        out["sha256"]=hashlib.sha256(raw).hexdigest()
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"doc.pdf";p.write_bytes(raw)
            txt=subprocess.run(["pdftotext","-layout",str(p),"-"],capture_output=True,check=True,timeout=40).stdout.decode("utf-8","replace")
        out["text_length"]=len(txt);out["preview"]=[]
        for page,pt in enumerate(txt.split("\f"),1):
            if kind=="results" and not ("不分區" in pt and "名單次序" in pt and "性別" in pt):continue
            for line in pt.splitlines():
                if kind=="register":
                    m=reg.search(line)
                    if m:
                        category,n,g,party=m.groups()
                        out["rows"].append({"category":"overseas" if category=="僑選" else "list","name":re.sub(r"\s+","",n),"gender":{"M":"男","F":"女"}.get(g,g),"party":re.sub(r"\s+","",party),"page":page,"evidence":m.group().strip()})
                else:
                    for m in dated.finditer(line):
                        rank,n,g,dob,elected=m.groups()
                        out["rows"].append({"category":"list","rank":int(rank),"name":re.sub(r"\s+","",n),"gender":g,"elected":elected=="是","page":page,"evidence":m.group().strip()})
                if len(out["preview"])<24 and re.search(r"[男女]|性別|\b[MF]\b",line):out["preview"].append({"page":page,"text":line[:350]})
    except Exception as e:out["error"]=str(e)
    return out
if __name__=="__main__":
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:rows=list(pool.map(extract,sources))
    (ROOT/"reports/party-list-gender-source-batch4-20261130.json").write_text(json.dumps({"sources":rows},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print([(r["year"],len(r["rows"]),r.get("error")) for r in rows])
