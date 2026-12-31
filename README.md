# HyperMesh

An interactive browser visualizer for 2D and 3D computational geometry algorithms.

**Live demo:** https://psrijan1610009-dot.github.io/hypermesh/

I built this to step through geometry algorithms visually instead of just reading pseudocode—convex hull, Delaunay/Voronoi duality, sweep-line construction, Minkowski sums, KD-tree pruning, and 3D Quickhull.

## What's included

- **2D Convex Hull** (`js/algorithms/geometry.js`): Andrew's Monotone Chain with step-by-step playback, area, and perimeter.
- **Delaunay & Voronoi** (`js/algorithms/delaunay.js`): Incremental Bowyer-Watson triangulation and dual Voronoi extraction.
- **Fortune's Sweep-Line** (`js/algorithms/fortune.js`): Interactive sweep-line scrubber for Voronoi diagrams.
- **3D Quickhull** (`js/algorithms/quickhull3d.js`): Interactive 3D hull mesh rendered with Three.js.
- **Minkowski Sum** (`js/algorithms/minkowski.js`): Configuration-space obstacle dilation and collision check.
- **2D KD-Tree** (`js/algorithms/kdtree.js`): Alternating splits with nearest-neighbor pruning counts.
- **Python CLI demo** (`hypermesh_demo.py`): Standalone monotone chain script with an ASCII grid view.

## Running locally

Open `index.html` using any local static server (since the JS files use ES modules):

```bash
python -m http.server 8000
# Open http://localhost:8000
```

Run the Python demo and unit tests:

```bash
python hypermesh_demo.py
python -m unittest discover -s tests -v
```

## Known limitations

- Uses standard floating-point math rather than exact geometric predicates, so extreme degenerate/coplanar inputs in 3D Quickhull can still fail.
- Automated tests currently cover `hypermesh_demo.py` only (no JS test runner set up yet).

## License

MIT
