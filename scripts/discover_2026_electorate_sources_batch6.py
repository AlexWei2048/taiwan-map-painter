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
REPORT=ROOT/"reports/2026-electorate-source-discovery-batch6-20261130.json"
PAGES={
"金门县":"https://web.cec.gov.tw/kmec/article/66144",
"南投县":"https://web.cec.gov.tw/ntec/article/list/500",
"澎湖县":"https://web.cec.gov.tw/phec/article/list/4270?page=1",
"新竹县":"https://web.cec.gov.tw/hccec/article/list/3999",
"嘉义市":"https://web.cec.gov.tw/cyec/sitemap",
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
    diagnostics=[]
    for a in soup.find_all(["a","button","li","div","span"]):
        label=" ".join((a.get_text(" ",strip=True),str(a.get("title","")),str(a.get("aria-label","")))).strip()
        if len(label)>450: continue
        norm=re.sub(r"\s+","",label)
        match="選舉人" in norm and ("公告" in norm or "確定" in norm or "人數" in norm) and "候選人" not in norm
        central=url.endswith("/central/article/66268") and norm in {"南投縣","澎湖縣","嘉義市","金門縣","新竹縣","連江縣","雲林縣","彰化縣","桃園市","花蓮縣"}
        vals=[str(v) for k,v in a.attrs.items() if k in {"href","onclick","data-url","data-href","data-link","data-target","routerlink","data-id"}]
        for val in vals:
            for candidate in re.findall(r"(?:https?://(?:web|www|info)\.cec\.gov\.tw)?/(?:[a-z]+/)?(?:article/\d+|menu/[\w-]+|api/file/[\w.-]+|static/file/[\w.-]+)",val,re.I):
                href=up.urljoin(url,candidate)
                if up.urlsplit(href).hostname not in {"web.cec.gov.tw","www.cec.gov.tw","info.cec.gov.tw"}:continue
                if match or central or re.search(r"/api/file/|/static/file/",href):
                    out.append({"url":href,"label":label[:240]})
        if match or central:
            diagnostics.append({"label":label[:240],"tag":a.name,"attributes":{k:str(v)[:250] for k,v in a.attrs.items()},"html":str(a)[:600]})
    return list({a["url"]:a for a in out}.values()),diagnostics[:35]
def hydration(raw,url):
    soup=BeautifulSoup(raw,"html.parser")
    node=soup.find("script",id="__NUXT_DATA__")
    if not node:return [],{"status":"missing_nuxt_data"}
    data=json.loads(node.get_text())
    if not isinstance(data,list):return [],{"status":"unexpected_schema"}
    def deref(v):
        if type(v)==int and 0<=v<len(data):return data[v]
        return v
    found=[]; diag=[]
    for d in data:
        if not isinstance(d,dict):continue
        vals={k:deref(v) for k,v in d.items()}
        labels=[v for v in vals.values() if isinstance(v,str)]
        for label in labels:
            norm=re.sub(r"\s+","",label)
            if not ("選舉人" in norm and "人數" in norm and "公告" in norm and "候選人" not in norm and ("115" in norm or "第12屆市長" in norm)):continue
            simple={k:v for k,v in vals.items() if isinstance(v,(str,int,float,bool)) or v is None}
            diag.append({"label":label[:260],"record":{k:str(v)[:300] for k,v in simple.items()}})
            for k,v in simple.items():
                if not isinstance(v,str):continue
                for path in re.findall(r"(?:https?://(?:web|www|info)\.cec\.gov\.tw)?/(?:[a-z]+/)?(?:article/\d+|api/file/[\w.-]+)",v):
                    href=up.urljoin(url,path)
                    if up.urlsplit(href).hostname in {"web.cec.gov.tw","www.cec.gov.tw","info.cec.gov.tw"}:found.append({"url":href,"label":label[:240]})
            # Explicit Nuxt navigation type and path, recovered from public sitemap.
            typ=str(simple.get("directType",""))
            path=str(simple.get("directPath",""))
            site=up.urlsplit(url).path.split("/")[1]
            if typ=="005" and path.isdigit():
                found.append({"url":f"https://web.cec.gov.tw/{site}/article/{path}","label":label[:240]})
            if typ=="006" and re.fullmatch(r"[0-9a-f-]{36}\.pdf",path):
                found.append({"url":f"https://web.cec.gov.tw/api/file/{path}","label":label[:240]})
            # Article identifiers must be explicit and carry a matching title.
            for k in ("articleId","articleID","article_id","ArticleId","articleNo"):
                v=simple.get(k)
                if str(v).isdigit() and int(v)>60000:
                    site=up.urlsplit(url).path.split("/")[1]
                    found.append({"url":f"https://web.cec.gov.tw/{site}/article/{v}","label":label[:240]})
    return found,{"status":"parsed","entries":len(data),"matched_records":diag[:50]}
def page(item):
    name,url=item
    try:
        raw,final=get(url)
        found,diag=links(raw,final)
        extra,hydration_diag=hydration(raw,final)
        found=list({a["url"]:a for a in found+extra}.values())
        return {"name":name,"url":final,"links":found,"hydration":hydration_diag,"html_size":len(raw)}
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
            if re.search(r"/(?:article/\d+|menu/[\w-]+)$",a["url"]) and a["url"]!=p["url"]:
                more.append((p["name"],a["url"]))
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        second=list(pool.map(page,list(dict.fromkeys(more))[:24]))
    third_urls=[]
    seen={p["url"] for p in first+second}
    for p in second:
        for a in p["links"]:
            if re.search(r"/article/\d+$",a["url"]) and a["url"] not in seen:
                third_urls.append((p["name"],a["url"]))
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        third=list(pool.map(page,list(dict.fromkeys(third_urls))[:20]))
    second+=third
    candidates={"https://web.cec.gov.tw/api/file/a657124f-2021-45ba-8995-f37123202d43.pdf":{"county":"嘉义市","url":"https://web.cec.gov.tw/api/file/a657124f-2021-45ba-8995-f37123202d43.pdf","label":"嘉義市選舉人人數公告","parent":"https://web.cec.gov.tw/cyec/sitemap"}}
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
