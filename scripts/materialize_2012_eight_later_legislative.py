"""Apply the explicitly reviewed 2012 eight-later-source-only coverage composite."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,tempfile

ROOT=Path(__file__).resolve().parents[1]
MANIFEST='sources/history-expansion/research/2012-eight-later-legislative-composite/file-pins.json'
REPLAY='sources/history-expansion/research/2012-eight-later-legislative-composite/replay.py'
EXPECTED_MANIFEST='6aa7fe02750111ba47801cee6e226722f40d638f'
EXPECTED_STAGE='ffd8c4d07edebf80ef724167f2309c7bb72179b0'
EXPECTED_MAIN_TREE='4cd51d8c59d8c08cf2f7cf3b2e39be6c92b6e156'
EXPECTED_MAP_STAGE='2af978a5cff3b6054dff7b85fd8dd8eb1b45246e'
EXPECTED_MAP_TREE='02736fabb01e15aa3a1fef53e12ef421b66d0d21'
EXPECTED_REPLAY='4adc970aa6f3f1884dd605fb16eeab3a574fd390'
RUNTIME={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
UNCHANGED={'history-village-core.js','history-villages.js'}
NEW_CHAIN='-legislative2012-southcentral-three-four-ballots-source-v1-legislative2012-tainan-city-four-ballots-source-v1-legislative2012-taichung-city-four-ballots-source-v1-legislative2012-kaohsiung-city-four-ballots-source-v1-legislative2012-taipei-city-four-ballots-source-v1-legislative2012-new-taipei-city-four-ballots-source-v1'
PRIOR_CHAIN='-legislative2012-islands-four-ballots-source-v1-legislative2012-seven-four-ballots-source-v1-legislative2012-central-three-four-ballots-source-v1'

def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(p):
    p=Path(p); assert p.is_file() and not p.is_symlink(),str(p)
    return blob(p.read_bytes())
def verify_request(req,ref,main,tree):
    assert req.get('apply2012EightLaterLegislativeComposite') is True
    assert req.get('reviewed2012EightLaterCompositeEvidence')==EXPECTED_MANIFEST
    assert req.get('reviewed2012EightLaterCompositeStage')==EXPECTED_STAGE
    assert req.get('reviewedHistorical116MapStage')==EXPECTED_MAP_STAGE
    assert ref.startswith('release/') and req['release']==ref
    assert req['base']==main and tree==EXPECTED_MAIN_TREE
    assert len(main)==40 and all(x in '0123456789abcdef' for x in main)
    return main
def exact_files(pins):
    for path,sha in pins.items(): assert hash_path(path)==sha,path
def checked_outputs(pins,coverage_new,old):
    # Replay exact semantic insertion immediately after existing three 2012 source groups.
    marker=PRIOR_CHAIN+"';";insert=marker+"\n versions['history-coverage.js']+='"+NEW_CHAIN+"';"
    oldL=old['history-loader.js'].decode();assert oldL.count(marker)==1 and NEW_CHAIN not in oldL
    oldPin="const coverageContentRevision='coverage-"+pins['baseRuntime']['history-coverage.js']+"';"
    newPin=oldPin.replace(pins['baseRuntime']['history-coverage.js'],blob(coverage_new))
    assert oldL.count(oldPin)==1
    newL=oldL.replace(marker,insert,1).replace(oldPin,newPin,1)
    assert newL.replace(insert,marker,1).replace(newPin,oldPin,1)==oldL
    out={'history-coverage.js':coverage_new,'history-loader.js':newL.encode()}
    newLoader=blob(out['history-loader.js'])
    for path in ['index.html','map-v60.html']:
        b=old[path];before=('loader-'+pins['baseRuntime']['history-loader.js']).encode();after=('loader-'+newLoader).encode();assert b.count(before)==1 and NEW_CHAIN.encode() not in b
        attr=b' data-history-coverage-2012-source-chain=';assert b.count(attr)==1
        inserted=(' data-history-coverage-2012-later-source-chain="'+NEW_CHAIN+'"').encode()
        q=b.replace(before,after,1).replace(attr,inserted+attr,1)
        assert q.replace(after,before,1).replace(inserted,b'',1)==b
        out[path]=q
    assert {path:blob(b) for path,b in out.items()}==pins['outputRuntime']
    assert out['index.html']==out['map-v60.html']
    return out
def main():
    os.chdir(ROOT);req=json.loads(Path('reports/release-preparation-request.json').read_text())
    main=git('rev-parse','origin/main');verify_request(req,os.environ.get('GITHUB_REF_NAME',''),main,git('rev-parse',main+'^{tree}'))
    subprocess.run(['git','merge-base','--is-ancestor',main,'HEAD'],check=True)
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_STAGE,'HEAD'],check=True)
    assert git('rev-parse',EXPECTED_STAGE+':'+MANIFEST)==EXPECTED_MANIFEST
    assert hash_path(MANIFEST)==EXPECTED_MANIFEST and hash_path(REPLAY)==EXPECTED_REPLAY
    pins=json.loads(Path(MANIFEST).read_text());assert pins['schemaVersion']==2 and set(pins['baseRuntime'])==set(pins['outputRuntime'])==RUNTIME and set(pins['unchangedRuntime'])==UNCHANGED
    assert len(pins['reviewedCandidateFiles'])==119 and len(pins['integrationTestFiles'])==31
    assert pins['reviewedMapStage']==EXPECTED_MAP_STAGE and pins['reviewedMapTree']==EXPECTED_MAP_TREE
    assert git('rev-parse',EXPECTED_MAP_STAGE+'^{tree}')==EXPECTED_MAP_TREE
    subprocess.run(['git','merge-base','--is-ancestor',EXPECTED_MAP_STAGE,EXPECTED_STAGE],check=True)
    assert set(pins['baseMainRuntime'])==RUNTIME|UNCHANGED and len(pins['reviewedMapFiles'])==72
    for p,h in pins['baseMainRuntime'].items():assert git('rev-parse',main+':'+p)==h,p
    for p,h in {**pins['baseRuntime'],**pins['unchangedRuntime']}.items():assert git('rev-parse',EXPECTED_MAP_STAGE+':'+p)==h,p
    retainedMap={p:pins['reviewedCandidateFiles'].get(p,h) for p,h in pins['reviewedMapFiles'].items()}
    for p,h in pins['reviewedMapFiles'].items():assert git('rev-parse',EXPECTED_MAP_STAGE+':'+p)==h,p
    for p,h in retainedMap.items():assert git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    exact_files(retainedMap)
    assert set(pins['retainedSourceHarnessFiles'])=={'tests/2022-town13-council52-source.test.cjs','tests/2026-council-workbook-rows.test.cjs'}
    for p,h in pins['retainedSourceHarnessFiles'].items():
        assert git('rev-parse',main+':'+p)==h and git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    exact_files(pins['retainedSourceHarnessFiles'])
    assert set(pins['integrationTestFiles']) <= set(pins['reviewedCandidateFiles'])
    assert all(pins['reviewedCandidateFiles'][p]==h for p,h in pins['integrationTestFiles'].items())
    for p,h in pins['reviewedCandidateFiles'].items(): assert git('rev-parse',EXPECTED_STAGE+':'+p)==h,p
    exact_files(pins['baseRuntime']);exact_files(pins['unchangedRuntime']);exact_files(pins['reviewedCandidateFiles']);exact_files(pins['integrationTestFiles'])
    old={p:Path(p).read_bytes() for p in RUNTIME};before=set(git('diff','--name-only').splitlines());assert not before&RUNTIME
    with tempfile.TemporaryDirectory() as tmp:
        dst=Path(tmp)/'coverage.js'
        subprocess.run([sys.executable,REPLAY,'history-coverage.js',str(dst),pins['baseRuntime']['history-coverage.js'],pins['outputRuntime']['history-coverage.js']],check=True)
        out=checked_outputs(pins,dst.read_bytes(),old)
    for p,data in out.items():Path(p).write_bytes(data)
    exact_files(pins['outputRuntime']);exact_files(pins['unchangedRuntime']);exact_files(pins['reviewedCandidateFiles']);exact_files(pins['integrationTestFiles'])
    exact_files({p:h for p,h in retainedMap.items() if p not in RUNTIME})
    exact_files(pins['retainedSourceHarnessFiles'])
    assert set(git('diff','--name-only').splitlines())-before==RUNTIME
    print('Exact reviewed 2012 source-only coverage and four runtime Git SHA output pins verified.')
if __name__=='__main__':main()
