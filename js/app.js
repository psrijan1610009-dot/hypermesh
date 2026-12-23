/**
 * HyperMesh - Main Application Orchestrator
 * Coordinates algorithmic modules, 2D Canvas & 3D Three.js viewports,
 * real-time telemetry, step-by-step playback, and user interactions.
 */

import { Point2D, computeConvexHull2D, generateConvexHullSteps, computePolygonArea, computePolygonPerimeter } from './algorithms/geometry.js';
import { computeDelaunayTriangulation, computeVoronoiDual } from './algorithms/delaunay.js';
import { FortuneSweepSimulator } from './algorithms/fortune.js';
import { Point3D, computeQuickhull3D } from './algorithms/quickhull3d.js';
import { computeMinkowskiSum, computeCSpaceObstacle, isPointInConvexPolygon } from './algorithms/minkowski.js';
import { KDTree2D } from './algorithms/kdtree.js';
import { Renderer2D } from './renderer2d.js';
import { Renderer3D } from './renderer3d.js';

class HyperMeshApp {
  constructor() {
    this.currentMode = 'convex_hull_2d'; // 'convex_hull_2d', 'delaunay_voronoi', 'fortune_sweep', 'quickhull_3d', 'minkowski_sum', 'kdtree_spatial'
    this.points2D = [];
    this.points3D = [];

    // Interactive states
    this.draggedPoint = null;
    this.mouseWorld = { x: 0, y: 0 };
    this.stepIterator = null;
    this.currentStepState = null;
    this.isPlaying = false;
    this.playTimer = null;
    this.playSpeed = 150; // ms

    // Fortune sweep state
    this.sweepSimulator = null;
    this.sweepY = 200;
    this.sweepPlaying = false;

    // Minkowski state
    this.robotPos = new Point2D(350, 200);
    this.robotBase = [
      new Point2D(-18, -12),
      new Point2D(18, -12),
      new Point2D(18, 12),
      new Point2D(-18, 12)
    ];
    this.obstaclePolygon = [
      new Point2D(250, 250),
      new Point2D(380, 200),
      new Point2D(420, 320),
      new Point2D(320, 390),
      new Point2D(220, 340)
    ];

    this.init();
  }

  init() {
    const canvas2d = document.getElementById('viewport2d');
    const container3d = document.getElementById('viewport3d');

    this.renderer2d = new Renderer2D(canvas2d);
    this.renderer3d = new Renderer3D(container3d);

    this.setupEventListeners();
    this.loadPreset('random_25');
    this.switchMode('convex_hull_2d');
  }

