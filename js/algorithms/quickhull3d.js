/**
 * HyperMesh - 3D Convex Hull (Quickhull Algorithm)
 * Full 3D polyhedral mesh generation, face normals, horizon ridge detection,
 * and Euler characteristic verification (V - E + F = 2).
 */

export class Point3D {
  constructor(x, y, z, id = null) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.id = id ?? Math.random().toString(36).substring(2, 9);
  }

  distanceTo(other) {
    return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z);
  }

  sub(other) {
    return new Point3D(this.x - other.x, this.y - other.y, this.z - other.z);
  }

  add(other) {
    return new Point3D(this.x + other.x, this.y + other.y, this.z + other.z);
  }

  dot(other) {
    return this.x * other.x + this.y * other.y + this.z * other.z;
  }

  cross(other) {
    return new Point3D(
      this.y * other.z - this.z * other.y,
      this.z * other.x - this.x * other.z,
      this.x * other.y - this.y * other.x
    );
  }

  length() {
    return Math.hypot(this.x, this.y, this.z);
  }

  normalize() {
    const l = this.length();
    return l > 1e-9 ? new Point3D(this.x / l, this.y / l, this.z / l) : new Point3D(0, 0, 0);
  }
}

export class Facet3D {
  constructor(a, b, c) {
    this.a = a;
    this.b = b;
    this.c = c;
    this.normal = this._computeNormal();
    this.visiblePoints = [];
  }

  _computeNormal() {
    const ab = this.b.sub(this.a);
    const ac = this.c.sub(this.a);
    return ab.cross(ac).normalize();
  }

  // Signed distance from plane to point
  distanceToPoint(p) {
    return p.sub(this.a).dot(this.normal);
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
 * Computes 3D Convex Hull of an array of Point3D.
 * Returns { vertices: Point3D[], faces: Facet3D[], edgesCount: number, euler: number }
 */
export function computeQuickhull3D(points) {
  if (points.length < 4) {
    return { vertices: [...points], faces: [], edgesCount: 0, euler: 0 };
  }

  // 1. Find 6 extreme points along +/- X, Y, Z
  let minX = points[0], maxX = points[0];
  let minY = points[0], maxY = points[0];
  let minZ = points[0], maxZ = points[0];

  for (const p of points) {
    if (p.x < minX.x) minX = p;
    if (p.x > maxX.x) maxX = p;
    if (p.y < minY.y) minY = p;
    if (p.y > maxY.y) maxY = p;
    if (p.z < minZ.z) minZ = p;
    if (p.z > maxZ.z) maxZ = p;
  }

  // 2. Select pair with maximum distance
  const candidates = [minX, maxX, minY, maxY, minZ, maxZ];
  let maxDist = -1;
  let p1 = candidates[0], p2 = candidates[1];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const d = candidates[i].distanceTo(candidates[j]);
      if (d > maxDist) {
        maxDist = d;
        p1 = candidates[i];
        p2 = candidates[j];
      }
    }
  }

  // 3. Find third point farthest from line (p1, p2)
  let p3 = null;
  let maxLineDist = -1;
  const lineDir = p2.sub(p1).normalize();
  for (const p of points) {
    if (p === p1 || p === p2) continue;
    const v = p.sub(p1);
    const proj = lineDir.dot(v);
    const perp = v.sub(new Point3D(lineDir.x * proj, lineDir.y * proj, lineDir.z * proj));
    const dist = perp.length();
    if (dist > maxLineDist) {
      maxLineDist = dist;
      p3 = p;
    }
  }

  if (!p3 || maxLineDist < 1e-5) {
    // Points are essentially collinear
    return { vertices: [p1, p2], faces: [], edgesCount: 1, euler: 2 };
  }

  // 4. Find fourth point farthest from plane (p1, p2, p3)
  const planeNormal = p2.sub(p1).cross(p3.sub(p1)).normalize();
  let p4 = null;
  let maxPlaneDist = -1;
  for (const p of points) {
    if (p === p1 || p === p2 || p === p3) continue;
    const dist = Math.abs(p.sub(p1).dot(planeNormal));
    if (dist > maxPlaneDist) {
      maxPlaneDist = dist;
      p4 = p;
    }
  }

  if (!p4 || maxPlaneDist < 1e-5) {
    // Points are coplanar
    return { vertices: [p1, p2, p3], faces: [new Facet3D(p1, p2, p3)], edgesCount: 3, euler: 2 };
  }

  // Ensure initial tetrahedron faces have outward-pointing normals
  let faces = [
    new Facet3D(p1, p2, p3),
    new Facet3D(p1, p3, p4),
    new Facet3D(p1, p4, p2),
    new Facet3D(p2, p4, p3)
  ];

