/**
 * HyperMesh - Core 2D Computational Geometry Library
 * Andrew's Monotone Chain Convex Hull, Shoelace Area, Perimeter,
 * Cross Products, and Orientation Primitives.
 */

export class Point2D {
  constructor(x, y, id = null) {
    this.x = x;
    this.y = y;
    this.id = id ?? Math.random().toString(36).substring(2, 9);
  }

  distanceTo(other) {
    return Math.hypot(this.x - other.x, this.y - other.y);
  }

  equals(other, eps = 1e-9) {
    return Math.abs(this.x - other.x) < eps && Math.abs(this.y - other.y) < eps;
  }
}

/**
 * 2D Cross Product (Orientation test)
 * Returns:
 * > 0 for Counter-Clockwise (Left Turn)
 * < 0 for Clockwise (Right Turn)
 * = 0 for Collinear
 */
export function crossProduct(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/**
 * Andrew's Monotone Chain 2D Convex Hull
 * Time: O(N log N), Space: O(N)
 * Returns array of Point2D in Counter-Clockwise order.
 */
export function computeConvexHull2D(points) {
  const unique = [];
  for (const p of points) {
    if (!unique.some((q) => q.x === p.x && q.y === p.y)) {
      unique.push(p);
    }
  }
  if (unique.length <= 2) return unique;

  // Sort by x, then y
  const pts = unique.sort((a, b) => a.x === b.x ? a.y - b.y : a.x - b.x);

  // Lower hull
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && crossProduct(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  // Upper hull
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && crossProduct(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/**
 * Step-by-step generator for Convex Hull visual playback
 */
export function* generateConvexHullSteps(points) {
  const unique = [];
  for (const p of points) {
    if (!unique.some((q) => q.x === p.x && q.y === p.y)) {
      unique.push(p);
    }
  }
  if (unique.length <= 2) {
    yield { type: 'complete', hull: unique, currentPoint: null, candidateSegment: null };
    return;
  }

  const pts = unique.sort((a, b) => a.x === b.x ? a.y - b.y : a.x - b.x);
  const lower = [];

  yield { type: 'info', message: 'Sorted points by X-coordinate. Constructing lower hull...' };

  for (const p of pts) {
    while (lower.length >= 2) {
      const turn = crossProduct(lower[lower.length - 2], lower[lower.length - 1], p);
      yield {
        type: 'check',
        stage: 'lower',
        hull: [...lower],
        currentPoint: p,
        p0: lower[lower.length - 2],
        p1: lower[lower.length - 1],
        isLeftTurn: turn > 0
      };
      if (turn <= 0) {
        const popped = lower.pop();
        yield { type: 'pop', stage: 'lower', hull: [...lower], poppedPoint: popped };
      } else {
        break;
      }
    }
    lower.push(p);
    yield { type: 'push', stage: 'lower', hull: [...lower], currentPoint: p };
  }

  yield { type: 'info', message: 'Lower hull complete. Constructing upper hull...' };

  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2) {
      const turn = crossProduct(upper[upper.length - 2], upper[upper.length - 1], p);
      yield {
        type: 'check',
        stage: 'upper',
        hull: [...lower.slice(0, -1), ...upper],
        currentPoint: p,
        p0: upper[upper.length - 2],
        p1: upper[upper.length - 1],
        isLeftTurn: turn > 0
      };
      if (turn <= 0) {
        const popped = upper.pop();
        yield { type: 'pop', stage: 'upper', hull: [...lower.slice(0, -1), ...upper], poppedPoint: popped };
      } else {
        break;
      }
    }
    upper.push(p);
    yield { type: 'push', stage: 'upper', hull: [...lower.slice(0, -1), ...upper], currentPoint: p };
  }

  lower.pop();
  upper.pop();
  const finalHull = lower.concat(upper);
  yield { type: 'complete', hull: finalHull, currentPoint: null };
}

/**
 * Shoelace Formula for polygon area
 */
export function computePolygonArea(polygon) {
  const n = polygon.length;
  if (n < 3) return 0;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += polygon[i].x * polygon[j].y;
    area -= polygon[j].x * polygon[i].y;
  }
  return Math.abs(area) / 2.0;
}

/**
 * Euclidean Polygon Perimeter
 */
export function computePolygonPerimeter(polygon) {
  const n = polygon.length;
  if (n < 2) return 0;
  if (n === 2) return polygon[0].distanceTo(polygon[1]);
  let perimeter = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    perimeter += polygon[i].distanceTo(polygon[j]);
  }
  return perimeter;
}
