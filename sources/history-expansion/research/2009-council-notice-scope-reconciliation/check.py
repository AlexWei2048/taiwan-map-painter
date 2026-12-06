#!/usr/bin/env python3
"""Validate 2009 legal-text boundaries, seats, and quotas; optionally reproduce from the government HTML."""
import argparse
from collections import Counter
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
e=json.loads((HERE/"evidence.json").read_text())
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--notice-html",type=Path)
parser.add_argument("--official-pdf",type=Path)
parser.add_argument("--minutes-pdf",type=Path)
opt=parser.parse_args()

class Pre(HTMLParser):
    def __init__(self):
        super().__init__()
        self.level=0
        self.data=[]
    def handle_starttag(self,tag,attrs):
        if tag=="pre": self.level+=1
        if tag=="br" and self.level: self.data.append("\n")
    def handle_endtag(self,tag):
        if tag=="pre":
            self.level-=1
            self.data.append("\n")
    def handle_data(self,value):
        if self.level: self.data.append(value)

def read_rows(content):
    """Preserve raw blank quota cells; their shared meaning is verified against the official PDF."""
    p=Pre()
    p.feed(content)
    lines="".join(p.data).splitlines()
    rows=[]
    county=None
    def cells(line):
        return [re.sub(r"\s+","",s) for s in line.strip().strip("│").split("│")]
    for i,line in enumerate(lines):
        c=cells(line)
        if len(c)<2 or not (m:=re.fullmatch(r"第(\d+)選舉",c[1])):
            continue
        assert len(c)==6 and c[3].isdigit() and (not c[4] or c[4].isdigit())
        county=c[0] or county
        parts=[c[2]]
        for following in lines[i+1:]:
            v=cells(following)
            if len(v)!=6 or v[1] not in ("","區") or any(v[j] for j in (3,4,5)):
                break
            parts.append(v[2])
        rows.append((county,int(m[1]),int(c[3]),int(c[4]) if c[4] else None,"".join(parts),i+1))
    return rows

for a,k in [(opt.notice_html,"official_html_reprint"),(opt.official_pdf,"cec_issued_pdf"),(opt.minutes_pdf,"cec_minutes_pdf")]:
    if a:
        assert sha256(a.read_bytes()).hexdigest()==e["sources"][k]["sha256"]
if opt.notice_html:
    raw=read_rows(opt.notice_html.read_text())
    expect=[(x["county_as_printed"],x["district_number"],x["seats_as_printed"],
             x["quota_cell_in_html"],x["scope_as_printed"],x["text_row"]) for x in e["districts"]]
    assert raw==expect

norm=str.maketrans(dict(x for x in (
  "縣县 蘭兰 鎮镇 鄉乡 壯壮 圍围 關关 頭头 羅罗 蘇苏 臺台 東东 豐丰 榮荣 蓮莲 萬万 車车 長长 濱滨 鹽盐 門门 樹树 瑪玛 內内 邊边 園园 來来 獅狮 恆恒 滿满 綠绿 嶼屿 寧宁 烏乌 連连 義义 莊庄 寶宝 雙双 崙仑 後后 銅铜 鑼锣 灣湾 霧雾 龍龙 橋桥 楊杨 觀观 龜龟 壽寿 賓宾 員员 峯峰 達达 宮宫 華华 馬马 鶯莺 鳳凤 廣广 國国 愛爱 廟庙 線线 雲云 開开 麗丽 濁浊 歸归 農农 興兴 貢贡 勞劳 魚鱼 總总 鳥鸟 臨临 棗枣 號号 煙烟 崑昆 島岛 復复 樂乐 蓋盖 舊旧 懷怀 營营 楓枫 聖圣 編编 鐵铁 館馆 鐘钟 壘垒 劍剑 銀银 結结 蘆芦 壢坜 橫横 裡里 壇坛 間间 庫库 勢势 麥麦 腳脚 巒峦 頂顶 區区 坵丘 賢贤 親亲 蓮莲 潛潜 禮礼 鵬鹏 葉叶 錦锦 軍军"
).split()))
raw=json.loads((ROOT/"assets/history-local-2009.json").read_text())
overlay=json.loads((ROOT/"assets/history-local-council-supplement.json").read_text())["years"]["2009"]
contests={r["contest_id"]:r for r in raw["contests"] if r["election_id"]=="2009-council"}
assert set(contests)=={d["contest_id"] for d in e["districts"]}
reg={}
for c in contests.values():
    if c["electorate"]=="regional": reg.setdefault(c["county_name"],set()).update(c["scope_names"])

