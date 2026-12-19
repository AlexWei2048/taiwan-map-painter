"""Verify 2026 township reorganization evidence without transferring votes."""
from collections import defaultdict
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

OUT=Path(__file__).with_name('nanzih-fongshan-relations.json')
DATASETS=('2024-president','2026-mayor','2026-council')
PAT=re.compile(r'調整([前後])\s+省市縣市[：:]\s*高雄市\s+鄉鎮市區[：:]\s*(\S+)\s+村里[：:]\s*(\S+)\s+鄰[：:]\s*([0-9]{1,3})\s*鄰')
def read(p):
    return json.loads(p.read_text())
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def text_pages(p):
    return subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True).split('\f')
def expand(s):
    if not re.fullmatch(r'[0-9]+(?:-[0-9]+)?(?:,[0-9]+(?:-[0-9]+)?)*',s):
        return None
    values=set()
    for token in s.split(','):
        limits=list(map(int,token.split('-')))
        assert limits[0]<=limits[-1]
        values.update(range(limits[0],limits[-1]+1))
    return sorted(values)
def build(root,spec):
    documents=[]; group=defaultdict(lambda:defaultdict(set))
    for source in spec['documents']:
        f=root/source['file']; digest=sha(f)
        if 'sha256' in source: assert digest==source['sha256']
        n=int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(f)],text=True),re.M)[1])
        assert n==source['pages']
        documents.append({**source,'sha256':digest})
        mode=source['method']
        if mode=='text_headings':
            for p,page in enumerate(text_pages(f)[:n],1):
                h=PAT.findall(page)
                assert len(h)==2 and h[0][0]=='前' and h[1][0]=='後'
                a,b=h
                assert a[1]==b[1]==source['town'] and re.search(r'調整日期\s*[:：]\s*115年7月1日',page)
                group[(a[1],a[2],int(a[3]),b[2],int(b[3]))][source['file']].add(p)
        elif mode=='scanned_summary':
            for page,a,b,c,d in source['transcribedRows']:
                assert 1<=page<=n
                group[(source['town'],a,b,c,d)][source['file']].add(page)
        elif mode=='scanned_headings':
            seen=set()
            for first,last,a,b,c,d in source['transcribedPageRanges']:
                part=set(range(first,last+1))
                assert 1<=first<=last<=n and not part&seen
                seen.update(part)
                group[(source['town'],a,b,c,d)][source['file']].update(part)
            excluded=set(source.get('nonDataPages',[]))
            assert not seen & excluded and seen|excluded==set(range(1,n+1))
        elif mode=='signed_notice_only':
            pass
        else:
            raise ValueError(mode)
    rc=root/'cec.json'; sc=root/'stations.json'
    roster = {d['deptName']:d for d in read(rc)['depts']}
    station= {d['deptCode']:d for d in read(sc)['depts']}
    relevant=defaultdict(lambda: {'old':set(),'new':set()})
    for t,a,b,c,d in group:
        relevant[t]['old'].add(a)
        relevant[t]['new'].add(c)
    codes={}; scopes={}
    for t,keys in relevant.items():
        town=roster[t]; ls={v['liName']:v['liCode'] for v in town['lis']}
        for n in spec['retiredVillages'].get(t,[]): assert n not in ls
        codes[t]={v:ls[v] for v in sorted(keys['new'])}
        ss=station[town['deptCode']]
        for v in keys['new']:
            rows={}
            for label in ss['lis']:
                for s in label['tboxs']:
                    if s['ScopeLiName']!=v: continue
                    row=s['neighbor']; precinct=s['tboxNo']
                    ns=expand(row)
                    if ns is None:
                        assert row==v
                        rows[precinct]={'scope':'village_label_only','officialScopeLabel':row}
                    else:
                        rows[precinct]={'scope':'explicit_neighbors','neighbors':ns}
            assert rows,(t,v)
            scopes[(t,v)]=rows
    records=[]
    for (t,a,b,c,d),r in sorted(group.items()):
        rows=scopes[t,c]
        hit=[k for k,v in rows.items() if d in v.get('neighbors',[])]
        assert len(hit)<=1
        vacant=next((x for x in spec.get('vacantNeighborhoodEvidence',[]) if (x['town'],x['village'],x['neighbor'])==(t,c,d)),None)
        if vacant: assert not hit and vacant['printedBesideStation'] in rows
        records.append([t,a,b,c,d,hit[0] if hit else None,
            'explicit_neighbor' if hit else 'vacant_neighborhood' if vacant else 'village_label_only' if any(x['scope']=='village_label_only' for x in rows.values()) else 'not_listed_in_ordinary_query',
            {k:sorted(v) for k,v in sorted(r.items())}])
    verified=[]
    for d in DATASETS:
        base=read(root/f'base-{d}.json'); live=read(root/f'live-{d}.json')
        index={u['id']:u for u in live['units']}
        side='old' if d.startswith('2024') else 'new'
        for t,ss in relevant.items():
            for v in sorted(ss[side]):
                u,=[x for x in base['units'] if x['townOfficial']==t and x['nameOfficial']==v]
                s=u['statistics']; assert s['valid_votes']==sum(n for _,n in u['votes'])
                assert s['registered_voters']>=s['ballots_cast']==s['valid_votes']+s['invalid_votes']
                assert index[u['id']]['statistics']==s and index[u['id']]['votes']==u['votes']
                if side=='new':
                    assert u['cecVillageId']==codes[t][v] and u['cecTownId']==roster[t]['deptCode']
                    assert set(u['stationIds'])==set(scopes[t,v])
                verified.append([d,base['electionDate'],t,v,u['id']])
    return {**spec,'documents':documents,'rosterSha256':sha(rc),'stationsSha256':sha(sc),
        'electionDateCodes':codes,'relationColumns':['town','oldVillage','oldNeighbor','newVillage','newNeighbor','ordinaryPrecinct','precinctEvidence','physicalPagesByFile'],
        'relations':records,'officialOrdinaryScopes':{f'{t}:{v}':r for (t,v),r in sorted(scopes.items())},
        'confirmedExistingReturns':verified}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path); p.add_argument('--from-spec',type=Path)
    a=p.parse_args(); source=read(a.from_spec or OUT)
    data=build(a.root,{k:v for k,v in source.items() if k not in {'rosterSha256','stationsSha256','electionDateCodes','relationColumns','relations','officialOrdinaryScopes','confirmedExistingReturns'}})
    if a.from_spec: OUT.write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
    else: assert data==source
    from collections import Counter
    print(len(data['relations']),len(data['confirmedExistingReturns']),dict(Counter(x[6] for x in data['relations'])))
