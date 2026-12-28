#!/usr/bin/env python3
"""ceilingDash: the floor dash clip upside down (every joint the same, the body turned by 180 degrees).
Run after any change of the `dash` clip: python3 scripts/author_anim_v9.py"""
import copy
import anim_json

d = anim_json.load()
c = copy.deepcopy(d['clips']['dash'])
for k in c['keys']:
    k[1]['body'] = 180 + k[1].get('body', 0)
d['clips']['ceilingDash'] = c
anim_json.save(d)
print('ceilingDash written')
