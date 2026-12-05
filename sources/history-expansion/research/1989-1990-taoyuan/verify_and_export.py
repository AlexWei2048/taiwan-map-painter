"""Check Taoyuan historical totals, preserve publication conflicts, produce JSON."""
import argparse
import csv
import hashlib
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

HERE = Path(__file__).resolve().parent
OLDER = HERE.parent.parent / "provincial-council-1989-taoyuan-town-secondary.json"
PROVINCE = HERE.parent.parent / "provincial-council-1989-secondary-staging.json"
MAYOR = HERE.parent.parent / "mayor-1989-secondary-staging.json"
LEG = HERE.parent.parent / "legislative-1989-secondary-staging.json"
YEARBOOK = "https://ws.tycg.gov.tw/Download.ashx?n=MDAzLTk25bm06KGM5pS%2F57WE57mULnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMTUyL1JlbEZpbGUvMTg1NjEvMTI0MDI0Mi8wMDMtOTblubTooYzmlL%2FntYTnuZQucGRm"
THESIS = "https://www.hakka.gov.tw/File/Attach/42328/File_79012.pdf"
YEARBOOK_SHA = "1de801b109f6a0518742470e9c75e6a474bad7ea9f289af42f8ab458709fd6d3"
THESIS_SHA = "11e39ec392ddca20a9ebbdb1d8352fcc3173a08b815969949441bd7bbe788369"
NUMS = ("term","pdf_left","pdf_right","registered","candidate_total","candidate_male","candidate_female",
        "ballots_cast","valid_votes","invalid_votes","issued_not_cast","elected_count","elected_male","elected_female")
VOTES = ("registered","ballots_cast","valid_votes","invalid_votes")


def asdict(p):
    return json.loads(p.read_text(encoding="utf-8"))


