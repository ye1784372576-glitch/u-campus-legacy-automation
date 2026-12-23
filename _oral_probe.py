# -*- coding: utf-8 -*-
"""统计口语类 leaf：数量、类型、按单元分布、题面能不能自带文本。"""
import json
from collections import Counter, OrderedDict

d = json.load(open('_course_struct.json', encoding='utf-8'))
c = json.loads(d['course'])

ORAL = ('sentencerecord', 'scoopforsentencesrecord', 'roleplay', 'presentation',
        'oral', 'speak')

leaves = []


def walk(node, unit, sec, path):
    if isinstance(node, dict):
        role = node.get('role') or ''
        if role == 'group' and node.get('url'):
            leaves.append({
                'url': node['url'],
                'name': node.get('name') or '',
                'tab_type': node.get('tab_type'),
                'base': node.get('base') or '',
                'unit': unit, 'sec': sec,
                'path': ' / '.join(path),
                'has_text': bool(node.get('text')),
                'keys': sorted(node.keys()),
            })
        u = node.get('caption') if role == 'unit' else unit
        s = node.get('name') if role == 'section' else sec
        for k, v in node.items():
            if isinstance(v, (dict, list)):
                walk(v, u, s, path + [(node.get('name') or node.get('url') or '')])
    elif isinstance(node, list):
        for v in node:
            walk(v, unit, sec, path)


walk(c, None, None, [])

print('leaf 总数:', len(leaves))
print('tab_type 分布:', Counter(l['tab_type'] for l in leaves).most_common())
print()
oral = [l for l in leaves if any(o in (l['base'] or '').lower() for o in ORAL)]
print('口语 leaf 数:', len(oral))
print('口语 base 分布:', Counter(l['base'] for l in oral).most_common())
print()
print('按单元:')
for u, n in OrderedDict((l['unit'], sum(1 for x in oral if x['unit'] == l['unit'])) for l in oral).items():
    print('  ', u, n)
print()
print('结构里是否自带题面文本:', Counter(l['has_text'] for l in oral))
print()
print('前 12 条:')
for l in oral[:12]:
    print('  ', l['url'], '|', l['base'], '|', l['unit'], '|', l['sec'], '|', l['name'])
print()
print('典型字段:', oral[0]['keys'] if oral else None)
