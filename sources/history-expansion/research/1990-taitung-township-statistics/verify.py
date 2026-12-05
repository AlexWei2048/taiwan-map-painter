"""Reproduce the township research artifact; no writes to project production data."""
import argparse,csv,hashlib,json
from decimal import Decimal
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
p=argparse.ArgumentParser()
p.add_argument("--check", action="store_true")
p.add_argument("--originals", type=Path)
args=p.parse_args()
sources={
    "donghe":{"url":"https://www.donghe.gov.tw/home/attachments/article/597/105%E5%B9%B4%E6%9D%B1%E6%B2%B3%E9%84%89%E7%B5%B1%E8%A8%88%E5%B9%B4%E5%A0%B1.pdf#page=66","publication":"東河鄉105年統計年報","table":"3-6","printed_pages":[44,45],"pdf_pages":[66,67],"verification":"original_image_and_text","sha256":"32ac93bfe3239bed8a7ccc3c1ad1ceee0416d2f76497aa320d43408459c3c0ba","file":"dong1.pdf"},
    "haiduan":{"url":"https://www.haiduau.gov.tw/home/attachments/article/2192/113%E5%B9%B4%E5%8F%B0%E6%9D%B1%E7%B8%A3%E6%B5%B7%E7%AB%AF%E9%84%89%E7%B5%B1%E8%A8%88%E8%A6%81%E8%A6%BD2024%E5%B9%B4%E7%AC%AC23%E6%9C%9FOK.pdf#page=76","publication":"海端鄉113年統計要覽","table":"3-5","printed_pages":[69],"pdf_pages":[76],"verification":"original_image_and_text","sha256":"f5f89c8dbf5a2706f19b7c88db92fc019c650b13f899a4db46938308d9802e08","file":"haiduan.pdf"},
    "jinfeng":{"url":"https://www.ttjfng.gov.tw/home/images/download/statistics113/03.xls","publication":"金峰鄉113年統計年報","table":"3-6","sheet":"3-6","excel_row":20,"verification":"original_workbook_cell_types_and_values","sha256":"727d5817a9d9a05ec682909903cc4db01fd2640e0385acf270542aa23c0ef655","file":"jinfeng.xls"},
    "taimali":{"url":"https://www.taimali.gov.tw/home/attachments/article/5094/112%E5%B9%B4%E7%B5%B1%E8%A8%88%E5%B9%B4%E5%A0%B1.pdf#page=52","publication":"太麻里鄉112年統計年報","table":"3-6","printed_pages":[43],"pdf_pages":[52],"verification":"original_image","sha256":"0530d4d77bc99fd878f5d5e4adc2655b36e8ab04c20b63243842402b03828a2b","file":"taimali.pdf"},
    "dawu":{"url":"https://dwuu.gov.tw/wp-content/uploads/2024/10/%E8%87%BA%E6%9D%B1%E7%B8%A3%E5%A4%A7%E6%AD%A6%E9%84%89112%E5%B9%B4%E5%BA%A6%E7%B5%B1%E8%A8%88%E5%B9%B4%E5%A0%B1%E9%9B%BB%E5%AD%90%E6%9B%B8.pdf","publication":"大武鄉112年統計年報","table":"3-6","printed_pages":[47],"verification":"official_pdf_indexed_text_checked_direct_request_returned_site_check_html"},
    "luye":{"url":"https://www.lyee.gov.tw/attachments/article/1421/109%E5%B9%B4%E9%B9%BF%E9%87%8E%E9%84%89%E7%B5%B1%E8%A8%88%E5%B9%B4%E5%A0%B1.pdf#page=39","corroboration_url":"https://www.lyee.gov.tw/attachments/article/2381/111%E5%B9%B4%E9%B9%BF%E9%87%8E%E9%84%89%E7%B5%B1%E8%A8%88%E5%B9%B4%E5%A0%B1%28112%E5%B9%B410%E6%9C%8831%E6%97%A5%E7%99%BC%E5%B8%83%2902.pdf#page=39","publication":"鹿野鄉109年及111年統計年報","table":"3-6","pdf_pages":[39],"verification":"two_editions_official_pdf_indexed_text_checked_direct_request_403"},
}
if args.originals:
    for s in sources.values():
        if "file" in s:
            assert hashlib.file_digest((args.originals/s["file"]).open("rb"),"sha256").hexdigest()==s["sha256"]
