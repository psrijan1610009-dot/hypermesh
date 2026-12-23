/**
 * HyperMesh - HiDPI 2D Canvas Engine
 * Hardware-accelerated 2D canvas with pan/zoom transformation,
 * glow shaders, interactive point dragging, and cyber styling.
 */

export class Renderer2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;

    // Viewport transform (pan & zoom)
    this.pan = { x: 40, y: 40 };
    this.zoom = 1.0;
    this.isPanning = false;
    this.lastMouse = { x: 0, y: 0 };

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = rect.width * this.dpr;
    this.canvas.height = rect.height * this.dpr;
    this.ctx.scale(this.dpr, this.dpr);
  }

  clear() {
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw cyber grid background
    this.ctx.fillStyle = '#070b14';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();

    this.drawGrid();
  }

  drawGrid() {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.4)';
    ctx.lineWidth = 1;

    const gridSize = 40 * this.zoom;
    const offsetX = this.pan.x % gridSize;
    const offsetY = this.pan.y % gridSize;

    ctx.beginPath();
    for (let x = offsetX; x < this.width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = offsetY; y < this.height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // World to screen transform
  toScreen(x, y) {
    return {
      x: x * this.zoom + this.pan.x,
      y: y * this.zoom + this.pan.y
    };
  }

  // Screen to world transform
  toWorld(sx, sy) {
    return {
      x: (sx - this.pan.x) / this.zoom,
      y: (sy - this.pan.y) / this.zoom
    };
  }

  drawPoint(p, options = {}) {
    const { color = '#38bdf8', radius = 4, label = null, glow = true } = options;
    const sp = this.toScreen(p.x, p.y);
    const ctx = this.ctx;

    ctx.save();
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (label) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.font = '10px monospace';
      ctx.fillText(label, sp.x + radius + 4, sp.y - radius);
    }
    ctx.restore();
  }

  drawSegment(p1, p2, options = {}) {
    const { color = 'rgba(56, 189, 248, 0.6)', width = 1.5, dashed = false, glow = false } = options;
    const sp1 = this.toScreen(p1.x, p1.y);
    const sp2 = this.toScreen(p2.x, p2.y);
    const ctx = this.ctx;

    ctx.save();
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (dashed) ctx.setLineDash([4, 4]);

    ctx.beginPath();
    ctx.moveTo(sp1.x, sp1.y);
    ctx.lineTo(sp2.x, sp2.y);
    ctx.stroke();
    ctx.restore();
  }

  drawPolygon(points, options = {}) {
    if (points.length < 2) return;
    const { strokeColor = '#38bdf8', fillColor = 'rgba(56, 189, 248, 0.1)', width = 2, glow = true } = options;
    const ctx = this.ctx;

    ctx.save();
    if (glow) {
      ctx.shadowColor = strokeColor;
      ctx.shadowBlur = 12;
    }
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = fillColor;
    ctx.lineWidth = width;

    ctx.beginPath();
    const sp0 = this.toScreen(points[0].x, points[0].y);
    ctx.moveTo(sp0.x, sp0.y);
    for (let i = 1; i < points.length; i++) {
      const sp = this.toScreen(points[i].x, points[i].y);
      ctx.lineTo(sp.x, sp.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawCircle(center, radius, options = {}) {
    const sc = this.toScreen(center.x, center.y);
    const sr = radius * this.zoom;
    const { strokeColor = 'rgba(234, 179, 8, 0.4)', fillColor = 'transparent', dashed = false } = options;
    const ctx = this.ctx;

    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = fillColor;
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([4, 4]);

    ctx.beginPath();
    ctx.arc(sc.x, sc.y, sr, 0, Math.PI * 2);
    ctx.stroke();
    if (fillColor !== 'transparent') ctx.fill();
    ctx.restore();
  }
}
