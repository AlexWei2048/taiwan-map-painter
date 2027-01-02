"""Replay ten explicitly reviewed 2016/2020 source scopes without changing any raw data."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,tempfile
ROOT=Path(__file__).resolve().parents[1]
MANIFEST='sources/history-expansion/research/2016-2020-ten-metro-legislative-composite/file-pins.json'
REPLAY20='sources/history-expansion/research/2020-six-metro-legislative-composite/replay.py'
REPLAY16='sources/history-expansion/research/2016-four-metro-legislative-composite/replay.py'
EXPECTED_MANIFEST='0814156a7ac71291b5e640567b02b09014c16757'
EXPECTED_STAGE='7132ad411c716bf64c2135031d7bb26a3ca008fc'
EXPECTED_MAP_STAGE='ea00f375330625582e836ca1b584d39279681970'
EXPECTED_MAP_TREE='cdf6dce768c0d4396ce184bceabf84c753cf3d0e'
EXPECTED_MAIN_TREE='10e817652c84d2e1fbd55be646ff6eacb3ce1c93'
EXPECTED_REPLAY20='a88a109826ca18edbb536b7113946f1b3b6a5d9d'
EXPECTED_REPLAY16='b829b4a98dfa6aa8db46dd1d9d79e7742e11cd7c'
RUNTIME={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
UNCHANGED={'history-village-core.js','history-villages.js'}
PRIOR16='-legislative2016-chiayi-county-four-ballots-source-v1-legislative2016-pingtung-county-four-ballots-source-v1-legislative2016-changhua-county-four-ballots-source-v1-legislative2016-tainan-city-four-ballots-source-v1'
PRIOR20='-nantou-county2020-four-ballots-source-v1-yunlin-county2020-four-ballots-source-v1-pingtung-county2020-four-ballots-source-v1-changhua-county2020-four-ballots-source-v1-chiayi-county2020-four-ballots-source-v1-hsinchu-county2020-four-ballots-source-v1'
NEW16='-legislative2016-taipei-city-four-ballots-source-v1-legislative2016-new-taipei-city-four-ballots-source-v1-legislative2016-taichung-city-four-ballots-source-v1-legislative2016-kaohsiung-city-four-ballots-source-v1'
NEW20='-taipei-city2020-four-ballots-source-v1-new-taipei-city2020-four-ballots-source-v1-taoyuan-city2020-four-ballots-source-v1-taichung-city2020-four-ballots-source-v1-tainan-city2020-four-ballots-source-v1-kaohsiung-city2020-four-ballots-source-v1'
def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(p):
    p=Path(p); assert p.is_file() and not p.is_symlink(),str(p)
    return blob(p.read_bytes())
def verify_request(req,ref,main,tree):
    assert req.get('apply20162020TenMetroLegislativeComposite') is True
    assert not any(v is True and k.startswith('apply') and k!='apply20162020TenMetroLegislativeComposite' for k,v in req.items())
    assert req.get('reviewed20162020TenMetroCompositeEvidence')==EXPECTED_MANIFEST
    assert req.get('reviewed20162020TenMetroCompositeStage')==EXPECTED_STAGE
    assert req.get('reviewedTaoyuan1042MapStage')==EXPECTED_MAP_STAGE
    assert ref.startswith('release/') and req['release']==ref
    assert req['base']==main and tree==EXPECTED_MAIN_TREE
    assert len(main)==40 and all(x in '0123456789abcdef' for x in main)
    return main
def exact_files(pins):
    for p,h in pins.items():assert hash_path(p)==h,p
def checked_outputs(pins,new,old):
    oldL=old['history-loader.js'].decode()
    ins=[];newL=oldL
    for prior,marker in [(PRIOR16,NEW16),(PRIOR20,NEW20)]:
        anchor=prior+"';";added=anchor+"\n versions['history-coverage.js']+='"+marker+"';"
        assert newL.count(anchor)==1 and marker not in newL
        newL=newL.replace(anchor,added,1);ins.append((anchor,added))
    op="const coverageContentRevision='coverage-"+pins['baseRuntime']['history-coverage.js']+"';"
    np=op.replace(pins['baseRuntime']['history-coverage.js'],blob(new))
    assert newL.count(op)==1;newL=newL.replace(op,np,1)
    back=newL.replace(np,op,1)
    for anchor,added in reversed(ins):back=back.replace(added,anchor,1)
    assert back==oldL
    out={'history-coverage.js':new,'history-loader.js':newL.encode()}
    for path in ['index.html','map-v60.html']:
        pre=('loader-'+pins['baseRuntime']['history-loader.js']).encode();post=('loader-'+blob(out['history-loader.js'])).encode();before=old[path]
        assert before.count(pre)==1;q=before.replace(pre,post,1);adds=[]
        for attr,marker,target in [('data-history-coverage-2016-metro-source-chain',NEW16,'data-history-coverage-2016-later-source-chain'),('data-history-coverage-2020-metro-source-chain',NEW20,'data-history-coverage-source-chain')]:
            a=(' '+attr+'="'+marker+'"').encode();b=(' '+target+'=').encode();assert q.count(b)==1 and a not in q;q=q.replace(b,a+b,1);adds.append(a)
        back=q.replace(post,pre,1)
        for a in reversed(adds):back=back.replace(a,b'',1)
        assert back==before;out[path]=q
    assert {p:blob(b) for p,b in out.items()}==pins['outputRuntime']
    assert out['index.html']==out['map-v60.html']
    return out
def main():
    os.chdir(ROOT);req=json.loads(Path('reports/release-preparation-request.json').read_text());main=git('rev-parse','origin/main');verify_request(req,os.environ.get('GITHUB_REF_NAME',''),main,git('rev-parse',main+'^{tree}'))
    subprocess.run(['git','merge-base','--is-ancestor',main,'HEAD'],check=True)
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_STAGE,'HEAD'],check=True)
    assert git('rev-parse',EXPECTED_STAGE+':'+MANIFEST)==EXPECTED_MANIFEST
    assert hash_path(MANIFEST)==EXPECTED_MANIFEST and hash_path(REPLAY20)==EXPECTED_REPLAY20 and hash_path(REPLAY16)==EXPECTED_REPLAY16
    pins=json.loads(Path(MANIFEST).read_text());assert pins['schemaVersion']==2 and set(pins['baseRuntime'])==set(pins['outputRuntime'])==RUNTIME and set(pins['unchangedRuntime'])==UNCHANGED
    assert len(pins['reviewedCandidateFiles'])==188 and len(pins['integrationTestFiles'])==62
    assert pins['intermediateCoverage']=='84456e800e0d7966ee7b5af8bf5bdfaffc13edbe'
    assert pins['semanticMarkers']=={'metro2016':NEW16,'metro2020':NEW20}
    assert pins['reviewedMapStage']==EXPECTED_MAP_STAGE and pins['reviewedMapTree']==EXPECTED_MAP_TREE
    assert git('rev-parse',EXPECTED_MAP_STAGE+'^{tree}')==EXPECTED_MAP_TREE
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_MAP_STAGE,EXPECTED_STAGE],check=True)
    assert len(pins['reviewedMapFiles'])==12 and set(pins['baseMainRuntime'])==RUNTIME|UNCHANGED
    for p,h in {**pins['baseMainRuntime'],**pins['retainedSourceHarnessFiles']}.items():assert git('rev-parse',main+':'+p)==h,p
    for p,h in {**pins['baseRuntime'],**pins['unchangedRuntime'],**pins['reviewedMapFiles']}.items():
        assert git('rev-parse',EXPECTED_MAP_STAGE+':'+p)==h and git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    exact_files(pins['reviewedMapFiles'])
    assert set(pins['integrationTestFiles'])<=set(pins['reviewedCandidateFiles'])
    assert all(pins['reviewedCandidateFiles'][p]==h for p,h in pins['integrationTestFiles'].items())
    for p,h in {**pins['reviewedCandidateFiles'],**pins['retainedSourceHarnessFiles']}.items():assert git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    for k in ['baseRuntime','unchangedRuntime','reviewedCandidateFiles','integrationTestFiles','retainedSourceHarnessFiles']:exact_files(pins[k])
    old={p:Path(p).read_bytes() for p in RUNTIME};before=set(git('diff','--name-only').splitlines());assert not before&RUNTIME
    with tempfile.TemporaryDirectory() as tmp:
        mid=Path(tmp)/'coverage20.js';dst=Path(tmp)/'coverage16.js'
        subprocess.run([sys.executable,REPLAY20,'history-coverage.js',str(mid),pins['baseRuntime']['history-coverage.js'],pins['intermediateCoverage']],check=True)
        subprocess.run([sys.executable,REPLAY16,str(mid),str(dst),pins['intermediateCoverage'],pins['outputRuntime']['history-coverage.js']],check=True)
        out=checked_outputs(pins,dst.read_bytes(),old)
    for p,b in out.items():Path(p).write_bytes(b)
    for k in ['outputRuntime','unchangedRuntime','reviewedCandidateFiles','integrationTestFiles','retainedSourceHarnessFiles']:exact_files(pins[k])
    assert set(git('diff','--name-only').splitlines())-before==RUNTIME
    exact_files({p:h for p,h in pins['reviewedMapFiles'].items() if p not in RUNTIME})
    print('Exact Taoyuan map preimage, two-step ten-source replay and four output Git hashes independently verified.')
if __name__=='__main__':main()
