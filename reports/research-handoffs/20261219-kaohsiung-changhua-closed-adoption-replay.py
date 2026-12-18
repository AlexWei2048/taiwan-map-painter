import csv,hashlib,io,json,tarfile
from pathlib import Path
cases=[{"pr":819,"head":"85c3c7c6897ec8f6c6bb39f2ad1787a505cfe0a9","code":"64000","county":"高雄市","ballots":{"regional":{"stationRows":2089,"voteCells":18794},"plains":{"stationRows":2089,"voteCells":6267},"mountain":{"stationRows":2089,"voteCells":4592}},"archives":{"mountain":"b60b3f39826a4bcf88aeddb037439f0626f7855aa88c4a53fe27b57e32d357de","plains":"f3162e89a014e7c7c1b5fcba5a91f590be4f3aef16ed777e135c213fc4fb1665","regional":"a5ae0ea5f6d214992a9e0315f1282187b2dd195bbf22a6f65e1786c0942acee7"}},{"pr":821,"head":"1a984c33627e9f479696b9154da9cf87f3b12698","code":"10007","county":"彰化县","ballots":{"regional":{"stationRows":1087,"voteCells":11358},"plains":{"stationRows":1087,"voteCells":2174},"mountain":{"stationRows":1087,"voteCells":8696}},"archives":{"mountain":"ee0c5efefd8a47d996964c2403b61e1be7745e4ca319f89f5b14d079d864eb29","plains":"820f422e07de0946d2354c640a2abb4f177127db172638eb65d506f8decddb17","regional":"366327c5afcb93731cbcf5b05f8b4d06fa56c4d351ec330de481cca580be57c9"}}]
hashes={"regional":"a73cb5553bac666fe46b6498600ed73c1a50e1ba37b849088422a9e942cfcb9e","plains":"6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617","mountain":"5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7"}
fields=('valid_votes','invalid_votes','ballots_cast','registered_voters')
def ident(r):
    return r['district_id'],r['station'].zfill(4)
def read(t,n):
    return list(csv.DictReader(io.TextIOWrapper(t.extractfile(n), encoding='utf-8-sig')))
def unique(pairs):
    out={}
    for k,v in pairs:
        assert k not in out, k
        out[k]=v
    return out
result={"live_sha256":hashes,"cases":[]}
for B,sha in hashes.items():
    raw=Path(B+'.json').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==sha
    all_live=json.loads(raw)
    assert tuple(all_live['statisticsFields'])==fields
    for C in cases:
        code=C['code']
        archive=Path(code+'-'+B+'.tar.gz')
        ash=hashlib.sha256(archive.read_bytes()).hexdigest()
        assert ash==C['archives'][B],(code,B,ash,C['archives'][B])
        with tarfile.open(archive) as t:
            vs=read(t,'station-candidate-votes.csv')
            ss=read(t,'station-voting-statistics.csv')
        assert all(r['county_code']==code and r['ballot']==B for r in vs+ss)
        live=[x for x in all_live['stations'] if x['countyCode']==code]
        lv=unique(((r['contestId'],str(r['station']).zfill(4),int(v[1])),(v[0],int(v[2]))) for r in live for v in r['votes'])
        ev=unique(((*ident(r),int(r['ballot_number'])),(r['candidate_id'],int(r['votes']))) for r in vs)
        ls=unique(((r['contestId'],str(r['station']).zfill(4)),tuple(r['statistics']) if isinstance(r['statistics'],list) else tuple(r['statistics'][k] for k in fields)) for r in live)
        es=unique((ident(r),tuple(int(r[z]) for z in fields)) for r in ss)
        out={"pr":C['pr'],"code":code,"ballot":B,"archive_sha256":ash,"votes":len(lv),"rows":len(ls),"vote_differences":sum(lv.get(k)!=ev.get(k) for k in lv.keys()|ev.keys()),"stat_differences":sum(ls.get(k)!=es.get(k) for k in ls.keys()|es.keys())}
        assert (out['votes'],out['rows'])==(C['ballots'][B]['voteCells'],C['ballots'][B]['stationRows']),out
        assert not (out['vote_differences'] or out['stat_differences']),out
        result['cases'].append(out)
print(json.dumps(result,ensure_ascii=False,indent=2))
