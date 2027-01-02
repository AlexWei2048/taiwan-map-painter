"""Exact opt-in three 2014 county council original source replay after independently reviewed raw/map stage."""
from pathlib import Path
import hashlib,json,os,subprocess
ROOT=Path(__file__).resolve().parents[1]
MANIFEST="sources/history-expansion/research/2014-three-council-source-next16-114-composite/file-pins.json"
EXPECTED_MANIFEST='47c3db6afd0da85c7766a0d7ad123ad788c5d96a'
EXPECTED_STAGE='53e72b83a65d5f4b614013c213e60cbf83ab3666'
EXPECTED_STAGE_TREE='6cc5bc9917776dc27a33ea53e15cb9ae05a2f3b6'
EXPECTED_MAP_STAGE='371e477b759a3083a0b083eda1919b27cd6fca7a'
EXPECTED_SOURCE_STAGE='989f442c99d66f1dde0e816518f222247d1547a8'
EXPECTED_MAIN_TREE='3b24996a8c99e9d4d3b463c01d5ab5d023b87a4c'
# Strict scoped follow-up after the initial generation exposed frozen test serialization and repeated issue matching.
EXPECTED_TEST_FIX='d292881cd261ae32c210e11f217edff0e59d5e64'
EXPECTED_TEST_FIX_TREE='9a822421d95c6698bc017e0ddc50c0abf7617198'
EXPECTED_INITIAL_REQUEST='c7e74959b9b1821c9a8af358200eefea87540359'
TEST_FIX_PINS={"tests/history-2026-changhua-gap-parent-identity.test.cjs":["4c886cf86fa9f98ca49e67f42f42608201788769","1d47c5ea57e47cf2ca8cdfcda58bd00e1fa209fc"],"tests/history-2026-changhua-yilan-chiayi-combined-codes-whole.test.cjs":["757585df3ecac36b56c3462d9fbf69b43c269cfe","11bffbb0b45f82b5452a6ad34bde2a8753dc463a"],"tests/history-hsinchu777-baoshan-whole-group.test.cjs":["16f77f0af433f1d76a7739d274e3f751b652b91a","5a8f2b870f9b160bdf2231f8c550a8c3abe07291"]}
RUNTIME={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
OLD_LINE=" versions['history-coverage.js']+='-council2014-chiayi-city-complete-source-v1-council2014-hsinchu-city-complete-source-v1-council2014-keelung-complete-source-v1-council2014-yunlin-complete-source-v1';\n"
NEW_LINE=" versions['history-coverage.js']+='-council2014-chiayi-county-complete-source-v1-council2014-changhua-complete-source-v1-council2014-nantou-complete-source-v1';\n"
OLD_ATTR="data-history-coverage-2014-four-complete-source-chain=\"-council2014-chiayi-city-complete-source-v1-council2014-hsinchu-city-complete-source-v1-council2014-keelung-complete-source-v1-council2014-yunlin-complete-source-v1\""
NEW_ATTR=" data-history-coverage-2014-three-county-complete-source-chain=\"-council2014-chiayi-county-complete-source-v1-council2014-changhua-complete-source-v1-council2014-nantou-complete-source-v1\""
FLAG='apply2014ThreeCountySourceNext16And114Composite'
def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(p):
    p=Path(p);assert p.is_file() and not p.is_symlink(),str(p)
    return blob(p.read_bytes())
def exact_files(pins):
    for p,h in pins.items():assert hash_path(p)==h,p
def verify_request(req,ref,main,tree):
    assert req.get(FLAG) is True and not any(k.startswith('apply') and v is True and k!=FLAG for k,v in req.items())
    assert req.get('reviewed2014ThreeCountySourceEvidence')==EXPECTED_MANIFEST
    assert req.get('reviewed2014ThreeCountySourceStage')==EXPECTED_STAGE
    assert req.get('reviewedChanghua16Taitung114MapStage')==EXPECTED_MAP_STAGE
    assert ref.startswith('release/') and req.get('release')==ref
    assert req.get('base')==main and tree==EXPECTED_MAIN_TREE
    assert len(main)==40 and all(c in '0123456789abcdef' for c in main)
def replace_once(s,a,b):
    assert s.count(a)==1,a[:120]
    return s.replace(a,b,1)
def source_replay(raw,pin,helper):
    assert blob(raw)==pin['input'] and blob(helper)==pin['helperBlob']
    s=raw.decode();h=helper.decode();assert h not in s
    anchor=' const kinmen2018ReplayPath='
    line=next(l for l in s.splitlines(True) if 'options.evidence=appendKinmen2018Replay(' in l)
    extra="  if(office==='council'&&Number(snapshot.year)===2014&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher("+pin['variable']+",{cache:'no-cache'});if(r.ok)options.evidence="+pin['fn']+"(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n"
    token='const api={appendProvincialLegalQuotaOriginal,'
    n=replace_once(replace_once(replace_once(s,anchor,h+anchor),line,line+extra),token,token+pin['fn']+',')
    assert replace_once(replace_once(replace_once(n,h,''),extra,''),token+pin['fn']+',',token)==s
    out=n.encode();assert blob(out)==pin['output']
    return out
def checked_outputs(pin,old,new):
    s=old['history-loader.js'].decode();assert NEW_LINE not in s
    a="const coverageContentRevision='coverage-"+pin['preimageRuntime']['history-coverage.js']+"';"
    b=a.replace(pin['preimageRuntime']['history-coverage.js'],blob(new))
    l=replace_once(replace_once(s,OLD_LINE,OLD_LINE+NEW_LINE),a,b)
    assert replace_once(replace_once(l,b,a),OLD_LINE+NEW_LINE,OLD_LINE)==s
    out={'history-coverage.js':new,'history-loader.js':l.encode()}
    for path in ['index.html','map-v60.html']:
        h=old[path].decode();assert NEW_ATTR not in h
        u='loader-'+pin['preimageRuntime']['history-loader.js']+'"';v='loader-'+blob(out['history-loader.js'])+'"'
        q=replace_once(replace_once(h,u,v),OLD_ATTR,OLD_ATTR+NEW_ATTR)
        assert replace_once(replace_once(q,OLD_ATTR+NEW_ATTR,OLD_ATTR),v,u)==h
        out[path]=q.encode()
    assert {p:blob(b) for p,b in out.items()}==pin['outputRuntime'] and out['index.html']==out['map-v60.html']
    return out
def main():
    os.chdir(ROOT);req=json.loads(Path('reports/release-preparation-request.json').read_text());main=git('rev-parse','origin/main')
    verify_request(req,os.environ.get('GITHUB_REF_NAME',''),main,git('rev-parse',main+'^{tree}'))
    for ancestor,descendant in [(main,'HEAD'),(EXPECTED_STAGE,'HEAD'),(EXPECTED_SOURCE_STAGE,EXPECTED_STAGE),(EXPECTED_MAP_STAGE,EXPECTED_SOURCE_STAGE)]:
        subprocess.run(['git','merge-base','--is-ancestor',ancestor,descendant],check=True)
    assert git('rev-parse',EXPECTED_STAGE+'^{tree}')==EXPECTED_STAGE_TREE
    assert git('rev-parse',EXPECTED_STAGE+':'+MANIFEST)==EXPECTED_MANIFEST and hash_path(MANIFEST)==EXPECTED_MANIFEST
    pin=json.loads(Path(MANIFEST).read_text())
    assert pin['schemaVersion']==1 and set(pin['preimageRuntime'])==set(pin['outputRuntime'])==RUNTIME
    assert pin['reviewedBaseMainTree']==EXPECTED_MAIN_TREE and pin['reviewedMapStage']==EXPECTED_MAP_STAGE and pin['reviewedSourceStage']==EXPECTED_SOURCE_STAGE
    assert git('rev-parse',EXPECTED_MAP_STAGE+'^{tree}')==pin['reviewedMapTree'] and git('rev-parse',EXPECTED_SOURCE_STAGE+'^{tree}')==pin['reviewedSourceTree']
    assert len(pin['reviewedMapFiles'])==111 and len(pin['reviewedSourceFiles'])==69 and len(pin['replays'])==3
    assert set(pin['reviewedMapFiles'])&set(pin['reviewedSourceFiles'])==set(pin['sourceTestOverlap'])=={'tests/closed-pr291-jianshi1998-shared-cache.test.cjs','tests/history-2009-miaoli-penghu-cache.test.cjs','tests/history-city-council-1989-incumbency.test.cjs','tests/yunlin-village-assets-version.test.cjs'}
    assert pin['expectedSourceKeys']==['c7245d1e1fc273eaea222dc3','51157c713002c30d16cdd586','8b2029caaa0c4eec0f96c727']
    for p,h in pin['baseMainPins'].items():assert git('rev-parse',main+':'+p)==h,p
    for p,h in pin['reviewedMapFiles'].items():assert git('rev-parse',EXPECTED_MAP_STAGE+':'+p)==h,p
    final={**pin['reviewedMapFiles'],**pin['reviewedSourceFiles']}
    for p,h in final.items():assert git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    # Original map/source stage pins above stay immutable. Only three actually reviewed tests
    # may differ, and every expected replacement is anchored to a fixed descendant/tree.
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_TEST_FIX,'HEAD'],check=True)
    assert git('rev-parse',EXPECTED_TEST_FIX+'^{tree}')==EXPECTED_TEST_FIX_TREE
    assert set(git('diff','--name-only',EXPECTED_INITIAL_REQUEST,EXPECTED_TEST_FIX).splitlines())==set(TEST_FIX_PINS)|{'reports/release-preparation-request.json'}
    for p,(old_hash,new_hash) in TEST_FIX_PINS.items():
        assert final[p]==old_hash and p not in RUNTIME
        assert git('rev-parse',EXPECTED_TEST_FIX+':'+p)==new_hash
        final[p]=new_hash
    assert req.get('reviewedStrictFrozenTestCorrections')==EXPECTED_TEST_FIX
    unchanged={**pin['unchangedInputs'],**{p:h for p,h in pin['baseMainPins'].items() if p not in RUNTIME and p not in final}}
    exact_files(unchanged);exact_files(final);exact_files(pin['preimageRuntime'])
    before=set(git('diff','--name-only').splitlines());assert not before&RUNTIME
    old={p:Path(p).read_bytes() for p in RUNTIME};new=old['history-coverage.js']
    for r in pin['replays']:
        assert hash_path(r['originalPatch'])==r['originalPatchBlob']
        new=source_replay(new,r,Path(r['helper']).read_bytes())
    out=checked_outputs(pin,old,new)
    for p,b in out.items():Path(p).write_bytes(b)
    exact_files(pin['outputRuntime']);exact_files(unchanged);exact_files({p:h for p,h in final.items() if p not in RUNTIME})
    assert set(git('diff','--name-only').splitlines())-before==RUNTIME
    print('Three exact source-only replays over reviewed Changhua 16 and Taitung 114 production scope; no other runtime changed.')
if __name__=='__main__':main()
