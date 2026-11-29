"""Find Commons file candidates in one bounded pass over the original catalog."""
import argparse
import json
import re
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import URLError

API = 'https://commons.wikimedia.org/w/api.php'
AGENT = 'SafagaPulseGIS/1.0 (https://github.com/ysfhawarydev/safaga-pulse-experience)'
ROOT = Path(__file__).resolve().parents[1]


def query_name(name):
    return re.split(r'\s+[(–]', name.strip(' *'), maxsplit=1)[0].replace('"', '')


def search(records):
    for start in range(0, len(records), 8):
        batch = records[start:start + 8]
        names = dict.fromkeys(query_name(item['name']) for item in batch)
        search_query = ' OR '.join(f'"{name}"' for name in names)
        params = {'action': 'query', 'format': 'json', 'list': 'search',
                  'srsearch': search_query, 'srnamespace': 6, 'srlimit': 100, 'srprop': ''}
        entry = {'uids': [item['uid'] for item in batch], 'query': search_query}
        try:
            request = Request(API + '?' + urlencode(params), headers={'User-Agent': AGENT})
            with urlopen(request, timeout=20) as response:
                result = json.load(response)
            if 'error' in result:
                entry['error'] = result['error']['code']
            else:
                entry['titles'] = [item['title'] for item in result['query']['search']]
                entry['truncated'] = 'continue' in result
        except (URLError, TimeoutError) as error:
            entry['error'] = str(error)
        yield entry
        time.sleep(0.5)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    records = json.loads((ROOT / 'src/data/locations.geojson').read_text())
    with args.output.open('w') as output:
        for group in search([record['properties'] for record in records['features']]):
            output.write(json.dumps(group, ensure_ascii=False) + '\n')
            output.flush()
            print(group['uids'][0], len(group['uids']), len(group.get('titles', [])),
                  group.get('error', ''), 'truncated' if group.get('truncated') else '', flush=True)
