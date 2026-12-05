"""Checks county election profiles, named term records, and local results."""
from argparse import ArgumentParser
import csv
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
HISTORY = "https://www.tccc.gov.tw/wb_history02.asp?cno=152&zno="
BOOK = "https://www.tccc.gov.tw/ebook/tcv02/"
STATS_ROOT = "https://www.dbas.taichung.gov.tw/media/"
STATS = {
    91: STATS_ROOT + "296525/91%E5%B9%B4%E8%87%BA%E4%B8%AD%E7%B8%A3%E7%B5%B1%E8%A8%88%E8%A6%81%E8%A6%BD.pdf",
    92: STATS_ROOT + "296526/92%E5%B9%B4%E8%87%BA%E4%B8%AD%E7%B8%A3%E7%B5%B1%E8%A8%88%E8%A6%81%E8%A6%BD.pdf",
    95: STATS_ROOT + "296502/95%E5%B9%B4%E8%87%BA%E4%B8%AD%E7%B8%A3%E7%B5%B1%E8%A8%88%E8%A6%81%E8%A6%BD.pdf",
}
QS = "https://www.taichung.gov.tw/media/270401/551110255171.pdf"
LJ = "https://www.taichung.gov.tw/media/267771/661416535671.pdf"
DL = "https://www.taichung.gov.tw/media/267665/3351701771.pdf"
CEC = "https://web.cec.gov.tw/central/article/18789"
COUNTS = ("registered_voters","ballots_cast","valid_votes","invalid_votes","issued_not_cast","candidate_count",
          "male_candidates","female_candidates","elected_count","male_elected","female_elected","term")
DIGESTS = {
    'county.html':'d349ef44339cf197d7a4afcd05e0f7a1aacba4b067355e4a39fed2e6a305bca2',
    'city.html':'d7573c1e22f0c53c69b91103a7d3a1ac993912c518c4336a979c4bb90fcd1230',
    'qingshui.pdf':'920ce0ae324eecba0f71f457da5f6a4a455e7960edf217c3122b8a0c93855e69',
    'longjing.pdf':'35990af77e4f65904bf7a8c9e7bc40561054704fdbcaca99c063593dc2987f52',
    'tpp.pdf':'92a10d77d9e5a5a03f34619bdfdd0632c423759a37677b569481722f1a90a457',
    'thumbs/223.jpg':'1a9db7ff48cd259d39198e3d9d740a927df2465a4e775624f136270c437314d9',
    'thumbs/224.jpg':'fd8abc01cb7307e40e9522020e900c6ef4682b9ffcf9722e44011c8e8ae220e8',
    'thumbs/225.jpg':'072b55d5d3de2ac447baa729c01c5379bb7e5660c530dda1acd08830b54051a6',
    'thumbs/226.jpg':'61b33fd1e1c0714ac770722a6e4f830fcc18528856cfef64303fc4fe5033727a',
    'thumbs/227.jpg':'0ff317f3239b5726aeb9848b024d9ce77d2558a42d10cedc7c50e6023fd591df',
    'thumbs/228.jpg':'99e4f405fb4f83986aa1267b62c59180b6e7d33dcb456e2292b3e59f419dc1a7',
    'thumbs/229.jpg':'4930d5fb08ce7cbd632ae38afee3838b228b11e51f7d03a5beeb287100b3333b',
}


def digest(path,d):
    assert sha256(path.read_bytes()).hexdigest()==DIGESTS[d], f'Unexpected snapshot: {path}'


def read(name, sep=','):
    return list(csv.DictReader((HERE/name).read_text().splitlines(), delimiter=sep))


