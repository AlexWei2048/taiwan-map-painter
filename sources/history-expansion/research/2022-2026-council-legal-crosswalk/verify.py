#!/usr/bin/env python3
"""Rebuild crosswalk from CEC original tables and Executive Gazette. Needs pdftotext."""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import unicodedata
from urllib.request import urlopen
from xml.etree import ElementTree as ET

HERE=Path(__file__).parent
API="https://web.cec.gov.tw/api/file/"
SOURCES=[
 ("2022.pdf",API+"72529fa8-25c6-4260-bcbc-7de268017766.pdf","1113150255","becab69e962574306eb572633e72a820d9f1bbf58b33d66fdc03c0d40aaa3bfb"),
 ("2025.pdf","https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg031185/ch02/type3/gov15/num2/Eg.pdf","1143150729","2cb3caf5372190e13b38ee7137c76b2004a47c1bedad37dcfc13f01bd1d87ca6"),
 ("2026.pdf",API+"45d8e965-f63a-46d5-b636-7d81e47cf4d1.pdf","1153150253","827bd5169868721cd45186c88ddc4206e17d6f202be07d02ebba80797b144629"),
]
# page span, index in first page of the first '第1選舉區', county, old dist count
CASES={
 "10004":("新竹縣","新竹县",13, [7],[7,8],0,0),
 "10007":("彰化縣","彰化县",9,[8],[8],1,1),
 "10009":("雲林縣","云林县",6,[9],[9],0,1),
 "10017":("基隆市","基隆市",8,[13],[14],3,0),
 "10018":("新竹市","新竹市",6,[13,14,15],[14,15],4,1),
}
ADDITIONS={("10007",10),("10009",7),("10009",8),("10017",9),("10018",7)}

def text(p):
 return subprocess.check_output(["pdftotext","-layout",str(p),"-"]).decode()

def compact(val):
 return re.sub(r"\s+","",val)

def extract_2025(p):
 d={}; pages={}; current=None
 code={v[0]:k for k,v in CASES.items()}
 for page_no, page in enumerate(text(p).split("\f"),1):
  for line in page.splitlines()[1:]: # repeated gazette running header
   l=compact(unicodedata.normalize("NFKC",line))
   if l.startswith("二、依公職"):
    return d,pages
   m=re.fullmatch(r"\([一二三四五]\)(.+)",l)
   if m and m[1] in code:
    current=code[m[1]]; continue
   n=re.match(r"(\d+)、第(\d+)選舉區:(.*)",l)
   if current and n:
    assert n[1]==n[2]
    key=(current,int(n[1])); d[key]=n[3]; pages[key]=[page_no]
   elif current and l:
    assert not d[key].endswith("。")
    d[key]+=l
    if page_no not in pages[key]: pages[key].append(page_no)
 raise ValueError("Missing conditional final paragraph")

def original_tables(p):
 root=ET.fromstring(subprocess.check_output(["pdftotext","-bbox-layout",str(p),"-"]))
 return [[(float(x.get('xMin')),float(x.get('yMin')),x.text or "") for x in a.findall(".//{*}word")] for a in root.findall(".//{*}page")]

def seat_rows(table,pages,first,n):
 out=[]
 for page in pages:
  rows=defaultdict(list)
  for x,y,s in table[page-1]:
   rows[round(y,1)].append((x,s))
  for ypos, row in sorted(rows.items()):
   desc=compact("".join(s for x,s in sorted(row) if 130<x<197))
   m=re.fullmatch(r"第(\d+)選舉區",desc)
   if m:
    row=[(x,s) for x,y,s in table[page-1] if abs(y-ypos)<2.0]
    seats=[int(s) for x,s in row if 345<x<378 and s.isdigit()]
    quota=[int(s) for x,s in row if 400<x<441 and s.isdigit()]
    assert len(seats)==1 and len(quota)<=1,(page,row)
    out.append((int(m[1]),seats[0],quota[0] if quota else None,page))
 start=[i for i,x in enumerate(out) if x[0]==1 and x[-1]==pages[0]][first]
 result=out[start:start+n]
 assert [x[0] for x in result]==list(range(1,n+1)),result
 return result

def scope_column(table, pages):
 return "".join(s for page in pages for x,y,s in sorted(table[page-1],key=lambda a:(round(a[1],1),a[0])) if 208<x<314 and not s.isdigit())

