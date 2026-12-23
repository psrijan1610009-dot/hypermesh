/**
 * HyperMesh - Delaunay Triangulation & Voronoi Dual Engine
 * Bowyer-Watson incremental insertion algorithm O(N^2) / O(N log N)
 * with robust circumcircle calculation and dual Voronoi cell extraction.
 */

import { Point2D } from './geometry.js';

export class Triangle {
  constructor(a, b, c) {
    this.a = a;
    this.b = b;
    this.c = c;
    this._computeCircumcircle();
  }

  _computeCircumcircle() {
    const ax = this.a.x, ay = this.a.y;
    const bx = this.b.x, by = this.b.y;
    const cx = this.c.x, cy = this.c.y;

    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-11) {
      // Degenerate collinear points
      this.circumcenter = new Point2D((ax + bx + cx) / 3, (ay + by + cy) / 3);
      this.radiusSq = Infinity;
      return;
    }

    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;

    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;

    this.circumcenter = new Point2D(ux, uy);
    this.radiusSq = (ax - ux) ** 2 + (ay - uy) ** 2;
  }

  inCircumcircle(point) {
    const dx = point.x - this.circumcenter.x;
    const dy = point.y - this.circumcenter.y;
    return (dx * dx + dy * dy) <= this.radiusSq + 1e-9;
  }

  hasVertex(p) {
    return this.a.equals(p) || this.b.equals(p) || this.c.equals(p);
  }

  getEdges() {
    return [
      [this.a, this.b],
      [this.b, this.c],
      [this.c, this.a]
    ];
  }
}

/**
 * Computes Delaunay Triangulation of points using Bowyer-Watson.
 * Returns array of Triangle objects.
 */
export function computeDelaunayTriangulation(points, bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 1000 }) {
  if (points.length < 3) return [];

  // Construct super-triangle containing entire bounding box
  const deltaX = (bounds.maxX - bounds.minX) * 2;
  const deltaY = (bounds.maxY - bounds.minY) * 2;

  const st1 = new Point2D(bounds.minX - deltaX, bounds.minY - deltaY);
  const st2 = new Point2D(bounds.minX + deltaX * 2, bounds.minY - deltaY);
  const st3 = new Point2D(bounds.minX + deltaX / 2, bounds.maxY + deltaY * 2);

  const superTriangle = new Triangle(st1, st2, st3);
  let triangles = [superTriangle];

  // Insert points one by one
  for (const point of points) {
    const badTriangles = [];

    // Find all triangles whose circumcircle contains the point
    for (const tri of triangles) {
      if (tri.inCircumcircle(point)) {
        badTriangles.push(tri);
      }
    }

    // Find boundary of polygonal hole
    const polygonEdges = [];
    for (const tri of badTriangles) {
      for (const [p1, p2] of tri.getEdges()) {
        // If edge is NOT shared by any other bad triangle, it is part of boundary
        let isShared = false;
        for (const other of badTriangles) {
          if (other === tri) continue;
          for (const [op1, op2] of other.getEdges()) {
            if ((p1.equals(op1) && p2.equals(op2)) || (p1.equals(op2) && p2.equals(op1))) {
              isShared = true;
              break;
            }
          }
          if (isShared) break;
        }
        if (!isShared) {
          polygonEdges.push([p1, p2]);
        }
      }
    }

    // Remove bad triangles
    triangles = triangles.filter(t => !badTriangles.includes(t));

    // Re-triangulate hole with new point
    for (const [p1, p2] of polygonEdges) {
      triangles.push(new Triangle(p1, p2, point));
    }
  }

  // Remove triangles connected to super-triangle vertices
  const finalTriangles = triangles.filter(t => (
    !t.hasVertex(st1) && !t.hasVertex(st2) && !t.hasVertex(st3)
  ));

  return finalTriangles;
}

/**
 * Derives Voronoi Diagram from Delaunay Triangulation
 * Returns { vertices: Point2D[], edges: [Point2D, Point2D][], cells: Map<Point2D, Point2D[]> }
 */
export function computeVoronoiDual(points, triangles, bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 1000 }) {
  const voronoiEdges = [];
  const cellMap = new Map();

  for (const p of points) {
    cellMap.set(p, []);
  }

  // Find triangle adjacencies
  for (let i = 0; i < triangles.length; i++) {
    const t1 = triangles[i];
    for (let j = i + 1; j < triangles.length; j++) {
      const t2 = triangles[j];

      // Check if t1 and t2 share an edge (2 vertices)
      const shared = [];
      for (const v1 of [t1.a, t1.b, t1.c]) {
        for (const v2 of [t2.a, t2.b, t2.c]) {
          if (v1.equals(v2)) shared.push(v1);
        }
      }

      if (shared.length === 2) {
        // Circumcenters form a Voronoi edge
        const c1 = t1.circumcenter;
        const c2 = t2.circumcenter;
        voronoiEdges.push([c1, c2]);

        // Add to Voronoi cells of the two shared points
        for (const sp of shared) {
          if (cellMap.has(sp)) {
            cellMap.get(sp).push(c1, c2);
          }
        }
      }
    }
  }

  // Sort cell vertices angularly to form closed convex Voronoi polygons
  const voronoiCells = [];
  for (const [site, vList] of cellMap.entries()) {
    if (vList.length < 3) continue;
    // Deduplicate vertices
    const unique = [];
    for (const v of vList) {
      if (!unique.some(u => u.equals(v, 1e-5))) {
        unique.push(v);
      }
    }
    // Sort around site
    unique.sort((a, b) => Math.atan2(a.y - site.y, a.x - site.x) - Math.atan2(b.y - site.y, a.x - site.x));
    voronoiCells.push({ site, polygon: unique });
  }

  return { edges: voronoiEdges, cells: voronoiCells };
}
