#!/usr/bin/env python3
"""Read the CEC's current by-election indexes and audit the published archive.
Read-only; never replace a local result or classify a failed request as an empty index.
"""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import urllib.request
import build_history_by_elections as builder

ROOT = Path(__file__).resolve().parents[1]
SUBJECTS = {'L0':'legislative','C1':'mayor','C2':'mayor','T1':'council','T2':'council','D1':'township','D2':'township'}
def get_json(url, cache):
    path = cache / url.removeprefix(builder.CEC+'/').replace('/','__')
    request = urllib.request.Request(url, headers={'User-Agent':'IslandPalette-CEC-audit/1.0','Accept':'application/json'})
    with urllib.request.urlopen(request, timeout=18) as response:
        data = response.read()
    obj = json.loads(data)
    path.write_bytes(data)
    return obj, hashlib.sha256(data).hexdigest()

def row_key(r):
    return (r['number'], r['name'], r['votes'], r['elected'])

def audit_contest(item, local, cache):
    subject, r = item
    theme = r['theme_id']
    matches = local.get(theme, [])
    out = {'subject':subject,'themeId':theme,'title':r['theme_name'],'date':r['vote_date'],
           'localIds':[c['id'] for c in matches],'catalogHasData':r.get('has_data'),
           'catalogDataLevel':r.get('data_level'),'catalogTicketLevels':r.get('data_tckt_seq'),
           'issues':[]}
    if len(matches) != 1:
        out['issues'].append('missing-local-contest' if not matches else 'duplicate-local-theme')
    c = matches[0] if len(matches)==1 else None
    if c:
        if c['date'] != r['vote_date'] or c['office'] != SUBJECTS[subject]:
            out['issues'].append('identity-mismatch')
        if c['status']!='district-results': out['issues'].append('local-tickets-missing')
        if not c.get('turnout'): out['issues'].append('local-turnout-missing')
        if c['office']!='township' and not c.get('town_results'): out['issues'].append('local-town-missing')
        for k in ('number','gender','party'):
            if any(x.get(k) in (None,'','政党资料缺失') for x in (c.get('candidates') or [])):
                out['issues'].append('local-candidate-'+k+'-missing')
    if not r.get('has_data'):
        out['rawStatus']='catalog-no-data'
        return out
    try:
        level=r['data_level']
        tu,pu=builder.url(r,'tickets',level),builder.url(r,'profiles',level)
        a,ah=get_json(tu,cache); b,bh=get_json(pu,cache)
        cr,tr=builder.match_level(builder.rows(a),builder.rows(b))
        out.update(rawStatus='verified',ticketsURL=tu,profilesURL=pu,ticketsSHA256=ah,profilesSHA256=bh,
                   rawCandidates=cr,rawTurnout=tr)
        if c:
            if sorted(map(row_key,cr)) != sorted(map(row_key,c.get('candidates') or [])):
                out['issues'].append('raw-candidate-difference')
            if c.get('turnout')!=tr: out['issues'].append('raw-turnout-difference')
            byno={x['number']:x for x in c.get('candidates') or []}
            for x in cr:
                y=byno.get(x['number'])
                if y and (x['gender']!=y.get('gender') or x['party']!=y.get('party')):
                    out['issues'].append('raw-candidate-profile-difference')
                    break
        if SUBJECTS[subject]!='township' and 'D' in (r.get('data_tckt_seq') or []) and level!='D':
            try:
                tu,pu=builder.url(r,'tickets','D'),builder.url(r,'profiles','D')
                a,ah=get_json(tu,cache); b,bh=get_json(pu,cache)
                tv,ts=builder.rows(a),builder.rows(b)
                keys=('prv_code','city_code','area_code','dept_code')
                groups=defaultdict(list)
                for v in tv: groups[tuple(v[k] for k in keys)].append(v)
                towns=[];seen=set()
                for p in ts:
                    key=tuple(p[k] for k in keys)
                    assert key not in seen and p['li_code']=='0000'
                    seen.add(key)
                    v,t=builder.match_level(groups[key],[p])
                    assert {x['number'] for x in v}=={x['number'] for x in cr}
                    towns.append({'name':p['area_name'],'code':p.get('ris_dept_code'),'candidates':v,'turnout':t})
                assert seen==set(groups) and towns
                assert all(sum(t['turnout'][k] for t in towns)==tr[k] for k in tr)
                assert all(sum(x['votes'] for t in towns for x in t['candidates'] if x['number']==v['number'])==v['votes'] for v in cr)
                out.update(townRawStatus='verified',townTicketsURL=tu,townProfilesURL=pu,
                           townTicketsSHA256=ah,townProfilesSHA256=bh,rawTowns=towns)
                if c:
                    def key(t):return (t['name'],tuple(sorted(map(row_key,t['candidates']))),tuple(sorted(t['turnout'].items())))
                    if sorted(map(key,towns))!=sorted(map(key,c.get('town_results') or [])):
                        out['issues'].append('raw-town-difference')
            except Exception as e:
                out['townRawStatus']='unverified'
                out['townError']=str(e) or type(e).__name__
        else: out['townRawStatus']='not-offered-or-not-applicable'
    except Exception as e:
        out['rawStatus']='unverified'
        out['rawError']=str(e) or type(e).__name__
    return out

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--cache',type=Path,required=True)
    a=p.parse_args()
    a.cache.mkdir(parents=True,exist_ok=True)
    manifest=json.loads((ROOT/'assets/history-by-elections.json').read_bytes())
    local=defaultdict(list)
    for c in manifest['contests']:
        if c.get('officialThemeId'):local[c['officialThemeId']].append(c)
    indexes=[];items=[]
    for subject in SUBJECTS:
        url=f'{builder.CEC}/static/elections/list/BEL_{subject}.json'
        info={'subject':subject,'url':url}
        try:
            obj,sha=get_json(url,a.cache)
            assert isinstance(obj,list), 'unexpected index shape'
            rr=builder.index_rows(obj)
            assert all(r['subject_id']==subject and r['type_id']=='BEL' and '補選' in r['theme_name'] and r['theme_id'] for r in rr)
            assert len({r['theme_id'] for r in rr})==len(rr), 'duplicate IDs within index'
            info.update(status='verified',count=len(rr),sha256=sha)
            items.extend((subject,r) for r in rr)
        except Exception as e:
            info.update(status='unverified',error=str(e) or type(e).__name__)
        indexes.append(info)
    ids=Counter(r['theme_id'] for _,r in items)
    with ThreadPoolExecutor(max_workers=6) as pool:
        records=list(pool.map(lambda item:audit_contest(item,local,a.cache),items))
    complete=all(x['status']=='verified' for x in indexes)
    report={'checkedAt':datetime.now(timezone.utc).isoformat(),'scope':'four supported offices; seven official subjects',
            'freshCatalogVerified':complete,'indexes':indexes,'officialCount':len(ids) if complete else None,
            'fetchedUniqueCount':len(ids),'localOfficialCount':len(local),
            'duplicateOfficialIds':[k for k,v in ids.items() if v>1],
            'duplicateLocalIds':[k for k,v in local.items() if len(v)>1],
            'missingLocalIds':sorted(set(ids)-set(local)),
            'localIdsAbsentFromFreshCatalog':sorted(set(local)-set(ids)) if complete else None,
            'records':records}
    a.output.parent.mkdir(parents=True,exist_ok=True)
    a.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='records'},ensure_ascii=False))
    for r in records:
        print(json.dumps({k:r.get(k) for k in ('themeId','title','date','localIds','rawStatus','townRawStatus','issues','rawError','townError')},ensure_ascii=False))

if __name__=='__main__': main()
