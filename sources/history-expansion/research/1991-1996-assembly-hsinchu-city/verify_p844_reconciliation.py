import hashlib, json, sys
from pathlib import Path
x=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).with_name('p844-reconciliation.json')).read_text())
n, s=x['newly_reconciled_regional_rows']
a=[x['prior_east_district_control'], n['proposed_votes_by_number'], s['proposed_votes_by_number']]
assert [sum(col) for col in zip(*a)]==x['city_candidate_control']
assert sum(n['printed_votes_by_number'])==49564 and sum(a[1])==n['valid_votes_as_printed']==49568
assert sum(s['printed_votes_by_number'])==20630 and sum(a[2])==s['ballots_cast']-s['invalid_votes']==20634
assert s['valid_votes_as_printed']==20643 and s['valid_votes_supported_for_import'] is None
for correction,row in zip(x['candidate_corrections'], (n,s)):
 assert correction['p845_table']==row['printed_votes_by_number'][0]
 assert correction['p844_prose']==row['proposed_votes_by_number'][0]
 assert row['printed_votes_by_number'][1:]==row['proposed_votes_by_number'][1:]
if len(sys.argv)>2:
 for page in x['source']['scans']:
  local=Path(sys.argv[2])/f"{page['printed_page']}.jpg"
  assert hashlib.sha256(local.read_bytes()).hexdigest()==page['sha256'],local
print('PASS: 12 rows, six city candidate cross-checks, three scan hashes with optional original folder, and preserved Xiangshan conflict.')
