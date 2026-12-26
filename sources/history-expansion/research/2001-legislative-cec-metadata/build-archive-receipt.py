"""Inventory old #203 evidence without running the historical import."""
import hashlib, json, sys
from pathlib import Path
p=Path(sys.argv[1])
def tree(n):
  doc=json.loads((p/f'tree-{n}.json').read_bytes())
  assert not doc['truncated']
  return {b['path']:b for b in doc['tree'] if b['type']=='blob'}
old,main,successor=(tree(n) for n in ('203','main','205'))
evidence=[f for f in old if '/research/2001-legislative-cec-metadata/' in f or f=='reports/research-handoffs/2001-legislative-cec-metadata.md']
assert len(evidence)==9
receipt=[]
for f in sorted(evidence):
 b=(p/f).read_bytes()
 git=hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
 assert len(b)==old[f]['size'] and git==old[f]['sha'],f
 exact=[n for n,v in main.items() if v['sha']==git]
 matches205=[n for n,v in successor.items() if v['sha']==git and (n.startswith('sources/history-expansion/research/') or n.startswith('reports/research-handoffs/'))]
 receipt.append(dict(path=f,gitBlob=git,sha256=hashlib.sha256(b).hexdigest(),bytes=len(b),
        currentPathBlob=main.get(f,{}).get('sha'),identicalPathsOnMain=exact,identicalResearchPathsOn205=matches205,
        disposition='archive_evidence_only_do_not_import'))
assert all(not f['identicalPathsOnMain'] and not f['identicalResearchPathsOn205'] and f['currentPathBlob'] is None for f in receipt)
print(json.dumps(dict(originalPR=203, originalHead='17ea02ee32389ab040035c76470328252411f3a8',
   successorPR=205, successorHead='403ad24bc75310a35a0fd8fb662bc44964b159e7',
   main='ffebfdbc38eeef2a9b026649cc6994aa2fa7c8cf', files=receipt,
   purpose='archive_reference_only', productionWrite=False, closeBeforeArchive=False),
 ensure_ascii=False,indent=2,sort_keys=True))
