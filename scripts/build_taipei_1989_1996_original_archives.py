#!/usr/bin/env python3
"""Rebuild reviewed factual tables; scans and unrelated personal fields are excluded."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources/history-expansion'
FIELDS = ['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes']


def read_tsv(name):
    return list(csv.DictReader((BASE / name).open(encoding='utf-8'), delimiter='\t'))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def statistics(rows):
    return {f: sum(r['statistics'][f] for r in rows) for f in FIELDS}


def town(row, numbers):
    votes = [int(row[str(i)]) for i in numbers] if numbers else list(map(int, row['votes'].split(',')))
    s = {f: int(row[f]) for f in FIELDS}
    assert all(n >= 0 for n in [*votes, *s.values()])
    assert sum(votes) == s['valid_votes'], row['town']
    assert s['valid_votes'] + s['invalid_votes'] == s['ballots_cast'] <= s['registered_voters']
    return {'town': row['town'], 'votes': votes, 'statistics': s}


def group(rows, ballot, names, totals, expected_statistics, page):
    ts = [town(r, None) for r in rows if r['ballot'] == ballot]
    assert len(ts) == len({t['town'] for t in ts}) == 29
    assert [sum(t['votes'][i] for t in ts) for i in range(len(names))] == totals
    assert statistics(ts) == dict(zip(FIELDS, expected_statistics))
    return {'ballot': ballot, 'scope': 'taipei-county-only', 'pdfPage': page,
            'candidateReferences': [{'number': i + 1, 'name': name} for i, name in enumerate(names)],
            'countyCandidateTotals': totals, 'statistics': statistics(ts), 'towns': ts}


def build():
    names = '江上清 劉克 楊照雄 林雅超 王淑慧 簡盛義 周慧瑛 鄭登文 高文良 劉炳偉 鄭三元 洪茂坤 李顯榮 苗素芳 陳照郎 游任和 陳丁茂 鄭逢時 陳金德'.split()
    totals = [96397,80077,7231,6936,50739,96184,130476,14098,66967,75447,69787,17588,72779,76308,84203,87161,3683,126447,103053]
    towns = [town(r, range(1, 20)) for r in read_tsv('provincial-council-taipei-1989-regional-transcription.tsv')]
    assert len(towns) == len({t['town'] for t in towns}) == 29
    assert [sum(t['votes'][i] for t in towns) for i in range(19)] == totals
    assert statistics(towns) == dict(zip(FIELDS, [1762958,1315131,1265561,49570]))
    minor = read_tsv('provincial-council-taipei-1989-minority-transcription.tsv')
    provincial = {
        'schemaVersion': 1, 'office': 'provincial-council', 'year': 1989,
        'date': '1989-12-02', 'county': '臺北縣', 'nature': 'regular',
        'source': {'index': 'https://web.cec.gov.tw/tpcec/article/17357',
                   'url': 'https://web.cec.gov.tw/api/file/25c28440-7266-4165-a67e-05837adfa65f.pdf',
                   'sha256': '36482787e73f63b02b29757b0efa7139a33c4608936681a9c7792632c6221d49',
                   'pdfPages': [1,2,3,4], 'imageVerified': True},
        'regional': {'pdfPages': [1,2], 'candidates': [{'number':i+1,'name':n,'votes':totals[i]} for i,n in enumerate(names)],
                     'statistics': statistics(towns), 'towns': towns},
        'minority': [group(minor,'plains-north',['楊仁福','鄭皓銘'],[2792,597],[6478,3649,3389,260],3),
                     group(minor,'mountain',['翁文德','黃修榮','林春德','林振忠','曾華德'],[319,197,476,100,134],[2117,1299,1226,73],4)],
        'registeredVotersReview': {'secondary':1762968,'official':1762958,'difference':-10,
            'basis':'官方原表29乡镇加总与县合计均1762958；本档采用原表，二手源档保留原值，不分配差额。'},
        'notes': ['候选人票数与现有县级19人均一致，只新增乡镇明细和独立核查，不重复录入县级票。',
                  '两类少数民族仅台北县内票，不是全选区结果；候选人姓名为既有身份对应，不据此新增性别、正式推荐、现任或当选。',
                  '区域69张、平地北区2张、山地1张已领未投均未计入实际投票。公示投票率可能按发出票口径，展示由实投计算。']}
    minor96 = read_tsv('national-assembly-taipei-1996-minority-transcription.tsv')
    winners = read_tsv('national-assembly-taipei-1996-winner-transcription.tsv')
    ws = [{**r, 'district':int(r['district']), 'pdf_page':int(r['pdf_page']), 'votes':int(r['votes']),
           'recommended_party':r['recommended_party'] or None} for r in winners]
    assert len(ws) == len({r['name'] for r in ws}) == 33
    assert [sum(r['district'] == i for r in ws) for i in range(1,8)] == [5,5,5,5,6,3,4]
    assembly = {'schemaVersion':1,'office':'national-assembly','year':1996,'date':'1996-03-23',
        'county':'臺北縣','nature':'regular',
        'sources': {
            'winners':{'index':'https://web.cec.gov.tw/tpcec/article/16359',
                'url':'https://web.cec.gov.tw/api/file/48b2c390-733f-404e-be6b-e5365c9b866b.pdf',
                'sha256':'80d1e2c7a8de3df1ed03e289b5983f9874f495c67c51acd37dfee48f0b71fdd6','pdfPages':[1,2,3],'imageVerified':True},
            'townReturns':{'index':'https://web.cec.gov.tw/tpcec/article/16360',
                'url':'https://web.cec.gov.tw/api/file/98b14b7c-1f22-4ec3-992f-bcf3e80d9f89.pdf',
                'sha256':'d052de5c500a779a08f4b2d7b4a25ef6c57511049eb48f26054821223e01f7bd','pdfPages':[4,5],'imageVerified':True}},
        'regionalWinners':ws,
        'minority':[group(minor96,'plains',['廖國棟','胡大衛','林忠信','張政治','李金利','謝中光','楊仁煌'],[1650,343,907,726,444,137,1755],[9469,6225,5962,263],4),
                    group(minor96,'mountain',['林益陸','吳文明','華阿水','李繼生','馮寶成'],[480,709,251,379,159],[3117,2064,1978,86],5)],
        'sourceVariants':[{'ballot':'mountain','number':5,'field':'countyCandidateTotals','printed':150,'townSum':159,
            'status':'retained-source-internal-difference','note':'原表第5页末行印150，29乡镇逐格相加159；逐乡票和、县有效1978均支持明细。保留原印，不向乡镇补减9票。'}],
        'notes':['33名正式当选人姓名、性别和票数均与既有结果一致；31项明确推荐，2项原栏空白仍不认定正式推荐。',
                 '少数民族只新增台北县地方明细348格、58组四项统计，不增加法定选区、全区票数或席次；原表字形未另裁定，候选身份按当届号次对应。',
                 '平地6张、山地4张已领未投排除；少数民族没有县内分配席次或地方当选。区域乡镇原表第1–3页本轮未逐格核实，不计新增。']}
    for data, files in [(provincial,['provincial-council-taipei-1989-regional-transcription.tsv','provincial-council-taipei-1989-minority-transcription.tsv']),
                        (assembly,['national-assembly-taipei-1996-minority-transcription.tsv','national-assembly-taipei-1996-winner-transcription.tsv'])]:
        data['transcriptions'] = [{'path':f,'sha256':digest(BASE/f)} for f in files]
    return {'provincial-council-taipei-1989-official.json':provincial,
            'national-assembly-taipei-1996-original-review.json':assembly}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check generated files without writing')
    args = parser.parse_args()
    for name, data in build().items():
        path = BASE / name
        if args.check:
            assert json.loads(path.read_text()) == data, name
        else:
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(name, 'checked' if args.check else 'built')
