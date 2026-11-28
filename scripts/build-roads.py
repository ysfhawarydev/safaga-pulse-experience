"""Build the licensed routing asset from an unmodified Geofabrik Egypt PBF.
Usage and dependency versions are in docs/ROAD_ROUTING.md.
"""
import gzip
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import osmium
from geographiclib.geodesic import Geodesic

BOUNDS = (33.58, 26.43, 34.16, 27.52)  # W,S,E,N; margin around supported origins
SPEED = dict(motorway=85, trunk=70, primary=55, secondary=45, tertiary=35,
             unclassified=30, residential=25, living_street=10, service=15)
ALLOW = {'yes', 'permissive', 'designated', 'official'}
ACCESS = ('motorcar', 'motor_vehicle', 'vehicle', 'access')


def allowed(tags, direction=None):
    for key in ACCESS:
        for suffix in ([f':{direction}', ''] if direction else ['']):
            value = tags.get(key + suffix)
            if value:
                return value in ALLOW
    return True


def speeds(t):
    road = t['highway']
    default = SPEED.get(road, 30 if road.endswith('_link') and road[:-5] in SPEED else 0)
    if (not default or t.get('area') == 'yes' or t.get('impassable') == 'yes'
            or t.get('construction') or t.get('ford') or t.get('service') in {'driveway', 'emergency_access'}
            or any('conditional' in k for k in t)):
        return 0, 0
    if t.get('surface') in {'sand', 'mud'} or t.get('smoothness') in {'impassable', 'very_horrible', 'horrible'}:
        return 0, 0
    if t.get('surface') in {'dirt', 'gravel', 'ground', 'unpaved', 'compacted', 'fine_gravel'}:
        default = min(default, 15)
    implied = 'yes' if road == 'motorway' or t.get('junction') in {'roundabout', 'circular'} else 'no'
    one = t.get('oneway:motorcar', t.get('oneway:motor_vehicle', t.get('oneway', implied)))
    result = []
    for direction, valid in [('forward', {'yes','1','true','no','0','false'}), ('backward', {'-1','reverse','no','0','false'})]:
        if one not in valid or not allowed(t, direction):
            result.append(0)
            continue
        limit = t.get('maxspeed:' + direction, t.get('maxspeed', ''))
        match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*(mph|km/h|kph)?', limit)
        speed = min(default, float(match[1]) * (1.609344 if match[2] == 'mph' else 1)) if match else default
        result.append(round(speed, 3))
    return tuple(result)


def build(pbf):
    points, blocked = {}, set()
    for n in osmium.FileProcessor(pbf, osmium.osm.NODE):
        x, y = n.location.lon, n.location.lat
        if BOUNDS[0] <= x <= BOUNDS[2] and BOUNDS[1] <= y <= BOUNDS[3]:
            points[n.id] = (round(x*1e7), round(y*1e7))
            t = dict(n.tags)
            if (not allowed(t) or any('conditional' in k for k in t) or t.get('ford')
                    or (t.get('barrier') not in {None, 'no', 'cattle_grid', 'toll_booth', 'border_control', 'entrance'}
                        and not any(t.get(k) in ALLOW for k in ACCESS))):
                blocked.add(n.id)
    ways = {}
    for w in osmium.FileProcessor(pbf, osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('highway')):
        refs = [n.ref for n in w.nodes]
        if not any(n in points for n in refs):
            continue
        forward, backward = speeds(dict(w.tags))
        if forward or backward:
            ways[w.id] = (refs, forward, backward)

    rules, excluded = [], set()
    for r in osmium.FileProcessor(pbf, osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('type')):
        t = dict(r.tags)
        if not t['type'].startswith('restriction') or set(t.get('except','').split(';')) & {'motor_vehicle','motorcar','vehicle'}:
            continue
        members = list(r.members)
        froms = [m.ref for m in members if m.role == 'from' and m.type == 'w' and m.ref in ways]
        if not froms:
            continue
        tos = [m.ref for m in members if m.role == 'to' and m.type == 'w']
        vias = [m for m in members if m.role == 'via']
        rule = t.get('restriction:motorcar', t.get('restriction:motor_vehicle', t.get('restriction')))
        if not rule and not any('conditional' in k for k in t):
            continue  # applies only to another vehicle profile
        if len(vias) != 1 or vias[0].type != 'n' or not rule or not rule.startswith(('no_', 'only_')):
            excluded.update(froms)  # unsupported relation: omit approach rather than allow illegal turn
        elif vias[0].ref in points:
            rules.extend((f, vias[0].ref, tos, rule) for f in froms)
    nodes, idx, edges = [], {}, []
    incoming, outgoing = defaultdict(list), defaultdict(list)
    def index(ref):
        if ref not in idx:
            idx[ref] = len(nodes)
            nodes.append(points[ref])
        return idx[ref]
    for way, (refs, f, b) in ways.items():
        if way in excluded:
            continue
        for u, v in zip(refs, refs[1:]):
            if u not in points or v not in points or u in blocked or v in blocked or points[u] == points[v]:
                continue
            a, z = points[u], points[v]
            length = Geodesic.WGS84.Inverse(a[1]/1e7, a[0]/1e7, z[1]/1e7, z[0]/1e7)['s12']
            k = 2 * len(edges)
            edges.append([index(u), index(v), round(length * 1000), f, b])
            if f:
                outgoing[u].append((way,k)); incoming[v].append((way,k))
            if b:
                outgoing[v].append((way,k+1)); incoming[u].append((way,k+1))
    forbidden = set()
    for way, via, tos, rule in rules:
        for source, i in incoming[via]:
            if source != way:
                continue
            for target, j in outgoing[via]:
                match = target in tos
                if match and source == target:
                    match = (i ^ 1) == j if rule.endswith('u_turn') else (i ^ 1) != j
                if match != rule.startswith('only_'):
                    forbidden.add((i,j))
    header = osmium.FileProcessor(pbf).header
    with open(pbf, 'rb') as source:
        digest = hashlib.file_digest(source, 'sha256').hexdigest()
    return dict(version=1, license='ODbL-1.0', attribution='© OpenStreetMap contributors',
                licenseUrl='https://opendatacommons.org/licenses/odbl/1-0/',
                snapshot=header.get('osmosis_replication_timestamp'), bounds=BOUNDS,
                inputSha256=digest,
                nodes=nodes, segments=edges, forbidden=sorted(forbidden),
                restrictionRules=len(rules), excludedApproaches=len(excluded))


if __name__ == '__main__':
    graph = build(sys.argv[1])
    target = Path(sys.argv[2])
    raw = json.dumps(graph, ensure_ascii=False, separators=(',', ':')).encode()
    target.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    print({k: len(v) if k in {'nodes','segments','forbidden'} else v for k,v in graph.items()})
    print(len(raw), 'JSON bytes;', target.stat().st_size, 'gzip bytes')
