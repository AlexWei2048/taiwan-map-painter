"""Controlled materialization of the reviewed exact Kinmen council source after the independent Keelung and display-only map stage."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,tempfile
ROOT=Path(__file__).resolve().parents[1]
MANIFEST='sources/history-expansion/research/2018-islands-council-next-keelung-tainan137-composite/file-pins.json'
REPLAY='sources/history-expansion/research/2018-kinmen-council-complete-source/replay-1484-composite.py'
REPLAY_LIEN='sources/history-expansion/research/2018-lienchiang-council-complete-source/replay-1484-composite.py'
EXPECTED_MANIFEST='f2aae6df73ad831a54649290a9808bb17888cb2d'
EXPECTED_STAGE='16ace96918689851a56a768de9b33b9ddd0ebf32'
EXPECTED_MAP_STAGE='e87b8d52274937ef10a8ba4e89b2ff1672f68209'
EXPECTED_MAP_TREE='8722baced14d8cc9161f23df04cff2bd8d50d872'
EXPECTED_MAIN_TREE='d6c003c0b3fbcc778c2f5beb5ff91adaeee49452'
EXPECTED_REPLAY='f4adea255368387c2095342bf055de7a6423c7e9'
EXPECTED_REPLAY_LIEN='55ac6b098151fad590fe7ac27ccbdd24fefed0a0'
RUNTIME={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
UNCHANGED={'history-village-core.js','history-villages.js'}
OLD_LINE=" versions['history-coverage.js']+='-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1';\n"
NEW_LINE=" versions['history-coverage.js']+='-kinmen2018-complete-council-source-v1';\n versions['history-coverage.js']+='-lienchiang2018-complete-council-source-v1';\n"
NEW_ATTR=' data-history-coverage-2018-kinmen-complete-source-version="-kinmen2018-complete-council-source-v1" data-history-coverage-2018-lienchiang-complete-source-version="-lienchiang2018-complete-council-source-v1"'
def git(*args):return subprocess.check_output(['git',*args],text=True).strip()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(p):
    p=Path(p);assert p.is_file() and not p.is_symlink(),str(p)
    return blob(p.read_bytes())
def exact_files(pins):
    for path,h in pins.items():assert hash_path(path)==h,path
def verify_request(req,ref,main,tree):
    flag='apply2018IslandsCouncilNextComposite'
    assert req.get(flag) is True and not any(k.startswith('apply') and v is True and k!=flag for k,v in req.items())
    assert req.get('reviewed2018IslandsCouncilCompositeEvidence')==EXPECTED_MANIFEST
    assert req.get('reviewed2018IslandsCouncilCompositeStage')==EXPECTED_STAGE
    assert req.get('reviewedKeelungTainan137MapStage')==EXPECTED_MAP_STAGE
    assert ref.startswith('release/') and req.get('release')==ref
    assert req.get('base')==main and tree==EXPECTED_MAIN_TREE
    assert len(main)==40 and all(x in '0123456789abcdef' for x in main)
    return main
def checked_outputs(pins,new,old):
    s=old['history-loader.js'].decode();assert s.count(OLD_LINE)==1 and NEW_LINE not in s
    op="const coverageContentRevision='coverage-"+pins['baseRuntime']['history-coverage.js']+"';"
    np=op.replace(pins['baseRuntime']['history-coverage.js'],blob(new));assert s.count(op)==1
    l=s.replace(OLD_LINE,OLD_LINE+NEW_LINE,1).replace(op,np,1)
    assert l.replace(OLD_LINE+NEW_LINE,OLD_LINE,1).replace(np,op,1)==s
    out={'history-coverage.js':new,'history-loader.js':l.encode()}
    for path in ['index.html','map-v60.html']:
        b=old[path];before=('loader-'+pins['baseRuntime']['history-loader.js']+'"').encode();after=('loader-'+blob(out['history-loader.js'])+'"'+NEW_ATTR).encode()
        assert b.count(before)==1 and NEW_ATTR.encode() not in b
        q=b.replace(before,after,1);assert q.replace(after,before,1)==b;out[path]=q
    assert {p:blob(b) for p,b in out.items()}==pins['outputRuntime'];assert out['index.html']==out['map-v60.html']
    return out
def main():
    os.chdir(ROOT);req=json.loads(Path('reports/release-preparation-request.json').read_text());main=git('rev-parse','origin/main')
    verify_request(req,os.environ.get('GITHUB_REF_NAME',''),main,git('rev-parse',main+'^{tree}'))
    subprocess.run(['git','merge-base','--is-ancestor',main,'HEAD'],check=True)
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_STAGE,'HEAD'],check=True)
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_MAP_STAGE,EXPECTED_STAGE],check=True)
    assert git('rev-parse',EXPECTED_STAGE+':'+MANIFEST)==EXPECTED_MANIFEST
    assert hash_path(MANIFEST)==EXPECTED_MANIFEST and hash_path(REPLAY)==EXPECTED_REPLAY and hash_path(REPLAY_LIEN)==EXPECTED_REPLAY_LIEN
    pins=json.loads(Path(MANIFEST).read_text());assert pins['schemaVersion']==2 and set(pins['baseRuntime'])==set(pins['outputRuntime'])==RUNTIME and set(pins['unchangedRuntime'])==UNCHANGED
    assert pins['reviewedMapStage']==EXPECTED_MAP_STAGE and pins['reviewedMapTree']==EXPECTED_MAP_TREE and git('rev-parse',EXPECTED_MAP_STAGE+'^{tree}')==EXPECTED_MAP_TREE
    assert len(pins['reviewedMapFiles'])==73 and len(pins['reviewedSourceFiles'])==32 and len(pins['retainedSourceHarnessFiles'])==4 and pins['rebasedSourceHarnessPreimages']=={'tests/history-combined-dialog-scope.test.cjs':'29d9573e1e2d1f00da5e23958ca9bd314f9ad8f9'}
    assert set(pins['baseMainRuntime'])==RUNTIME|UNCHANGED and pins['coveredSourceKeys']==2 and pins['expectedHistoricalReferenceFields']==137 and pins['referenceMapNew']==41 and pins['locatorUpgrades']==96
    for p,h in {**pins['baseMainRuntime'],**pins['retainedSourceHarnessFiles'],**pins['rebasedSourceHarnessPreimages']}.items():assert git('rev-parse',main+':'+p)==h,p
    for p,h in {**pins['baseRuntime'],**pins['unchangedRuntime'],**pins['reviewedMapFiles']}.items():assert git('rev-parse',EXPECTED_MAP_STAGE+':'+p)==h,p
    retainedMap={p:pins['reviewedSourceFiles'].get(p,h) for p,h in pins['reviewedMapFiles'].items()}
    assert set(pins['reviewedMapFiles'])&set(pins['reviewedSourceFiles'])=={'tests/closed-pr291-jianshi1998-shared-cache.test.cjs','tests/history-2009-miaoli-penghu-cache.test.cjs','tests/history-city-council-1989-incumbency.test.cjs','tests/yunlin-village-assets-version.test.cjs'}
    for p,h in {**retainedMap,**pins['reviewedSourceFiles'],**pins['retainedSourceHarnessFiles']}.items():assert git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    for p in ['baseRuntime','unchangedRuntime','reviewedSourceFiles','retainedSourceHarnessFiles']:exact_files(pins[p])
    exact_files(retainedMap)
    old={p:Path(p).read_bytes() for p in RUNTIME};before=set(git('diff','--name-only').splitlines());assert not before&RUNTIME
    with tempfile.TemporaryDirectory() as tmp:
        mid=Path(tmp)/'kinmen.js';dst=Path(tmp)/'coverage.js'
        subprocess.run([sys.executable,REPLAY,'history-coverage.js',str(mid),pins['baseRuntime']['history-coverage.js'],pins['intermediateCoverage']],check=True)
        subprocess.run([sys.executable,REPLAY_LIEN,str(mid),str(dst),pins['intermediateCoverage'],pins['outputRuntime']['history-coverage.js']],check=True)
        out=checked_outputs(pins,dst.read_bytes(),old)
    for p,b in out.items():Path(p).write_bytes(b)
    for p in ['outputRuntime','unchangedRuntime','reviewedSourceFiles','retainedSourceHarnessFiles']:exact_files(pins[p])
    exact_files({p:h for p,h in retainedMap.items() if p not in RUNTIME})
    assert set(git('diff','--name-only').splitlines())-before==RUNTIME
    print('Verified exact two islands source-only replays following 137 historical references and independent display notice preimage.')
if __name__=='__main__':main()
