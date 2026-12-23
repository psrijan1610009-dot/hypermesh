/**
 * HyperMesh - Fortune's Sweep-Line Algorithm Simulator
 * Computes parabolic beach-line geometry, breakpoints,
 * site events, and circle event circumcircles for dynamic sweep-line animation.
 */

import { Point2D } from './geometry.js';

export class FortuneSweepSimulator {
  constructor(points, bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 800 }) {
    this.points = [...points].sort((a, b) => a.y - b.y);
    this.bounds = bounds;
    this.sweepY = bounds.minY; // Sweeping downwards from minY to maxY
  }

  setSweepY(y) {
    this.sweepY = Math.max(this.bounds.minY, Math.min(this.bounds.maxY, y));
  }

  /**
   * Computes beach-line parabola height at X for site P and sweep line L
   * Equation: y = ((x - px)^2 + py^2 - L^2) / (2 * (py - L))
   */
  getParabolaY(site, x, L) {
    const d = 2 * (site.y - L);
    if (Math.abs(d) < 1e-4) return site.y; // Degenerate vertical spike at site
    return ((x - site.x) ** 2 + site.y ** 2 - L ** 2) / d;
  }

  /**
   * Samples the active beach-line curve across the visible X range.
   * Takes the minimum Y (highest on screen when Y points down, or upper envelope).
   */
  sampleBeachLine(resolution = 300) {
    const activeSites = this.points.filter(p => p.y <= this.sweepY);
    if (activeSites.length === 0) return [];

    const step = (this.bounds.maxX - this.bounds.minX) / resolution;
    const curvePoints = [];

    for (let x = this.bounds.minX; x <= this.bounds.maxX; x += step) {
      let minY = Infinity;
      let dominantSite = null;

      for (const site of activeSites) {
        if (site.y === this.sweepY) {
          // Point is right on the sweep line
          if (Math.abs(x - site.x) < step) {
            minY = site.y;
            dominantSite = site;
          }
          continue;
        }
        const py = this.getParabolaY(site, x, this.sweepY);
        if (py < minY && py >= this.bounds.minY) {
          minY = py;
          dominantSite = site;
        }
      }

      if (minY !== Infinity && minY <= this.bounds.maxY + 50) {
        curvePoints.push({ x, y: minY, site: dominantSite });
      }
    }

    return curvePoints;
  }

  /**
   * Finds active circle events (circumcircles of adjacent site triplets that touch sweep line)
   */
  findPotentialCircleEvents() {
    const activeSites = this.points.filter(p => p.y <= this.sweepY);
    if (activeSites.length < 3) return [];

    const events = [];
    for (let i = 0; i < activeSites.length; i++) {
      for (let j = i + 1; j < activeSites.length; j++) {
        for (let k = j + 1; k < activeSites.length; k++) {
          const a = activeSites[i], b = activeSites[j], c = activeSites[k];
          // Check orientation (only right-handed triplet forms event)
          const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
          if (Math.abs(d) < 1e-7) continue;

          const a2 = a.x * a.x + a.y * a.y;
          const b2 = b.x * b.x + b.y * b.y;
          const c2 = c.x * c.x + c.y * c.y;

          const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
          const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
          const r = Math.hypot(a.x - cx, a.y - cy);
          const bottomY = cy + r; // Point where circumcircle touches the sweep line

          // If the bottom is close to current sweep line, it is an active circle event
          if (Math.abs(bottomY - this.sweepY) < 35 && bottomY >= this.sweepY - 5) {
            events.push({
              center: new Point2D(cx, cy),
              radius: r,
              bottomY,
              sites: [a, b, c]
            });
          }
        }
      }
    }
    return events;
  }
}
