"""Reconcile the manual scan transcription to the checked-out project, without changing any official data."""
import argparse
from collections import Counter, defaultdict
import csv
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).parent
ROOT = HERE.parents[3]
URL = 'https://jestw.nccu.edu.tw/uploads/paper/tw/1994%20%E4%BD%95%E9%87%91%E9%8A%98%E3%80%88%E5%80%99%E9%81%B8%E4%BA%BA%E5%8B%9D%E9%81%B8%E5%9B%A0%E7%B4%A0%E5%88%86%E6%9E%90%E6%A8%A1%E5%9E%8B%E5%88%9D%E6%8E%A2%EF%BC%9A%E7%AC%AC%E5%8D%81%E4%B8%80%E5%B1%86%E7%B8%A3%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89%E7%9A%84%E5%80%8B%E6%A1%88%E7%A0%94%E7%A9%B6%E3%80%89.pdf'
HASH = '26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'
NOM = {'國提':'中國國民黨', '民提':'民主進步黨','復提':'中國復興黨','自提':'中國自強黨','工提':'工黨'}
# 國准 is authorization to stand; intentionally not an official nomination.
# A blank source cell is not copied to the project party or incumbent fields.
BYID = 'by:mayor:1993-02-27:澎湖县:all'
BASELINES = ['reports/data-completeness.matrix.json','assets/history-by-elections.json',
             'sources/history-expansion/taipei-1989-provincial-mayor-bulletin.json']
CONTESTS = {'1989-12-02': 20,'1993-02-27':1}

def dig(v, key):
    if isinstance(v, dict):
        if key in v:
            yield v[key]
        for w in v.values():
            yield from dig(w, key)
    elif isinstance(v, list):
        for w in v:
            yield from dig(w, key)

def read(p): return json.loads((ROOT / p).read_text())

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--verify-pdf', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.verify_pdf and hashlib.sha256(args.verify_pdf.read_bytes()).hexdigest() != HASH:
        raise ValueError('Unexpected source PDF checksum')
    matrix = read(BASELINES[0])
    official = {row['number']: row for row in read(BASELINES[2])['mayor']}
    regular, = dig(matrix, 'earlyMayor1989')
    existing = {('1989-12-02', r['county']): r['candidates'] for r in regular}
    byrows = read(BASELINES[1])["contests"]
    election, = [x for x in byrows if x["id"]==BYID]
    existing[("1993-02-27","澎湖縣")] = election["candidates"]
    grouped = defaultdict(list)
    with (HERE/'table-1.tsv').open() as f:
        for r in csv.DictReader(f, delimiter='\t'):
            grouped[r['date'],r['county']].append(r)
    assert Counter(d for d,c in grouped)==CONTESTS
    assert len(regular)==21 and len(existing['1989-12-02','澎湖縣'])==1
    assert sum(map(len, grouped.values()))==70

    counts = {d:Counter() for d in CONTESTS}
    out = []
    for (date,county),rows in grouped.items():
        stats = counts[date]
        base = existing[date,county]
        assert len(base)==len(rows)
        assert list(map(lambda r:int(r['number']),rows))==list(range(1,len(rows)+1))
        assert sum(r['result_as_printed']=='當選' for r in rows)==1
        denominator = sum(int(r['votes']) for r in rows)
        used = set()
        for r in rows:
            n, votes = int(r['number']), int(r['votes'])
            by_name = [i for i,b in enumerate(base) if b['name']==r['name_as_printed']]
            by_vote = [i for i,b in enumerate(base) if b['votes']==votes]
            if len(by_name)==1:
                i,=by_name
            else:
                assert len(by_vote)==1 and base[by_vote[0]].get('number') in (n,None)
                i,=by_vote
            assert i not in used
            used.add(i)
            b = base[i]
            nomination = NOM.get(r['nomination_code_as_printed'])
            calculated = (Decimal(votes)*100/denominator).quantize(Decimal('0.01'),rounding=ROUND_HALF_UP)
            values = {'name':r['name_as_printed'],'number':n,'gender':r['gender'],'party':nomination,
                      'votes':votes,'elected':r['result_as_printed']=='當選'}
            review = {}
            stats['rows'] += 1
            if b['name']!=values['name']:
                stats['name_variants'] += 1
                review['name'] = {'source':values['name'],'baseline':b['name'],'status':'name-text-difference-review-before-field-updates'}
            for field in ('number','gender','party','votes','elected'):
                val, old = values[field], b.get(field)
                if county=='臺北縣' and field in ('number','gender','party'):
                    k = 'nomination' if field=='party' else field
                    o = official[n]
                    assert o['name']==b['name']
                    old = o[k]
                if val is None:
                    continue
                if old is None:
                    status = 'published-study-proposal' if b['name']==values['name'] else 'identity-review-before-proposal'
                    stats[status+'_'+field] += 1
                    review[field] = {'source':val,'baseline':None,'status':status}
                elif val != old:
                    stats['conflict_'+field] += 1
                    review[field] = {'source':val,'baseline':old,'status':'conflict-needs-primary-review'}
                else:
                    stats['match_'+field] += 1
            if Decimal(r['share_pct_as_printed']) != calculated:
                stats['printed_share_differs_from_calculation'] += 1
                review['share']={'source':r['share_pct_as_printed'],'derived_from_candidate_sum':str(calculated)}
            if r['nomination_code_as_printed']=='國准':
                stats['party_clearance_not_nomination'] += 1
            role=r['current_public_office_as_printed']
            if role in {county+'長',county.replace('臺','台')+'長'} and county.endswith('縣'):
                stats['same_office_positive'] += 1
                if b.get('incumbent') is None:
                    stats['same_office_positive_absent'] += 1
                    review['incumbent']={'source':role,'baseline':None,'status':'published-study-positive-incumbency'}
            out.append({'date':date,'county':county,'number':n,'pdf_page':int(r['pdf_page']),
                        'printed_page':int(r['printed_page']),'baseline_name':b['name'],
                        'printed_nomination_code':r['nomination_code_as_printed'],
                        'recalculated_share_pct':str(calculated),'differences':review})
    obj={'source':{'author':'何金銘','url':URL,'sha256':HASH,
                   'table_pdf_pages':[8,9,10,11,12],'printed_pages':[118,119,120,121,122],
                   'method_pdf_page':13,'penghu_provenance':'澎湖縣選舉委員會《台灣省澎湖縣第十一屆縣長補選實錄》，經學術論文轉錄，非實錄原件'},
         'checked_main':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
         'audit_revision':matrix['revision'],'comparison_inputs':BASELINES,
         'counts':{d:dict(sorted(n.items())) for d,n in counts.items()}, 'candidate_checks':out}
    args.output.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':
    main()
