"""Normalize published research crosswalks without copying address/household rows."""
import hashlib,json,re,sys
from pathlib import Path
from collections import Counter,defaultdict

BASE='85cd1448b198c6e72cd2ccea4ca6fb607c28b547'
HEAD='e367e00970e3582f851699b5a848346eb3abc349'
DATE='2026-07-01'
REG='ordinary_electorate_only'
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p): return json.loads(p.read_text())
def dump(p,x): p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n')
def build(src,geo,queue,out):
    o=defaultdict(lambda:{'sourcePages':defaultdict(set),'scopeClaims':set()})
    evidence={}
    used=set()
    def open_(name):
        used.add(name)
        return load(src/name)
    def note(url,digest,pages):
        assert url.startswith('https://') and re.fullmatch(r'[0-9a-f]{64}',digest)
        e='pdf-'+digest[:16]
        assert e not in evidence or evidence[e]['sha256']==digest
        if e not in evidence: evidence[e]={'url':url,'sha256':digest,'physicalPages':int(pages)}
        return e
    def entry(t,ov,on,nv,nn,source_pages,scope=None):
        k=(t,ov,int(on),nv,int(nn))
        assert all(isinstance(x,str) and x.endswith('里') for x in (ov,nv)) and k[2]>0 and k[4]>0
        target=o[k]
        for e,ns in source_pages.items():
            assert ns and all(1<=int(n)<=evidence[e]['physicalPages'] for n in ns)
            target['sourcePages'][e].update(map(int,ns))
        if scope: target['scopeClaims'].add(scope)
    m=open_('evidence.json')
    p=m['sources']; e=note(p['neighborhoodPdf'],p['neighborhoodPdfSha256'],11)
    for r in m['neighborhoodRelations']:
        entry(m['townOfficial'],r['fromVillage'],r['fromNeighbor'],r['toVillage'],r['toNeighbor'],{e:r['pages']})
    m=open_('gushan-yancheng-relations.json')
    for t in m['districts']:
        e=note(t['pdfURL'],t['sha256'],t['pages'])
        for r in t['relations']:
            entry(t['town'],r['fromVillage'],r['fromNeighbor'],r['toVillage'],r['toNeighbor'],{e:[n for a,b in r['pageRanges'] for n in range(a,b+1)]})
    for f,kind in [('zuoying-relations.json','headers'),('zuoying-fushan-relations.json','fushan'),('nanzih-fongshan-relations.json','nf')]:
        m=open_(f)
        dm={d['file']:note(d['url'],d['sha256'],d.get('pages',d.get('physicalPages'))) for d in m['documents']}
        for r in m['relations']:
            scope=None
            if kind=='headers': t,ov,on,nv,nn,pp=r
            elif kind=='fushan':
                ov,on,nv,nn,c,s,pp=r;t=m['town']
                status='ordinary_whole_village_scope' if m['officialOrdinaryScopes'].get(nv,{}).get(s)=='whole_village' else 'explicit_neighbor'
                scope=(status,s or '')
            else:
                t,ov,on,nv,nn,s,status,pp=r;scope=(status,s or '')
            entry(t,ov,on,nv,nn,{dm[p]:ns for p,ns in pp.items()},scope)
    sources=open_('fushan-legal-name-correction.json')
    legal=[note(d['url'],d['sha256'],d['pages']) for d in sources['documents']]
    totals=Counter(); scope_totals=Counter(); items=[]
    destinations=defaultdict(set)
    for t,ov,on,nv,nn in o: destinations[t,ov,on].add((nv,nn))
    for (t,ov,on,nv,nn),v in sorted(o.items()):
        status,station='not_checked_in_crosswalk',None
        if len(v['scopeClaims'])==1:
            status,s=next(iter(v['scopeClaims']));station=s or None
        elif len(v['scopeClaims'])>1: status='conflicting_claims_hold'
        if status not in {'explicit_neighbor','ordinary_whole_village_scope'}: assert station is None
        if status in {'explicit_neighbor','ordinary_whole_village_scope'}: assert re.fullmatch(r'\d{4}',station or '')
        scope_totals[status]+=1;totals[t]+=1
        items.append(dict(townOfficial=t,oldVillageOfficial=ov,oldNeighbor=on,newVillageOfficial=nv,newNeighbor=nn,
            relationKind='unchanged_in_source' if (ov,on)==(nv,nn) else 'listed_scope_correspondence_not_entire_old_neighbor',
            oldNeighborHasMultipleListedDestinations=len(destinations[t,ov,on])>1,
            ordinaryScopeStatus=status,ordinaryPrecinct=station,scopeClaims=sorted(v['scopeClaims']),
            sourcePages={e:sorted(ns) for e,ns in sorted(v['sourcePages'].items())}))
    event,=[x for x in load(geo)['administrativeEvents'] if x['id']=='kaohsiung-2026-07-01-reorganization']
    assert event['effectiveFrom']==DATE and event['geometryStatus']=='not_certified'
    expected=event['changes']
    fushan=['左营区',['福山里'],['福山里','福荣里','福华里','福爱里']]
    assert not any('福山里' in c[1] for c in expected), 'recheck main: Fushan now represented'
    assert set(totals)=={'那瑪夏區','鼓山區','鹽埕區','左營區','仁武區','楠梓區','鳳山區'}
    assert len(items)==479, totals
    keys=[x['id'] for x in load(queue)['tasks'] if x['year']==2026 and x['office'] in ('mayor','council','township') and x['ballot']=='regional' and x['county']=='高雄市' and x['id'].rsplit(':',1)[-1] in totals]
    assert len(keys)==len(set(keys))==15
    out.mkdir(exist_ok=True,parents=True)
    dump(out/'geography-intake.json',dict(schema='research-geography-candidate-v1',officialCountyCode='64000',eventId=event['id'],eventBaseSha=BASE,
        effectiveFrom=DATE,appliesForElectionDate='2026-11-28',state='candidate_geography_not_production',
        allowedScope=REG,canTransferVotes=False,preciseBoundaryProven=False,changesBaseFileSha256=sha(geo),
        existingCoarseChangeCount=len(expected),recommendedEventAddendum={'expectedAbsentSourceVillage':'福山里','candidateChange':fushan,
        'sourceDocumentIds':legal,'verification':'official_correcting_notice_and_election_day_directory',
        'supersededBeforeEffectiveDate':'福檳里','treatRetainedNameAsBoundaryContinuity':False},
        relationCounts=dict(totals),scopeCounts=dict(scope_totals),taskKeys=sorted(keys),
        sourceInputs={n:sha(src/n) for n in sorted(used)},priorResearchHead=HEAD,
        independentVoteVerification={'nccu':'unchecked','taiwanvotes':'unchecked','cec':'existing_statistics_only'},
        pdfSources=evidence,relations=items))
    print(len(items),dict(totals),dict(scope_totals))
if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
