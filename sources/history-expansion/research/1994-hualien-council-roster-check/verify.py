"""Check an independent election-winner source, without updating production files."""
import argparse,csv,hashlib,json
from collections import Counter
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
p=argparse.ArgumentParser()
p.add_argument("--originals",type=Path)
p.add_argument("--check",action="store_true")
args=p.parse_args()
C="花蓮縣"
cutoff=json.loads((ROOT/"config/election-data-requirements.json").read_text())["cutoffInclusive"]
assert "1994-01-29">=cutoff
pages={
    17:"4406612e5481d8cb59dc5d4e4e4b13583f05e4f5c0ea92850cd0508d73d7ddf7",
    18:"172f3f85dcf6b72bdb0b4c39c53734ddaf5c340f6b91e2849be4c9d110809c39",
    19:"3bf50cac226c8b3531d2292aa24f5402871901f4d61fa8f03154e955207cffb2",
    20:"38dc428a826cb792079942042f68a837d168a85b9f4e68fc6e0b35547e924493",
}
book_url="https://hlcc.digital.th.gov.tw/query.php?act=search&Query_Field=kw&Query_String=%E7%95%B6%E9%81%B8%E4%BA%BA%E5%90%8D%E5%86%8A"
img_urls={}
for page,h in pages.items():
    seq=f"{page+14:04}.jpg"
    img_urls[page]={"sha256":h,"url":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-13-01/024c-13-01-"+seq}
    if args.originals:
        assert hashlib.sha256((args.originals/seq).read_bytes()).hexdigest()==h
assets=json.loads((ROOT/"assets/history-local-1994-council.json").read_text())
districts={r["number"]:r for r in assets["districts"] if r["county"]==C}
existing={(n,c[1]):c for n,d in districts.items() for c in d["candidates"] if c[5] is True}
with (HERE/"roster.tsv").open(encoding="utf-8",newline="") as f:
    raw=list(csv.DictReader(f,delimiter="\t"))
assert len(existing)==len(raw)==33
assert len({r["candidate_name"] for r in raw})==33
assert Counter(int(r["printed_page"]) for r in raw)=={17:7,18:9,19:9,20:8}
assert Counter(int(r["district"]) for r in raw)==Counter(n for n,name in existing)
assert Counter(r["gender"] for r in raw)=={"男":27,"女":6}
official_profile=json.loads((ROOT/"sources/history-1994-hualien-council-profile.json").read_text())
assert [len(raw),sum(r["gender"]=="女" for r in raw)]==[official_profile["elected_count"],official_profile["female_elected"]]
rows=[]
matched=set()
for r in raw:
    n=int(r["district"])
    name=r["candidate_name"]
    candidate_pair=(n,name)
    b=existing.get(candidate_pair)
    if b:
        assert b[4]==r["gender"] and b[5] is True
        matched.add(candidate_pair)
    rows.append({
        **r,
        "printed_page":int(r["printed_page"]),
        "district":n,
        "party_affiliation_as_printed":None if r["party_affiliation_as_printed"] == "[空白]" else r["party_affiliation_as_printed"],
        "elected_official":True,
        "ballot_number":None,"party_name":None,"votes":None,"vote_share":None,"incumbent_at_election":None,
        "baseline_winner_name": b[1] if b else None,
        "baseline_match":"exact_name_same_district_gender_and_elected" if b else "unresolved_name_variant",
    })
assert set(existing)-matched=={(5,"曾玉霞")}
assert {(r["district"],r["candidate_name"]) for r in rows if r["baseline_match"]=="unresolved_name_variant"}=={(5,"曾玉蘭")}
assert all(r["party_name"] is None and r["votes"] is None and r["incumbent_at_election"] is None for r in rows)
out={
    "schema_version":1,"office":"council","county":C,"term":13,"nature":"regular","date":"1994-01-29",
    "retrieved_at":"2026-12-05",
    "source":{
        "publisher":"花蓮縣議會",
        "title":"臺灣省花蓮縣議會第十三屆議員當選人名冊",
        "book":"花蓮縣議會第十三屆第一次定期大會暨第一、第二次臨時大會議事錄（上冊）",
        "archive_id":"024c-13-01-030100-0017","catalog_url":book_url,
        "access_note":"進入訪客檢索，搜尋當選人名冊並核對典藏號，影像連結可能需要同一訪客工作階段。",
        "catalog_date":"1994-03-01","printed_pages":img_urls,
        "date_source_url":"https://web.cec.gov.tw/api/file/7dd8456e-b621-4179-93f1-d81fc3360717.pdf#page=2"
    },
    "coverage":{
        "scope":"Independent winner-name, district and sex review only. Not a candidate tally or proof of incumbency or formal nomination.",
        "original_rows":33,"baseline_exact_matches":32,"name_conflicts":1,
        "baseline_candidates_not_reviewed_by_this_winners_only_source":51,
        "verified_fields":["district_number","winner_name_and_elected_status","gender"],
        "unverified_fields":["ballot_number","votes","vote_share","party_name","incumbent_at_election","legal_scope","seats","womenReservedSeats","town_returns"]
    },
    "unresolved":[{
        "field":"candidate_name","district":5,"printed_roster_value":"曾玉蘭","existing_staged_value":"曾玉霞",
        "existing_staged_candidate_number":2,"printed_page":19,"decision":"Preserve both spellings; do not modify the production winner, infer a renaming, or count a 34th winner.",
        "supporting_other_year":[
            {"year":1990,"value":"曾玉霞","source":"https://github.com/AlexWei2048/taiwan-map-painter/pull/61","locator":"名冊第52頁；同區性別一致"},
            {"year":2005,"value":"曾玉霞","source":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/094%E5%B9%B4/25%E8%8A%B1%E8%93%AE%E7%B8%A3/%E8%8A%B1%E8%93%AE%E7%B8%A3%E7%AC%AC1-10%E9%81%B8%E5%8D%80%E8%AD%B0%E5%93%A1.pdf#page=4","locator":"第5選舉區1號候選人；經歷列第11–14屆議員"}
        ],
        "next":"Find same-election signed candidate registration or tally book, pp.173–180 in the 1994 Hualien CEC election record."
    }],
    "rows":rows
}
dest=HERE/"reconciliation.json"
s=json.dumps(out,ensure_ascii=False,indent=2)+"\n"
if args.check:
    assert dest.read_text()==s
else:
    dest.write_text(s)
print("4 images / 10 districts / 33 winner rows / 32 exact matches / 1 unresolved spelling.")
