"""Controlled materialization of four independently verified 2014 council source scopes after exact 714-code and candidate-display stage."""
from pathlib import Path
import hashlib,json,os,subprocess
ROOT=Path(__file__).resolve().parents[1]
MANIFEST="sources/history-expansion/research/2014-four-council-source-next714-composite/file-pins.json"
EXPECTED_MANIFEST='99daff1fa5331b9228a31ad429ffc8882ea5c72a'
EXPECTED_STAGE='739fe6580ed2c820e2da0971f96db4741d16e66f'
EXPECTED_STAGE_TREE='28b189b54262ccad54cf8d57cd420845f9145182'
EXPECTED_MAP_STAGE='e110f28e1e6c46627a001b1f17b127d0fa5557bd'
EXPECTED_SOURCE_STAGE='a10ff0962e170839bac9760c155be04f3c1be314'
EXPECTED_MAIN_TREE='104221866c896ffe7758714882f21afbe4539545'
RUNTIME={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
OLD_LINE=" versions['history-coverage.js']+='-lienchiang2018-complete-council-source-v1';\n"
NEW_LINE=" versions['history-coverage.js']+='-council2014-chiayi-city-complete-source-v1-council2014-hsinchu-city-complete-source-v1-council2014-keelung-complete-source-v1-council2014-yunlin-complete-source-v1';\n"
OLD_ATTR='data-history-coverage-2018-lienchiang-complete-source-version="-lienchiang2018-complete-council-source-v1"'
NEW_ATTR=' data-history-coverage-2014-four-complete-source-chain="-council2014-chiayi-city-complete-source-v1-council2014-hsinchu-city-complete-source-v1-council2014-keelung-complete-source-v1-council2014-yunlin-complete-source-v1"'
def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(p):
    p=Path(p);assert p.is_file() and not p.is_symlink(),str(p)
    return blob(p.read_bytes())
def exact_files(pins):
    for p,h in pins.items():assert hash_path(p)==h,p
def verify_request(req,ref,main,tree):
    flag='apply2014FourCouncilSourceNext714Composite'
    assert req.get(flag) is True and not any(k.startswith('apply') and v is True and k!=flag for k,v in req.items())
    assert req.get('reviewed2014FourCouncilSourceNext714Evidence')==EXPECTED_MANIFEST
    assert req.get('reviewed2014FourCouncilSourceNext714Stage')==EXPECTED_STAGE
    assert req.get('reviewed714CodeGlyphMapStage')==EXPECTED_MAP_STAGE
    assert ref.startswith('release/') and req.get('release')==ref
    assert req.get('base')==main and tree==EXPECTED_MAIN_TREE
    assert len(main)==40 and all(x in '0123456789abcdef' for x in main)
    return main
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
    pin=json.loads(Path(MANIFEST).read_text());assert pin['schemaVersion']==1 and set(pin['preimageRuntime'])==set(pin['outputRuntime'])==RUNTIME
    assert pin['reviewedBaseMainTree']==EXPECTED_MAIN_TREE and pin['reviewedMapStage']==EXPECTED_MAP_STAGE and pin['reviewedSourceStage']==EXPECTED_SOURCE_STAGE
    assert git('rev-parse',EXPECTED_MAP_STAGE+'^{tree}')==pin['reviewedMapTree'] and git('rev-parse',EXPECTED_SOURCE_STAGE+'^{tree}')==pin['reviewedSourceTree']
    assert pin['counts']=={'coreSourceKeys':4,'officialVillageCodes':714,'rawAddedUnits':0,'rawVotesChanged':0,'rawStatisticsChanged':0,'newMaps':0,'glyphDisplayCandidates':1}
    assert len(pin['reviewedMapFiles'])==79 and len(pin['reviewedSourceFiles'])==66 and len(pin['replays'])==4
    assert set(pin['reviewedMapFiles'])&set(pin['reviewedSourceFiles'])==set(pin['sourceTestOverlap'])=={'tests/closed-pr291-jianshi1998-shared-cache.test.cjs','tests/history-2009-miaoli-penghu-cache.test.cjs','tests/history-city-council-1989-incumbency.test.cjs','tests/yunlin-village-assets-version.test.cjs'}
    for p,h in pin['baseMainPins'].items():assert git('rev-parse',main+':'+p)==h,p
    for p,h in pin['reviewedMapFiles'].items():assert git('rev-parse',EXPECTED_MAP_STAGE+':'+p)==h,p
    final={**pin['reviewedMapFiles'],**pin['reviewedSourceFiles']}
    for p,h in final.items():assert git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    unchanged={p:h for p,h in pin['baseMainPins'].items() if p not in RUNTIME and p not in final}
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
    print('Verified four exact source-only replays after 714 code/glyph preimage; raw data and all maps unchanged.')
if __name__=='__main__':main()
