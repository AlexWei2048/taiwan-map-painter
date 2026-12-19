#!/usr/bin/env python3
"""Read-only: python verify-history-layer-catalog.py HISTORY_NOTICE_HTML LAYER_MENU_HTML WMTS_CAPABILITIES_XML."""
import hashlib
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET

class Inputs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = {}
    def handle_starttag(self, tag, attributes):
        a = dict(attributes)
        if tag == 'input' and a.get('id') in ('Village202608_doc', 'Village202611_doc'):
            self.values[a['id']] = a.get('value', '')

raw = [Path(p).read_bytes() for p in sys.argv[1:4]]
assert len(raw) == 3
notice, menu = [r.decode('utf-8') for r in raw[:2]]
parser = Inputs()
parser.feed(menu)
caps = ET.fromstring(raw[2])
wmts = {e.text for e in caps.findall('.//{*}Contents/{*}Layer/{*}Identifier')}
assert 'Village' in wmts
result = []
for layer, catalog_date, scope in [
    ('Village202608','2026.09.01','新北市淡水區坪頂里及民生里'),
    ('Village202611','2026.12.14','新北市板橋區長壽里及富貴里')
]:
    description = html.unescape(re.sub(r'<[^>]*>', ' ', parser.values[layer + '_doc']))
    assert '異動前' in description and scope in description, (layer, description)
    assert (catalog_date in re.split(r'(?=<div id="CollapsiblePanel\d+")',
           notice[:notice.index(scope + ('異動前' if layer=='Village202608' else '村里界釐整前'))])[-1])
    result.append(dict(layerId=layer,scope=scope,archivedVersion='pre-adjustment',catalogDate=catalog_date.replace('.','-'),
        advertisedByGenericPublicWmts=layer in wmts,legalEffectiveDate=None,electionDayExactGeometryCertified=False))
print(json.dumps({'scope':'source catalog only, not a boundary import','electionDay':'2026-11-28',
    'baselineMain':'a84d19e52a11e3861acff7596496718d47790411','sources':[
        {'url':u,'sha256':hashlib.sha256(d).hexdigest()} for u,d in zip([
        'https://maps.nlsc.gov.tw/pro/get_map_message.jsp',
        'https://maps.nlsc.gov.tw/pro/013_42_layer.html',
        'https://wmts.nlsc.gov.tw/wmts?SERVICE=WMTS&REQUEST=GetCapabilities'],raw)],
    'historicalLayers':result,'newVoteCells':0,'newExactBoundaries':0},ensure_ascii=False, indent=2))
