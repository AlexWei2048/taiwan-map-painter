"""Validate gazette transcriptions and compare them with the current project records."""
import argparse,csv,hashlib,json
from decimal import Decimal
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
load=lambda path:json.loads((ROOT/path).read_text())
p=argparse.ArgumentParser()
p.add_argument("--original",type=Path)
p.add_argument("--check",action="store_true")
args=p.parse_args()
source_url="https://document.hccc.gov.tw/records/files/03/4-%E7%B8%A3%E8%AA%8C%E6%94%BF%E4%BA%8B%E7%AF%87.pdf"
digest="b0475148f665214508301b940418d8594486b03bcd980726f415ec87eb4137e2"
if args.original:
    assert hashlib.file_digest(args.original.open("rb"),"sha256").hexdigest()==digest

def records(name):
    with (HERE/name).open(encoding="utf-8",newline="") as f:
        return list(csv.DictReader(f,delimiter="\t"))

def walk(v):
    if isinstance(v,dict):
        yield v
        for w in v.values():yield from walk(w)
    elif isinstance(v,list):
        for w in v:yield from walk(w)

fields=["registered_voters","ballots_cast","valid_votes","invalid_votes"]
rule=load(Path("config/election-data-requirements.json"))
profiles=records("profiles.tsv")
delta={
 (1989,"mayor"):"四项县级统计及候选人男女汇总是新增字段。原有两人票数可对有效票，不因此视为源文逐人票表。县志明确写吳國棟获胜、陳清水谋求连任，后者可作投票日现任的直接叙述证据。两人党籍与正式推荐分开；县志称开放提名，不设定逐人推荐值。",
 (1990,"township"):"新增全县各乡镇市长选举的合计、候选人和当选人数男女汇总。13是当选人合计，不据县表赋予任何乡镇票数或性别。",
 (1989,"provincial-council"):"四项数与既有二手资料一致，另有地区当选人及党籍叙述；只补政府统计要览的出处，不重录四项或推断推荐。",
 (1991,"national-assembly"):"四项数与既有二手区域表及候选票和一致，补县志出处。县志正文印 1991-12-17，与县选委会实录目录的 1991-12-21 冲突；用实际投票日，不移用印误。",
 (1996,"national-assembly"):"四项数与既有区域票原始转换一致，只留作独立出版物对账，不重复入库。",
}
for r in profiles:
    key=(int(r["date"][:4]),r["office"])
    for k in fields+["term","printed_page","candidate_count","male_candidates","female_candidates","elected_count","male_elected","female_elected"]:
        r[k]=None if r[k]=="." else int(r[k])
    if r["winner_name"]==".":r["winner_name"]=None
    r["pdf_page"]=r["printed_page"]+14
    r["delta"]=delta[key]
    assert r["date"]>=rule["cutoffInclusive"]
    assert r["valid_votes"]+r["invalid_votes"]==r["ballots_cast"]<=r["registered_voters"]
    assert round(Decimal(100)*r["ballots_cast"]/r["registered_voters"],2)==Decimal(r["turnout_pct"])
assert profiles[1]["male_candidates"]+profiles[1]["female_candidates"]==31
assert profiles[1]["male_elected"]+profiles[1]["female_elected"]==13

folder=Path("sources/history-expansion")
names=["mayor-1989-secondary-staging.json",None,"provincial-council-1989-secondary-staging.json","national-assembly-1991-east-islands-minority-secondary-staging.json","national-assembly-1996-regional-raw-reconciled.json"]
for i,f in enumerate(names):
    if f is None:continue
    b=next(x for x in walk(load(folder/f)) if x.get("county")=="花蓮縣" and "candidates" in x)
    if i==0:assert all(b.get(k) is None for k in fields), "Identify research deltas again on a newer main"
    else:
        s=b.get("statistics",b)
        assert all(s[k]==profiles[i][k] for k in fields)
    assert sum(x["votes"] for x in b["candidates"])==profiles[i]["valid_votes"]

