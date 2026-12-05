"""Reproduce a research-only handoff (stdlib, never edits production)."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
MUNICIPAL = "https://data.taipei/api/frontstage/tpeod/dataset/resource.download?rid=cb65840f-95c6-42b5-858a-04e52e006c5a"
STATS = "https://tsis.dbas.gov.taipei/statis/webMain.aspx?sys=220&ymf=5800&kind=21&type=0&funid=a05037901&cycle=4&outmode=12&compmode=0&outkind=3&deflst=2&nzo=1"
BEITOU = "https://www-ws.gov.taipei/001/Upload/331/relfile/15166/3701/968dc2bc-0aa3-4c59-99bc-4d32d842cdc3.pdf"
BEITOU_SHA = "590dd70a38a29ee6d393cfcf17350d47ec03ae087ba16111e708f2bd04b7b6ef"
SECONDARY = "https://zh.wikipedia.org/wiki/1989年中華民國省市議員選舉選舉區投票結果列表"
DGBAS = "https://ws.dgbas.gov.tw/001/Upload/463/relfile/11160/229664/ch16.pdf#page=4"
PDF_SHA = "10105b641d31b33fd0a7fd3bcbbd22a06eacaf013317f19293c80bb5f12317b8"
CSV_SHA = "cfd44cc9266e746c9f643bead494b87e7580232c04b52967bf1ea7972c14b4c3"
REGIONS = [("士林區","北投區","大同區"),("松山區","內湖區","南港區"),("中山區","建成區","延平區"),("大安區","城中區","龍山區"),("古亭區","雙園區","木柵區","景美區")]
QUOTA = [1,2,1,1,1]
SEATS = [12,14,7,8,10]
CANDIDATE_COUNTS = [19,30,14,19,18]
SECONDARY_VALID = [281987,341152,139850,183006,233888]
SECONDARY_INVALID = [8500,9075,4456,5512,7734]
BALLOT_DIFFERENCES = [6,20,3,7,2]
KEYS = {
    "population":"人口數[人]", "registered":"選舉人數[人]", "candidates":"候選人數/總計[人]",
    "candidates_male":"候選人數/男[人]", "candidates_female":"候選人數/女[人]",
    "elected":"當選人數/總計[人]", "elected_male":"當選人數/男[人]", "elected_female":"當選人數/女[人]",
    "city_stat_turnout_numerator":"投票數/總計[票]",
}
FOUR_TX = (185755,137297,133459,3838)
PARTY_VOTES = {"中國國民黨":82775,"民主進步黨":32867,"中國青年黨":140,"無黨籍":17677}


def build():
    src = list(csv.DictReader((HERE/"municipal-open-data-1989.csv").read_text().splitlines()))
    candidates = list(csv.DictReader((HERE/"secondary-candidates.tsv").read_text().splitlines(), delimiter="\t"))
    official = [i.split() for i in (HERE/"official-winners.txt").read_text().splitlines() if i and not i.startswith("#")]
    assert len(src)==6 and len(official)==5 and len(candidates)==100
    assert len({c["name_as_reported"] for c in candidates}) == 100
    city_totals, districts, joined = {}, [], []
    for i,row in enumerate(src):
        assert [row[k] for k in ("統計期","選舉屆期別","選區別","投票日期/年","投票日期/月","投票日期/日")] == [
            "78年","第6屆",("總計" if i==0 else f"第{i}選區"),"78","12","2"]
        s = {k:int(row[v]) for k,v in KEYS.items()}
        assert s["candidates"] == s["candidates_male"] + s["candidates_female"]
        assert s["elected"] == s["elected_male"] + s["elected_female"]
        assert row["投票數/有效[票]"] == row["投票數/無效[票]"] == "0"
        s["city_stat_turnout_percentage_reported"] = float(row["投票數對選舉人數百分比[%]"])
        # The portal has a positive turnout numerator but reports both split fields as 0.
        # Preserve the original CSV 0/0; do not emit either as a true zero.
        s.update(valid_votes=None, invalid_votes=None, actual_ballots_cast=None)
        if i==0:
            city_totals=s
            continue
        j=i-1
        c=[v for v in candidates if int(v["district_no"])==i]
        assert len(c)==s["candidates"]==CANDIDATE_COUNTS[j]
        assert [int(v["candidate_no_reported"]) for v in c] == list(range(1,len(c)+1))
        w={x.rstrip("*"):("女" if x.endswith("*") else "男") for x in official[j]}
        assert len(w)==s["elected"]==SEATS[j]
        assert list(w.values()).count("女")==s["elected_female"]
        assert list(w.values()).count("男")==s["elected_male"]
        assert {v["name_as_reported"] for v in c if v["elected_flag_reported"]=="1"}==set(w)
        subtotal=sum(int(v["votes_as_reported"]) for v in c)
        assert subtotal==SECONDARY_VALID[j]
        provisional_cast=subtotal+SECONDARY_INVALID[j]
        difference=s["city_stat_turnout_numerator"]-provisional_cast
        assert difference==BALLOT_DIFFERENCES[j]
        districts.append({
            "district_no":i,"historical_admin_areas":REGIONS[j],"statutory_seats_from_city_history":SEATS[j],
            "statutory_women_reserved_seats_from_city_history":QUOTA[j],"city_open_data":s,
            "official_history_winner_records":[{"name":name,"sex":sex} for name,sex in w.items()],
            "secondary_comparison_only":{"valid_votes":subtotal,"invalid_votes":SECONDARY_INVALID[j],
                "actual_ballots_cast":provisional_cast,"official_numerator_minus_provisional_cast":difference},
        })
        for v in c:
            name=v["name_as_reported"]
            v={**v,"district_no":i,"candidate_no_reported":int(v["candidate_no_reported"]),
               "votes_as_reported":int(v["votes_as_reported"]),"elected_flag_reported":v["elected_flag_reported"]=="1"}
            joined.append({**v, "winner_name_matched_to_city_history":name in w,
                           "winner_sex_from_city_history":w.get(name),
                           "candidate_no_votes_party_evidence":"secondary_only_pending_original",
                           "formal_party_nomination":None,"incumbent_at_election":None})
    assert [sum(x["city_open_data"][k] for x in districts) for k in KEYS]==[city_totals[k] for k in KEYS]
    assert city_totals["registered"]==1753905 and city_totals["city_stat_turnout_numerator"]==1215198
    assert city_totals["candidates"]==100 and city_totals["elected"]==51
    assert sum(QUOTA)==6 and len(set(sum(REGIONS,())))==16
    assert sum(SECONDARY_VALID)==1179883 and sum(SECONDARY_INVALID)==35277 and sum(BALLOT_DIFFERENCES)==38
    registered,cast,valid,invalid=FOUR_TX
    assert valid+invalid==cast and sum(PARTY_VOTES.values())==valid
    assert cast+2==137299 and 137299+48456==registered
    return {"schema_version":1,"state":"research_only","date":"1989-12-02","office":"council",
        "nature":"regular","jurisdiction":"臺北市","term":6,
        "sources":{
            "official_city_history":{"url":MUNICIPAL+"#page=292","printed_page":278,"pdf_page":292,
                "table":"6-2-3","sha256":PDF_SHA,
                "underlying_reference":"臺北市選舉委員會：《臺北市六屆議員選舉實錄》，印854、862–864"},
            "city_open_data":{"catalog":"https://data.taipei/dataset/detail?id=56b8fc82-d1c1-4ac7-8dd9-90b179b941be",
                "url":STATS,"snapshot_sha256":CSV_SHA,"scope":"6 rows: city total and 5 districts, ROC78 / 6th term"},
            "dgbas":{"url":DGBAS,"reference":"統計年鑑表16-3，臺北市第6屆"},
            "beitou_local_history":{"url":BEITOU+"#page=127","sha256":BEITOU_SHA,"pdf_pages":[127,128],"printed_pages":[99,100],
                "table_and_figure":["3-8","3-8"],"underlying_printed_pages":[855,857]},
            "secondary":{"url":SECONDARY,"snapshot_sha256":"06363275dff991f0e45c4925e8ea02d560314ad0b23ca47355c8baabab6fd2b5",
                "status":"secondary_only_for_votes_ballot_numbers_and_party",
                "underlying_reference":"臺北市議會第六屆議員選舉實錄（1990），GPN 27122790027，未直接取得逐人原表"},
        },
        "city_open_data":city_totals,"districts":districts,"candidates_secondary_except_matched_fields":joined,
        "subdistrict_beitou":{"district_no":1,"admin_area":"北投區","registered":registered,
            "actual_ballots_cast":cast,"valid_votes":valid,"invalid_votes":invalid,
            "issued_not_cast":2,"issued_ballots":137299,"unused_ballots":48456,
            "turnout_percentage_reported":73.91,"party_votes_as_published":PARTY_VOTES},
        "pending_comparison":{
            "population_city_stats":2699636,"population_dgbas_yearbook":2700373,
            "official_turnout_numerator":1215198,"secondary_actual_cast_total":1215160,"difference":38,
            "hypothesis":"可能是发出票数与实际投入票箱数之差。《北投区志》可证明北投区自身有两张已领未投；未直接查阅五选区原表，不推定全市归因。",
            "secondary_valid_total":1179883,"secondary_invalid_total":35277,
            "original_candidate_returns_and_statistics_pending":True,
        }}


def cli():
    p=argparse.ArgumentParser()
    p.add_argument("--check",action="store_true")
    p.add_argument("--municipal-pdf",type=Path)
    p.add_argument("--official-csv",type=Path)
    p.add_argument("--beitou-pdf",type=Path)
    args=p.parse_args()
    for path,digest in [(args.municipal_pdf,PDF_SHA),(args.official_csv,CSV_SHA),(args.beitou_pdf,BEITOU_SHA)]:
        if path:
            assert hashlib.sha256(path.read_bytes()).hexdigest()==digest
    if args.official_csv:
        full=args.official_csv.read_text(encoding="utf-8-sig").splitlines()
        extract="\n".join([full[0]]+[l for l in full if l.startswith('"78年","第6屆",')])+"\n"
        assert (HERE/"municipal-open-data-1989.csv").read_text()==extract
    raw=json.dumps(build(),indent=2,ensure_ascii=False)+"\n"
    target=HERE/"evidence.json"
    if args.check:
        assert target.read_bytes()==raw.encode("utf-8")
    else:
        target.write_bytes(raw.encode("utf-8"))
    print("OK: 5 districts, 16 historical areas, 51 matched winners (10 explicitly female), 6 reserved seats, 100 provisional rows, 38-ballot discrepancy, Beitou four-way and party sum.")


if __name__=="__main__":
    cli()
