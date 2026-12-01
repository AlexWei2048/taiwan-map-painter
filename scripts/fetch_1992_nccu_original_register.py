"""Retrieve the original NCCU 1992 regional register, without deriving rows from site data."""
import hashlib, json, re, urllib.request
from html.parser import HTMLParser
from pathlib import Path
OUT = Path("sources/history-legislative-1992-nccu-original-register-20261202.json")
URL = "https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J9AA%3AI8888888888iii%28%28"
class Table(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack=[]; self.rows=[]
    def handle_starttag(self, tag, attrs):
        if tag=="tr": self.stack.append([[],None])
        elif tag=="td" and self.stack: self.stack[-1][1]=[]
    def handle_data(self,data):
        if self.stack and self.stack[-1][1] is not None: self.stack[-1][1].append(data)
    def handle_endtag(self, tag):
        if tag=="td" and self.stack and self.stack[-1][1] is not None:
            row,cell=self.stack[-1]; row.append("".join(cell).strip()); self.stack[-1][1]=None
        elif tag=="tr" and self.stack: self.rows.append(self.stack.pop()[0])
def main():
    if OUT.exists(): return
    req=urllib.request.Request(URL,headers={"User-Agent":"Mozilla/5.0"})
    with urllib.request.urlopen(req,timeout=25) as resp: raw=resp.read()
    digits={c:i for i,c in enumerate("零一二三四五六七八九十")}
    for enc in ("utf-8-sig","cp950","big5"):
        try: html=raw.decode(enc)
        except UnicodeError: continue
        tab=Table(); tab.feed(html); records=[]; original=[]
        for row in tab.rows:
            if len(row)!=10: continue
            row=[re.sub(r"\s+","",v) for v in row]
            m=re.fullmatch(r"(.+?[縣市])(?:第([一二三四五六七八九十0-9]+)選(?:舉)?區)?",row[0])
            if not m or not row[2].isdigit() or row[8].upper() not in ("Y","N"): continue
            n=m[2] or "1"; district=int(n) if n.isdigit() else digits[n]
            votes=int(row[6].replace(",",""))
            records.append([m[1],district,int(row[2]),row[1],row[8].upper()=="Y",votes]); original.append(row)
        counties={r[0] for r in records}; districts={(r[0],r[1]) for r in records}
        if len(records)==330 and len(counties)==25 and len(districts)==27 and len({tuple(r[:3]) for r in records})==330:
            OUT.write_text(json.dumps({"schemaVersion":1,"scope":"NCCU direct historical register; not an independent underlying source","years":{"1992":{"candidateSource":URL,"candidateSha256":hashlib.sha256(raw).hexdigest(),"countyCount":25,"records":records,"rawRows":original}}},ensure_ascii=False,indent=2)+"\n",encoding="utf8")
            print("NCCU 1992 original register: 330 candidates, 25 counties, 27 districts")
            return
        print("Unexpected source rows",enc,len(records),len(counties),len(districts))
    raise ValueError("Original table not verified; no source file written")
if __name__=="__main__": main()
