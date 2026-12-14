import * as THREE from 'three';
import { getBallColor, getBallColumn } from './bingoEngine';

interface TumblingBall {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

function makeBallTexture(num: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const letter = getBallColumn(num);
  const col = getBallColor(num);

  // Glossy colored shell
  ctx.fillStyle = col;
  ctx.fillRect(0, 0, 256, 128);

  // White equatorial stripe
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 44, 256, 40);

  // Print crisp white medallion + Letter & Number on BOTH front and back hemispheres
  for (const cx of [64, 192]) {
    ctx.beginPath();
    ctx.arc(cx, 64, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(letter, cx, 44);
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(String(num), cx, 77);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class BingoCage3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cageGroup: THREE.Group;
  private crankGroup: THREE.Group;
  private tumblingBalls: TumblingBall[] = [];
  private spotlightBall: THREE.Mesh | null = null;
  private spotlightTex: THREE.CanvasTexture | null = null;
  private ballAnimProgress = 1;
  private spinSpeed = 0.65;
  private targetSpinSpeed = 0.65;
  private confetti: ConfettiPiece[] = [];
  private confettiGeo: THREE.PlaneGeometry;
  private ballGeo: THREE.SphereGeometry;
  private spotBallGeo: THREE.SphereGeometry;
  private animId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private resizeObs: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();

    const w = Math.max(200, container.clientWidth);
    const h = Math.max(200, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    this.camera.position.set(0.3, 2.2, 8.6);
    this.camera.lookAt(0, 0.6, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    this.ballGeo = new THREE.SphereGeometry(0.24, 18, 14);
    this.spotBallGeo = new THREE.SphereGeometry(0.76, 32, 24);
    this.confettiGeo = new THREE.PlaneGeometry(0.18, 0.11);

    this.cageGroup = new THREE.Group();
    this.crankGroup = new THREE.Group();

    this.setupLights();
    this.buildStageAndStand();
    this.buildBrassCage();
    this.populateTumblingBalls();

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private setupLights() {
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 0.9);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ed, 1.8);
    key.position.set(4.5, 8.0, 6.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    this.scene.add(key);

    const rim = new THREE.PointLight(0x38bdf8, 1.4, 18);
    rim.position.set(-5.0, 3.5, -2.5);
    this.scene.add(rim);

    const warmSpot = new THREE.PointLight(0xfbbf24, 1.6, 14);
    warmSpot.position.set(1.8, 1.8, 4.5);
    this.scene.add(warmSpot);
  }

  private buildStageAndStand() {
    // Rich dark felt tabletop pedestal
    const tableMat = new THREE.MeshStandardMaterial({
      color: 0x0f2d24,
      roughness: 0.78,
      metalness: 0.08,
    });
    const table = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.36, 40), tableMat);
    table.position.set(0, -1.65, 0);
    table.receiveShadow = true;
    this.scene.add(table);

    // Gold trim ring on tabletop
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.82,
    });
    const trim = new THREE.Mesh(new THREE.TorusGeometry(3.82, 0.06, 12, 48), trimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.set(0, -1.48, 0);
    this.scene.add(trim);

    // Sleek dark-steel A-frame stand holding the Brass Cage
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.65,
    });
    for (const side of [-1, 1]) {
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 12), standMat);
      leg1.position.set(side * 1.92, -0.05, -0.55);
      leg1.rotation.x = 0.22;
      leg1.castShadow = true;
      this.scene.add(leg1);

      const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 12), standMat);
      leg2.position.set(side * 1.92, -0.05, 0.55);
      leg2.rotation.x = -0.22;
      leg2.castShadow = true;
      this.scene.add(leg2);

      const baseBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 2.2), standMat);
      baseBar.position.set(side * 1.92, -1.42, 0);
      this.scene.add(baseBar);
    }

    // Curved brass exit chute sweeping to front Spotlight Pedestal
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.85,
    });
    for (const offset of [-0.26, 0.26]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 10), brassMat);
      rail.position.set(offset, -0.92, 1.55);
      rail.rotation.x = 1.15;
      this.scene.add(rail);
    }

    // Front Velvet Spotlight Pedestal for the currently drawn ball!
    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.12, 0.34, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }),
    );
    pedBase.position.set(0, -1.32, 2.55);
    pedBase.receiveShadow = true;
    this.scene.add(pedBase);

    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.055, 12, 36), brassMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.set(0, -1.16, 2.55);
    this.scene.add(pedRing);
  }

  private buildBrassCage() {
    this.cageGroup.position.set(0, 1.32, 0);
    this.scene.add(this.cageGroup);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.24,
      metalness: 0.88,
    });

    // Central axle shaft
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.35, 14), brassMat);
    axle.rotation.z = Math.PI / 2;
    this.cageGroup.add(axle);

    // 5 Brass Latitude Rings forming spherical lottery cage
    const ringSpecs = [
      { x: 0, r: 1.72 },
      { x: -0.78, r: 1.52 },
      { x: 0.78, r: 1.52 },
      { x: -1.35, r: 1.08 },
      { x: 1.35, r: 1.08 },
    ];
    for (const rs of ringSpecs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rs.r, 0.042, 10, 40), brassMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = rs.x;
      ring.castShadow = true;
      this.cageGroup.add(ring);
    }

    // 14 Brass Wire Meridians wrapping around the drum
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.025, 8, 32), brassMat);
      rib.rotation.x = a;
      this.cageGroup.add(rib);
    }

    // Wooden Crank Handle on right axle!
    this.crankGroup.position.set(2.12, 1.32, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.88, 0.14), brassMat);
    arm.position.set(0, 0.38, 0);
    this.crankGroup.add(arm);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.56, 14),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.5 }),
    );
    knob.rotation.z = Math.PI / 2;
    knob.position.set(0.28, 0.78, 0);
    this.crankGroup.add(knob);
    this.scene.add(this.crankGroup);
  }

  private populateTumblingBalls() {
    const colors = [0x0ea5e9, 0xef4444, 0xf59e0b, 0x22c55e, 0xa855f7];
    for (let i = 0; i < 34; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.18,
        metalness: 0.12,
      });
      const mesh = new THREE.Mesh(this.ballGeo, mat);
      const pos = new THREE.Vector3(
        (Math.random() - 0.5) * 1.9,
        -0.4 - Math.random() * 0.9,
        (Math.random() - 0.5) * 1.4,
      );
      mesh.position.copy(pos);
      this.cageGroup.add(mesh);
      this.tumblingBalls.push({
        mesh,
        pos,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.0,
          (Math.random() - 0.5) * 2.0,
          (Math.random() - 0.5) * 2.0,
        ),
      });
    }
  }

  public drawBall(num: number) {
    // Rev up brass cage spin energetically!
    this.spinSpeed = 5.4;
    this.targetSpinSpeed = 0.75;

    if (this.spotlightBall) {
      this.scene.remove(this.spotlightBall);
      (this.spotlightBall.material as THREE.Material).dispose();
      this.spotlightTex?.dispose();
    }

    const tex = makeBallTexture(num);
    this.spotlightTex = tex;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.16,
      metalness: 0.08,
    });
    const mesh = new THREE.Mesh(this.spotBallGeo, mat);
    mesh.castShadow = true;
    mesh.position.set(0, 0.1, 0.4);
    this.scene.add(mesh);
    this.spotlightBall = mesh;
    this.ballAnimProgress = 0;
  }

  public triggerCelebration() {
    const palette = [0xfbbf24, 0x0ea5e9, 0xef4444, 0x22c55e, 0xa855f7, 0xffffff];
    for (let i = 0; i < 110; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: palette[i % palette.length],
        side: THREE.DoubleSide,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(this.confettiGeo, mat);
      mesh.position.set((Math.random() - 0.5) * 2.2, 2.2 + Math.random() * 1.4, 0.5 + (Math.random() - 0.5) * 2.2);
      this.scene.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 5.2,
          2.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 4.2,
        ),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
        ),
        life: 3.6 + Math.random() * 1.2,
      });
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(100, this.container.clientWidth);
    const h = Math.max(100, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private loop = (ts: number) => {
    if (this.disposed) return;
    this.animId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    this.elapsed += dt;

    // Smoothly decay cage spin speed after draw burst
    this.spinSpeed += (this.targetSpinSpeed - this.spinSpeed) * Math.min(1, dt * 2.4);
    this.cageGroup.rotation.x += this.spinSpeed * dt;
    this.crankGroup.rotation.x = this.cageGroup.rotation.x;

    // Tumble glossy balls inside brass sphere
    const kick = 1.0 + this.spinSpeed * 1.4;
    for (const b of this.tumblingBalls) {
      b.vel.y -= 6.5 * dt;
      b.vel.z += Math.sin(this.elapsed * 3.0 + b.pos.x * 4.0) * kick * dt;
      b.pos.addScaledVector(b.vel, dt);

      const maxR = 1.32;
      const dist = b.pos.length();
      if (dist > maxR) {
        b.pos.multiplyScalar(maxR / dist);
        b.vel.reflect(b.pos.clone().normalize()).multiplyScalar(0.72);
        if (this.spinSpeed > 1.8) {
          b.vel.y += Math.random() * 2.8;
        }
      }
      b.mesh.position.copy(b.pos);
    }

    // Animate freshly drawn spotlight ball popping down chute onto pedestal!
    if (this.spotlightBall) {
      this.ballAnimProgress = Math.min(1, this.ballAnimProgress + dt * 2.2);
      const t = this.ballAnimProgress;
      const ease = 1 - Math.pow(1 - t, 3);
      const arcY = Math.sin(t * Math.PI) * 1.1;
      const y = THREE.MathUtils.lerp(0.2, -0.38, ease) + arcY * (1 - ease * 0.65);
      const z = THREE.MathUtils.lerp(0.6, 2.55, ease);
      const bob = t >= 1 ? Math.sin(this.elapsed * 2.6) * 0.06 : 0;
      this.spotlightBall.position.set(0, y + bob, z);
      // Present front printed number cleanly toward camera!
      const targetRotY = -Math.PI / 2 + Math.sin(this.elapsed * 1.3) * 0.34;
      this.spotlightBall.rotation.y =
        t < 1 ? THREE.MathUtils.lerp(-Math.PI * 2.5, targetRotY, ease) : targetRotY;
      this.spotlightBall.rotation.x = t < 1 ? (1 - ease) * 3.0 : 0.08;
    }

    // Update victory confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      c.vel.y -= 6.2 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        (c.mesh.material as THREE.Material).dispose();
        this.confetti.splice(i, 1);
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animId);
    this.resizeObs.disconnect();
    this.ballGeo.dispose();
    this.spotBallGeo.dispose();
    this.confettiGeo.dispose();
    this.spotlightTex?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
