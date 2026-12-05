"""Validate the research transcription and deterministically export JSON/CSV.
Use --check to verify frozen exports, and optional local PDFs to check provenance.
No production dataset, audit, or application file is written.
"""
import argparse
import csv
import hashlib
import io
import json
from collections import Counter
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
ARCHIVE = 'https://web.cec.gov.tw/api/file/30380a92-18bc-492b-84a3-3a96919574b8.pdf'
YEARBOOK = 'https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/412/relfile/74512/221665/9a228c4c-f403-49a6-b47d-33f9df4ef394.pdf'
SECONDARY = 'https://zh.wikipedia.org/wiki/1989年中華民國省市議員選舉選舉區投票結果列表'
SOURCES = {
    'transcription': {'title': '高雄市選舉史（高雄市文獻委員會，1994年）', 'url': ARCHIVE,
        'catalog': 'https://web.cec.gov.tw/khec/article/37758', 'printed_pages': '583–590', 'pdf_pages': '1–8',
        'basis_stated_on_p590': '高雄市議會第三屆議員選舉結果清冊（原高雄市選舉委員會，1989-12-02）',
        'sha256': '5fcdd4f9eed7caa56d94c0cdea1bf3a552b90ddc25eed604161aee80900e7c35'},
    'city_aggregate': {'title': '高雄市政府民政局统计（表16，高雄市第1至6届市议员选举概况）',
        'url': YEARBOOK + '#page=34', 'pdf_page': 34,
        'sha256': '771dc98997fed730f9d76b9b35312a8efaf2766a89bdeeb3d3c68165d0f864f4'},
    'national_aggregate_and_date': {
        'url': 'https://ws.dgbas.gov.tw/001/Upload/463/relfile/11160/229664/ch16.pdf#page=4',
        'title': '行政院主計總處：表16-3 直轄市議會議員選舉概況', 'pdf_page': 4},
    'cec_calendar': {'url': 'https://web.cec.gov.tw/central/article/18801', 'title': '中选会直辖市议员历次选举'},
    'district_geography': {'url': 'https://nccur.lib.nccu.edu.tw/retrieve/79593/101401.pdf#page=162',
        'title': '高雄縣市合併改制對地方派系的影響', 'printed_page': 150, 'pdf_page': 162, 'footnote': 36,
        'verification': 'research_crosswalk_pending_original_boundary_notice'},
    'secondary_comparison': {'url': SECONDARY, 'verification': 'not_primary',
        'reported_primary': '《七十八年增額立法委員‧高雄市議會第三屆議員選舉實錄》印904–940，政府出版品编号27132790011，未直接查阅'},
    'official_winners_lead': {'url': 'https://gaz.ncl.edu.tw/browse.jsp?jid=D8904193',
        'bibliographic_locator': '總統府公報5180（1989-12-11）页6–13，中选会1989-12-09公告；未直接核得公告票数'},
}
GEO = [('鹽埕區','鼓山區','旗津區'),('左營區','楠梓區'),('三民區',),('新興區','前金區'),('苓雅區',),('前鎮區','小港區')]
STATS = [(115668,90637,2491),(138708,110427,2989),(187637,139635,4130),
         (74037,56933,1488),(135879,102690,2850),(191471,150661,4376)]
CONFLICTS = {
    (1,15): {'candidate_name': ['曾錫榮', '曹錫榮']},
    (2,7): {'votes': [11636,11836]},
    (5,4): {'votes': [19623,19622]},
    (6,10): {'candidate_name': ['顏順富','顏順福']},
}
AFFILIATION = {'K': '中國國民黨', 'D': '民主進步黨', 'L': '工黨', 'I': '無', '-': None}
COUNTS, SEATS, RAW_DIFFS = [15,17,19,10,12,21], [6,7,10,3,7,10], [0,-200,0,0,1,0]
SOURCE_PAGE_RANGES = [(1,2),(2,3),(3,5),(5,5),(6,6),(7,8)]