base=json.loads((ROOT/"sources/history-expansion/taitung-1990-local-winners-review.json").read_text())
def walk(tree):
    if isinstance(tree,dict):
        yield tree
        for v in tree.values():yield from walk(v)
    elif isinstance(tree,list):
        for v in tree:yield from walk(v)
previous={r["town"]:r["source_name"] for r in walk(base) if "town" in r and "source_name" in r}
rules=json.loads((ROOT/"config/election-data-requirements.json").read_text())
assert "1990-01-20">=rules["cutoffInclusive"]
with (HERE/"rows.tsv").open(encoding="utf-8",newline="") as f:
    rows=list(csv.DictReader(f,delimiter="\t"))
assert len(rows)==len({r["town"] for r in rows})==6
for r in rows:
    keys=rules["rules"]["township"][r["electorate"]]["statisticsFields"]
    for k in keys+["candidate_count","male_candidates"]:r[k]=int(r[k])
    cast=r["ballots_cast"]
    assert r["valid_votes"]+r["invalid_votes"]==cast<=r["registered_voters"]
    assert r["male_candidates"]==r["candidate_count"]
    r["female_candidates"]=0
    r["turnout_pct_excluding_received_not_cast"]=str(round(Decimal(100)*cast/r["registered_voters"],2))
    name=r["winner_as_printed"]
    older=previous[r["town"]]
    conflict=name!=older
    r["old_county_chronicle_winner"]=older
    r["winner_status"]="unresolved_source_conflict" if conflict else "independent_winner_name_agreement"
    r["winner_name_for_import"]=None if conflict else name
    r["single_candidate_votes_from_closed_tally"]=r["valid_votes"] if r["candidate_count"]==1 else None
    r["votes_attributed_to_name"]=r["single_candidate_votes_from_closed_tally"] if not conflict else None
    r["winner_gender"]="男" if r["candidate_count"]==1 and not conflict else None
    r["party_name"]=None
    r["ballot_number"]=None
    r["incumbent_at_election"]=None
    r["seat_count_per_contest"]=1
    r["women_reserved_seats_status"]="not_applicable_single_executive"
    if r["town"]=="東河鄉":
        assert r["turnout_pct_excluding_received_not_cast"]=="49.05" and r["turnout_as_printed"]=="49.06"
        assert round(Decimal(100)*(cast+1)/r["registered_voters"],2)==Decimal(r["turnout_as_printed"])
    else: assert r["turnout_pct_excluding_received_not_cast"]==r["turnout_as_printed"],r["town"]
assert [r["town"] for r in rows if r["winner_status"]=="unresolved_source_conflict"]==["鹿野鄉"]
assert sum(r["votes_attributed_to_name"] is not None for r in rows)==3
s={
    "schema_version":1,"county":"臺東縣","office":"township","date":"1990-01-20","nature":"regular","term":11,"level":"town",
    "retrieved_at":"2026-12-05","rows":rows,"sources":sources,
    "scope":{"town_profiles":6,"new_statistics_cells":24,"prior_winner_names_unchanged":5,"individual_vote_fields_from_single_candidate_accounting":3,
             "unresolved_winner_names":1,"county_wide_coverage":False,
             "subtype_note":"山地鄉標識保留兩鄉原行政類型，非重複同場票或另設當屆選民分類。"},
    "conflict":{"town":"鹿野鄉","chronicle_name":"龔有恆","township_yearbook_name":"李仁生","matching_109_111_editions_same_administrative_source":True,
        "older_roster_path":"sources/history-expansion/taitung-1990-local-winners-review.json",
        "other_evidence_url":"https://tcmb.culture.tw/zh-tw/detail?id=263177&indexCode=Culture_Object",
        "disposition":"兩版鄉年報都將龔有恆放在第十屆、李仁生放在第十一屆；2011年出版的地方史料記載李仁生在1991年任職支持李仁生，但不是當選公告。保留原值；4156是唯一候選人的有效票，不掛入任何一個姓名，待1990同屆開票和當選公告。"},
}
dest=HERE/"evidence.json"
rendered=json.dumps(s,ensure_ascii=False,indent=2)+"\n"
if args.check:assert dest.read_text()==rendered
else:dest.write_text(rendered)
print("Six township profiles, 24 newly transcribed fields, three named singleton tallies, and one name dispute without name-linked votes.")
