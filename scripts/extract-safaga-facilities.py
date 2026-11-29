"""Extract named facility candidates from the Geofabrik Egypt PBF using pyosmium."""
import argparse
import json
import math
from pathlib import Path

import osmium

SOUTH, WEST, NORTH, EAST = 26.50, 33.65, 27.45, 34.08
AMENITIES = {
    'hospital': 'hospital', 'clinic': 'clinic', 'pharmacy': 'pharmacy',
    'restaurant': 'restaurant', 'cafe': 'restaurant', 'fuel': 'fuel',
    'bus_station': 'transport', 'ferry_terminal': 'transport',
    'police': 'service', 'post_office': 'service', 'fire_station': 'service',
    'townhall': 'service',
}
OTHER_TAGS = {
    ('healthcare', 'hospital'): 'hospital', ('healthcare', 'clinic'): 'clinic',
    ('healthcare', 'pharmacy'): 'pharmacy', ('public_transport', 'station'): 'transport',
    ('leisure', 'marina'): 'transport', ('tourism', 'information'): 'service',
}
FIELDS = (
    'name', 'name:en', 'name:ar', 'amenity', 'healthcare', 'leisure',
    'public_transport', 'tourism', 'addr:street', 'addr:city', 'addr:housenumber',
    'contact:phone', 'contact:website', 'phone', 'website', 'opening_hours', 'access',
)


def extract(path):
    for item in osmium.FileProcessor(path, osmium.osm.NODE | osmium.osm.WAY).with_locations():
        tags = item.tags
        if not tags.get('name') or tags.get('access') in {'private', 'no', 'customers'}:
            continue
        category = tags.get('amenity')
        group = AMENITIES.get(category)
        if not group:
            for (key, value), mapped_group in OTHER_TAGS.items():
                if tags.get(key) == value:
                    category, group = value, mapped_group
                    break
        if not group:
            continue
        if item.is_node():
            locations = [item.location]
            shape = 'node'
        elif item.is_closed():
            locations = [node.location for node in item.nodes]
            shape = 'way'
        else:
            continue
        if not locations or not all(loc.valid() for loc in locations):
            continue
        if shape == 'node':
            lng, lat = locations[0].lon, locations[0].lat
        else:
            # Bounding-box midpoint of the mapped facility footprint. Keep this
            # explicit so a footprint is never treated as a surveyed entrance.
            lngs, lats = [loc.lon for loc in locations], [loc.lat for loc in locations]
            lng, lat = (min(lngs) + max(lngs)) / 2, (min(lats) + max(lats)) / 2
        if not (math.isfinite(lat) and SOUTH <= lat <= NORTH and WEST <= lng <= EAST):
            continue
        yield {
            'uid': f'osm-{shape}-{item.id}', 'group': group, 'subcategory': category,
            'point': [round(lng, 7), round(lat, 7)],
            'accuracy': 'OSM mapped point' if shape == 'node' else 'OSM footprint bounding-box midpoint',
            'tags': {key: tags[key] for key in FIELDS if key in tags},
        }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    candidates = sorted(extract(args.pbf), key=lambda record: record['uid'])
    args.output.write_text(json.dumps(candidates, ensure_ascii=False, indent=2) + '\n')
