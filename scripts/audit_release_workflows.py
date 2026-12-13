#!/usr/bin/env python3
"""Inventory all workflow repository writes. Direct/dynamic main writers fail closed."""
import pathlib,re,sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
def inspect():
    unsafe=[]
    all_writes=[]
    for p in sorted((ROOT/'.github/workflows').glob('*.y*ml')):
        text=p.read_text('utf-8')
        release_guard="startsWith(github.ref_name, 'release/')" in text
        for i,line in enumerate(text.splitlines(),1):
            if 'git push ' not in line or line.lstrip().startswith('#'): continue
            all_writes.append((p.name,i,line.strip()))
            direct=re.search(r'(?<![\w/-])(?:HEAD:)?(?:refs/heads/)?main(?=$|[\s;\x22\x27])',line)
            dynamic=('$GITHUB_REF_NAME' in line or '${GITHUB_REF_NAME}' in line or '${{ github.ref' in line)
            literal=re.search(r'HEAD:(?:refs/heads/)?(?:chat|research|integration|release|feature|fix|data|feat|qa|archive)/[\w./-]+',line)
            if direct or (dynamic and not release_guard) or (not dynamic and not literal):
                unsafe.append((p.name,i,line.strip()))
    print(f"Workflow inventory: {len(all_writes)} explicit git push lines")
    for row in all_writes: print("WRITE",*row,sep=" | ")
    for row in unsafe: print("REVIEW",*row,sep=" | ")
    print("REVIEW_COUNT",len(unsafe))
    return unsafe
if __name__=='__main__':
    result=inspect()
    if '--strict' in sys.argv and result: sys.exit(1)