def build():
    stats=read('taichung-county-profiles.csv')
    assert len(stats)==3
    for row in stats:
        for k in COUNTS:
            row[k]=int(row[k]) if row[k] else None
        for k in ('elected_name','elected_party_as_printed','elected_to_candidates_pct'):
            row[k]=row[k] or None
        assert row['valid_votes']+row['invalid_votes']==row['ballots_cast']<=row['registered_voters']
        assert row['female_candidates']+row['male_candidates']==row['candidate_count']
        if row['male_elected'] is not None:
            assert row['male_elected']+row['female_elected']==row['elected_count']
        ratio=(Decimal(row['ballots_cast'])*100/row['registered_voters']).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
        assert ratio==Decimal(row['turnout_pct'])
    mayor=next(c for c in json.loads((HERE.parent.parent/'mayor-1989-secondary-staging.json').read_text())['contests']
               if c['county']=='臺中縣')
    assert sum(c['votes'] for c in mayor['candidates'])==stats[0]['valid_votes']
    assert max(mayor['candidates'],key=lambda c:c['votes'])['name']==stats[0]['elected_name']
    county=[r['name_as_displayed'] for r in read('county-council-term-roster.csv')]
    city=[r['name_as_displayed'] for r in read('city-council-term-roster.csv')]
    assert len(set(county))==len(county)==stats[1]['elected_count']==55
    assert len(set(city))==len(city)==43
    assert not set(city).intersection(county)
    local_roster_checks=['楊紫宗','許賜雄','林親民','叢樹林','陳玉雪','戴萬福','林敏霖']
    assert all(n in county for n in local_roster_checks)
    pp={}
    for r in read('county-portrait-labels.tsv','\t'):
        p=int(r['edition_page'])
        for name in r['names_left_to_right_by_row'].split():
            assert name not in pp
            pp[name]=p
    assert set(pp)==set(county) and set(pp.values())==set(range(223,230))
    candidates=['楊勇男','高育鴻','吳金生','蔡政郎','楊丁財']
    assert len(set(candidates))==5
    return {
        "schema_version":1,"status":"research_handoff_not_production","yearbook_profiles_county":stats,
        "county_council_term_roster":{"jurisdiction":"原臺中縣","date":"1990-01-20","term":12,
            "source_council_portal":HISTORY+"160","status":"named_term_membership_not_candidate_returns",
            "archive_membership":[{"name_as_displayed":n,"photo_book_digital_page":pp[n],
                "photo_book_printed_page":pp[n]-8,
                "photo_book_page":f"{BOOK}files/basic-html/page{pp[n]}.html",
                "name_linkage_status":"member_identified_glyph_pending" if n in ("張献能","藍綉鳳") else "matched",
                "candidate_no":None,"votes":None,"sex":None,"party_nomination":None,"elected_from_formal_result":None}
                for n in county],
            "local_history_name_or_term_corroboration":local_roster_checks,
            "reported_reelected_aggregate":{"count":18,"source":QS+"#page=360","printed_page":356}},
        "city_council_term_roster":{"jurisdiction":"原臺中市","date":"1990-01-20","term":12,
            "source_council_portal":HISTORY+"161","count_named_on_portal":43,
            "status":"named_term_membership_only_independent_elected_count_pending",
            "names_as_displayed":city,"official_elected_count":None},
        "county_local_extractions":[
            {"office":"township","area":"清水鎮","date":"1990-01-20","term":11,
             "candidates_reported_by_local_history":candidates,"list_order_is_candidate_number":False,
             "winner":"吳金生","winner_votes":20218,"party_as_listed_of_winner":"中國國民黨",
             "source_candidate_roster":QS+"#page=306","source_winner_votes":QS+"#page=307",
             "printed_pages":[302,303],"candidate_full_returns_pending":True},
            {"office":"township","area":"龍井鄉","date":"1990-01-20","term":11,
             "winner":"劉瑞龍","winner_votes":None,"source":LJ+"#page=258"},
            {"office":"township","area":"大里鄉","date":"1990-01-20","term":11,
             "winner":"周芳村","winner_votes":None,"source":DL+"#page=29",
             "verification":"地方志明載連任第十一屆鄉長；個人票數、號次待核"},
        ],
        "date_conflict":{
            "scope":"原臺中縣第11屆鄉鎮市長","yearbook_raw":"79年2月20日",
            "research_adjudication":"1990-01-20","reasons":[
                "中選會各縣本屆鄉鎮市長與第12屆縣市議員同日投票。",
                "原臺中縣清水鎮志及龍井鄉志各自明載1月20日；同縣議員年報同日。",
                "保留原表2月20日，連結的統計是同期縣級彙總；不改舊來源原值。"],
            "source_urls":[CEC,QS+"#page=306",LJ+"#page=258"]},
        "sources":{
            "yearbooks":{"urls":STATS,"status":"official_pdf_tables_crosschecked_text_not_binary",
                "limitations":"两版为官方统计出版物复核，不视为两个底层独立原件；服务器无法直接获取原 PDF，未附哈希。"},
            "local_chronicles":{"qingshui":QS,"longjing":LJ,"dali":DL},
            "council_portrait_book":BOOK+"mobile/index.html",
            "snapshot_sha256":DIGESTS,
        }}


def main():
    a=ArgumentParser()
    a.add_argument('--check',action='store_true')
    a.add_argument('--source-dir',type=Path)
    a.add_argument('--qingshui-pdf',type=Path)
    a=a.parse_args()
    if a.source_dir:
        for n in DIGESTS:
            if n!='qingshui.pdf':
                digest(a.source_dir/n,n)
    if a.qingshui_pdf:
        digest(a.qingshui_pdf,'qingshui.pdf')
    content=json.dumps(build(),ensure_ascii=False,indent=2)+'\n'
    out=HERE/'evidence.json'
    if a.check:
        assert out.read_bytes()==content.encode('utf-8')
    else:
        out.write_text(content,encoding='utf-8')
    print("OK: 3 county profiles, 55 county term members matched across two council publications, 43 city term records separately, 3 township winners, 5 QingShui candidacies.")
if __name__=='__main__':
    main()
