#!/usr/bin/env python3
"""Reconcile the five cities with the 2010 CEC scope and first winner notices."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
from hashlib import sha256
from html import unescape
import json
from pathlib import Path
import re
from subprocess import check_output
import unicodedata

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
CITIES={"臺北市":"台北市","新北市":"新北市","臺中市":"台中市","臺南市":"台南市","高雄市":"高雄市"}
NFKC=lambda v: unicodedata.normalize("NFKC",v).replace("巿","市")
TOWN_MAP=str.maketrans(dict(w for w in (
   "區区 義义 內内 萬万 華华 門门 蘆芦 鶯莺 橋桥 樹树 峽峡 烏乌 來来 雙双 貢贡 "
   "龍龙 梧梧 棲栖 豐丰 東东 勢势 岡冈 霧雾 莊庄 軍军 頭头 後后 鹽盐 營营 學学 將将 鎮镇 "
   "歸归 關关 廟庙 瑪玛 龜龟 濃浓 蓮莲 彌弥 鳥鸟 興兴 鳳凤 園园"
).split()))
SCOPES_PDF_PAGE={("臺北市",1):2,("新北市",1):2,("新北市",6):3,("臺中市",1):3,("臺南市",1):4,("高雄市",1):4,("高雄市",6):5}
# Fold page-wraps and dot glyphs for comparison only. Preserve the transcribed form in the evidence.
def name_key(name):
    return "".join(re.sub(r"[‧．·・.]",".",NFKC(name)).split())

def read_scope(raw):
    sections=re.findall(r"<pre>(.*?)</pre>",raw,re.S)
    section=next(x for x in sections if "北投區、士林區" in x and "那瑪夏區" in x)
    dp=2
    city_iter=iter(CITIES)
    rows=[]
    lines=unescape(section).splitlines()
    def cells(t):
        return [re.sub(r"\s+","",v) for v in t.strip().strip("│").split("│")]
    for pos,line in enumerate(lines):
        c=cells(line)
        if len(c)!=6 or not (m:=re.fullmatch(r"第(\d+)選舉區",c[1])):
            continue
        district=int(m[1])
        if district==1:
            city=next(city_iter)
        dp=SCOPES_PDF_PAGE.get((city,district),dp)
        scope=c[2]
        for line2 in lines[pos+1:]:
            z=cells(line2)
            if len(z)!=6 or z[1] or any(z[j] for j in [3,4,5]):
                break
            scope+=z[2]
        rows.append(dict(city_as_printed=city,district=district,scope_as_printed=scope,
                         seats=int(c[3]),reserved_seats=int(c[4]),official_pdf_page=dp))
    return rows

# The roster prints these names on several lines around the gender/vote row. The variant-glyph
# entry was checked in the rendered gazette table (glyph omitted by pdftotext), not inferred.
VISUAL_REPAIRS={
    ("新北市",5,2590):("宋進財 Falong．Opa","adjacent_lines"),
    ("新北市",5,1995):("夷將．拔路兒 Icyang．Parod","adjacent_lines"),
    ("高雄市",10,16245):("周鍾㴴","glyph_visible_in_scan_text_layer_omission"),
    ("高雄市",11,1876):("俄鄧．殷艾 Eteng．Ingay","adjacent_lines"),
    ("高雄市",11,1736):("柯路加 Istanba Ciban","adjacent_lines"),
    ("高雄市",11,1240):("伊斯坦大．貝雅夫．正福 Istanda．Paingav","adjacent_lines"),
    ("高雄市",11,1509):("孫慶龍 Tanobake．Apaolithi","adjacent_lines"),
}
def read_winners(gazette,scopes):
    text=NFKC(check_output(["pdftotext","-layout",str(gazette),"-"],text=True))
    rx=re.compile(r"^(.+?)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(.*?)\s*([\d,]+)\s*$")
    district_pattern=r"第\s*(\d+)\s*選舉區"
    city=None
    by=defaultdict(list)
    marks={}
    for page,p in enumerate(text.split("\f"),1):
        for j,line in enumerate(p.splitlines(),1):
            if m:=re.fullmatch(r"\s*[一二三四五]、(\S+市)第\s*\d+\s*屆議員選舉當選人名單[:：]\s*",line):
                city=m[1]
            if city and (m:=re.search(district_pattern,line)):
                marks[(city,int(m[1]))]=(page,j)
            if city and (m:=rx.fullmatch(line)):
                name,sex,party,v=m.groups()
                name="".join(re.sub(district_pattern,"",name).split())
                votes=int(v.replace(",",""))
                item=dict(name_as_printed=name,gender=sex,recommendation_as_printed="".join(party.split()) or None,
                          votes=votes,pdf_page=page,printed_page=31324+page,text_line=j)
                if (key:=(city,page,votes)) in VISUAL_REPAIRS:
                    item["name_on_text_row"]=name
                    item["name_as_printed"],item["name_transcription_method"]=VISUAL_REPAIRS[key]
                by[city].append(item)
    result=[]
    for s in scopes:
        city,num=s["city_as_printed"],s["district"]
        rows=by[city][:s["seats"]]
        by[city]=by[city][s["seats"]:]
        assert len(rows)==s["seats"]
        marker=marks[(city,num)]
        assert (rows[0]["pdf_page"],rows[0]["text_line"]-2)<=marker<=(rows[-1]["pdf_page"],rows[-1]["text_line"]+1),(city,num,marker)
        result.extend(dict(city_as_printed=city,district=num,**r) for r in rows)
    assert all(not v for v in by.values()) and len(result)==314
    return result

a=ArgumentParser(description=__doc__)
a.add_argument("--originals",type=Path,help="Verify actual sources and re-extract both notices.")
a.add_argument("--generate",action="store_true")
args=a.parse_args()
out=HERE/"evidence.json"
if args.originals:
    files={f:args.originals/f for f in ["official.pdf","notice.htm","gazette-council.pdf","cec-winners.pdf","press.pdf"]}
    hashes={f:sha256(p.read_bytes()).hexdigest() for f,p in files.items()}
    scopes=read_scope(files["notice.htm"].read_text())
    winners=read_winners(files["gazette-council.pdf"],scopes)
    if args.generate:
        data={"schema_version":1,"election_date":"2010-11-27","election_id":"2010-council",
              "scope_notice":"中選務字第0993100192號","winner_notice":"中選務字第0993100297號（行政院公報該號印載）",
              "sources_by_filename":{
                  "official.pdf":"https://web.cec.gov.tw/api/file/2ff2c07a-bddb-4a4c-a271-7b6115ed9883.pdf",
                  "notice.htm":"https://web.law.ntpc.gov.tw/Scripts/PrintFLAWDOC03.aspx?ecase=%E4%B8%AD%E9%81%B8%E5%8B%99&ecode=D00200&eno=0993100192&rtype=E",
                  "gazette-council.pdf":"https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg016236/ch02/type3/gov15/num4/OEg.pdf",
                  "cec-winners.pdf":"https://web.cec.gov.tw/api/file/16496e7c-f4eb-4fc0-8054-b88177c9ddea.pdf",
                  "press.pdf":"https://web.cec.gov.tw/api/file/4f2e89ed-8577-433a-b646-87c7c48abde7.pdf"},
              "sha256_by_filename":hashes,"scope_rows":scopes,"winner_rows":winners}
        out.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
data=json.loads(out.read_text())
if args.originals:
    assert data["scope_rows"]==scopes and data["winner_rows"]==winners and data["sha256_by_filename"]==hashes

d=json.loads((ROOT/"assets/history-local-2010.json").read_text())
overlay=json.loads((ROOT/"assets/history-local-council-supplement.json").read_text())["years"]["2010"]["quotas"]
cs={(r["county_name"],r["district_number"]):r for r in d["contests"] if r["election_id"]=="2010-council"}
reg=defaultdict(set)
for r in cs.values():
    if r["electorate"]=="regional":reg[r["county_name"]].update(r["scope_names"])
assert len(cs)==len(data["scope_rows"])==69
count=Counter()
for s in data["scope_rows"]:
    city=CITIES[s["city_as_printed"]]
    c=cs[(city,s["district"])]
    scope=s["scope_as_printed"]
    kind="plains" if "平地原住民" in scope else "mountain" if "山地原住民" in scope else "regional"
    assert c["election_date"]==data["election_date"] and c["electorate"]==kind
    assert c["seats"]==s["seats"] and overlay[c["contest_id"]]==s["reserved_seats"]
    if re.fullmatch(r"居住.+市之[平山]地原住民",scope):
        expected=reg[city]
        count["citywide_electorate"]+=1
    else:
        expected=set(re.sub(r"^居住|之[平山]地原住民$","",scope).translate(TOWN_MAP).split("、"))
        count["explicit_district_list"]+=1
    assert expected==set(c["scope_names"]),(city,s["district"],expected-set(c["scope_names"]),set(c["scope_names"])-expected)
assert count=={"citywide_electorate":9,"explicit_district_list":60}
winners=defaultdict(dict)
for r in d["candidacies"]:
    if r["elected_official"]:
        winners[r["contest_id"]][name_key(r["candidate_name_official"])]=r
seen=set()
parties=Counter()
for w in data["winner_rows"]:
    c=cs[(CITIES[w["city_as_printed"]],w["district"])]
    cid=c["contest_id"]
    k=name_key(w["name_as_printed"])
    assert (cid,k) not in seen
    seen.add((cid,k))
    r=winners[cid].get(k)
    assert r and (r["gender"],r["votes"])==(w["gender"],w["votes"]),(cid,w)
    if w["recommendation_as_printed"] is not None:
        assert r["party_name_official"]==w["recommendation_as_printed"],(cid,w,r["party_name_official"])
        parties["printed"]+=1
    else:
        assert r["party_name_official"] in ("無","無黨籍及未經政黨推薦","無黨籍"),(cid,w)
        parties["blank"]+=1
assert len(seen)==sum(len(winners[r["contest_id"]]) for r in cs.values())==314
assert Counter(w["city_as_printed"] for w in data["winner_rows"])=={
    "臺北市":62,"新北市":66,"臺中市":63,"臺南市":57,"高雄市":66}
assert sum(s["reserved_seats"] for s in data["scope_rows"])==sum(overlay.values())
print(f"69 matched legal scopes/seat/quotas, 314 matched winners/sex/votes; {parties['printed']} explicit and {parties['blank']} blank recommendation cells.")