town=records("1998-legislative-towns.tsv")
turn=load(Path("assets/history-legislative-turnout-1998.json"))["ballots"]["regional"]
vote=load(Path("assets/history-legislative-1998.json"))
mapping=dict(zip([x["town"] for x in town],["花莲市","凤林镇","玉里镇","新城乡","吉安乡","寿丰乡","光复乡","丰滨乡","瑞穗乡","富里乡","秀林乡","万荣乡","卓溪乡"]))
assert len(mapping)==13
by_town={(x["town"],int(x["number"])):x["votes"] for x in vote["rows"] if x["county"]=="花莲县" and x["electorate"]=="regional" and x["level"]=="town"}
assert len(by_town)==78
for r in town:
    n=mapping[r["town"]]
    for k in fields+[f"ballot{i}" for i in range(1,7)]:r[k]=int(r[k])
    assert r["valid_votes"]+r["invalid_votes"]==r["ballots_cast"]
    assert [r[k] for k in fields]==turn["town"]["花莲县"][n]
    assert [r[f"ballot{i}"] for i in range(1,7)]==[by_town[n,i] for i in range(1,7)]
    assert sum(r[f"ballot{i}"] for i in range(1,7))==r["valid_votes"]
assert [sum(r[f] for r in town) for f in fields]==turn["county"]["花莲县"]==[192838,107994,106566,1428]
assert [sum(r[f"ballot{i}"] for r in town) for i in range(1,7)]==[32575,20970,16001,27856,3665,5499]
out={
    "schema_version":1,"retrieved_at":"2026-12-05",
    "source":{"publisher":"花蓮縣政府","title":"續修花蓮縣志 · 政事篇","url":source_url,"sha256":digest,"page_mapping":"PDF page = printed page + 14","source_underlying":"花蓮縣統計要覽；1998區域民代鄉鎮表另引當屆花蓮縣選委會選舉實錄 p.220"},
    "profiles":profiles,
    "candidate_status_evidence":[{"date":"1989-12-02","office":"mayor","candidate_name":"陳清水","incumbent_at_election":True,"printed_page":47,"pdf_page":61,"basis":"本屆敘述明載陳清水尋求連任且敗給同黨吳國棟；縣政府歷任縣長資料可對照。",
        "crosscheck":"https://www.hl.gov.tw/cp.aspx?n=32742"}],
    "1998_regional_legislative_towns":{"level":"town","printed_pages":[55,56],"pdf_pages":[69,70],"ballot_order":["鍾利德","游盈隆","陳永興","張福興","徐國士","張偉"],"rows":town,"verified_against_main":{"towns":13,"candidate_vote_cells":78,"statistics_cells":52}},
    "discrepancies":[
        {"case":"1998-12-05 legislative regional Hualien","field":"ballots_cast","printed_page":56,"printed_bottom_total":107995,"sum_of_13_town_rows":107994,"valid_plus_invalid":107994,"separate_county_profile_printed_page":54,"separate_county_profile_ballots_cast":107994,"disposition":"保留107995原印差值；同书表3-2-1与现有统计一致、13乡镇票闭合，不覆盖107994。p55注13另有玉里已领未投1，但编者写已省略，不擅断总数差的实际成因。"},
        {"case":"1991-12-21 national assembly regional Hualien","field":"polling_date","printed_page":57,"printed_value":"1991-12-17","official_value":"1991-12-21","official_date_source":"https://web.cec.gov.tw/api/file/7dd8456e-b621-4179-93f1-d81fc3360717.pdf#page=2","disposition":"保留书中文字原样；日期以县选委会选举实录索引第9号为准。"},
        {"case":"1995-03-12 legislative by-election Hualien","field":"polling_date","printed_page":55,"printed_value":"1994-03-12","official_value":"1995-03-12","official_date_source":"https://web.cec.gov.tw/api/file/7dd8456e-b621-4179-93f1-d81fc3360717.pdf#page=2","disposition":"原书误植年份，不新增1994补选；1139票差和39.72%叙述仅作既有1995资料旁证，非逐人原表。"},
        {"case":"pre-cutoff township 8th term","field":"polling_date","printed_page":50,"printed_value":"1987-11-19","official_value":"1977-11-19","official_date_source":"https://document.hccc.gov.tw/records/files/02/9-%E9%81%B8%E8%88%89.pdf#page=260","official_source_locator":"1991續修花蓮縣志卷九，印刷251–252頁／PDF 259–260；結果原表印六十六年十一月十九日。","official_source_sha256":"e13e2c9d7bf1bd39d6da69f53d6db36506127563076f7880e4dad10c44f38141","disposition":"1977是投票年；不把政事篇誤印1987的同一場選舉納入解嚴後範圍。"}
    ]
}
dest=HERE/"evidence.json"
s=json.dumps(out,ensure_ascii=False,indent=2)+"\n"
if args.check:assert dest.read_text()==s
else:dest.write_text(s)
print("Five profiles, two with new statistics; 13 towns / 78 candidate cells / 52 turnout cells verified; conflicting printed values retained.")
