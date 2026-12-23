/**
 * HyperMesh - 2D / 3D KD-Tree Spatial Decomposition Engine
 * Space partitioning with alternating hyperplane splits, sub-millisecond
 * Nearest Neighbor queries, and branch-and-bound visual pruning metrics.
 */

import { Point2D } from './geometry.js';

export class KDNode {
  constructor(point, axis, left = null, right = null, boundingBox = null) {
    this.point = point;
    this.axis = axis; // 0 for X, 1 for Y
    this.left = left;
    this.right = right;
    this.boundingBox = boundingBox; // { minX, minY, maxX, maxY }
  }
}

export class KDTree2D {
  constructor(points, bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 800 }) {
    this.bounds = bounds;
    this.root = this.build(points, 0, bounds);
  }

  build(points, depth, box) {
    if (points.length === 0) return null;

    const axis = depth % 2;
    // Sort points by active axis
    const sorted = [...points].sort((a, b) => axis === 0 ? a.x - b.x : a.y - b.y);
    const mid = Math.floor(sorted.length / 2);
    const medianPoint = sorted[mid];

    // Compute bounding boxes for left and right children
    let leftBox, rightBox;
    if (axis === 0) {
      leftBox = { ...box, maxX: medianPoint.x };
      rightBox = { ...box, minX: medianPoint.x };
    } else {
      leftBox = { ...box, maxY: medianPoint.y };
      rightBox = { ...box, minY: medianPoint.y };
    }

    const left = this.build(sorted.slice(0, mid), depth + 1, leftBox);
    const right = this.build(sorted.slice(mid + 1), depth + 1, rightBox);

    return new KDNode(medianPoint, axis, left, right, box);
  }

  /**
   * Finds Nearest Neighbor to target Point2D
   * Returns { nearest: Point2D, distance: number, visitedCount: number, prunedCount: number, path: KDNode[] }
   */
  findNearestNeighbor(target) {
    let best = null;
    let bestDist = Infinity;
    let visitedCount = 0;
    let prunedCount = 0;
    const visitedNodes = [];

    function search(node) {
      if (!node) return;
      visitedCount++;
      visitedNodes.push(node);

      const d = Math.hypot(target.x - node.point.x, target.y - node.point.y);
      if (d < bestDist) {
        bestDist = d;
        best = node.point;
      }

      const axis = node.axis;
      const targetCoord = axis === 0 ? target.x : target.y;
      const nodeCoord = axis === 0 ? node.point.x : node.point.y;

      const firstBranch = targetCoord < nodeCoord ? node.left : node.right;
      const secondBranch = targetCoord < nodeCoord ? node.right : node.left;

      // Always search closer child first
      search(firstBranch);

      // Check if hyperplane intersects the hypersphere around target
      const axisDist = Math.abs(targetCoord - nodeCoord);
      if (axisDist < bestDist) {
        search(secondBranch);
      } else {
        prunedCount++;
      }
    }

    search(this.root);
    return {
      nearest: best,
      distance: bestDist,
      visitedCount,
      prunedCount,
      visitedNodes
    };
  }

  /**
   * Collects all split lines for visual rendering
   */
  getSplittingLines() {
    const lines = [];

    function traverse(node) {
      if (!node) return;
      const { point, axis, boundingBox } = node;

      if (axis === 0) {
        // Vertical split line at point.x between boundingBox.minY and boundingBox.maxY
        lines.push({
          axis: 0,
          p1: new Point2D(point.x, boundingBox.minY),
          p2: new Point2D(point.x, boundingBox.maxY),
          splitPoint: point
        });
      } else {
        // Horizontal split line at point.y between boundingBox.minX and boundingBox.maxX
        lines.push({
          axis: 1,
          p1: new Point2D(boundingBox.minX, point.y),
          p2: new Point2D(boundingBox.maxX, point.y),
          splitPoint: point
        });
      }

      traverse(node.left);
      traverse(node.right);
    }

    traverse(this.root);
    return lines;
  }
}
