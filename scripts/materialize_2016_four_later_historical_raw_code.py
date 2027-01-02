"""Materialize only the explicitly reviewed four-source + historical/raw/code composite."""
from pathlib import Path
import hashlib,json,os,subprocess,sys

ROOT=Path(__file__).resolve().parents[1]
MANIFEST='sources/history-expansion/research/2016-four-later-legislative-composite/file-pins.json'
REPLAY='sources/history-expansion/research/2016-four-later-legislative-composite/replay.py'
EXPECTED_MANIFEST='9c48233eb8fd41e02add6b1359f160599a399c4b'
EXPECTED_REPLAY='0615b7ad2330f3a7c7cfe89f354d1e997300182c'
EXPECTED_STAGED='2aa6eea12a8a00f88bea45a32819d440bbce2f97'
EXPECTED_MAIN_TREE='d7622e10197ef77a2aa981855f2e4728faec67d6'
EXPECTED_MAIN_RUNTIME={"history-coverage.js":"637adf02cf1f0c6a431e5af1473c8272fb047ae7","history-loader.js":"4c7a7ae1ef0e8b1d534079b691c9b69e7cfc68c2","history-villages.js":"4a37fd8f562a6df0df4c44a7600c5b5ad305f07f","index.html":"209d3ad95538f431d3fdfda084272ba9a4486304","map-v60.html":"209d3ad95538f431d3fdfda084272ba9a4486304"}
RUNTIME={'history-coverage.js','history-loader.js','history-villages.js','index.html','map-v60.html'}

def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()
def blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(path):
    p=Path(path)
    assert p.is_file() and not p.is_symlink(),f'Expected ordinary reviewed file: {path}'
    return blob(p.read_bytes())
def verify_request(req,ref,current_main,current_tree):
    assert req.get('apply2016FourLaterHistoricalRawCodeComposite') is True,'Explicit new composite opt-in required'
    assert ref.startswith('release/') and req.get('release')==ref,'Wrong reviewed release identity'
    assert req.get('reviewedFourLaterCompositeEvidence')==EXPECTED_MANIFEST,'Wrong reviewed evidence identity'
    assert req.get('reviewedFourLaterCompositeStage')==EXPECTED_STAGED,'Wrong reviewed detached stage'
    base=req['base']
    assert isinstance(base,str) and len(base)==40 and all(c in '0123456789abcdef' for c in base)
    assert current_main==base,'Reviewed request base must be exact current main'
    assert current_tree==EXPECTED_MAIN_TREE,'Actual accepted base tree changed'
    return base
def verify_input_state(current,pins):
    assert current==pins['baseRuntime'],'Runtime must be exact reviewed pre-materialization state; mixed, stale or repeated execution rejected'
def verify_files(expected,read_hash=hash_path):
    for path,sha in expected.items():
        assert read_hash(path)==sha,f'Reviewed staged file changed: {path}'
def materialize():
    os.chdir(ROOT)
    req=json.loads(Path('reports/release-preparation-request.json').read_text())
    ref=os.environ.get('GITHUB_REF_NAME','')
    main=git('rev-parse','origin/main')
    base=verify_request(req,ref,main,git('rev-parse',f'{main}^{{tree}}'))
    subprocess.run(['git','merge-base','--is-ancestor',base,'HEAD'],check=True)
    # Squash changes the actual parent commit identity, so compare exact tree and
    # every reviewed Git object rather than requiring the old detached parent.
    assert hash_path(MANIFEST)==EXPECTED_MANIFEST and hash_path(REPLAY)==EXPECTED_REPLAY
    pins=json.loads(Path(MANIFEST).read_text())
    assert pins['schemaVersion']==1 and set(pins['mainRuntime'])==set(pins['baseRuntime'])==set(pins['outputRuntime'])==RUNTIME
    assert pins['mainRuntime']==EXPECTED_MAIN_RUNTIME
    assert len(pins['stagedFiles'])==56 and len(pins['integrationTestFiles'])==49 and len(pins['exactShardRoutes'])==16
    assert len(pins['reviewedCandidateFiles'])==226
    for path,expected in pins['mainRuntime'].items():
        assert git('rev-parse',f'{base}:{path}')==expected,f'Actual main base runtime changed: {path}'
    verify_files(pins['stagedFiles']);verify_files(pins['integrationTestFiles']);verify_files(pins['reviewedCandidateFiles'])
    current={path:hash_path(path) for path in pins['baseRuntime']}
    verify_input_state(current,pins)
    before=set(git('diff','--name-only').splitlines())
    assert not (before & RUNTIME),'Runtime files previously modified'
    subprocess.run([sys.executable,REPLAY],check=True)
    assert {path:hash_path(path) for path in pins['outputRuntime']}==pins['outputRuntime'],'Unexpected runtime materialization output'
    verify_files(pins['stagedFiles']);verify_files(pins['integrationTestFiles']);verify_files(pins['reviewedCandidateFiles'])
    after=set(git('diff','--name-only').splitlines())
    assert after-before==RUNTIME,'Unexpected additional modified runtime files'
    print('Exact reviewed staged files and five runtime Git SHA input/output pins verified; no other materialization.')
if __name__=='__main__':
    materialize()
