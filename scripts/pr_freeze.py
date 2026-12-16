"""Optional, isolated create-only protection for independently approved research heads."""
import json
import os
from pathlib import Path
import re
from urllib.parse import quote
from urllib.request import Request, urlopen

from pr_close_batch import REPO, POLICY, assert_identity, assert_main, assert_frozen, require
from pr_dispatch import get, read
from pr_lifecycle_scan import collect, plan
from pr_pilot_window import authorized
from pr_release_proof import LIVE, verify_candidate
from pr_review_cache import LEDGER, build_plan, git, git_blob


def safe_ref(branch):
    return bool(re.fullmatch(r'research/[A-Za-z0-9][A-Za-z0-9._/-]*', branch)
                and '..' not in branch and '//' not in branch and not branch.endswith('/'))


def create_lock(node, branch):
    require(safe_ref(branch), 'invalid pattern')
    query = """mutation($input:CreateBranchProtectionRuleInput!){
        createBranchProtectionRule(input:$input){branchProtectionRule{pattern lockBranch}}
    }"""
    inputs = dict(repositoryId=node, pattern=branch, lockBranch=True, isAdminEnforced=True,
                  allowsForcePushes=False, allowsDeletions=False, lockAllowsFetchAndMerge=False)
    req = Request('https://api.github.com/graphql',
                  data=json.dumps(dict(query=query, variables=dict(input=inputs))).encode(),
                  headers={'Authorization':'Bearer '+os.environ['FREEZE_TOKEN'],
                           'Content-Type':'application/json'})
    with urlopen(req,timeout=45) as response:
        result = json.load(response)
    require(not result.get('errors') and
            result['data']['createBranchProtectionRule']['branchProtectionRule'] ==
            dict(pattern=branch,lockBranch=True), 'protection creation not confirmed')


def main():
    policy = json.loads(Path(POLICY).read_text())
    head = git('.', 'rev-parse', 'HEAD').decode().strip()
    live = int(os.environ['LIVE_RUN'])
    require(policy['repository']==REPO and authorized(policy,head,live), 'invalid trigger')
    base, prs = collect(REPO,read)
    snap = plan(base,prs,{})
    require(not snap['openRelease'] and base==head, 'release active or stale')
    ledger = json.loads(Path(LEDGER).read_text())['receipts']
    pre = build_plan(snap,ledger,head,lambda path: git_blob('.',head,path))
    targets = json.loads(os.environ['FREEZE_TARGETS'])
    require(0<len(targets)<=policy['maxBatch']<=5, 'invalid count')
    repo = get('pulls/'+str(targets[0]))['base']['repo']
    require(repo['full_name']==REPO and repo['id']==1437261395, 'wrong repository')
    def ancestor(old,new):
        return old==new or get('compare/'+old+'...'+new)['merge_base_commit']['sha']==old
    for n in targets:
        require(n in pre['closurePreflight'] and n not in policy['retired'], 'stale selection')
        receipt = next(r for r in ledger if r['number']==n)
        require(receipt.get('freezeApproved') is True, 'no freeze approval')
        verify_candidate(REPO,receipt,head,live,get,ancestor)
        pr = get('pulls/'+str(n))
        assert_identity(REPO,pr,receipt,'open')
        branch = pr['head']['ref']
        require(safe_ref(branch) and not pr['draft'], 'unsafe ref or draft')
        require(sum(p['state']=='open' and p['head']['ref']==branch for p in prs)==1, 'shared branch')
        b = get('branches/'+quote(branch,safe=''))
        require(b['name']==branch and b['commit']['sha']==receipt['head'] and
                b['protected'] is False, 'changed or already protected')
        assert_main(get,head)
        print('Create lock for',n,branch,receipt['head'],flush=True)
        create_lock(repo['node_id'],branch)
        assert_frozen(get,branch,receipt['head'])
        assert_identity(REPO,get('pulls/'+str(n)),receipt,'open')
        print('Confirmed lock for',n,'pending next independent closure preflight')


if __name__=='__main__':
    main()