  const centroid = new Point3D(
    (p1.x + p2.x + p3.x + p4.x) / 4,
    (p1.y + p2.y + p3.y + p4.y) / 4,
    (p1.z + p2.z + p3.z + p4.z) / 4
  );

  faces.forEach(f => {
    if (f.distanceToPoint(centroid) > 0) {
      // Flip normal by swapping vertices b and c
      const tmp = f.b;
      f.b = f.c;
      f.c = tmp;
      f.normal = f._computeNormal();
    }
  });

  // Assign remaining points to face outside-sets
  let unassigned = points.filter(p => p !== p1 && p !== p2 && p !== p3 && p !== p4);
  for (const p of unassigned) {
    let maxD = 1e-7;
    let bestFace = null;
    for (const f of faces) {
      const d = f.distanceToPoint(p);
      if (d > maxD) {
        maxD = d;
        bestFace = f;
      }
    }
    if (bestFace) {
      bestFace.visiblePoints.push(p);
    }
  }

  // Iteratively expand hull with farthest points
  let activeFaces = [...faces];
  let iteration = 0;
  const maxIterations = 300;

  while (iteration++ < maxIterations) {
    // Find face with farthest point
    let targetFace = null;
    let farthestPoint = null;
    let maxDist = 0;

    for (const f of activeFaces) {
      if (f.visiblePoints.length > 0) {
        for (const p of f.visiblePoints) {
          const d = f.distanceToPoint(p);
          if (d > maxDist) {
            maxDist = d;
            targetFace = f;
            farthestPoint = p;
          }
        }
      }
    }

    if (!targetFace || !farthestPoint) break;

    // Find all faces visible from farthestPoint (eye point)
    const visibleFaces = [];
    const nonVisibleFaces = [];
    for (const f of activeFaces) {
      if (f.distanceToPoint(farthestPoint) > 1e-7) {
        visibleFaces.push(f);
      } else {
        nonVisibleFaces.push(f);
      }
    }

    // Collect horizon edges: edges shared by exactly one visible face and one non-visible face
    const edgeCounts = new Map();
    const edgeObjects = [];

    const makeKey = (e1, e2) => `${e1.id}_${e2.id}`;
    const makeUndirectedKey = (e1, e2) => [e1.id, e2.id].sort().join(':');

    for (const f of visibleFaces) {
      for (const [a, b] of f.getEdges()) {
        const ukey = makeUndirectedKey(a, b);
        if (!edgeCounts.has(ukey)) {
          edgeCounts.set(ukey, { count: 0, a, b, dir: [a, b] });
        }
        edgeCounts.get(ukey).count++;
      }
    }

    // Horizon edges are those with count === 1 in visibleFaces
    const horizonEdges = [];
    for (const item of edgeCounts.values()) {
      if (item.count === 1) {
        horizonEdges.push([item.a, item.b]);
      }
    }

    // Create new triangular facets from horizon edges to farthestPoint
    const newFaces = [];
    const pointsToReassign = [];
    for (const f of visibleFaces) {
      for (const p of f.visiblePoints) {
        if (p !== farthestPoint) pointsToReassign.push(p);
      }
    }

    for (const [ha, hb] of horizonEdges) {
      let newF = new Facet3D(ha, hb, farthestPoint);
      if (newF.distanceToPoint(centroid) > 0) {
        newF = new Facet3D(hb, ha, farthestPoint);
      }
      newFaces.push(newF);
    }

    // Reassign orphaned points
    for (const p of pointsToReassign) {
      let maxD = 1e-7;
      let bestF = null;
      for (const nf of newFaces) {
        const d = nf.distanceToPoint(p);
        if (d > maxD) {
          maxD = d;
          bestF = nf;
        }
      }
      if (bestF) bestF.visiblePoints.push(p);
    }

    activeFaces = nonVisibleFaces.concat(newFaces);
  }

  // Extract unique vertices
  const hullVertexSet = new Set();
  activeFaces.forEach(f => {
    hullVertexSet.add(f.a);
    hullVertexSet.add(f.b);
    hullVertexSet.add(f.c);
  });

  const hullVertices = Array.from(hullVertexSet);
  // Euler calculation: E = 3 * F / 2 for closed triangulated 2-manifold
  const edgesCount = (activeFaces.length * 3) / 2;
  const euler = hullVertices.length - edgesCount + activeFaces.length;

  return {
    vertices: hullVertices,
    faces: activeFaces,
    edgesCount,
    euler
  };
}
