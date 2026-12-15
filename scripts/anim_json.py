"""Load / save assets/characters/protagonist/animations.json in its compact one-key-per-line layout."""
import json
import os

PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/characters/protagonist/animations.json')


def load():
    return json.load(open(PATH))


def save(d):
    out = ['{', ' "_doc": ' + json.dumps(d['_doc'], ensure_ascii=False) + ',', ' "clips": {']
    items = list(d['clips'].items())
    for i, (k, c) in enumerate(items):
        extra = ''.join(f', "{e}": {json.dumps(c[e])}' for e in ('full', 'impact', 'order', 'face', 'events') if e in c)
        out.append(f'  "{k}": {{"duration": {c["duration"]}, "loop": {json.dumps(c["loop"])}{extra}, "keys": [')
        for j, k in enumerate(c['keys']):
            body = ', '.join(json.dumps(x) for x in k[1:])
            out.append(f'   [{k[0]}, {body}]' + (',' if j < len(c['keys']) - 1 else ''))
        out.append('  ]}' + (',' if i < len(items) - 1 else ''))
    out += [' }', '}']
    open(PATH, 'w').write('\n'.join(out) + '\n')


if __name__ == '__main__':
    save(load())
