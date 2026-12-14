"""Reconcile the readable CEC notice against the published notice index and results asset."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess

HERE=Path(__file__).parent
ROOT=HERE.parents[3]
PDF_SHA='827bd5169868721cd45186c88ddc4206e17d6f202be07d02ebba80797b144629'
STAMP_SHA='23d3f5670ff786f9360fe31d9c129369f6a88833e90bb03054fa6ae2be327c07'

def main(pdf, stamp, out):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==PDF_SHA
    assert hashlib.sha256(stamp.read_bytes()).hexdigest()==STAMP_SHA
    source=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True)
    assert '1153150253' in source
    ballots=[]
    for page,block in enumerate(source.split('\f')[2:16],3):
        positions=list(re.finditer(r'第\s*(\d+)\s*選舉區',block))
        for i,m in enumerate(positions):
            chunk=block[m.end():positions[i+1].start() if i+1<len(positions) else len(block)]
            nums=re.search(r'\s(\d+)(?:[ \t]+(\d+))?[ \t]+(?:\d{1,2},\d{3},\d{3})(?!\d)',chunk)
            assert nums,(page,chunk[:100])
            count,quota=nums.groups()
            ballots.append((int(m.group(1)),int(count),None if quota is None else int(quota),page))
    n=json.loads((ROOT/'reports/2026-council-district-notice.json').read_text())
    result=json.loads((ROOT/'assets/history-2026.json').read_text())
    p={d['contest_id']:d for d in result['contests'] if d['election_id']=='2026-council'}
    announce=[r for c in n['counties'] for r in c['districts']]
    assert len(p)==len(announce)==len(ballots)==221
    assert set(p)=={r[0] for r in announce}
    assert sum(r[3] for r in announce)==919
    printed_totals=list(map(int,re.findall(r'議員總額：\s*(\d+)\s*名',source)))
    assert printed_totals==[sum(r[3] for r in c['districts']) for c in n['counties']]
    known_groups={}
    seen=Counter()
    changes=[]
    for row,(number,seats,quota,page) in zip(announce,ballots):
        did,typ,scope,old_seats,q,members=row
        assert old_seats==seats and int(did.split(':')[-1])==number
        r=p[did]
        assert r['seats']==seats and r['electorate']==typ
        if not members:
            assert quota==q==r['reserved_seats'] and r.get('reserved_seats_group') is None
            seen['confirmed_standalone']+=1
            continue
        assert quota in (None,q)
        g=tuple(members)
        if g not in known_groups:
            known_groups[g]={'covered':[], 'quota':q,'official_pages':set()}
        assert q==known_groups[g]['quota']
        known_groups[g]['covered'].append(did)
        known_groups[g]['official_pages'].add(page)
        prod_group=r.get('reserved_seats_group')
        if prod_group:
            assert set(prod_group['contestIds'])==set(members) and prod_group['reserved']==q
            seen['confirmed_shared_members']+=1
        else:
            seen['shared_members_missing']+=1
    for ids,g in known_groups.items():
        assert set(ids)==set(g['covered'])
        missing=[i for i in ids if not p[i].get('reserved_seats_group')]
        if missing:
            assert list(ids)==missing and all(p[i]['reserved_seats']==0 for i in ids)
            changes.append({'county':p[ids[0]]['county_name'],'electorate':p[ids[0]]['electorate'],
                            'contestIds':list(ids),'reserved':g['quota'],
                            'current_member_reserved':[p[i]['reserved_seats'] for i in ids],
                            'source_pdf_pages':sorted(g['official_pages'])})
    assert (len(known_groups),len(changes))==(10,2)
    quotas=sum(r[4] for r in announce if not r[5])+sum(g['quota'] for g in known_groups.values())
    assert quotas==162
    summary={'checked_jurisdictions':len(n['counties']),'checked_districts':len(p),'statutory_seats':919,
             'legal_reserved_seats':quotas,'groups':len(known_groups),'results_asset_status':result['publicationStatus'],**seen}
    doc={'schema_version':1,'office':'council','election_date':'2026-11-28','status':'research_only',
         'repo_main':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),
         'sources':{'notice':'https://web.cec.gov.tw/central/article/63625',
                    'readable_pdf':'https://web.cec.gov.tw/api/file/45d8e965-f63a-46d5-b636-7d81e47cf4d1.pdf',
                    'readable_pdf_sha256':PDF_SHA,'stamped_pdf_sha256':STAMP_SHA,
                    'stamped_pdf':'https://web.cec.gov.tw/api/file/f9b47198-84bf-4b71-9ab5-e46b2f40fbed.pdf'},
         'comparison_inputs':['reports/2026-council-district-notice.json','assets/history-2026.json'],
         'summary':summary,'missing_output_groups':changes}
    out.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
    print(summary,changes)

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('notice_pdf',type=Path)
    a.add_argument('stamped_pdf',type=Path)
    a.add_argument('--output',type=Path,default=HERE/'evidence.json')
    p=a.parse_args()
    main(p.notice_pdf,p.stamped_pdf,p.output)
