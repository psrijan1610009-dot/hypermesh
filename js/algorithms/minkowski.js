/**
 * HyperMesh - Minkowski Sum & Configuration Space (C-Space) Engine
 * Computes Minkowski Sum A ⊕ B and Minkowski Difference A ⊕ (-B)
 * for robotic motion planning and polygon collision boundary generation.
 */

import { Point2D, computeConvexHull2D } from './geometry.js';

export function computeMinkowskiSum(polyA, polyB) {
  const sumPoints = [];
  for (const a of polyA) {
    for (const b of polyB) {
      sumPoints.push(new Point2D(a.x + b.x, a.y + b.y));
    }
  }
  return computeConvexHull2D(sumPoints);
}

/**
 * Computes C-Space Obstacle: Obstacle ⊕ (-Robot)
 * When robot center is outside this dilated obstacle, no collision occurs.
 */
export function computeCSpaceObstacle(obstacle, robot, robotReference = new Point2D(0, 0)) {
  // Invert robot coordinates relative to its reference point
  const invertedRobot = robot.map(p => new Point2D(-(p.x - robotReference.x), -(p.y - robotReference.y)));
  return computeMinkowskiSum(obstacle, invertedRobot);
}

/**
 * Checks if a point (robot position) is inside a convex polygon
 */
export function isPointInConvexPolygon(point, polygon) {
  if (polygon.length < 3) return false;
  let positive = null;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
    if (Math.abs(cross) < 1e-7) continue;
    if (positive === null) {
      positive = cross > 0;
    } else if (positive !== (cross > 0)) {
      return false;
    }
  }
  return true;
}