def verify(root, raw):
 for filename,url,doc,sha in SOURCES:
  p=raw/filename
  if not p.exists():
   with urlopen(url,timeout=30) as r: p.write_bytes(r.read())
  assert sha256(p.read_bytes()).hexdigest()==sha,(filename,doc)
 ch, page2025=extract_2025(raw/"2025.pdf")
 old_tables=original_tables(raw/"2022.pdf"); new_tables=original_tables(raw/"2026.pdf")
 report=json.loads((root/"reports/2026-council-district-notice.json").read_text())
 manifest=json.loads((root/"assets/history-council-districts-2022.json").read_text())
 live=json.loads((root/"assets/history-2026.json").read_text())
 live_council={x["contest_id"]:x for x in live["contests"] if x["election_id"]=="2026-council"}
 tasks=json.loads((root/"reports/backfill-task-library.json").read_text())["records"]
 city_assets=json.loads((root/"assets/history-hsinchu-geography-2022.json").read_text())["features"]
 counties=[]
 for code,(county,cn,old_count,pold,pnew,oldfirst,newfirst) in CASES.items():
  new=next(x["districts"] for x in report["counties"] if x["county"]==county)
  assert len(new)==len([c for c,i in ch if c==code])
  old={x["number"]:x for x in manifest["rows"] if x["county"]==county}
  assert len(old)==old_count
  o=seat_rows(old_tables,pold,oldfirst,len(old))
  n=seat_rows(new_tables,pnew,newfirst,len(new))
  col_old=scope_column(old_tables,pold); col_new=scope_column(new_tables,pnew)
  # Ordered scope checks use the geographic column of the PDFs, not rendered maps.
  start_old=0; start_new=0; records=[]
  for (i,seats,women,page),(key,kind,scope,d_seats,d_women,shared) in zip(n,new):
   literal=ch[(code,i)].removesuffix("。")
   assert re.sub(r"等\d+(?:個)?里$","",literal)==scope,(scope,literal)
   start_new=col_new.index(scope,start_new)+len(scope)
   current=live_council[key]
   assert (kind,seats)==(current["electorate"],current["seats"]) and seats==d_seats
   assert d_women==current["reserved_seats"]
   if women is None:
    assert code=="10004" and i in (13,14) and d_women==0 and len(shared)==2
   else:
    assert women==d_women
   prior=None if (code,i) in ADDITIONS else (max(1,i-1) if code=="10004" else i)
   relation="new_electorate" if prior is None else "split" if code=="10004" and i in (1,2) else "same_scope_renumbered" if prior!=i else "same_scope"
   old_ref=None
   if prior is not None:
    old_number,old_seats,old_women,old_page=o[prior-1]
    assert old_number==prior and old[prior]["seats"]==old_seats
    if old_women is None:
     assert code=="10004" and prior in (12,13) and old[prior]["womenReserved"]==0
    else:
     assert old[prior]["womenReserved"]==old_women
    old_scope="竹北市" if relation=="split" else scope
    if relation!="split" or i==1:
     start_old=col_old.index(old_scope,start_old)+len(old_scope)
    old_scope_pages=([13,14] if prior==1 else [14] if prior<5 else [15]) if code=="10018" else [old_page]
    old_ref=dict(district=prior,assetId=old[prior]["id"],scope=old_scope,seats=old_seats,reserved=old[prior]["womenReserved"],scopePages=old_scope_pages,seatPage=old_page)
    if code=="10018" and i<6:
     feat=next(f for f in city_assets if f["number"]==i)
     assert feat["scopeVillages"]==scope.split("、")
     old_ref["existing2022VillageCodes"]=feat["villageIds"]
   scope_pages=([14,15] if i==3 else [14] if i<3 else [15]) if code=="10018" else [page]
   rec=dict(district=i,assetId=key,electorate=kind,relation=relation,old2022=old_ref,change2025={"scopeLiteral":literal,"page":page2025[(code,i)],"conditional":(code,i) in ADDITIONS},new2026={"scope":scope,"seats":seats,"reserved":d_women,"sharedQuotaGroup":shared,"scopePages":scope_pages,"seatPage":page})
   if relation=="split":
    rec["new2026"]["villagesWithinZhubei"]=scope.removeprefix("竹北市").split("、")
   records.append(rec)
  if code=="10004":
   # One merged zero cell across the two mountain constituencies, never two quotas.
   assert [s for x,y,s in old_tables[6] if 410<x<425 and 550<y<660 and s.isdigit()]==["0"]
   assert [s for x,y,s in new_tables[6] if 410<x<430 and y>692 and s.isdigit()]==["0"]
   a,b=(r["new2026"]["villagesWithinZhubei"] for r in records[:2])
   assert (len(a),len(b),len(set(a+b)))==(15,16,31)
   assert records[8]["old2022"]["seats"]==6 and records[8]["new2026"]["seats"]==5
  if code=="10018":
   villages=[x for r in records[:5] for x in r["new2026"]["scope"].split("、")]
   assert len(villages)==122 and len(set(villages))==122
  linked={x["old2022"]["district"] for x in records if x["old2022"]}
  assert linked==set(old)
  ids={str(x["year"]):x["taskId"] for x in tasks if x["year"] in (2022,2026) and x["office"]=="council" and x["field"]=="boundary_verification" and x["county"]==cn}
  assert len(ids)==2,(county,ids)
  counties.append(dict(county=county,countyCode=code,taskIds=ids,seats2022=sum(r[1] for r in o),seats2026=sum(r[1] for r in n),oldDistricts=len(o),newDistricts=len(n),districts=records))
 assert [sum(x[k] for x in counties) for k in ["oldDistricts","newDistricts","seats2022","seats2026"]]==[42,48,199,204]
 return dict(schemaVersion=1,verifiedDate="2026-12-07",asOfMain="90323fec859265119944fbd1abf00d022fb92145",sourceDocs=[dict(filename=f,url=u,documentNumber=d,sha256=s) for f,u,d,s in SOURCES],counties=counties)

if __name__=="__main__":
 raw=Path(sys.argv[1]); raw.mkdir(parents=True,exist_ok=True)
 result=verify(Path.cwd(),raw)
 output=json.dumps(result,ensure_ascii=False,indent=2)+"\n"
 p=HERE/"crosswalk.json"
 if "--write" in sys.argv: p.write_text(output)
 else: assert p.read_text()==output
 print("42 old / 48 new; 31 Zhubei villages; 122 Hsinchu City villages; 199 -> 204 seats")