def build():
    rows, districts = [], []
    blocs = (HERE / 'transcription.txt').read_text(encoding='utf-8').strip().split('\n\n')
    assert len(blocs) == 6
    for i, bloc in enumerate(blocs, 1):
        group = []
        for line in bloc.splitlines():
            page, no, name, sex, party, votes, elected = line.split()
            page, no, votes = int(page), int(no), int(votes)
            a, b = SOURCE_PAGE_RANGES[i-1]
            assert a <= page <= b and sex in ('男','女') and votes > 0 and elected in ('0','1')
            issues = CONFLICTS.get((i, no), {})
            for field, values in issues.items():
                assert (name if field == 'candidate_name' else votes) == values[0]
            special = (i, no) == (1, 7)
            group.append({
                'district_no': i, 'candidate_no': no, 'name_as_printed': name, 'sex_as_printed': sex,
                'party_affiliation_as_printed': AFFILIATION[party], 'formal_party_nomination': None,
                'incumbent_at_election': None, 'votes_as_printed': votes, 'elected_in_results_table': elected == '1',
                'women_quota_elected_explicitly_marked': True if special else None,
                'source_pdf_page': page, 'source_printed_page': 582+page, 'source_url': f'{ARCHIVE}#page={page}',
                'comparison_conflict_fields': list(issues),
            })
        assert [r['candidate_no'] for r in group] == list(range(1, COUNTS[i-1]+1))
        assert len({r['name_as_printed'] for r in group}) == COUNTS[i-1]
        assert sum(r['elected_in_results_table'] for r in group) == SEATS[i-1]
        rows += group
        registered, valid, invalid = STATS[i-1]
        raw_sum = sum(r['votes_as_printed'] for r in group)
        assert raw_sum-valid == RAW_DIFFS[i-1]
        adjusted_sum = raw_sum + sum(
            c['votes'][1]-c['votes'][0] for (district, _), c in CONFLICTS.items()
            if district == i and 'votes' in c)
        assert adjusted_sum == valid
        districts.append({
            'district_no': i, 'district_type': 'regional', 'areas_from_research_crosswalk': GEO[i-1],
            'candidate_count': len(group), 'elected_in_results_table_count': SEATS[i-1],
            'official_seats_to_elect_pending_notice': None, 'statutory_womens_quota': None,
            'candidate_votes_printed_total': raw_sum,
            'secondary_turnout_for_comparison_only': {
                'registered_voters': registered, 'ballots_cast': valid+invalid, 'valid_votes': valid, 'invalid_votes': invalid},
            'raw_minus_secondary_valid_votes': raw_sum - valid,
            'comparison_status': 'conflict' if raw_sum != valid else 'arithmetically_consistent_not_primary_verified',
        })
    assert len({r['name_as_printed'] for r in rows}) == 94
    assert len({g for d in GEO for g in d}) == 11
    assert len(rows) == 94 and sum(r['elected_in_results_table'] for r in rows) == 43
    assert sum(v[0] for v in STATS) == 843400 and sum(v[1]+v[2] for v in STATS) == 669307
    assert sum(v[1] for v in STATS) == 650983 and sum(v[2] for v in STATS) == 18324
    assert sum(r['votes_as_printed'] for r in rows) == 650784
    assert sum(r['women_quota_elected_explicitly_marked'] is True for r in rows) == 1
    assert round(Decimal(669307)*100/843400,2) == Decimal('79.36')
    return {
        'schema_version': 1, 'storage_status': 'research_handoff_not_production',
        'office': 'council', 'nature': 'regular', 'date': '1989-12-02',
        'historical_jurisdiction': '原高雄市（合併前直轄市）', 'council_term': 3,
        'sources': SOURCES, 'city_official_totals': {
            'population': 1369827, 'registered_voters': 843400, 'ballots_cast': 669307,
            'turnout_pct_as_published': 79.36, 'candidate_count': 94, 'elected_count': 43,
            'valid_votes': None, 'invalid_votes': None, 'source_ids': ['city_aggregate','national_aggregate_and_date'],
        },
        'scope_checks': {'scan_row_count': len(rows), 'elected_count': 43,
                         'sex_as_printed_counts': dict(Counter(r['sex_as_printed'] for r in rows)),
                         'raw_candidate_votes_total': 650784, 'secondary_reported_valid_total': 650983,
                         'district_vote_sum_agrees_with_secondary_count': 4},
        'districts': districts, 'candidates': rows,
        'discrepancies_pending_primary': [
            {'district_no': d, 'candidate_no': n, 'field': f, 'official_hosted_historical_transcription': a,
             'secondary_reproduced_original_claim': b, 'adjudicated_value': None}
            for (d,n), items in CONFLICTS.items() for f,(a,b) in items.items()],
        'notes': [
            '按印刷结果表逐行转录，而非公开数据库正式导入。全市正式汇总不含可证明的有效／无效票分项。',
            '“黨籍”不等于“推荐政党”；表内明确“無”与空白分开，被政党推荐与在任状态均不推定。',
            '第一选区7号的妇保备注是明确的当选方式，并非该区法定妇保总名额。选区归属来自研究交叉表，不以现代选区代填。',
            '得票百分比待审定有效票分母后计算。选后失格、递补或就职与投票结果分开，不据叙述改动当选标记。',
            '六区二手统计相加与市／中央官方登记及投票总数相符，但不据此认证各区分项或擅改冲突票数。',
        ],
    }


def cli():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--archive-pdf', type=Path)
    ap.add_argument('--yearbook-pdf', type=Path)
    args = ap.parse_args()
    for p, sid in [(args.archive_pdf, 'transcription'), (args.yearbook_pdf, 'city_aggregate')]:
        if p:
            assert hashlib.sha256(p.read_bytes()).hexdigest() == SOURCES[sid]['sha256'], f'Unexpected source: {p}'
    evidence = build()
    rows = evidence['candidates']
    buf = io.StringIO(newline='')
    writer = csv.DictWriter(buf, fieldnames=list(rows[0]), lineterminator='\n')
    writer.writeheader()
    writer.writerows({**r, 'comparison_conflict_fields': ';'.join(r['comparison_conflict_fields'])} for r in rows)
    exports = {
        'candidate-returns.json': json.dumps(evidence, ensure_ascii=False, indent=2) + '\n',
        'candidate-returns.csv': buf.getvalue(),
    }
    for filename, content in exports.items():
        output = HERE / filename
        if args.check:
            assert output.read_bytes() == content.encode('utf-8'), f'Outdated export: {filename}'
        else:
            output.write_bytes(content.encode('utf-8'))
    print('Verified 6 districts, 94 candidacies, 43 elected records, 11 district components, 4 open variants, and reproducible JSON/CSV.')


if __name__ == '__main__':
    cli()
