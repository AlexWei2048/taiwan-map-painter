"""Discover official 2026 electorate attachments; do not alter published election data."""
import concurrent.futures as cf
import hashlib
import json
import re
import subprocess
import tempfile
import urllib.parse as up
import urllib.request as ur
from pathlib import Path
from bs4 import BeautifulSoup

ROOT=Path(__file__).resolve().parents[1]
REPORT=ROOT/"reports/2026-electorate-source-discovery-batch2-20261130.json"
PAGES={
"宜兰县":"https://web.cec.gov.tw/ilec/article/66249",
"桃园市":"https://web.cec.gov.tw/tyec/article/66251",
"花莲县":"https://web.cec.gov.tw/hlec/article/66271",
"台中市":"https://web.cec.gov.tw/tcec/",
"基隆市":"https://web.cec.gov.tw/klec/article/list/4330",
"南投县":"https://web.cec.gov.tw/ntec/",
"新竹县":"https://web.cec.gov.tw/hcec/",
"嘉义市":"https://web.cec.gov.tw/cyec/",
"连江县":"https://web.cec.gov.tw/lcec/",
"澎湖县":"https://web.cec.gov.tw/phec/",
"金门县":"https://web.cec.gov.tw/kmec/",
}

def get(url,limit=12_000_000):
    if up.urlsplit(url).hostname not in {"web.cec.gov.tw","www.cec.gov.tw","info.cec.gov.tw"}: raise ValueError("nonofficial host")
    req=ur.Request(url,headers={"User-Agent":"Mozilla/5.0 IslandPaletteArchive/1.0"})
    with ur.urlopen(req,timeout=10) as response:
        if up.urlsplit(response.geturl()).hostname not in {"web.cec.gov.tw","www.cec.gov.tw","info.cec.gov.tw"}: raise ValueError("unexpected redirect")
        raw=response.read(limit+1)
        if len(raw)>limit: raise ValueError("size limit")
        return raw,response.geturl()
def links(raw,url):
    soup=BeautifulSoup(raw,"html.parser")
    out=[]
    for a in soup.find_all("a",href=True):
        href=up.urljoin(url,a["href"])
        if up.urlsplit(href).hostname not in {"web.cec.gov.tw","www.cec.gov.tw","info.cec.gov.tw"}:continue
        label=" ".join((a.get_text(" ",strip=True),a.get("title",""),a.get("aria-label",""))).strip()
        if re.search(r"/api/file/|\.pdf(?:$|\?)|/static/file/",href,re.I) or (("選舉人" in label or "選舉人數" in label) and ("公告" in label or "確定" in label)):
            out.append({"url":href,"label":label[:240]})
    return list({a["url"]:a for a in out}.values())
def page(item):
    name,url=item
    try:
        raw,final=get(url)
        return {"name":name,"url":final,"links":links(raw,final)}
    except Exception as e:return {"name":name,"url":url,"error":str(e)[:200],"links":[]}
def pdf(item):
    try:
        raw,url=get(item["url"])
        if not raw.startswith(b"%PDF"):raise ValueError("not a PDF")
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"doc.pdf";p.write_bytes(raw)
            result=subprocess.run(["pdftotext","-layout",str(p),"-"],check=True,capture_output=True,timeout=20)
        txt=result.stdout.decode("utf-8","replace")
        return {**item,"url":url,"sha256":hashlib.sha256(raw).hexdigest(),"text_length":len(txt),"text_preview":txt[:20000]}
    except Exception as e:return {**item,"error":str(e)[:200]}
def main():
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        first=list(pool.map(page,PAGES.items()))
    more=[]
    for p in first:
        for a in p["links"]:
            if re.search(r"/article/\d+(?:$|\?)",a["url"]) and "115" in a["label"] and "選舉人" in a["label"] and "候選人" not in a["label"]:
                more.append((p["name"],a["url"]))
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        second=list(pool.map(page,list(dict.fromkeys(more))[:20]))
    candidates={}
    for p in first+second:
        for a in p["links"]:
            if re.search(r"/api/file/|\.pdf(?:$|\?)|/static/file/",a["url"],re.I) and ("選舉人" in a["label"] or "確定" in a["label"] or "統計" in a["label"]) and "投票所別" not in a["label"]:
                candidates[a["url"]]={**a,"county":p["name"],"parent":p["url"]}
    with cf.ThreadPoolExecutor(max_workers=6) as pool:
        files=list(pool.map(pdf,list(candidates.values())[:35]))
    report={"year":2026,"purpose":"Source discovery only; no figures added to public snapshot","pages":first+second,"files":files}
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"pages":len(first+second),"attachments":len(files),"text_available":sum(f.get("text_length",0)>100 for f in files)},ensure_ascii=False))
if __name__=="__main__":main()
