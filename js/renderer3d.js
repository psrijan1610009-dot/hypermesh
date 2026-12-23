/**
 * HyperMesh - 3D WebGL Three.js Engine
 * Renders 3D Convex Hulls, faceted polyhedra, face normal vectors,
 * and 3D point clouds with orbiting camera and specular lighting.
 */

export class Renderer3D {
  constructor(container) {
    this.container = container;
    this.scene = null;
    this.camera = null;
    this.webglRenderer = null;
    this.hullMesh = null;
    this.wireframeMesh = null;
    this.pointCloudGroup = null;
    this.normalsGroup = null;
    this.autoRotate = true;

    this.mouse = { x: 0, y: 0, down: false };
    this.rotation = { x: 0.4, y: 0.6 };

    this.init();
  }

  init() {
    if (!window.THREE) {
      console.warn("Three.js not found. 3D mode unavailable.");
      return;
    }

    const THREE = window.THREE;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);

    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
    this.camera.position.set(0, 50, 180);
    this.camera.lookAt(0, 0, 0);

    this.webglRenderer = new THREE.WebGLRenderer({ antialias: true });
    this.webglRenderer.setSize(width, height);
    this.webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.webglRenderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x1e293b, 2.0);
    this.scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x38bdf8, 2.5);
    dirLight1.position.set(100, 150, 100);
    this.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xa855f7, 2.0);
    dirLight2.position.set(-100, -100, -100);
    this.scene.add(dirLight2);

    // Cyber Grid
    const gridHelper = new THREE.GridHelper(200, 20, 0x0284c7, 0x1e293b);
    gridHelper.position.y = -40;
    this.scene.add(gridHelper);

    // Groups
    this.pointCloudGroup = new THREE.Group();
    this.normalsGroup = new THREE.Group();
    this.scene.add(this.pointCloudGroup);
    this.scene.add(this.normalsGroup);

    this.setupControls();
    this.animate();

    window.addEventListener('resize', () => this.onResize());
  }

  setupControls() {
    const dom = this.webglRenderer.domElement;
    dom.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.mouse.down) return;
      const dx = e.clientX - this.mouse.x;
      const dy = e.clientY - this.mouse.y;
      this.rotation.y += dx * 0.008;
      this.rotation.x += dy * 0.008;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camera.position.z += e.deltaY * 0.1;
      this.camera.position.z = Math.max(40, Math.min(400, this.camera.position.z));
    });
  }

  onResize() {
    if (!this.webglRenderer || !this.camera) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.webglRenderer.setSize(width, height);
  }

  updateHull(hullResult, points) {
    if (!window.THREE || !this.scene) return;
    const THREE = window.THREE;

    // Clear previous meshes
    if (this.hullMesh) this.scene.remove(this.hullMesh);
    if (this.wireframeMesh) this.scene.remove(this.wireframeMesh);
    while (this.pointCloudGroup.children.length > 0) {
      this.pointCloudGroup.remove(this.pointCloudGroup.children[0]);
    }
    while (this.normalsGroup.children.length > 0) {
      this.normalsGroup.remove(this.normalsGroup.children[0]);
    }

    // 1. Render all points in 3D
    const sphereGeo = new THREE.SphereGeometry(1.2, 12, 12);
    const interiorMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    const hullVertMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const hullSet = new Set(hullResult.vertices);
    for (const p of points) {
      const isHull = hullSet.has(p);
      const sphere = new THREE.Mesh(sphereGeo, isHull ? hullVertMat : interiorMat);
      sphere.position.set(p.x, p.y, p.z);
      this.pointCloudGroup.add(sphere);
    }

    if (hullResult.faces.length === 0) return;

    // 2. Build Convex Hull Geometry
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const normals = [];

    for (const f of hullResult.faces) {
      // 3 vertices per triangle
      positions.push(f.a.x, f.a.y, f.a.z);
      positions.push(f.b.x, f.b.y, f.b.z);
      positions.push(f.c.x, f.c.y, f.c.z);

      normals.push(f.normal.x, f.normal.y, f.normal.z);
      normals.push(f.normal.x, f.normal.y, f.normal.z);
      normals.push(f.normal.x, f.normal.y, f.normal.z);

      // Normal line spike
      const cx = (f.a.x + f.b.x + f.c.x) / 3;
      const cy = (f.a.y + f.b.y + f.c.y) / 3;
      const cz = (f.a.z + f.b.z + f.c.z) / 3;
      const normalLen = 6;
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(cx, cy, cz),
        new THREE.Vector3(cx + f.normal.x * normalLen, cy + f.normal.y * normalLen, cz + f.normal.z * normalLen)
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.7 });
      this.normalsGroup.add(new THREE.Line(lineGeo, lineMat));
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

    // Semi-transparent glowing polyhedral face material
    const material = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.3,
      metalness: 0.8,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide
    });

    this.hullMesh = new THREE.Mesh(geometry, material);
    this.scene.add(this.hullMesh);

    // Glowing wireframe
    const wireframeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true });
    this.wireframeMesh = new THREE.Mesh(geometry, wireframeMat);
    this.scene.add(this.wireframeMesh);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    if (this.autoRotate && !this.mouse.down) {
      this.rotation.y += 0.004;
    }

    if (this.scene) {
      this.scene.rotation.x = this.rotation.x;
      this.scene.rotation.y = this.rotation.y;
      this.webglRenderer.render(this.scene, this.camera);
    }
  }
}
