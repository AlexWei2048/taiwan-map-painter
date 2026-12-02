"""Source-backed provisional tally correction; never overwrite raw source archives."""
from pathlib import Path
import copy, json, hashlib
ROOT=Path(__file__).resolve().parents[1]
ASSET=ROOT/'assets/history-2026.json'
MANIFEST=ROOT/'assets/history-2026-availability.json'
REPORT=ROOT/'reports/2026-taipei-mayor-0929-correction-20261202.json'
KEY='taipeiMayor929Correction20261201'
NOTICE='https://web.cec.gov.tw/mect/article/66469'
SOURCES=['https://www.cna.com.tw/news/aipl/202612010299.aspx','https://tfc-taiwan.org.tw/fact-check-reports/taipei-polling-929-vote-misentry-rectified-facts/','https://news.nextapple.com/politics/20261201/57E8F068DBCFEC4CD1717F130706DB55']
CHANGES=[('mayor:63000:001','5','蒋万安',781312,781665,64649,65002),('mayor:63000:004','4','萧文乾',2017,1664,492,139)]
def sha(raw): return hashlib.sha256(raw).hexdigest()
def payload(d): return (json.dumps(d,ensure_ascii=False,indent=2)+'\n').encode()
def digest(d,number_type=str):
    return sha(json.dumps([(c['candidate_id'],number_type(c['ballot_number']),c['votes'],c['elected_official']) for c in sorted(d['candidacies'],key=lambda c:c['candidate_id'])],ensure_ascii=False).encode())
def one(xs):
    assert len(xs)==1, 'target must be unique'
    return xs[0]
def validate(d):
    cs=[c for c in d['candidacies'] if c['contest_id']=='mayor:63000']
    assert len(cs)==6 and sum(c['votes'] for c in cs)==1454408
    assert sum(r['votes'] for r in d['rows'] if r['type']=='mayor' and r['county']=='台北市' and r['town']=='中山区')==126643
    for c in cs:
        rs=[r for r in d['rows'] if r['candidateId']==c['candidate_id']]
        ts=[r for r in rs if r['level']=='town']
        assert len(ts)==12 and len({r['town'] for r in ts})==12
        assert sum(r['votes'] for r in ts)==c['votes']==one([r for r in rs if r['level']=='county'])['votes']
    assert [c['ballot_number'] for c in cs if c['elected_official']]==['5']
    p=one([r for r in d['townProfiles'] if r['county']=='台北市' and r['town']=='中山区' and r['office']=='mayor'])
    assert (p['valid_votes'],p['ballots_cast'],p['invalid_votes'])==(126643,127603,960)
def main():
    raw=ASSET.read_bytes(); old=json.loads(raw); m=json.loads(MANIFEST.read_bytes())
    assert sha(raw)==m['sha256']
    assert old['publicationStatus']==m['resultStatus']=='provisional', 'recheck if certified'
    validate(old)
    new=copy.deepcopy(old); existing=old['provenance'].get(KEY)
    changes=[]
    for cid,num,name,oc,nc,ot,nt in CHANGES:
        c=one([c for c in new['candidacies'] if c['candidate_id']==cid])
        co=one([r for r in new['rows'] if r['candidateId']==cid and r['level']=='county'])
        tw=one([r for r in new['rows'] if r['candidateId']==cid and r['level']=='town' and r['town']=='中山区'])
        assert c['ballot_number']==num and c['candidate_name']==name and co['county']==tw['county']=='台北市'
        assert (c['votes'],co['votes'],tw['votes'])==((nc,nc,nt) if existing else (oc,oc,ot)), 'unexpected votes; do not double apply'
        c['votes']=co['votes']=nc; tw['votes']=nt; c['vote_share']=round(nc/1454408*100,6)
        changes.append(dict(candidate_id=cid,ballot_number=num,name=name,county_before=oc,county_after=nc,town_before=ot,town_after=nt,vote_share=c['vote_share']))
    validate(new)
    if existing:
        assert new==old
        print('Already applied; verified, no changes'); return
    assert sum(a!=b for a,b in zip(old['candidacies'],new['candidacies']))==2
    assert sum(a!=b for a,b in zip(old['rows'],new['rows']))==4
    assert all(old[k]==new[k] for k in old if k not in ('candidacies','rows','provenance'))
    orig_digest=old['provenance']['recordDigest']
    old_digests={t.__name__:digest(old,t) for t in (str,int)}
    # Prior recordDigest may describe the initial import, not subsequent corrections.
    # Preserve it as historical provenance; compute a digest of the exact new roster.
    proof=dict(date='2026-12-01',polling_station='0929',county='台北市',town='中山区',village='康乐里',official_notice=NOTICE,official_notice_access='cache miss; election commission statement independently corroborated via CNA and Taiwan FactCheck Center',sources=SOURCES,station_before=[1,0,325,353,0,0],station_after=[1,0,325,0,353,0],changes=changes,original_snapshot_sha256=m['sha256'],original_record_digest=orig_digest,computed_original_record_digests=old_digests,valid_votes=dict(county=1454408,town=126643,station=679),publication_status='provisional')
    new['provenance'][KEY]=proof
    new['provenance']['sourceLinks'] += [dict(url=u,sourceDate='2026-12-01') for u in [NOTICE,*SOURCES] if not any(s['url']==u and s['sourceDate']=='2026-12-01' for s in old['provenance']['sourceLinks'])]
    new['provenance']['recordDigest']=digest(new,int if old_digests['int']==orig_digest else str)
    data=payload(new);m['sha256']=sha(data)
    report=dict(proof,new_snapshot_sha256=m['sha256'],new_record_digest=new['provenance']['recordDigest'],validation=dict(candidate_changes=2,row_changes=4,all_six_city_town_sums_match=True,unchanged_turnout=True,unchanged_other_data=True,original_manifest_verified=True))
    # Only write after every check; workflow commits these files together after runtime decoder passes.
    ASSET.write_bytes(data);MANIFEST.write_bytes(payload(m));REPORT.write_bytes(payload(report))
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__': main()
