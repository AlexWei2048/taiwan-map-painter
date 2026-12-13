const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');

const workflow = readFileSync(path.join(__dirname, '../.github/workflows/nccu-data-completeness-refresh.yml'), 'utf8');
const steps = workflow.split(/^      - (?:name:|uses:)/m).slice(1);

test('routine historical completeness refresh replays checked-in evidence without downloading it', () => {
  const downloads = [
    'fetch_1992_nccu_original_register.py',
    'fetch_legislative_national_registers.py',
    'fetch_local_original_registers.py',
    'collect_local_register_followup.py',
  ];
  const refresh = steps.filter(s => downloads.some(file => s.includes(`scripts/${file}`)));
  assert.equal(refresh.length, 1);
  assert.match(refresh[0], /^        if: \$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.refresh_original_sources \}\}$/m);
  assert.match(workflow, /refresh_original_sources:\s+description:[^\n]+\s+type: boolean\s+default: false/);
  assert.ok(downloads.every(file => refresh[0].includes(`scripts/${file}`)));
  const audit = steps.find(s => s.includes('node scripts/audit_data_completeness.cjs'));
  assert.ok(audit);
  assert.doesNotMatch(audit, /^        if:/m);
  assert.equal(workflow.match(/^          node scripts\/import_1994_organization_outcome_checks\.cjs$/gm).length, 1);
});

test('manual evidence refresh runs before any dependent offline import', () => {
  const index = token => steps.findIndex(s => s.includes(token));
  const refresh = index('scripts/fetch_local_original_registers.py');
  assert.ok(refresh >= 0);
  for (const script of [
    'import_legislative_original_rosters.cjs',
    'import_legislative_national_registers.cjs',
    'import_local_original_rosters.cjs',
  ]) {
    const i = index(`node scripts/${script}`);
    assert.ok(i > refresh, script);
    assert.doesNotMatch(steps[i], /^        if:/m);
  }
});


test('regular and by-election audit publishers serialize per release branch and refuse stale release bases', () => {
  const by = readFileSync(path.join(__dirname, '../.github/workflows/by-election-backlog.yml'), 'utf8');
  for (const yaml of [workflow, by]) {
    assert.ok(yaml.includes('group: election-audit-publish-release-${{ github.ref }}'));
    assert.match(yaml, /^  cancel-in-progress: false$/m);
    assert.ok(yaml.includes('git merge-base --is-ancestor origin/main HEAD'));
    assert.ok(yaml.includes("startsWith(github.ref_name, 'release/')"));
    assert.ok(yaml.includes('git push origin "HEAD:refs/heads/$GITHUB_REF_NAME"'));
    assert.doesNotMatch(yaml, /git push origin HEAD:main/);
    assert.ok(yaml.includes('ref: ${{ github.ref }}'));
  }
});
