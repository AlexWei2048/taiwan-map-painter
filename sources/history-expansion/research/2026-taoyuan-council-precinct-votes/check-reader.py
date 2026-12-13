"""Exercise the pinned main reader against the candidate bundle without writing production."""
import ast
import csv
import hashlib
import io
import sys
import tarfile
from collections import defaultdict
from pathlib import Path

reader, bundle = map(Path, sys.argv[1:])
src = reader.read_bytes()
expected = '4c81f637d648ab5ce6e149c499c05cfb23b52dda54a343b2feab0accf6e249c4'
assert hashlib.sha256(src).hexdigest() == expected
data = {}
with tarfile.open(bundle, 'r:gz') as tf:
    for name in ('station-voting-statistics.csv','station-candidate-votes.csv'):
        data[name] = list(csv.DictReader(io.StringIO(tf.extractfile(name).read().decode())))
tree = ast.parse(src)
fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'web_rows')
scope = {'records': lambda pr, name: data[name.removesuffix('.gz')], 'defaultdict': defaultdict, 'DATE': '2026-11-28'}
exec(compile(ast.Module(body=[fn], type_ignores=[]), str(reader), 'exec'), scope)
rows = list(scope['web_rows'](0, 0, '68000', 'council'))
assert len(rows) == len({r[0][0] for r in rows}) == 1479
assert len({r[4]['unit_id'] for r in rows}) == 529
assert sum(len(r[5]) for r in rows) == 16008
assert len(data['station-voting-statistics.csv']) == 4437
assert len(data['station-candidate-votes.csv']) == 36714
assert all(not r['unit_id'] for r in data['station-voting-statistics.csv'] if r['ballot'] != 'regional')
print('main web_rows: 1479 regional stations, 529 mapped village IDs, 16008 candidate vote cells')
