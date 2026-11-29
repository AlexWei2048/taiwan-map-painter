"""Collect page-level evidence for missing 1994 Yunlin township results.
This is evidence discovery only; it never writes a public election snapshot.
"""
import json,re,hashlib,io
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.parse import urlsplit,urljoin
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup
import fitz
ROOT=Path(__file__).resolve().parents[1]
QUEUE=json.loads((ROOT/"reports/1994-township-backfill-queue.json").read_text())
towns=[t["town"] for t in QUEUE["tasks"] if t["county"]=="雲林縣"]
# The Huwei index is an official, publicly linked source. Do not guess attachment IDs.
INDEX="https://huwei.yunlin.gov.tw/News_Content.aspx?n=20485&s=456497"
HOSTS={"huwei.yunlin.gov.tw","ws.yunlin.gov.tw"}
def get(url,max_bytes=50000000):
    if urlsplit(url).scheme!="https" or urlsplit(url).hostname not in HOSTS:raise ValueError("unexpected host")
    with urlopen(Request(url,headers={"User-Agent":"IslandPaletteHistoricalAudit/1.0"}),timeout=35) as f:
        if urlsplit(f.geturl()).hostname not in HOSTS:raise ValueError("unexpected redirect")
        b=f.read(max_bytes+1)
    if len(b)>max_bytes:raise ValueError("download exceeds size limit")
    return b
links={}
errors=[]
try:
    html=get(INDEX,3000000)
    soup=BeautifulSoup(html,"html.parser")
    for a in soup.find_all("a",href=True):
        url=urljoin(INDEX,a["href"])
        if urlsplit(url).hostname!="ws.yunlin.gov.tw":continue
        parent=a.find_parent("li")
        label=" ".join((parent or a).stripped_strings)
        if "統計年報" in label and re.search(r"11[0-3]年",label) and ("pdf" in label.lower() or "pdf" in url.lower()):links[url]=label
except Exception as e:errors.append(str(e))
# Direct official attachment URLs exposed by the index; useful if index retrieval fails.
links.setdefault("https://ws.yunlin.gov.tw/Download.ashx?n=6JmO5bC%2B6Y6uMTEz5bm057Wx6KiI5bm05aCxLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNTMyL3JlbGZpbGUvMjA5MTgvNDU2NDk3LzZlMzBhMjJhLTgzZTAtNDlmMC04MmQ5LWEyMmY3Y2VlMWI3Ni5wZGY%3D","虎尾鎮113年統計年報")
links.setdefault("https://ws.yunlin.gov.tw/Download.ashx?n=MTEw5bm05YWs5YuZ57Wx6KiI5bm05aCxLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNTMyL3JlbGZpbGUvMjA5MTgvNDU2NDk3L2RiZDE5NGY1LWUwODktNDNjYS04MTAzLTM1ZTVhNTQ2MTdkYi5wZGY%3D","虎尾鎮110年統計年報")
def inspect(item):
    url,label=item
    r={"url":url,"label":label,"town":"虎尾鎮","pages":[]}
    try:
        raw=get(url);r["sha256"]=hashlib.sha256(raw).hexdigest()
        doc=fitz.open(stream=raw,filetype="pdf")
        r["page_count"]=len(doc)
        for i,p in enumerate(doc):
            t=p.get_text()
            n=re.sub(r"\s+","",t)
            if not ("鎮長選舉" in n or "TownshipChief" in n or "83/1/29" in n or "83/01/29" in n or "83/0129" in n):continue
            for j in range(max(0,i-1),min(len(doc),i+2)):
                if any(x["page"]==j+1 for x in r["pages"]):continue
                # Extract only table-related page text, not entire publication.
                r["pages"].append({"page":j+1,"text":doc[j].get_text()[:9000]})
        r["pages"].sort(key=lambda x:x["page"])
    except Exception as e:r["error"]=str(e)[:500]
    return r
with ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(inspect,sorted(links.items())))
out={"date":"2026-11-30","year":1994,"county":"雲林縣","missing_towns":towns,"index_url":INDEX,"index_errors":errors,"sources":results,"status":"evidence_only_pending_manual_review","note":"No data are published from this report. Check historical dates, identity, vote arithmetic, and original page before merging."}
p=ROOT/"reports/1994-yunlin-huwei-source-discovery-20261130.json"
p.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(json.dumps({"files":len(results),"with_pages":sum(bool(x["pages"]) for x in results)},ensure_ascii=False))
