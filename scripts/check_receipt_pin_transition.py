#!/usr/bin/env python3
"""Read-only receipt transition gate; no closure, no data metrics, no ref writes.

Usage: python scripts/check_receipt_pin_transition.py --base OLD --candidate NEW
Optional --holds explicit reviewed JSON with originalReceiptSha256, changedPins, reason.
A missing/changed old receipt cannot be hidden by an approved hold.
"""
import argparse, hashlib, json, re, subprocess, sys
LEDGER='reports/pr-backlog/review-cache-v1.json'
def git(*args):return subprocess.check_output(['git',*args])
def tree(ref):
 result={}
 for row in git('ls-tree','-r','-z',ref).split(b'\0'):
  if not row:continue
  meta,path=row.split(b'\t',1);mode,kind,sha=meta.decode().split()
  if kind=='blob':result[path.decode()]=sha
 return result
def read(ref):return json.loads(git('show',f'{ref}:{LEDGER}'))['receipts']
def key(x):return (x['number'],x['scope'])
def digest(x):return hashlib.sha256(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def mismatches(x,t):return [{'path':d['path'],'expected':d['blob'],'actual':t.get(d['path'])} for d in x['dependencies'] if t.get(d['path'])!=d['blob']]
def validate(base,candidate,old,new,bt,ct,holds):
 oldm={key(x):x for x in old};newm={key(x):x for x in new}
 assert len(old)==len(oldm) and len(new)==len(newm),'duplicate scope'
 approved={key(x):x for x in holds};assert len(approved)==len(holds),'duplicate hold'
 errors=[];used=set();old_valid=0;newly_stale=[]
 for k,x in oldm.items():
  y=newm.get(k);before=mismatches(x,bt)
  if y is None:errors.append([k,'receipt deleted']);continue
  if before:
   if x!=y:errors.append([k,'formerly stale receipt rewritten; needs separate explicit review'])
   continue
  old_valid+=1
  if x.get('head')!=y.get('head') or x.get('scope')!=y.get('scope') or x.get('taskKeys')!=y.get('taskKeys') or x.get('closureApproved')!=y.get('closureApproved') or x.get('freezeApproved')!=y.get('freezeApproved'):
   errors.append([k,'original scope/head/taskKeys/closure/freeze changed'])
  after=mismatches(y,ct)
  if not after:
   if set(y.get('remaining',[]))-set(x.get('remaining',[])):errors.append([k,'new remaining keys require explicit review'])
   if set(x.get('remaining',[]))-set(y.get('remaining',[])) and not y.get('review',{}).get('latestRemainingReplay'):
    errors.append([k,'remaining reduction lacks independent replay'])
   continue
  newly_stale.append(k)
  hold=approved.get(k)
  if not hold or hold.get('originalReceiptSha256')!=digest(x) or hold.get('changedPins')!=after or not hold.get('reason') or not hold.get('reviewProof'):
   errors.append([k,'unexplained formerly valid scope now stale']);continue
  if y!=x:errors.append([k,'held receipt must preserve old object'])
  used.add(k)
 if approved.keys()!=used:errors.append(['holds','unexpected or unused hold'])
 return {'base':base,'candidate':candidate,'oldValid':old_valid,'newValid':sum(not mismatches(x,ct) for x in new),'newlyStale':newly_stale,'explicitHolds':sorted(used),'errors':errors}
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--base',required=True);p.add_argument('--candidate',required=True);p.add_argument('--holds');a=p.parse_args()
 assert all(re.fullmatch(r'[0-9a-f]{40}',r) for r in [a.base,a.candidate]),'fixed full SHA required'
 h=json.load(open(a.holds)) if a.holds else {'holds':[]};assert not a.holds or(h['base']==a.base and h['candidate']==a.candidate),'hold version mismatch'
 result=validate(a.base,a.candidate,read(a.base),read(a.candidate),tree(a.base),tree(a.candidate),h['holds']);print(json.dumps(result,ensure_ascii=False,indent=2));return bool(result['errors'])
if __name__=='__main__':sys.exit(main())
