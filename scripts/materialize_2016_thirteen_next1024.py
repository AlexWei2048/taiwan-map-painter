"""Apply only the explicitly reviewed 13-source + 1024-map runtime materialization."""
from pathlib import Path
import hashlib,json,os,subprocess,sys

ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()
def blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def hash_path(path):
    p=Path(path)
    assert p.is_file() and not p.is_symlink(),f'Expected ordinary reviewed file: {path}'
    return blob(p.read_bytes())

req=json.loads(Path('reports/release-preparation-request.json').read_text())
ref=os.environ.get('GITHUB_REF_NAME','')
assert req.get('apply2016ThirteenNext1024Composite') is True
assert ref.startswith('release/') and req.get('release')==ref,'Wrong reviewed release identity'
assert req.get('reviewedCompositeEvidence')=='766cd3019c8f13537d19976b3a8fedb688eb1940','Wrong reviewed evidence identity'
base=req['base']
assert isinstance(base,str) and len(base)==40 and all(c in '0123456789abcdef' for c in base)
assert git('rev-parse','origin/main')==base,'Reviewed request base must be exact current main'
subprocess.run(['git','merge-base','--is-ancestor',base,'HEAD'],check=True)
manifest_path='sources/history-expansion/research/2016-thirteen-legislative-composite/materialization-file-pins.json'
assert hash_path(manifest_path)=='350ac55ec919dab5265a6152a54b3700c528b6b5','Reviewed materialization manifest changed'
pins=json.loads(Path(manifest_path).read_text())
assert pins['schemaVersion']==1 and pins['reviewedEvidence']==req['reviewedCompositeEvidence']
assert len(pins['stagedFiles'])==198
assert set(pins['baseRuntime'])==set(pins['outputRuntime'])=={'history-coverage.js','history-loader.js','index.html','map-v60.html'}
def verify_staged():
    for path,expected in pins['stagedFiles'].items():
        assert hash_path(path)==expected,f'Reviewed staged file changed: {path}'
verify_staged()
for path,expected in pins['baseRuntime'].items():
    assert git('rev-parse',f'{base}:{path}')==expected,f'Actual main base runtime changed: {path}'
current={path:hash_path(path) for path in pins['baseRuntime']}
assert current in (pins['baseRuntime'],pins['outputRuntime']),'Mixed or stale materialization state'
if current==pins['baseRuntime']:
    subprocess.run([sys.executable,'sources/history-expansion/research/2016-thirteen-legislative-composite/replay-next1024-composite.py'],check=True)
assert {path:hash_path(path) for path in pins['outputRuntime']}==pins['outputRuntime'],'Unexpected runtime materialization output'
verify_staged()
print('Exact 198 reviewed staged files and four runtime Git SHA pins verified; no other materialization.')