grouped={cid:g["id"] for g in e["merged_quota_cells"] for cid in g["contestIds"]}
assert len(grouped)==sum(len(g["contestIds"]) for g in e["merged_quota_cells"])==23
assert {g["id"]:(g["reserved"],g["contestIds"]) for g in e["merged_quota_cells"]}=={
    g["id"]:(g["reserved"],g["contestIds"]) for g in overlay["sharedQuotaGroups"]}
counties={}
local_quotas={}
counts=Counter()
for d in e["districts"]:
    cid=d["contest_id"]
    c=contests[cid]
    scope=d["scope_as_printed"]
    kind=d["scope_kind"]
    side="plains" if "平地原住民" in scope else "mountain" if "山地原住民" in scope else "regional"
    assert side==c["electorate"]==d["electorate"]
    assert c["county_name"]==d["county_as_printed"].translate(norm)
    assert c["seats"]==d["seats_as_printed"] and c["district_number"]==d["district_number"]
    assert c["election_date"]==e["election_date"]
    region=counties.setdefault(c["county_name"],dict(districts=0,seats=Counter(),quotas=Counter()))
    region["districts"]+=1
    region["seats"][side]+=d["seats_as_printed"]
    if kind=="villages":
        expected=set(scope.rstrip("。").translate(norm).split("、"))
        assert len(expected)==len(overlay["districts"][cid]["villages"])
        actual=set(overlay["districts"][cid]["villages"])
        counts["village_memberships"]+=len(actual)
    else:
        actual=set(c["scope_names"])
        if kind=="countywide_electorate":
            expected=reg[c["county_name"]]
        else:
            expected=set(re.split("[、及]",re.sub(r"^居住|之[平山]地原住民|。","",scope.translate(norm))))
    assert expected==actual,(cid,expected-actual,actual-expected)
    counts[kind]+=1
    if cid in grouped:
        assert d["shared_quota_group_id"]==grouped[cid] and d["district_reserved_seats"] is None
        assert cid not in overlay["quotas"]
    else:
        q=d["district_reserved_seats"]
        assert q==d["quota_cell_in_html"] and 0<=q<=c["seats"]
        local_quotas[cid]=q
        region["quotas"][side]+=q

for g in e["merged_quota_cells"]:
    region=counties[g["county"]]
    side=g["electorate"]
    assert all(contests[c]["electorate"]==side for c in g["contestIds"])
    assert [d["quota_cell_in_html"] for d in e["districts"] if d["contest_id"] in g["contestIds"]]==[g["reserved"]]+[None]*(len(g["contestIds"])-1)
    region["quotas"][side]+=g["reserved"]

assert local_quotas==overlay["quotas"]
assert counts=={"town_list":129,"countywide_electorate":10,"villages":5,"village_memberships":120}
assert len(contests)==144 and sum(c["seats"] for c in contests.values())==592
assert sum(local_quotas.values())+sum(g["reserved"] for g in e["merged_quota_cells"])==102
assert set(counties)==set(e["county_totals_from_minutes"])
for county,expected in e["county_totals_from_minutes"].items():
    kinds=("regional","plains","mountain")
    actual=counties[county]
    assert [actual["districts"],*[actual["seats"][k] for k in kinds],*[actual["quotas"][k] for k in kinds]]==expected,county
print("144 legal textual scopes (129 township lists, 10 countywide electorates, five city districts/120 village memberships); 592 seats, 121 local quota cells and five merged cells, totalling 102.")
