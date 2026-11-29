"""Retrieve official party-list bulletins; extract only explicit rank/name/date/sex rows."""
from pathlib import Path
import hashlib,json,urllib.request,urllib.parse,re,subprocess,tempfile,concurrent.futures
ROOT=Path(__file__).resolve().parents[1]
BASE="https://bulletin.cec.gov.tw/"
common="01選舉公報/02立法委員/"
old="全國不分區及僑居國外國民"
files=[
(2012,common+"101年第8屆/02"+old+"/101年"+old+"立委選舉.pdf"),
*[(2016,common+"105年第9屆/02"+old+"/105年"+old+"立委選舉"+str(i)+".pdf") for i in range(1,5)],
(2024,common+"113年第11屆/05"+old+"立法委員/"+old+"立法委員.pdf")
]
# Exact rows only. No inference from candidate names or slate rules.
pattern=re.compile(r"(?<![\d/])(\d{1,2})[ \t]+([\u3400-\u9fffA-Za-z·‧．・.'’\- \t]{2,55}?)[ \t]+(\d{1,3}\s*[/／.]\s*\d{1,2}\s*[/／.]\s*\d{1,2})[ \t]+([男女])(?=\s|$)")
labelled=re.compile(r"(?<![\d/])(\d{1,2})[ \t]+([\u3400-\u9fffA-Za-z·‧．・.'’\- \t]{2,55}?)[ \t]+性別\s*[:：]\s*([男女])(?=\s|$)")
def extract(item):
    year,path=item
    url=BASE+urllib.parse.quote(path,safe="/")
    out={"year":year,"url":url,"rows":[]}
    try:
        request=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0"})
        with urllib.request.urlopen(request,timeout=25) as r:
            raw=r.read(45_000_001)
        if not raw.startswith(b"%PDF") or len(raw)>45_000_000:raise ValueError("not PDF or exceeds limit")
        out["sha256"]=hashlib.sha256(raw).hexdigest()
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/"bulletin.pdf";p.write_bytes(raw)
            text=subprocess.run(["pdftotext","-layout",str(p),"-"],capture_output=True,check=True,timeout=35).stdout.decode("utf-8","replace")
        out["text_length"]=len(text)
        previews=[]
        for page,txt in enumerate(text.split("\f"),1):
            for line in txt.splitlines():
                for m in pattern.finditer(line):
                    rank,name,dob,gender=m.groups()
                    name=re.sub(r"\s+","",name)
                    out["rows"].append({"rank":int(rank),"name":name,"gender":gender,"page":page,"evidence":m.group(0).strip()})
                if year==2024:
                    for m in labelled.finditer(line):
                        rank,name,gender=m.groups()
                        name=re.sub(r"\s+","",name)
                        out["rows"].append({"rank":int(rank),"name":name,"gender":gender,"page":page,"evidence":m.group(0).strip()})
                if ("性別" in line or re.search(r"\d{1,3}/\d{1,2}/\d{1,2}",line)) and len(previews)<18:
                    previews.append({"page":page,"text":line[:350]})
        out["preview"]=previews
    except Exception as e:out["error"]=str(e)
    return out
def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        rows=list(pool.map(extract,files))
    p=ROOT/"reports/party-list-gender-source-batch2-20261130.json"
    p.write_text(json.dumps({"sources":rows,"method":"Official bulletin text extraction; rank, name, date and explicit gender on same line. No voter sex data."},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print([(x["year"],len(x["rows"]),x.get("error")) for x in rows])
if __name__=="__main__":main()
