# HyperMesh

**Real-time 2D & 3D Computational Geometry and Spatial Decomposition Engine**

**Live Demo:** [https://psrijan1610009-dot.github.io/hypermesh/](https://psrijan1610009-dot.github.io/hypermesh/)

HyperMesh is an interactive browser-based visualizer and benchmark suite covering core computational geometry algorithms used in graphics, robotics, GIS, and competitive programming.

## Features

- **2D Convex Hull (`O(N log N)`)** — Andrew's Monotone Chain with step-by-step playback, orientation turn tests, area, and perimeter telemetry.
- **Delaunay Triangulation & Voronoi Dual** — Incremental Bowyer-Watson triangulation with circumcircle visualization and dual Voronoi extraction.
- **Fortune's Sweep-Line** — Interactive sweep-line scrubber for Voronoi diagram construction.
- **3D Quickhull Polyhedron (`Three.js`)** — Interactive 3D convex hull mesh with face normals and live Euler characteristic verification (`V - E + F = 2`).
- **Minkowski Sum & C-Space Obstacles** — Configuration space dilation (`Obstacle ⊕ (-Robot)`) with live collision detection for motion planning.
- **KD-Tree Spatial Search** — Alternating hyperplane partitioning with branch-and-bound nearest-neighbor pruning metrics.
- **Python CLI Benchmark** — Standalone `hypermesh_demo.py` implementation of Andrew's Monotone Chain with ASCII grid visualization.

## Project Structure

```text
hypermesh/
├── index.html                  # Main interactive UI & viewport layout
├── css/
│   └── style.css               # Glassmorphism & canvas styling
├── js/
│   ├── app.js                  # Application state, controls & telemetry
│   ├── renderer2d.js           # HTML5 Canvas 2D renderer (pan/zoom/drag)
│   ├── renderer3d.js           # Three.js WebGL 3D renderer
│   └── algorithms/
│       ├── geometry.js         # Point2D, cross product, Monotone Chain
│       ├── delaunay.js         # Bowyer-Watson Delaunay & Voronoi dual
│       ├── fortune.js          # Fortune's sweep-line simulator
│       ├── quickhull3d.js      # 3D Quickhull & Euler check
│       ├── minkowski.js        # Minkowski sum & C-Space collision
│       └── kdtree.js           # 2D KD-Tree & nearest neighbor
├── hypermesh_demo.py           # Python benchmark & ASCII visualizer
└── .gitignore                  # Excludes __pycache__ and local scratch files
```

## Quick Start

### Web Visualizer
Open `index.html` using a local static server (required for ES modules), for example:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.

### Python Benchmark

```bash
python hypermesh_demo.py
```

## License

MIT
