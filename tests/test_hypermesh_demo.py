import io
import unittest
from contextlib import redirect_stdout

import hypermesh_demo as hm


class TestHyperMeshDemo(unittest.TestCase):
    def test_empty_and_single_point(self):
        self.assertEqual(hm.convex_hull_monotone_chain([]), [])
        self.assertEqual(hm.convex_hull_monotone_chain([(3, 4)]), [(3, 4)])
        self.assertEqual(hm.polygon_area([]), 0.0)
        self.assertEqual(hm.polygon_perimeter([(3, 4)]), 0.0)

    def test_duplicates_and_two_point_perimeter(self):
        pts = [(0, 0), (0, 0), (3, 4), (3, 4)]
        hull = hm.convex_hull_monotone_chain(pts)
        self.assertEqual(hull, [(0, 0), (3, 4)])
        self.assertAlmostEqual(hm.polygon_perimeter(hull), 5.0)
        self.assertEqual(hm.polygon_area(hull), 0.0)

    def test_collinear_points(self):
        pts = [(0, 0), (1, 1), (2, 2), (3, 3)]
        hull = hm.convex_hull_monotone_chain(pts)
        self.assertEqual(hull, [(0, 0), (3, 3)])
        self.assertEqual(hm.polygon_area(hull), 0.0)

    def test_unit_square(self):
        pts = [(0, 0), (4, 0), (4, 3), (0, 3), (2, 1)]
        hull = hm.convex_hull_monotone_chain(pts)
        self.assertEqual(len(hull), 4)
        self.assertAlmostEqual(hm.polygon_area(hull), 12.0)
        self.assertAlmostEqual(hm.polygon_perimeter(hull), 14.0)

    def test_render_ascii_grid_degenerate_axes(self):
        for pts in [[(5, 1), (5, 2), (5, 3)], [(1, 7), (2, 7)], [(2, 2)], []]:
            hull = hm.convex_hull_monotone_chain(pts)
            buf = io.StringIO()
            with redirect_stdout(buf):
                hm.render_ascii_grid(pts, hull, width=15, height=7)
            self.assertTrue(len(buf.getvalue()) > 0)


if __name__ == "__main__":
    unittest.main()
