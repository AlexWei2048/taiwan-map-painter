#!/usr/bin/env python3
"""Read-only replay of pinned archived Miaoli inputs; no production writes."""
import hashlib, json, subprocess, tempfile
from pathlib import Path
from build_miaoli_station_candidate import BASE, FORMAL, SOURCES, archive_path, run
def extract(ref, relative, target):
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes(subprocess.check_output(['git','show',f'{ref}:{relative}']))
with tempfile.TemporaryDirectory() as td:
    root=Path(td); formal=root/'formal'; archive=root/'archive'
    for relative,_ in FORMAL.values():
        extract(BASE,relative,formal/relative)
    for key,(pr,head,_,csv_name,*_) in SOURCES.items():
        for name in [csv_name,'source-manifest.json']:
            relative=archive_path(key)+'/'+name
            extract(head,relative,archive/str(pr)/relative)
            assert (archive/str(pr)/relative).read_bytes()==subprocess.check_output(['git','show',f'{BASE}:{relative}']),relative
    output=Path('artifacts/miaoli-station-preflight').resolve()
    run(formal,archive,output)
    expected={'2026-miaoli-mayor-station-candidate.json':'85b32220bc01240f5c8fd243ca45fc0b8286c177c2e4e8a91a614d6bfe93ff58','2026-miaoli-township-station-candidate.json':'b7cc4a19833510a2ba144859b03074dfb93201950888f746cbea053feddc2444','receipt.json':'bc6ef2e868830a1c0d64ea990e7a022045b44aa858179fb1062ff8c87b7ef732'}
    for name,sha in expected.items():
        actual=hashlib.sha256((output/name).read_bytes()).hexdigest()
        assert actual==sha,(name,actual,sha)
        print(name,actual)
    print('Read-only replay and exact candidate digests verified')
