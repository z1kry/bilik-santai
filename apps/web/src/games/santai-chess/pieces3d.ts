import * as THREE from 'three';

export type ChessPieceType = 'p' | 'r' | 'n' | 'b' | 'q' | 'k';
export type ChessPieceColor = 'w' | 'b';

const WHITE_MAT = new THREE.MeshStandardMaterial({
  color: '#FAF6E9',
  roughness: 0.28,
  metalness: 0.08,
});

const BLACK_MAT = new THREE.MeshStandardMaterial({
  color: '#1E293B',
  roughness: 0.32,
  metalness: 0.18,
});

const GOLD_TRIM = new THREE.MeshStandardMaterial({
  color: '#FACC15',
  roughness: 0.25,
  metalness: 0.45,
});

const SILVER_TRIM = new THREE.MeshStandardMaterial({
  color: '#38BDF8',
  roughness: 0.25,
  metalness: 0.35,
});

function addMesh(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  y: number,
  x = 0,
  z = 0,
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createChessPieceMesh(
  type: ChessPieceType,
  color: ChessPieceColor,
): THREE.Group {
  const group = new THREE.Group();
  const mat = color === 'w' ? WHITE_MAT : BLACK_MAT;
  const trim = color === 'w' ? GOLD_TRIM : SILVER_TRIM;

  // Shared wide weighted pedestal
  addMesh(group, new THREE.CylinderGeometry(0.32, 0.38, 0.14, 18), mat, 0.07);
  addMesh(group, new THREE.CylinderGeometry(0.28, 0.31, 0.05, 18), trim, 0.16);

  if (type === 'p') {
    // Pawn
    addMesh(group, new THREE.CylinderGeometry(0.14, 0.25, 0.42, 16), mat, 0.38);
    addMesh(group, new THREE.CylinderGeometry(0.19, 0.17, 0.06, 16), mat, 0.6);
    addMesh(group, new THREE.SphereGeometry(0.19, 14, 12), mat, 0.78);
  } else if (type === 'r') {
    // Rook
    addMesh(group, new THREE.CylinderGeometry(0.2, 0.26, 0.56, 16), mat, 0.45);
    addMesh(group, new THREE.CylinderGeometry(0.27, 0.22, 0.18, 16), mat, 0.82);
    // 4 Castle battlements
    for (let i = 0; i < 4; i += 1) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      addMesh(
        group,
        new THREE.BoxGeometry(0.13, 0.15, 0.13),
        mat,
        0.96,
        Math.cos(ang) * 0.18,
        Math.sin(ang) * 0.18,
      );
    }
  } else if (type === 'n') {
    // Knight (faces -Z for white, +Z for black)
    const dir = color === 'w' ? -1 : 1;
    addMesh(group, new THREE.CylinderGeometry(0.18, 0.26, 0.3, 14), mat, 0.32);
    const neck = addMesh(
      group,
      new THREE.BoxGeometry(0.26, 0.48, 0.32),
      mat,
      0.64,
      0,
      dir * 0.04,
    );
    neck.rotation.x = dir * -0.22;
    const snout = addMesh(
      group,
      new THREE.BoxGeometry(0.22, 0.2, 0.34),
      mat,
      0.86,
      0,
      dir * 0.18,
    );
    snout.rotation.x = dir * 0.25;
    // Mane crest & ears
    addMesh(
      group,
      new THREE.BoxGeometry(0.1, 0.34, 0.14),
      trim,
      0.76,
      0,
      dir * -0.14,
    );
    addMesh(group, new THREE.ConeGeometry(0.06, 0.18, 6), mat, 1.02, -0.08, dir * 0.02);
    addMesh(group, new THREE.ConeGeometry(0.06, 0.18, 6), mat, 1.02, 0.08, dir * 0.02);
  } else if (type === 'b') {
    // Bishop
    addMesh(group, new THREE.CylinderGeometry(0.14, 0.25, 0.62, 16), mat, 0.48);
    addMesh(group, new THREE.CylinderGeometry(0.22, 0.18, 0.07, 16), trim, 0.8);
    const mitre = addMesh(
      group,
      new THREE.SphereGeometry(0.2, 14, 12),
      mat,
      1.0,
    );
    mitre.scale.set(0.92, 1.32, 0.92);
    addMesh(group, new THREE.SphereGeometry(0.075, 10, 10), trim, 1.28);
  } else if (type === 'q') {
    // Queen
    addMesh(group, new THREE.CylinderGeometry(0.16, 0.28, 0.78, 18), mat, 0.56);
    addMesh(group, new THREE.CylinderGeometry(0.26, 0.18, 0.14, 18), trim, 1.02);
    // 6-point crown tips
    for (let i = 0; i < 6; i += 1) {
      const ang = (i * Math.PI * 2) / 6;
      addMesh(
        group,
        new THREE.ConeGeometry(0.06, 0.18, 6),
        trim,
        1.16,
        Math.cos(ang) * 0.18,
        Math.sin(ang) * 0.18,
      );
    }
    addMesh(group, new THREE.SphereGeometry(0.11, 12, 12), trim, 1.24);
  } else if (type === 'k') {
    // King (tallest with golden cross)
    addMesh(group, new THREE.CylinderGeometry(0.18, 0.3, 0.88, 18), mat, 0.61);
    addMesh(group, new THREE.CylinderGeometry(0.28, 0.2, 0.16, 18), mat, 1.12);
    addMesh(group, new THREE.CylinderGeometry(0.24, 0.26, 0.06, 18), trim, 1.22);
    // Regal 3D Cross
    addMesh(group, new THREE.BoxGeometry(0.09, 0.34, 0.09), trim, 1.41);
    addMesh(group, new THREE.BoxGeometry(0.25, 0.09, 0.09), trim, 1.46);
  }

  return group;
}
