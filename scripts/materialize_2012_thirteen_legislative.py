"""Apply the explicitly reviewed 2012 thirteen-source-only coverage composite."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,tempfile

ROOT=Path(__file__).resolve().parents[1]
MANIFEST='sources/history-expansion/research/2012-thirteen-legislative-composite/file-pins.json'
REPLAY='sources/history-expansion/research/2012-thirteen-legislative-composite/replay.py'
EXPECTED_MANIFEST='f9335eac9eed8d2d470486c5aac60401ff5d5200'
EXPECTED_STAGE='08755dcc379da709c93f77118d281bcd1f415a71'
EXPECTED_MAIN_TREE='c94b55fdb541ce2e47ace47f1031d24a9f94cd9e'
EXPECTED_REPLAY='2db75a07ce234c3d9a3a83f02162e086aba7c7c6'
RUNTIME={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
UNCHANGED={'history-village-core.js','history-villages.js'}
NEW_CHAIN='-legislative2012-islands-four-ballots-source-v1-legislative2012-seven-four-ballots-source-v1-legislative2012-central-three-four-ballots-source-v1'
PRIOR_CHAIN='-legislative2016-chiayi-county-four-ballots-source-v1-legislative2016-pingtung-county-four-ballots-source-v1-legislative2016-changhua-county-four-ballots-source-v1-legislative2016-tainan-city-four-ballots-source-v1'

def git(*args): return subprocess.check_output(['git',*args],text=True).strip()
def blob(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(p):
    p=Path(p); assert p.is_file() and not p.is_symlink(),str(p)
    return blob(p.read_bytes())
def verify_request(req,ref,main,tree):
    assert req.get('apply2012ThirteenLegislativeComposite') is True
    assert req.get('reviewed2012ThirteenCompositeEvidence')==EXPECTED_MANIFEST
    assert req.get('reviewed2012ThirteenCompositeStage')==EXPECTED_STAGE
    assert ref.startswith('release/') and req['release']==ref
    assert req['base']==main and tree==EXPECTED_MAIN_TREE
    assert len(main)==40 and all(x in '0123456789abcdef' for x in main)
    return main
def exact_files(pins):
    for path,sha in pins.items(): assert hash_path(path)==sha,path
def checked_outputs(pins,coverage_new,old):
    # Replay exact semantic insertion immediately after existing four 2016 groups.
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
        attr=b' data-history-coverage-2016-later-source-chain=';assert b.count(attr)==1
        inserted=(' data-history-coverage-2012-source-chain="'+NEW_CHAIN+'"').encode()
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
    pins=json.loads(Path(MANIFEST).read_text());assert pins['schemaVersion']==1 and set(pins['baseRuntime'])==set(pins['outputRuntime'])==RUNTIME and set(pins['unchangedRuntime'])==UNCHANGED
    assert len(pins['reviewedCandidateFiles'])==104 and len(pins['integrationTestFiles'])==23
    for p,h in {**pins['baseRuntime'],**pins['unchangedRuntime']}.items():assert git('rev-parse',main+':'+p)==h,p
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
    assert set(git('diff','--name-only').splitlines())-before==RUNTIME
    print('Exact reviewed 2012 source-only coverage and four runtime Git SHA output pins verified.')
if __name__=='__main__':main()
