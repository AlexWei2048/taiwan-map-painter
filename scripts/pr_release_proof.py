#!/usr/bin/env python3
"""Verify actual GitHub release/live proof for preflight candidates. Read-only."""
import argparse
import functools
import json
from pathlib import Path
import subprocess
from pr_review_cache import build_plan, git, git_blob, sha, positive_int, LEDGER

REGRESSION=403328331
VISUAL=419288969
LIVE=403411179

class ProofError(ValueError):
    pass

def require(ok, message):
    if not ok:
        raise ProofError(message)

def same_repo(pr, repo):
    return (pr.get('head',{}).get('repo',{}).get('full_name')==repo
            and pr.get('base',{}).get('repo',{}).get('full_name')==repo
            and pr.get('base',{}).get('ref')=='main')

def verify_run(repo, get, run_id, head, events, jobs, workflow_id=None, name=None):
    require(positive_int(run_id),'missing or invalid workflow run id')
    run=get('actions/runs/'+str(run_id))
    require(run.get('id')==run_id and run.get('repository',{}).get('full_name')==repo,
            'workflow run repository/id mismatch')
    require(run.get('head_sha')==head and run.get('event') in events,
            'workflow run head/event mismatch')
    require(run.get('status')=='completed' and run.get('conclusion')=='success',
            'workflow run not successful')
    if workflow_id is not None:
        require(run.get('workflow_id')==workflow_id,'wrong workflow identity')
    if name is not None:
        require(run.get('name','').lower()==name.lower(),'wrong workflow name')
    if 'pull_request' not in events:
        require(run.get('head_branch')=='main','not a main deployment/live run')
    actual=get('actions/runs/'+str(run_id)+'/jobs').get('jobs',[])
    for wanted in jobs:
        matches=[j for j in actual if j.get('name')==wanted]
        require(len(matches)==1 and matches[0].get('status')=='completed'
                and matches[0].get('conclusion')=='success',
                'required job not successful: '+wanted)
    return run_id

def verify_release(repo, rel, current_main, get, is_ancestor):
    require(isinstance(rel,dict),'missing release proof')
    head,merge=rel.get('releaseHead'),rel.get('mergeSha')
    require(sha(head) and sha(merge) and positive_int(rel.get('releasePR')),
            'invalid release identity')
    p=get('pulls/'+str(rel['releasePR']))
    require(p.get('number')==rel['releasePR'] and p.get('state')=='closed'
            and p.get('merged') is True and same_repo(p,repo)
            and p.get('head',{}).get('ref','').startswith('release/')
            and p['head'].get('sha')==head and p.get('merge_commit_sha')==merge,
            'release PR not merged at pinned head')
    require(is_ancestor(merge,current_main),'release merge not ancestor of current main')
    verify_run(repo,get,rel.get('regressionRun'),head,{'pull_request'},['release-ready'],REGRESSION)
    verify_run(repo,get,rel.get('visualRun'),head,{'pull_request'},['compare-visuals'],VISUAL)
    verify_run(repo,get,rel.get('pagesRun'),merge,{'push','dynamic'},['build','deploy'],
               name='pages build and deployment')
    verify_run(repo,get,rel.get('verifyLiveRun'),merge,{'push'},['verify-live'],LIVE)
    return merge

def verify_candidate(repo, receipt, current_main, current_live, get, is_ancestor):
    require(positive_int(receipt.get('number')) and sha(receipt.get('head')),
            'invalid research PR identity')
    require(receipt.get('scope')=='data' and receipt.get('disposition')=='verified'
            and receipt.get('remaining')==[] and receipt.get('closureApproved') is True,
            'scope incomplete or not explicitly approved')
    n=receipt['number']
    p=get('pulls/'+str(n))
    require(p.get('number')==n and p.get('state')=='open' and p.get('merged') is False
            and same_repo(p,repo) and p.get('head',{}).get('ref','').startswith('research/')
            and p['head'].get('sha')==receipt['head'],'research PR changed or not eligible')
    if receipt.get('initialRelease'):
        verify_release(repo,receipt['initialRelease'],current_main,get,is_ancestor)
    merge=verify_release(repo,receipt.get('release'),current_main,get,is_ancestor)
    verify_run(repo,get,current_live,current_main,{'push'},['verify-live'],LIVE)
    return dict(number=n,head=receipt['head'],releaseMerge=merge,currentLiveRun=current_live,
                status='release_proof_verified_read_only')

def main():
    from pr_backlog_audit import api
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repository',default='AlexWei2048/taiwan-map-painter')
    p.add_argument('--repo',type=Path,default=Path('.'))
    p.add_argument('--inventory',type=Path,required=True)
    p.add_argument('--current-live-run',type=int,required=True)
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--limit',type=int,default=50)
    a=p.parse_args()
    if not 1<=a.limit<=100:
        raise ValueError('limit must be 1..100')
    current=git(a.repo,'rev-parse','HEAD').decode().strip()
    root='https://api.github.com/repos/'+a.repository+'/'
    def raw(path):
        return api(root+path)[0]
    @functools.lru_cache(maxsize=None)
    def get(path):
        if path.endswith('/jobs'):
            url=root+path+'?per_page=100&filter=latest'
            rows=[]
            seen=set()
            while url:
                if url in seen:
                    raise ProofError('job pagination loop')
                seen.add(url)
                data,url=api(url)
                rows.extend(data['jobs'])
            return {'jobs':rows}
        return raw(path)
    def current_ref():
        return raw('git/ref/heads/main')['object']['sha']
    def ancestor(older,newer):
        return subprocess.run(['git','-C',str(a.repo),'merge-base','--is-ancestor',older,newer],
                              stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0
    require(current_ref()==current,'remote main drift')
    snap=json.loads(a.inventory.read_text(encoding='utf-8'))
    ledger=json.loads(git(a.repo,'show',current+':'+LEDGER))
    require(ledger.get('schemaVersion')==1,'unsupported ledger')
    receipts=ledger['receipts']
    pre=build_plan(snap,receipts,current,lambda path:git_blob(a.repo,current,path))
    index={r['number']:r for r in receipts}
    verified,blocked=[],[]
    for n in pre['closurePreflight'][:a.limit]:
        try:
            verified.append(verify_candidate(a.repository,index[n],current,a.current_live_run,get,ancestor))
        except ProofError as exc:
            blocked.append({'number':n,'reason':str(exc)})
    require(current_ref()==current,'remote main changed during verification')
    # Re-read research PRs (not cached) before emitting results.
    for item in verified[:]:
        q=raw('pulls/'+str(item['number']))
        if q.get('state')!='open' or q.get('head',{}).get('sha')!=item['head']:
            verified.remove(item)
            blocked.append({'number':item['number'],'reason':'research head/state drift'})
    result=dict(schemaVersion=1,baselineMain=current,verified=verified,blocked=blocked,
                deferred=pre['closurePreflight'][a.limit:],safeForMutation=False,
                limitations=['GitHub close API has no expected-head condition; no writes enabled.',
                             'Receipt scope and dependency completeness require independent review.',
                             'Read-only proof is not a closure or data increment.'])
    a.out.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open('x',encoding='utf-8') as f:
        json.dump(result,f,ensure_ascii=False,indent=2)
        f.write('\n')
    print(json.dumps({k:len(v) if isinstance(v,list) else v for k,v in result.items()},ensure_ascii=False))
if __name__=='__main__':
    main()
