"""Validate official Fushan scan page headers and same-election ordinary precinct links."""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re
import subprocess

OUTPUT=Path(__file__).with_name('zuoying-fushan-relations.json')
TOWN='左營區'
DATASETS=('2024-president','2026-mayor','2026-council')
def read(p):
    return json.loads(p.read_text())
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def selects(rows,name):
    return [x for x in rows if x['townOfficial']==TOWN and x['nameOfficial']==name]

def build(root,spec):
    roster_path=root/'cec.json';station_path=root/'stations.json'
    roster,=[d for d in read(roster_path)['depts'] if d['deptName']==TOWN]
    st,=[d for d in read(station_path)['depts'] if d['deptCode']==roster['deptCode']]
    codes={r['liName']:r['liCode'] for r in roster['lis']}
    by_village=defaultdict(dict)
    for v in st['lis']:
        for s in v['tboxs']:
            # ScopeLiName and neighbor are the official electors' scope, not station site/address.
            name=s['ScopeLiName']
            if name not in codes: continue
            row=s['neighbor']
            if re.fullmatch(r'[0-9]+(?:,[0-9]+)*',row):
                by_village[name][s['tboxNo']]=sorted(set(map(int,row.split(','))))
            elif (row==name and spec.get('wholeVillageOrdinaryScopes',{}).get(name,{}).get('station')==s['tboxNo']):
                by_village[name][s['tboxNo']]='whole_village'
    relation_rows=defaultdict(lambda:defaultdict(set)); source_out=[]
    for fil in spec['documents']:
        path = root / fil['file']
        digest = sha(path)
        if 'sha256' in fil: assert digest==fil['sha256']
        pages=int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(path)],text=True),re.M)[1])
        seen=set(); excluded={r['page'] for r in fil.get('nonDataPages',[])}
        for first,last,old,b,new,d in fil['transcribedPageRanges']:
            ps=set(range(first,last+1))
            assert re.fullmatch(r'[0-9]{3}',b) and re.fullmatch(r'[0-9]{3}',d)
            assert 1<=first<=last<=pages and not seen&ps and not excluded&ps
            relation_rows[(old,b,new,d)][fil['file']].update(ps)
            seen|=ps
        assert seen|excluded==set(range(1,pages+1)),path.name
        source_out.append({**fil,'sha256':digest,'pages':pages})
    out=[]
    for (a,b,c,d),refs in sorted(relation_rows.items()):
        hits=sorted(s for s,ns in by_village[c].items() if ns=='whole_village' or int(d) in ns)
        assert len(hits)<=1,(c,d,hits)
        out.append([a,b,c,d,codes[c],hits[0] if hits else None,{k:sorted(v) for k,v in sorted(refs.items())}])
    old={r[0] for r in out}; new={r[2] for r in out}
    reviewed=[]
    for d in DATASETS:
        data=read(root/f'base-{d}.json');live=read(root/f'live-{d}.json')
        for name in sorted(old if d.startswith('2024') else new):
            u,=selects(data['units'],name); p,=selects(live['units'],name)
            st=u['statistics']; votes=u['votes']
            assert st==p['statistics'] and votes==p['votes']
            assert st['valid_votes']==sum(row[1] for row in votes)
            assert st['registered_voters']>=st['ballots_cast']==st['valid_votes']+st['invalid_votes']
            if not d.startswith('2024'):
                assert codes[name]==u['cecVillageId'] and u['cecTownId']==roster['deptCode']
                assert set(u['stationIds'])==set(by_village[name]), (d,name)
            reviewed.append({'dataset':d,'id':u['id'],'date':data['electionDate'],'village':name})
    return {**spec,'documents':source_out,'cecRosterSha256':sha(roster_path),'cecStationsSha256':sha(station_path),
            'columns':['oldVillage','oldNeighbor','newVillage','newNeighbor','newCecVillageId','2026OrdinaryStation','physicalPagesByFile'],
            'relations':out,'officialOrdinaryScopes':{v:by_village[v] for v in sorted(new)},
            'existingReturnsCrossChecked':reviewed}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('evidence_dir',type=Path)
    p.add_argument('--from-spec',type=Path)
    a=p.parse_args(); s=read(a.from_spec or OUTPUT)
    data=build(a.evidence_dir,{k:v for k,v in s.items() if k not in {'cecRosterSha256','cecStationsSha256','columns','relations','officialOrdinaryScopes','existingReturnsCrossChecked'}})
    if a.from_spec: OUTPUT.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    else: assert data==s
    print(len(data['documents']),sum(x['pages'] for x in data['documents']),len(data['relations']),
          sum(len(rows) for rows in data['officialOrdinaryScopes'].values()),
          sum(x[5] is not None for x in data['relations']),len(data['existingReturnsCrossChecked']))
