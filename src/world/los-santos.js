// Los Santos-inspired city expansion for the Ocean Drive open world.
// Original procedural Three.js geometry; no proprietary GTA V map or model files are bundled.
import * as THREE from 'three';
import { QUALITY } from '../quality.js';

const CITY = { x0: -480, x1: -85, z0: -1000, z1: 1000 };
const ROAD_X = [-390, -300, -210, -120];
const ROAD_Z = [...new Set([
  ...Array.from({ length: 19 }, (_, i) => -990 + i * 110),
  // Align connector streets with the existing Ocean Drive exits.
  -300, -190, -79, 79, 190, 300,
])].sort((a, b) => a - b);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function groundPlane(scene, width, depth, x, z, y, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function buildLosSantos(scene) {
  const low = QUALITY.tier === 'low';
  const medium = QUALITY.tier === 'medium';
  const rnd = rng(51051985);
  const group = new THREE.Group();
  group.name = 'Los Santos — procedural city';
  scene.add(group);

  const groundMat = new THREE.MeshStandardMaterial({ color: 0x59615f, roughness: 1 });
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x30383e, roughness: 0.96 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9b9a91, roughness: 0.92 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd9d5c6, roughness: 0.8 });
  groundPlane(group, CITY.x1 - CITY.x0, CITY.z1 - CITY.z0,
    (CITY.x0 + CITY.x1) / 2, 0, -0.18, groundMat);

  // Four long boulevards and a connected cross-street grid.
  for (const x of ROAD_X) {
    groundPlane(group, 14, CITY.z1 - CITY.z0, x, 0, -0.04, asphaltMat);
    for (const side of [-1, 1]) {
      groundPlane(group, 2.6, CITY.z1 - CITY.z0, x + side * 8.3, 0, -0.015, sidewalkMat);
    }
  }
  for (const z of ROAD_Z) {
    groundPlane(group, CITY.x1 - CITY.x0, 14, (CITY.x0 + CITY.x1) / 2, z, -0.035, asphaltMat);
    for (const side of [-1, 1]) {
      groundPlane(group, CITY.x1 - CITY.x0, 2.5, (CITY.x0 + CITY.x1) / 2, z + side * 8.25, -0.012, sidewalkMat);
    }
  }

  // Dashed road markings, instanced to keep draw calls low.
  const dashGeo = new THREE.BoxGeometry(0.16, 0.035, 5.2);
  const dashes = [];
  for (const x of ROAD_X) for (let z = CITY.z0 + 16; z < CITY.z1; z += 18) dashes.push([x, z, 0]);
  for (const z of ROAD_Z) for (let x = CITY.x0 + 16; x < CITY.x1; x += 18) dashes.push([x, z, Math.PI / 2]);
  const dashMesh = new THREE.InstancedMesh(dashGeo, lineMat, dashes.length);
  const dummy = new THREE.Object3D();
  dashes.forEach(([x, z, rot], i) => {
    dummy.position.set(x, 0.015, z);
    dummy.rotation.set(0, rot, 0);
    dummy.updateMatrix();
    dashMesh.setMatrixAt(i, dummy.matrix);
  });
  dashMesh.instanceMatrix.needsUpdate = true;
  group.add(dashMesh);

  // Buildings occupy blocks between roads. The central blocks rise into a downtown skyline;
  // the outer blocks step down into residential and commercial districts.
  const bands = [
    [-480, -397], [-383, -307], [-293, -217], [-203, -127], [-113, -85],
  ];
  const buildings = [];
  const palette = [0xb8b7b0, 0x9fa9aa, 0xc5b9a4, 0x8d9a9e, 0xd0c8b7, 0x777f83, 0xaeb7b3];
  const blockCount = low ? 1 : 2;
  for (let zi = 0; zi < ROAD_Z.length - 1; zi++) {
    const zCenter = (ROAD_Z[zi] + ROAD_Z[zi + 1]) / 2;
    const blockDepth = ROAD_Z[zi + 1] - ROAD_Z[zi] - 14;
    if (blockDepth < 45) continue; // leave short connector streets clear
    for (let bi = 0; bi < bands.length; bi++) {
      const [left, right] = bands[bi];
      const bandWidth = right - left;
      const count = bandWidth < 35 ? 1 : (rnd() < 0.34 ? blockCount : 1);
      for (let k = 0; k < count; k++) {
        const width = Math.min(bandWidth - 8, (bandWidth < 35 ? 16 : 22) + rnd() * 18);
        const depth = Math.min(blockDepth - 10, 24 + rnd() * 42);
        const x = left + bandWidth / 2 + (rnd() - 0.5) * Math.max(0, bandWidth - width - 8);
        const z = zCenter + (rnd() - 0.5) * Math.max(0, blockDepth - depth - 8);
        const downtown = Math.exp(-(((x + 260) / 105) ** 2 + (z / 300) ** 2));
        const residential = bi === 0 || bi === 4;
        let height = residential ? 12 + rnd() * 24 : 20 + rnd() * 38;
        height += downtown * (22 + rnd() * 100);
        if (Math.abs(z) < 120 && bi === 2 && rnd() > 0.45) height += 35 + rnd() * 55;
        height = Math.min(155, height);
        buildings.push({ x, z, width, depth, height, color: palette[Math.floor(rnd() * palette.length)] });
      }
    }
  }

  const buildingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.04 });
  const buildingMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, buildings.length);
  buildingMesh.castShadow = !low;
  buildingMesh.receiveShadow = true;
  const colliders = [];
  buildings.forEach((b, i) => {
    dummy.position.set(b.x, b.height / 2, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.width, b.height, b.depth);
    dummy.updateMatrix();
    buildingMesh.setMatrixAt(i, dummy.matrix);
    buildingMesh.setColorAt(i, new THREE.Color(b.color));
    colliders.push({
      min: { x: b.x - b.width / 2, y: 0, z: b.z - b.depth / 2 },
      max: { x: b.x + b.width / 2, y: b.height, z: b.z + b.depth / 2 },
    });
  });
  buildingMesh.instanceMatrix.needsUpdate = true;
  if (buildingMesh.instanceColor) buildingMesh.instanceColor.needsUpdate = true;
  group.add(buildingMesh);

  // Repeated glass panels add a readable high-rise facade without thousands of draw calls.
  const windowTransforms = [];
  const maxWindows = low ? 2600 : medium ? 5200 : 9000;
  const pushWindow = (x, y, z, rotation) => {
    if (windowTransforms.length >= maxWindows) return;
    windowTransforms.push([x, y, z, rotation]);
  };
  for (const b of buildings) {
    if (windowTransforms.length >= maxWindows) break;
    const floors = Math.max(2, Math.floor((b.height - 3) / 4.6));
    const colsX = Math.max(2, Math.floor(b.width / 5));
    const colsZ = Math.max(2, Math.floor(b.depth / 7));
    const stepX = b.width / (colsX + 1);
    const stepZ = b.depth / (colsZ + 1);
    for (let floor = 0; floor < floors && windowTransforms.length < maxWindows; floor++) {
      const y = 2.4 + floor * 4.6;
      for (let c = 1; c <= colsX; c++) {
        const wx = b.x - b.width / 2 + c * stepX;
        pushWindow(wx, y, b.z + b.depth / 2 + 0.07, 0);
        pushWindow(wx, y, b.z - b.depth / 2 - 0.07, 0);
      }
      for (let c = 1; c <= colsZ; c++) {
        const wz = b.z - b.depth / 2 + c * stepZ;
        pushWindow(b.x + b.width / 2 + 0.07, y, wz, Math.PI / 2);
        pushWindow(b.x - b.width / 2 - 0.07, y, wz, Math.PI / 2);
      }
    }
  }
  if (windowTransforms.length) {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x88aab5, emissive: 0x182b32, emissiveIntensity: 0.22,
      roughness: 0.32, metalness: 0.28,
    });
    const glass = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 1.25, 0.12), glassMat, windowTransforms.length);
    windowTransforms.forEach(([x, y, z, rotation], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotation, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      glass.setMatrixAt(i, dummy.matrix);
    });
    glass.instanceMatrix.needsUpdate = true;
    group.add(glass);
  }

  // Low-poly foothills beyond the city give the skyline a distant San Andreas horizon.
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x777d70, roughness: 1 });
  const hillGeo = new THREE.IcosahedronGeometry(1, 2);
  const hillCount = low ? 8 : 15;
  for (let i = 0; i < hillCount; i++) {
    const hill = new THREE.Mesh(hillGeo, hillMat);
    const angle = (i / hillCount) * Math.PI * 2;
    const radius = 360 + rnd() * 95;
    hill.position.set(-270 + Math.cos(angle) * radius, -4 + rnd() * 7, Math.sin(angle) * 1180);
    hill.scale.set(90 + rnd() * 95, 30 + rnd() * 45, 160 + rnd() * 100);
    hill.receiveShadow = true;
    group.add(hill);
  }

  // Street lamps along the main boulevards.
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 7, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x45494a, metalness: 0.5, roughness: 0.55 });
  const lampCount = low ? 18 : 40;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const road = ROAD_X[i % ROAD_X.length];
    const side = i % 2 ? 1 : -1;
    const z = -900 + Math.floor(i / 2) * (1800 / Math.max(1, Math.ceil(lampCount / 2)));
    dummy.position.set(road + side * 9.8, 3.5, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  group.add(poles);

  return { group, colliders, bounds: { ...CITY } };
}