  setupEventListeners() {
    // Mode Switcher Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const mode = btn.dataset.mode;
        this.switchMode(mode);
      });
    });

    // Preset Buttons
    document.getElementById('btnPresetRandom25').addEventListener('click', () => this.loadPreset('random_25'));
    document.getElementById('btnPresetRandom100').addEventListener('click', () => this.loadPreset('random_100'));
    document.getElementById('btnPresetCircle').addEventListener('click', () => this.loadPreset('circle'));
    document.getElementById('btnPresetClusters').addEventListener('click', () => this.loadPreset('clusters'));
    document.getElementById('btnClear').addEventListener('click', () => this.clearPoints());

    // Playback Controls
    const btnPlay = document.getElementById('btnPlay');
    const btnStep = document.getElementById('btnStep');
    const btnReset = document.getElementById('btnReset');
    const speedSlider = document.getElementById('speedSlider');

    if (btnPlay) btnPlay.addEventListener('click', () => this.togglePlay());
    if (btnStep) btnStep.addEventListener('click', () => this.stepForward());
    if (btnReset) btnReset.addEventListener('click', () => this.resetPlayback());
    if (speedSlider) speedSlider.addEventListener('input', (e) => {
      this.playSpeed = 400 - parseInt(e.target.value);
    });

    // Fortune Sweep Scrubber
    const sweepScrubber = document.getElementById('sweepScrubber');
    if (sweepScrubber) {
      sweepScrubber.addEventListener('input', (e) => {
        this.sweepY = parseFloat(e.target.value);
        this.render();
      });
    }

    // 2D Canvas Mouse Interactions
    const canvas = this.renderer2d.canvas;
    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mousemove', (e) => this.onMouseMove(e));
    window.addEventListener('mouseup', () => this.onMouseUp());

    // Pan / Zoom
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      this.renderer2d.zoom *= zoomFactor;
      this.renderer2d.zoom = Math.max(0.3, Math.min(4.0, this.renderer2d.zoom));
      this.render();
    });
  }

  switchMode(mode) {
    this.currentMode = mode;
    this.resetPlayback();

    // Update Tab UI
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    const is3D = mode === 'quickhull_3d';
    document.getElementById('viewport2d').classList.toggle('hidden', is3D);
    document.getElementById('viewport3d').classList.toggle('hidden', !is3D);

    if (is3D) {
      this.renderer3d.onResize();
      requestAnimationFrame(() => this.renderer3d.onResize());
    } else {
      this.renderer2d.resize();
    }

    // Show/hide relevant control bars
    const playbackControls = document.getElementById('playbackControls');
    const sweepControls = document.getElementById('sweepControls');
    const collisionAlert = document.getElementById('collisionAlert');

    if (playbackControls) playbackControls.classList.toggle('hidden', mode !== 'convex_hull_2d');
    if (sweepControls) sweepControls.classList.toggle('hidden', mode !== 'fortune_sweep');
    if (collisionAlert) collisionAlert.classList.toggle('hidden', mode !== 'minkowski_sum');

    // Update Big-O & Algorithm description HUD
    this.updateAlgorithmHUD();
    this.render();
  }

  updateAlgorithmHUD() {
    const titleEl = document.getElementById('algoTitle');
    const complexityEl = document.getElementById('algoComplexity');
    const descEl = document.getElementById('algoDesc');

    const info = {
      convex_hull_2d: {
        title: "Andrew's Monotone Chain 2D Hull",
        complexity: "O(N log N)",
        desc: "Constructs upper and lower convex hulls via cross-product orientation tests. Stack pops occur when right turns are detected."
      },
      delaunay_voronoi: {
        title: "Bowyer-Watson Delaunay & Voronoi Dual",
        complexity: "O(N log N)",
        desc: "Incremental cavity retriangulation satisfying the Empty Circumcircle property. Voronoi cells are derived by connecting triangle circumcenters."
      },
      fortune_sweep: {
        title: "Fortune's Sweep-Line & Beach-Line",
        complexity: "O(N log N)",
        desc: "Sweeping plane generates parabolic beach-line wavefronts. Parabola intersections trace out exact Voronoi edges."
      },
      quickhull_3d: {
        title: "3D Polyhedral Quickhull",
        complexity: "O(N log N) avg / O(N²) worst",
        desc: "Recursive 3D convex hull expansion via facet horizon ridge discovery and outward normal vector extrusions. Euler V - E + F = 2 verified."
      },
      minkowski_sum: {
        title: "Minkowski Sum & C-Space Obstacle",
        complexity: "O(N · M)",
        desc: "Dilates obstacles by inverted robot geometry (P ⊕ (-Q)). Allows treating the physical robot as a single zero-radius collision point."
      },
      kdtree_spatial: {
        title: "2D/3D KD-Tree Spatial Partitioning",
        complexity: "Build: O(N log N) | Query: O(log N)",
        desc: "Hierarchical space partitioning alternating on X and Y medians. Visualizes branch-and-bound pruning during Nearest Neighbor lookups."
      }
    };

    const current = info[this.currentMode] || info.convex_hull_2d;
    if (titleEl) titleEl.innerText = current.title;
    if (complexityEl) complexityEl.innerText = current.complexity;
    if (descEl) descEl.innerText = current.desc;
  }

  loadPreset(name) {
    this.points2D = [];
    this.points3D = [];

    const cx = 360, cy = 260;

    if (name === 'random_25') {
      for (let i = 0; i < 25; i++) {
        const x = cx + (Math.random() - 0.5) * 450;
        const y = cy + (Math.random() - 0.5) * 350;
        const z = (Math.random() - 0.5) * 80;
        this.points2D.push(new Point2D(x, y));
        this.points3D.push(new Point3D((x - cx) * 0.3, (y - cy) * 0.3, z));
      }
    } else if (name === 'random_100') {
      for (let i = 0; i < 100; i++) {
        const x = cx + (Math.random() - 0.5) * 550;
        const y = cy + (Math.random() - 0.5) * 400;
        const z = (Math.random() - 0.5) * 90;
        this.points2D.push(new Point2D(x, y));
        this.points3D.push(new Point3D((x - cx) * 0.3, (y - cy) * 0.3, z));
      }
    } else if (name === 'circle') {
      const n = 36;
      for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2;
        const r = 160 + (Math.random() - 0.5) * 20;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const z = Math.sin(angle * 2) * 40;
        this.points2D.push(new Point2D(x, y));
        this.points3D.push(new Point3D(Math.cos(angle) * 45, Math.sin(angle) * 45, z));
      }
    } else if (name === 'clusters') {
      // Two dense clusters
      const centers = [{ x: cx - 140, y: cy - 70 }, { x: cx + 140, y: cy + 70 }];
      centers.forEach(c => {
        for (let i = 0; i < 20; i++) {
          const r = Math.random() * 70;
          const th = Math.random() * Math.PI * 2;
          const x = c.x + Math.cos(th) * r;
          const y = c.y + Math.sin(th) * r;
          this.points2D.push(new Point2D(x, y));
          this.points3D.push(new Point3D((x - cx) * 0.3, (y - cy) * 0.3, (Math.random() - 0.5) * 50));
        }
      });
    }

    this.resetPlayback();
    this.render();
  }

  clearPoints() {
    this.points2D = [];
    this.points3D = [];
    this.resetPlayback();
    this.render();
  }

  onMouseDown(e) {
    const rect = this.renderer2d.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = this.renderer2d.toWorld(sx, sy);

    // If Minkowski mode, check if clicked near robot
    if (this.currentMode === 'minkowski_sum') {
      if (this.robotPos.distanceTo(world) < 30) {
        this.draggedPoint = this.robotPos;
        return;
      }
    }

    // Check if clicked an existing point to drag
    for (const p of this.points2D) {
      if (p.distanceTo(world) < 12 / this.renderer2d.zoom) {
        this.draggedPoint = p;
        return;
      }
    }

    // Clicked empty space: add new point
    if (this.currentMode !== 'minkowski_sum') {
      const newP = new Point2D(world.x, world.y);
      this.points2D.push(newP);
      this.points3D.push(new Point3D((world.x - 360) * 0.3, (world.y - 260) * 0.3, (Math.random() - 0.5) * 50));
      this.resetPlayback();
      this.render();
    }
  }

  onMouseMove(e) {
    const rect = this.renderer2d.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.mouseWorld = this.renderer2d.toWorld(sx, sy);

    if (this.draggedPoint) {
      this.draggedPoint.x = this.mouseWorld.x;
      this.draggedPoint.y = this.mouseWorld.y;
      this.render();
      return;
    }

    // In KD-tree or interactive modes, re-render on hover
    if (this.currentMode === 'kdtree_spatial' || this.currentMode === 'minkowski_sum') {
      this.render();
    }
  }

  onMouseUp() {
    this.draggedPoint = null;
  }

  // Playback generator control
  resetPlayback() {
    this.isPlaying = false;
    if (this.playTimer) clearInterval(this.playTimer);
    this.stepIterator = generateConvexHullSteps(this.points2D);
    this.currentStepState = null;
    const btnPlay = document.getElementById('btnPlay');
    if (btnPlay) btnPlay.innerText = "▶ Play";
    this.render();
  }

  togglePlay() {
    this.isPlaying = !this.isPlaying;
    const btnPlay = document.getElementById('btnPlay');
    if (this.isPlaying) {
      if (btnPlay) btnPlay.innerText = "⏸ Pause";
      this.playTimer = setInterval(() => {
        this.stepForward();
      }, this.playSpeed);
    } else {
      if (btnPlay) btnPlay.innerText = "▶ Play";
      if (this.playTimer) clearInterval(this.playTimer);
    }
  }

  stepForward() {
    if (!this.stepIterator) {
      this.stepIterator = generateConvexHullSteps(this.points2D);
    }

    const next = this.stepIterator.next();
    if (next.done) {
      this.isPlaying = false;
      if (this.playTimer) clearInterval(this.playTimer);
      const btnPlay = document.getElementById('btnPlay');
      if (btnPlay) btnPlay.innerText = "▶ Play";
      return;
    }

    this.currentStepState = next.value;
    this.render();
  }

  render() {
    if (this.currentMode === 'quickhull_3d') {
      this.render3D();
    } else {
      this.render2D();
    }
  }

  render2D() {
    const r = this.renderer2d;
    r.clear();

    const t0 = performance.now();

    if (this.currentMode === 'convex_hull_2d') {
      this.renderConvexHull2D(r);
    } else if (this.currentMode === 'delaunay_voronoi') {
      this.renderDelaunayVoronoi(r);
    } else if (this.currentMode === 'fortune_sweep') {
      this.renderFortuneSweep(r);
    } else if (this.currentMode === 'minkowski_sum') {
      this.renderMinkowskiSum(r);
    } else if (this.currentMode === 'kdtree_spatial') {
      this.renderKDTree(r);
    }

    const elapsedUs = (performance.now() - t0) * 1000;
    const timerEl = document.getElementById('telemetryTimer');
    if (timerEl) timerEl.innerText = `${elapsedUs.toFixed(1)} µs`;
  }

  renderConvexHull2D(r) {
    // If running in step-by-step playback mode
    if (this.currentStepState) {
      const state = this.currentStepState;
      // Draw all points
      for (const p of this.points2D) {
        r.drawPoint(p, { color: '#64748b', radius: 4 });
      }

      // Draw active hull stack
      if (state.hull && state.hull.length >= 2) {
        for (let i = 0; i < state.hull.length - 1; i++) {
          r.drawSegment(state.hull[i], state.hull[i + 1], { color: '#38bdf8', width: 2.5, glow: true });
        }
      }

      // Draw current test line
      if (state.currentPoint) {
        r.drawPoint(state.currentPoint, { color: '#eab308', radius: 6, glow: true, label: "Current Candidate" });
        if (state.p1) {
          const lineColor = state.isLeftTurn ? '#10b981' : '#ef4444';
          r.drawSegment(state.p1, state.currentPoint, { color: lineColor, width: 2, dashed: true });
        }
      }

      this.updateStats({ points: this.points2D.length, hullVertices: state.hull ? state.hull.length : 0 });
      return;
    }

    // Static compute
    const hull = computeConvexHull2D(this.points2D);
    const area = computePolygonArea(hull);
    const perimeter = computePolygonPerimeter(hull);

    // Draw Interior points
    const hullSet = new Set(hull);
    for (const p of this.points2D) {
      if (!hullSet.has(p)) {
        r.drawPoint(p, { color: '#475569', radius: 3.5 });
      }
    }

    // Draw Hull Polygon
    if (hull.length >= 3) {
      r.drawPolygon(hull, {
        strokeColor: '#38bdf8',
        fillColor: 'rgba(56, 189, 248, 0.12)',
        width: 2.5,
        glow: true
      });
    }

    // Draw Hull Vertices
    hull.forEach((p, idx) => {
      r.drawPoint(p, { color: '#00f2fe', radius: 5, glow: true, label: `H${idx + 1}` });
    });

    this.updateStats({
      points: this.points2D.length,
      hullVertices: hull.length,
      area: area.toFixed(1),
      perimeter: perimeter.toFixed(1)
    });
  }

  renderDelaunayVoronoi(r) {
    const bounds = { minX: -200, minY: -200, maxX: 1200, maxY: 1000 };
    const triangles = computeDelaunayTriangulation(this.points2D, bounds);
    const voronoi = computeVoronoiDual(this.points2D, triangles, bounds);

    // 1. Draw Voronoi Cells (Dual polygons)
    const cellColors = [
      'rgba(56, 189, 248, 0.08)',
      'rgba(168, 85, 247, 0.08)',
      'rgba(234, 179, 8, 0.08)',
      'rgba(16, 185, 129, 0.08)'
    ];

    voronoi.cells.forEach((cell, idx) => {
      if (cell.polygon.length >= 3) {
        r.drawPolygon(cell.polygon, {
          strokeColor: 'rgba(168, 85, 247, 0.35)',
          fillColor: cellColors[idx % cellColors.length],
          width: 1.5,
          glow: false
        });
      }
    });

    // 2. Draw Delaunay Triangles
    for (const tri of triangles) {
      r.drawPolygon([tri.a, tri.b, tri.c], {
        strokeColor: 'rgba(56, 189, 248, 0.4)',
        fillColor: 'transparent',
        width: 1.2
      });
    }

    // 3. Highlight circumcircle on closest triangle to mouse
    let closestTri = null;
    let minDist = Infinity;
    for (const tri of triangles) {
      const d = Math.hypot(tri.circumcenter.x - this.mouseWorld.x, tri.circumcenter.y - this.mouseWorld.y);
      if (d < minDist && d < 120) {
        minDist = d;
        closestTri = tri;
      }
    }

    if (closestTri && isFinite(closestTri.radiusSq)) {
      r.drawCircle(closestTri.circumcenter, Math.sqrt(closestTri.radiusSq), {
        strokeColor: '#eab308',
        fillColor: 'rgba(234, 179, 8, 0.06)',
        dashed: true
      });
      r.drawPoint(closestTri.circumcenter, { color: '#eab308', radius: 4, label: "Circumcenter" });
    }

    // Draw Input Points
    for (const p of this.points2D) {
      r.drawPoint(p, { color: '#38bdf8', radius: 4, glow: true });
    }

    this.updateStats({
      points: this.points2D.length,
      triangles: triangles.length,
      voronoiCells: voronoi.cells.length
    });
  }

  renderFortuneSweep(r) {
    if (!this.sweepSimulator) {
      this.sweepSimulator = new FortuneSweepSimulator(this.points2D);
    }
    this.sweepSimulator.points = [...this.points2D].sort((a, b) => a.y - b.y);
    this.sweepSimulator.setSweepY(this.sweepY);

    // 1. Draw Sweep Line (Horizontal cyan laser)
    const sweepP1 = new Point2D(-500, this.sweepY);
    const sweepP2 = new Point2D(1500, this.sweepY);
    r.drawSegment(sweepP1, sweepP2, { color: '#00f2fe', width: 2, glow: true });

    // 2. Draw Parabolic Beach-Line Arcs
    const beachline = this.sweepSimulator.sampleBeachLine(250);
    if (beachline.length >= 2) {
      const ctx = r.ctx;
      ctx.save();
      ctx.strokeStyle = '#eab308';
      ctx.shadowColor = '#eab308';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const sp0 = r.toScreen(beachline[0].x, beachline[0].y);
      ctx.moveTo(sp0.x, sp0.y);
      for (let i = 1; i < beachline.length; i++) {
        const sp = r.toScreen(beachline[i].x, beachline[i].y);
        ctx.lineTo(sp.x, sp.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Draw Active Circle Events
    const circleEvents = this.sweepSimulator.findPotentialCircleEvents();
    for (const ce of circleEvents) {
      r.drawCircle(ce.center, ce.radius, {
        strokeColor: 'rgba(239, 68, 68, 0.6)',
        fillColor: 'rgba(239, 68, 68, 0.05)',
        dashed: true
      });
      r.drawPoint(ce.center, { color: '#ef4444', radius: 4, label: "Circle Event" });
    }

    // 4. Draw Input Points
    for (const p of this.points2D) {
      const isPassed = p.y <= this.sweepY;
      r.drawPoint(p, {
        color: isPassed ? '#10b981' : '#64748b',
        radius: isPassed ? 5 : 3.5,
        glow: isPassed
      });
    }

    this.updateStats({
      points: this.points2D.length,
      sweepY: Math.round(this.sweepY),
      activeCircles: circleEvents.length
    });
  }

  renderMinkowskiSum(r) {
    // 1. Draw Physical Obstacle
    r.drawPolygon(this.obstaclePolygon, {
      strokeColor: '#ef4444',
      fillColor: 'rgba(239, 68, 68, 0.18)',
      width: 2.5,
      glow: true
    });

    // 2. Compute C-Space Dilated Obstacle (Obstacle ⊕ -Robot)
    const cSpacePolygon = computeCSpaceObstacle(this.obstaclePolygon, this.robotBase);
    r.drawPolygon(cSpacePolygon, {
      strokeColor: 'rgba(234, 179, 8, 0.8)',
      fillColor: 'rgba(234, 179, 8, 0.08)',
      width: 2,
      dashed: true
    });

    // 3. Draw Robot at current position
    const currentRobotPolygon = this.robotBase.map(p => new Point2D(p.x + this.robotPos.x, p.y + this.robotPos.y));
    const isColliding = isPointInConvexPolygon(this.robotPos, cSpacePolygon);

    const robotColor = isColliding ? '#ef4444' : '#10b981';
    r.drawPolygon(currentRobotPolygon, {
      strokeColor: robotColor,
      fillColor: isColliding ? 'rgba(239, 68, 68, 0.4)' : 'rgba(16, 185, 129, 0.3)',
      width: 2,
      glow: true
    });

    // Center Reference Point
    r.drawPoint(this.robotPos, { color: '#ffffff', radius: 4, label: isColliding ? "CRITICAL: COLLISION!" : "Robot Pose" });

    // Update collision warning indicator banner
    const alertEl = document.getElementById('collisionAlert');
    if (alertEl) {
      alertEl.innerText = isColliding ? "⚠️ COLLISION DETECTED (Robot Center Inside C-Space)" : "✅ SAFE NAVIGATION (Clear of Obstacle)";
      alertEl.className = isColliding
        ? "text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse"
        : "text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40";
    }

    this.updateStats({
      robotX: Math.round(this.robotPos.x),
      robotY: Math.round(this.robotPos.y),
      cSpaceVertices: cSpacePolygon.length,
      status: isColliding ? "COLLISION" : "SAFE"
    });
  }

  renderKDTree(r) {
    if (this.points2D.length === 0) return;
    const bounds = { minX: 40, minY: 40, maxX: 700, maxY: 500 };
    const tree = new KDTree2D(this.points2D, bounds);

    // 1. Draw Alternating Splitting Hyperplanes
    const splitLines = tree.getSplittingLines();
    for (const line of splitLines) {
      const color = line.axis === 0 ? 'rgba(56, 189, 248, 0.5)' : 'rgba(168, 85, 247, 0.5)';
      r.drawSegment(line.p1, line.p2, { color, width: 1.2, dashed: true });
    }

    // 2. Perform Live Nearest Neighbor Query at Mouse
    const nnResult = tree.findNearestNeighbor(this.mouseWorld);

    // Draw all points
    for (const p of this.points2D) {
      r.drawPoint(p, { color: '#475569', radius: 4 });
    }

    if (nnResult.nearest) {
      // Highlight Query Radius Circle
      r.drawCircle(this.mouseWorld, nnResult.distance, {
        strokeColor: '#eab308',
        fillColor: 'rgba(234, 179, 8, 0.04)',
        dashed: true
      });

      // Highlight Nearest Point
      r.drawPoint(nnResult.nearest, { color: '#10b981', radius: 7, glow: true, label: "Nearest Neighbor" });
      r.drawSegment(this.mouseWorld, nnResult.nearest, { color: '#10b981', width: 2, glow: true });
    }

    // Draw Mouse Target Point
    r.drawPoint(this.mouseWorld, { color: '#eab308', radius: 4, label: "Query Target" });

    this.updateStats({
      points: this.points2D.length,
      visitedNodes: nnResult.visitedCount,
      prunedBranches: nnResult.prunedCount,
      minDistance: nnResult.distance.toFixed(1)
    });
  }

  render3D() {
    const t0 = performance.now();
    const result = computeQuickhull3D(this.points3D);
    this.renderer3d.updateHull(result, this.points3D);
    const elapsedUs = (performance.now() - t0) * 1000;

    const timerEl = document.getElementById('telemetryTimer');
    if (timerEl) timerEl.innerText = `${elapsedUs.toFixed(1)} µs`;

    this.updateStats({
      points3D: this.points3D.length,
      hullVertices: result.vertices.length,
      faces: result.faces.length,
      edges: result.edgesCount,
      euler: result.euler
    });
  }

  updateStats(stats) {
    const container = document.getElementById('statBadges');
    if (!container) return;
    container.innerHTML = "";

    for (const [k, v] of Object.entries(stats)) {
      const badge = document.createElement('div');
      badge.className = "px-3 py-1.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs font-mono flex items-center gap-2";
      badge.innerHTML = `<span class="text-slate-400 capitalize">${k}:</span> <span class="text-cyan-400 font-bold">${v}</span>`;
      container.appendChild(badge);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.app = new HyperMeshApp();
});