def rounded(x, denominator):
    return (Decimal(x)*100/denominator).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def build():
    rows = list(csv.DictReader((HERE/"yearbook-profiles.csv").read_text().splitlines()))
    assert len(rows)==13
    for r in rows:
        for k in NUMS:
            r[k]=int(r[k]) if r[k] else None
        for k in ('elected_name','elected_party_as_printed'):
            r[k]=r[k] or None
        assert r["valid_votes"]+r["invalid_votes"]==r["ballots_cast"]<=r["registered"]
        assert r["candidate_male"]+r["candidate_female"]==r["candidate_total"]
        assert rounded(r["ballots_cast"],r["registered"])==Decimal(r["turnout_pct"])
        if r["elected_male"] is not None:
            assert r["elected_male"]+r["elected_female"]==r["elected_count"]
        r["source_printed_pages"]={"3-7":[92,93],"3-8":[96,97],"3-10":[100,101],"3-11":[102,103]}[r["table"]]
        r["original_dash_female"]=(r["candidate_female"]==0)
    assert [r["office"] for r in rows[:4]]==["mayor","township","council","legislative"]
    all_leg, region, *rest = rows[3:]
    assert len(rest)==8 and len({r['scope'] for r in rest})==8
    for k in VOTES+("candidate_total","candidate_male","candidate_female","issued_not_cast"):
        assert sum(r[k] or 0 for r in [region]+rest)==all_leg[k]
    assert [r["scope"] for r in rest if r["issued_not_cast"] is None]==["commerce"]

    existing = asdict(OLDER)
    county_prov = next(r for r in asdict(PROVINCE)["contests"] if r.get("county")=="桃園縣")
    mayor = next(r for r in asdict(MAYOR)["contests"] if r["county"]=="桃園縣")
    leg_ref = next(r for r in asdict(LEG)["contests"] if r["district"]=="臺灣省第三選舉區")
    assert mayor["sourceVoteSum"]==sum(x["votes"] for x in mayor["candidates"])==rows[0]["valid_votes"]
    assert rows[0]["elected_name"]==max(mayor["candidates"],key=lambda x:x["votes"])["name"]
    assert [region[k] for k in VOTES]==[leg_ref["statistics"][k] for k in ("registered_voters",*VOTES[1:])]

    ratio_file=csv.DictReader((HERE/"provincial-town-percentages.csv").read_text().splitlines())
    town_cols=ratio_file.fieldnames[1:]
    rate={row["candidate_name_as_printed"]:[Decimal(row[k]) for k in town_cols] for row in ratio_file}
    assert len(town_cols)==12 and len(rate)==11
    assert set(rate)=={c["name"] for c in county_prov["candidates"]}=={c["name"] for c in existing["candidates"]}
    assert town_cols[:6]==[t["town"] for t in existing["towns"]]
    pct_sums=[sum(rate[k][i] for k in rate) for i in range(12)]
    checks=[]
    for c in existing["candidates"]:
        for i,p in enumerate(rate[c["name"]][:6]):
            denom=existing["towns"][i]["candidateVoteSum"]
            q=rounded(c["townVotes"][i],denom)
            if p!=q:
                checks.append({"name":c["name"],"town":town_cols[i],"percentage_fig_as_printed":str(p),
                               "computed_from_existing_count_rows":str(q)})
    assert len(existing["candidates"])*len(existing["towns"])==66
    return {
        "schema_version":1,"status":"research_handoff_not_production","historical_county":"桃園縣",
        "sources":{"yearbook":{"title":"桃園縣96年統計要覽，行政組織","url":YEARBOOK,"sha256":YEARBOOK_SHA},
                   "thesis":{"title":"陳婕如《中壢事件對桃園客家族群政治發展之研究》","url":THESIS,
                              "sha256":THESIS_SHA,"printed_pages":[96,126,134],"pdf_pages":[114,144,152],
                              "provenance":"論文引用桃園縣選務誌；非選委會逐人原件"}},
        "yearbook_profiles":rows,
        "provincial_percentages":{"date":"1989-12-02","electorate":"regional","unit":"percentage_points",
                   "interpretation":"论文印刷比例，未反推票数，不计真实实投或有效票覆盖",
                   "towns_in_publication_order":town_cols,
                   "missing_13th_town":"復興鄉未見於表；全縣同屆區域票實際適用性未核，不填零或不適用",
                   "candidate_percentages_as_printed":{k:[str(v) for v in a] for k,a in rate.items()},
                   "column_sums_percent":[str(p) for p in pct_sums],
                   "old_exact_vote_cells_checked":66,"exact_rounding_agreements":66-len(checks),
                   "rounding_comparison_variants":checks,
                   "nomination_conflict_to_preserve":{"candidate":"龐靜芬","thesis_party_affiliation":"中國國民黨",
                       "existing_secondary_candidate_party_field":"空白（按既有暂存为无党籍）",
                       "decision":None,"reason":"所载党籍和当届正式推荐是不同概念；待当届候选人公告"}},
        "scope_notes":[
            "1989年增額立法機構民代『合計』是同县不同票种票量相加，不作为不重复的人数或投票数；候选数为票种表的统计，不能推定桃园个人身份。",
            "增額立法機構民代的區域票四项与现有二手数据相符；不重复录入已有四项，其他票种县内统计按原表单列。表3-7中文页注明本县选委会，英文页脚却写高雄县，保留出处差异。",
            "女性候选人栏为横杠且候选总数等于男性数时，用结构性零，并记录原值为横杠。商业团体已领未投是空白；加总能对账不等于空白可定为零。",
            "任期、当选者党籍或统计表登载的类别不代替当届推荐；没有原表时不填个别性别、票数、现任身份，不研究选后人事变动。",
        ]}


def cli():
    p=argparse.ArgumentParser()
    p.add_argument("--check",action="store_true")
    p.add_argument("--yearbook-pdf",type=Path)
    p.add_argument("--thesis-pdf",type=Path)
    a=p.parse_args()
    for f,digest in [(a.yearbook_pdf,YEARBOOK_SHA),(a.thesis_pdf,THESIS_SHA)]:
        if f:
            assert hashlib.sha256(f.read_bytes()).hexdigest()==digest
    data=build()
    content=json.dumps(data,ensure_ascii=False,indent=2)+"\n"
    target=HERE/"evidence.json"
    if a.check:
        assert target.read_bytes()==content.encode("utf-8")
    else:
        target.write_text(content,encoding="utf-8")
    print("OK:",len(data["yearbook_profiles"]),"profiles; 132 printed ratios,",data["provincial_percentages"]["exact_rounding_agreements"],"/ 66 rounding comparisons matched")


if __name__=="__main__":
    cli()
