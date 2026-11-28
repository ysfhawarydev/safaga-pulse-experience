"""Offline car-profile tests for the Python preprocessor, using only synthetic OSM input."""
import runpy
import tempfile
import unittest
from pathlib import Path

module = runpy.run_path(str(Path(__file__).with_name('build-roads.py')))
speeds, build = module['speeds'], module['build']


class ProfileTests(unittest.TestCase):
    def test_direction(self):
        for tags, expected in [
            ({'oneway':'-1'},(0,25)), ({'junction':'roundabout'},(25,0)),
            ({'junction':'roundabout','oneway':'no'},(25,25)),
            ({'oneway':'reversible'},(0,0)), ({'motor_vehicle:backward':'no'},(25,0)),
        ]:
            self.assertEqual(speeds({'highway':'residential',**tags}),expected)

    def test_access(self):
        for tags in [{'access':'private'},{'vehicle':'delivery'},{'motorcar':'no'},{'area':'yes'},
                     {'access:conditional':'yes @ (Mo-Fr)'},{'surface':'sand'},{'service':'driveway'}]:
            self.assertEqual(speeds({'highway':'service',**tags}),(0,0))
        self.assertEqual(speeds({'highway':'residential','access':'no','motorcar':'yes'}),(25,25))
        self.assertEqual(speeds({'highway':'footway'}),(0,0))

    def test_travel_speed(self):
        forward,back=speeds({'highway':'primary','maxspeed:forward':'20 mph','maxspeed:backward':'40'})
        self.assertAlmostEqual(forward,32.187,places=3)
        self.assertEqual(back,40)
        self.assertEqual(speeds({'highway':'secondary','surface':'gravel'}),(15,15))

    def test_barrier_and_only_turn(self):
        xml = ['<osm version="0.6">']
        for i in range(1,6):
            tag = '<tag k="barrier" v="gate"/>' if i==5 else ''
            xml.append(f'<node id="{i}" lat="26.77" lon="{33.94+i*.001}">{tag}</node>')
        for i,(a,b) in enumerate([(1,2),(2,3),(2,4),(4,5)],11):
            xml.append(f'<way id="{i}"><nd ref="{a}"/><nd ref="{b}"/><tag k="highway" v="residential"/></way>')
        xml.append('<relation id="20"><member type="way" ref="11" role="from"/>'
                   '<member type="node" ref="2" role="via"/><member type="way" ref="12" role="to"/>'
                   '<tag k="type" v="restriction"/><tag k="restriction" v="only_straight_on"/></relation></osm>')
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'fixture.osm'
            path.write_text(''.join(xml))
            result=build(str(path))
        self.assertEqual(len(result['segments']),3)
        self.assertEqual(result['restrictionRules'],1)
        self.assertEqual(result['forbidden'],[(0,1),(0,4)])


if __name__=='__main__':
    unittest.main()
