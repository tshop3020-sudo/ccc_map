import * as THREE from 'three';
import { createRoofTexture, createThaiFlagTexture } from './textures';

export interface BuildingSpec {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  floors: number;
  roofColor: string;
  wallColor?: string;
  rotationY?: number;
  openGround?: boolean; // e.g., Canteen open-air ground floor
  addAnnexWest?: boolean; // Chanthra covered walkway annex
}

export interface NightLightHandles {
  windowMaterials: THREE.MeshStandardMaterial[];
  lampBulbMaterials: THREE.MeshStandardMaterial[];
  lampPointLights: THREE.PointLight[];
  signEmissiveMaterials: THREE.MeshStandardMaterial[];
}

/**
 * Creates a pitched hip-roof geometry with realistic eaves overhang.
 */
function createHipRoofGeometry(
  width: number,
  depth: number,
  height: number,
  ridgeShrink = 0.38
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;

  const isLongX = width >= depth;
  const rx = isLongX ? hw * (1 - ridgeShrink) : 0;
  const rz = isLongX ? 0 : hd * (1 - ridgeShrink);

  // 4 base corners + 2 ridge endpoints
  const p0 = [-hw, 0, hd]; // front-left
  const p1 = [hw, 0, hd]; // front-right
  const p2 = [hw, 0, -hd]; // back-right
  const p3 = [-hw, 0, -hd]; // back-left
  const r0 = [-rx, height, -rz];
  const r1 = [rx, height, rz];

  const vertices: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    a: number[],
    b: number[],
    c: number[],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number]
  ) => {
    vertices.push(...a, ...b, ...c);
    uvs.push(...ua, ...ub, ...uc);
  };

  if (isLongX) {
    // Front slope (quad -> 2 tris)
    pushTri(p0, p1, r1, [0, 0], [1, 0], [0.85, 1]);
    pushTri(p0, r1, r0, [0, 0], [0.85, 1], [0.15, 1]);
    // Back slope
    pushTri(p2, p3, r0, [0, 0], [1, 0], [0.85, 1]);
    pushTri(p2, r0, r1, [0, 0], [0.85, 1], [0.15, 1]);
    // Right hip
    pushTri(p1, p2, r1, [0, 0], [1, 0], [0.5, 1]);
    // Left hip
    pushTri(p3, p0, r0, [0, 0], [1, 0], [0.5, 1]);
  } else {
    // Long along Z
    const rN = [0, height, -hd * (1 - ridgeShrink)];
    const rS = [0, height, hd * (1 - ridgeShrink)];
    // Right slope
    pushTri(p1, p2, rN, [0, 0], [1, 0], [0.85, 1]);
    pushTri(p1, rN, rS, [0, 0], [0.85, 1], [0.15, 1]);
    // Left slope
    pushTri(p3, p0, rS, [0, 0], [1, 0], [0.85, 1]);
    pushTri(p3, rS, rN, [0, 0], [0.85, 1], [0.15, 1]);
    // Front hip (south)
    pushTri(p0, p1, rS, [0, 0], [1, 0], [0.5, 1]);
    // Back hip (north)
    pushTri(p2, p3, rN, [0, 0], [1, 0], [0.5, 1]);
  }

  // Bottom cap
  pushTri(p0, p3, p2, [0, 0], [0, 1], [1, 1]);
  pushTri(p0, p2, p1, [0, 0], [1, 1], [1, 0]);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Composite multi-part Low-Poly School Building (6-10 distinct parts).
 * Grounded at bottom-center (y = 0).
 */
export function createLowPolyBuilding(
  spec: BuildingSpec,
  anisotropy: number,
  sharedNightHandles: NightLightHandles,
  clickableMeshes: THREE.Object3D[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = spec.id;
  group.position.set(spec.x, 0, spec.z);
  if (spec.rotationY) group.rotation.y = spec.rotationY;

  const floorHeight = 2.75;
  const totalWallH = spec.floors * floorHeight;
  const plinthH = 0.45;
  const roofH = Math.min(3.6, Math.max(2.2, Math.min(spec.width, spec.depth) * 0.34));

  // 1. Concrete Foundation Plinth (rough matte)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.9,
    metalness: 0.05,
  });
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.9, plinthH, spec.depth + 0.9),
    plinthMat
  );
  plinth.position.y = plinthH / 2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main Wall Body
  const wallMat = new THREE.MeshStandardMaterial({
    color: spec.wallColor ?? '#f3efe6',
    roughness: 0.85,
    metalness: 0.02,
  });

  if (spec.openGround) {
    // Open ground-floor canteen with pillars + upper enclosed story
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0xe5e0d5,
      roughness: 0.8,
    });
    const colsX = Math.max(3, Math.floor(spec.width / 4));
    const colsZ = 2;
    const pGeom = new THREE.BoxGeometry(0.55, floorHeight, 0.55);
    for (let ix = 0; ix < colsX; ix++) {
      for (let iz = 0; iz < colsZ; iz++) {
        const px = -spec.width / 2 + 0.6 + (ix * (spec.width - 1.2)) / (colsX - 1);
        const pz = iz === 0 ? -spec.depth / 2 + 0.6 : spec.depth / 2 - 0.6;
        const pillar = new THREE.Mesh(pGeom, pillarMat);
        pillar.position.set(px, plinthH + floorHeight / 2, pz);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        group.add(pillar);
      }
    }
    const upperH = Math.max(2.4, totalWallH - floorHeight);
    const upperWall = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, upperH, spec.depth),
      wallMat
    );
    upperWall.position.y = plinthH + floorHeight + upperH / 2;
    upperWall.castShadow = true;
    upperWall.receiveShadow = true;
    group.add(upperWall);
  } else {
    const mainWall = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, totalWallH, spec.depth),
      wallMat
    );
    mainWall.position.y = plinthH + totalWallH / 2;
    mainWall.castShadow = true;
    mainWall.receiveShadow = true;
    group.add(mainWall);
  }

  // 3. Floor Cornice / Horizontal Concrete Banding
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3cb,
    roughness: 0.78,
    metalness: 0.04,
  });
  for (let f = 1; f <= spec.floors; f++) {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.35, 0.24, spec.depth + 0.35),
      bandMat
    );
    band.position.y = plinthH + f * floorHeight;
    band.castShadow = true;
    band.receiveShadow = true;
    group.add(band);
  }

  // 4. Recessed Glowing Window Panes (emissive ramps up at night!)
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e8c,
    roughness: 0.18,
    metalness: 0.35,
    emissive: new THREE.Color(0xffd27d),
    emissiveIntensity: 0.04,
  });
  sharedNightHandles.windowMaterials.push(winMat);

  const isLongX = spec.width >= spec.depth;
  const longLen = isLongX ? spec.width : spec.depth;
  const shortLen = isLongX ? spec.depth : spec.width;

  const numBays = Math.max(2, Math.floor(longLen / 3.4));
  const bayWidth = (longLen - 2.2) / numBays;
  const winW = Math.min(2.1, bayWidth * 0.72);
  const winH = 1.35;

  const startFloor = spec.openGround ? 1 : 0;
  for (let f = startFloor; f < spec.floors; f++) {
    const wy = plinthH + f * floorHeight + floorHeight * 0.54;
    for (let b = 0; b < numBays; b++) {
      const offset = -longLen / 2 + 1.1 + bayWidth * (b + 0.5);
      // Skip center ground bay for entrance porch
      if (f === 0 && b === Math.floor(numBays / 2)) continue;

      if (isLongX) {
        const wFront = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.12), winMat);
        wFront.position.set(offset, wy, spec.depth / 2 + 0.04);
        group.add(wFront);

        const wBack = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.12), winMat);
        wBack.position.set(offset, wy, -spec.depth / 2 - 0.04);
        group.add(wBack);
      } else {
        const wRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, winH, winW), winMat);
        wRight.position.set(spec.width / 2 + 0.04, wy, offset);
        group.add(wRight);

        const wLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, winH, winW), winMat);
        wLeft.position.set(-spec.width / 2 - 0.04, wy, offset);
        group.add(wLeft);
      }
    }

    // End-wall accent windows
    if (shortLen >= 6) {
      if (isLongX) {
        const wE = new THREE.Mesh(new THREE.BoxGeometry(0.12, winH, shortLen * 0.42), winMat);
        wE.position.set(spec.width / 2 + 0.04, wy, 0);
        group.add(wE);
        const wW = new THREE.Mesh(new THREE.BoxGeometry(0.12, winH, shortLen * 0.42), winMat);
        wW.position.set(-spec.width / 2 - 0.04, wy, 0);
        group.add(wW);
      } else {
        const wS = new THREE.Mesh(new THREE.BoxGeometry(shortLen * 0.42, winH, 0.12), winMat);
        wS.position.set(0, wy, spec.depth / 2 + 0.04);
        group.add(wS);
        const wN = new THREE.Mesh(new THREE.BoxGeometry(shortLen * 0.42, winH, 0.12), winMat);
        wN.position.set(0, wy, -spec.depth / 2 - 0.04);
        group.add(wN);
      }
    }
  }

  // 5. Entrance Porch & Steps (when not openGround)
  if (!spec.openGround) {
    const porchDepth = 1.4;
    const porchWidth = Math.min(4.2, shortLen * 0.55);
    const porchRoof = new THREE.Mesh(
      new THREE.BoxGeometry(
        isLongX ? porchWidth : porchDepth,
        0.28,
        isLongX ? porchDepth : porchWidth
      ),
      bandMat
    );
    if (isLongX) {
      porchRoof.position.set(0, plinthH + floorHeight * 0.92, spec.depth / 2 + porchDepth / 2);
    } else {
      porchRoof.position.set(-spec.width / 2 - porchDepth / 2, plinthH + floorHeight * 0.92, 0);
    }
    porchRoof.castShadow = true;
    group.add(porchRoof);

    // Porch entry door (subtle glow)
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(isLongX ? 1.8 : 0.16, 2.1, isLongX ? 0.16 : 1.8),
      winMat
    );
    if (isLongX) {
      doorMesh.position.set(0, plinthH + 1.05, spec.depth / 2 + 0.05);
    } else {
      doorMesh.position.set(-spec.width / 2 - 0.05, plinthH + 1.05, 0);
    }
    group.add(doorMesh);
  }

  // 6. Pitched Hip Roof with Ribbed Texture + Contrasting Trim
  const roofTex = createRoofTexture(spec.roofColor, anisotropy);
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughness: 0.52,
    metalness: 0.12,
  });
  const roofGeom = createHipRoofGeometry(spec.width + 1.5, spec.depth + 1.5, roofH);
  const roofMesh = new THREE.Mesh(roofGeom, roofMat);
  roofMesh.position.y = plinthH + totalWallH + 0.1;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Roof Fascia / Eaves Trim
  const fasciaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.6,
  });
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 1.55, 0.22, spec.depth + 1.55),
    fasciaMat
  );
  fascia.position.y = plinthH + totalWallH + 0.05;
  group.add(fascia);

  // 7. Chanthra Blue Covered Walkway Annex (west side facing ลาน 10 ปี)
  if (spec.addAnnexWest) {
    const annexW = 3.2;
    const annexD = 30;
    const annexH = 3.2;
    const annexX = -spec.width / 2 - annexW / 2 - 1.2;
    const annexZ = -3;

    const annexPostMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const postGeom = new THREE.BoxGeometry(0.32, annexH, 0.32);
    for (let pz = -annexD / 2 + 1.5; pz <= annexD / 2 - 1.5; pz += 4.5) {
      const pL = new THREE.Mesh(postGeom, annexPostMat);
      pL.position.set(annexX - annexW / 2 + 0.3, annexH / 2, annexZ + pz);
      pL.castShadow = true;
      group.add(pL);
      const pR = new THREE.Mesh(postGeom, annexPostMat);
      pR.position.set(annexX + annexW / 2 - 0.3, annexH / 2, annexZ + pz);
      pR.castShadow = true;
      group.add(pR);
    }

    const annexRoof = new THREE.Mesh(
      createHipRoofGeometry(annexW + 0.8, annexD + 0.8, 1.3, 0.12),
      roofMat
    );
    annexRoof.position.set(annexX, annexH, annexZ);
    annexRoof.castShadow = true;
    annexRoof.receiveShadow = true;
    group.add(annexRoof);
  }

  // 8. Invisible Proxy Raycast Box for crisp, zero-lag hover/click picking
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 1.6, plinthH + totalWallH + roofH, spec.depth + 1.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.y = (plinthH + totalWallH + roofH) / 2;
  hitBox.userData.landmarkId = spec.id;
  hitBox.layers.set(1);
  group.add(hitBox);
  clickableMeshes.push(hitBox);

  return group;
}

/**
 * Low-poly Guardhouse (ป้อมยามหลังคาส้ม) at ประตูหน้า & ประตูข้าง
 */
export function createGuardHouse(
  id: string,
  x: number,
  z: number,
  anisotropy: number,
  sharedNightHandles: NightLightHandles
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.name = id;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.35, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 })
  );
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.7, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
  );
  body.position.y = 0.35 + 1.35;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.2,
    metalness: 0.3,
    emissive: new THREE.Color(0xfef08a),
    emissiveIntensity: 0.05,
  });
  sharedNightHandles.windowMaterials.push(winMat);

  const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.05, 3.5), winMat);
  winBand.position.y = 2.05;
  g.add(winBand);

  const roof = new THREE.Mesh(
    createHipRoofGeometry(4.6, 4.6, 1.8, 0.2),
    new THREE.MeshStandardMaterial({
      map: createRoofTexture('#ea580c', anisotropy),
      roughness: 0.5,
    })
  );
  roof.position.y = 3.05;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

/**
 * Wooden Gazebo (ศาลาพักผ่อน)
 */
export function createGazebo(x: number, z: number, anisotropy: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.4, 3.8),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 })
  );
  deck.position.y = 0.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const postGeom = new THREE.CylinderGeometry(0.12, 0.14, 2.4, 6);
  for (const px of [-1.5, 1.5]) {
    for (const pz of [-1.5, 1.5]) {
      const post = new THREE.Mesh(postGeom, postMat);
      post.position.set(px, 1.6, pz);
      post.castShadow = true;
      g.add(post);
    }
  }

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.1, 1.6, 4),
    new THREE.MeshStandardMaterial({
      map: createRoofTexture('#b45309', anisotropy),
      roughness: 0.65,
    })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.5;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

/**
 * Thai National Flagpole (เสาธงชาติไทย) with vertex-waving flag handle.
 */
export function createFlagpole(
  x: number,
  z: number,
  anisotropy: number,
  clickableMeshes: THREE.Object3D[]
): { group: THREE.Group; flagMesh: THREE.Mesh } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.7, 0.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 })
  );
  base.position.y = 0.3;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const step2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.95, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.7 })
  );
  step2.position.y = 0.85;
  g.add(step2);

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.22,
  });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 14.5, 10), poleMat);
  pole.position.y = 1.1 + 7.25;
  pole.castShadow = true;
  g.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.18 })
  );
  finial.position.y = 15.7;
  g.add(finial);

  // Flag geometry with enough X segments for smooth wind wave
  const flagGeom = new THREE.PlaneGeometry(3.4, 2.2, 14, 4);
  // Shift pivot to left edge
  flagGeom.translate(1.7, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({
    map: createThaiFlagTexture(anisotropy),
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const flagMesh = new THREE.Mesh(flagGeom, flagMat);
  flagMesh.position.set(0.08, 14.1, 0);
  flagMesh.castShadow = true;
  g.add(flagMesh);

  // Clickable collider
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 16, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 8;
  hit.userData.landmarkId = 'flagpole';
  hit.layers.set(1);
  g.add(hit);
  clickableMeshes.push(hit);

  return { group: g, flagMesh };
}

/**
 * Streetlamp with glowing bulb + optional PointLight for Night mode
 */
export function createStreetLamp(
  x: number,
  z: number,
  rotationY: number,
  sharedNightHandles: NightLightHandles,
  withRealLight: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotationY;

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.75,
    roughness: 0.35,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.45, 6), metalMat);
  base.position.y = 0.225;
  g.add(base);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), metalMat);
  post.position.y = 2.8;
  post.castShadow = true;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.1), metalMat);
  arm.position.set(0.55, 5.35, 0);
  g.add(arm);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    roughness: 0.2,
    emissive: new THREE.Color(0xffcf5c),
    emissiveIntensity: 0.05,
  });
  sharedNightHandles.lampBulbMaterials.push(bulbMat);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
  bulb.position.set(1.05, 5.18, 0);
  g.add(bulb);

  if (withRealLight) {
    const pt = new THREE.PointLight(0xffcb66, 0, 26, 1.6);
    pt.position.set(1.05, 4.9, 0);
    g.add(pt);
    sharedNightHandles.lampPointLights.push(pt);
  }

  return g;
}

/**
 * Instanced Low-Poly Trees for crisp performance & subtle color/scale variation
 */
export function createInstancedTrees(
  positions: Array<{ x: number; z: number; scale?: number }>
): THREE.Group {
  const group = new THREE.Group();
  const count = positions.length;

  const trunkGeom = new THREE.CylinderGeometry(0.22, 0.36, 2.0, 6);
  trunkGeom.translate(0, 1.0, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.9,
    flatShading: true,
  });

  const crownGeom = new THREE.IcosahedronGeometry(1.45, 0);
  crownGeom.translate(0, 2.9, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    flatShading: true,
  });

  const crownTopGeom = new THREE.IcosahedronGeometry(1.05, 0);
  crownTopGeom.translate(0.15, 4.05, -0.1);

  const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeom, crownMat, count);
  const crownTops = new THREE.InstancedMesh(crownTopGeom, crownMat, count);

  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  crownTops.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const greens = [0x2e7d32, 0x388e3c, 0x43a047, 0x2b6e2f, 0x4d8c37];

  positions.forEach((p, idx) => {
    const s = (p.scale ?? 1) * (0.86 + ((idx * 17) % 100) / 340);
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.y = (idx * 1.37) % (Math.PI * 2);
    dummy.scale.set(s, s * (0.94 + ((idx * 7) % 20) / 100), s);
    dummy.updateMatrix();

    trunks.setMatrixAt(idx, dummy.matrix);
    crowns.setMatrixAt(idx, dummy.matrix);
    crownTops.setMatrixAt(idx, dummy.matrix);

    color.setHex(greens[idx % greens.length]);
    crowns.setColorAt(idx, color);
    color.offsetHSL(0.01, 0.02, 0.05);
    crownTops.setColorAt(idx, color);
  });

  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  crownTops.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  if (crownTops.instanceColor) crownTops.instanceColor.needsUpdate = true;

  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  crownTops.computeBoundingSphere();

  group.add(trunks, crowns, crownTops);
  return group;
}

/**
 * Perimeter masonry fence with terracotta brick pillars around campus
 */
export function createPerimeterFence(): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.88 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xa85534, roughness: 0.82 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.7 });

  const addSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, len), wallMat);
    wall.position.set((x1 + x2) / 2, 0.75, (z1 + z2) / 2);
    wall.rotation.y = angle;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    // Brick pillars every ~7m
    const steps = Math.max(2, Math.round(len / 7));
    const pGeom = new THREE.BoxGeometry(0.76, 1.9, 0.76);
    const cGeom = new THREE.BoxGeometry(0.92, 0.18, 0.92);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const pillar = new THREE.Mesh(pGeom, pillarMat);
      pillar.position.set(px, 0.95, pz);
      pillar.castShadow = true;
      g.add(pillar);

      const cap = new THREE.Mesh(cGeom, capMat);
      cap.position.set(px, 1.96, pz);
      g.add(cap);
    }
  };

  // North wall
  addSegment(-6, -34, 52, -34);
  // West wall (behind อาคารจันทร)
  addSegment(-6, -34, -6, 30);
  // South wall (continuous)
  addSegment(-6, 30, 52, 30);
  // East wall (leaves space for straight entrance sign z=0.4..10 and main gate z=10..19)
  addSegment(52, -34, 52, 0.4);
  addSegment(52, 19, 52, 30);

  return g;
}

/**
 * Covered Multi-Purpose Sports Dome (โดมอเนกประสงค์ครอบสนามกีฬา)
 * Composite steel trusses, concrete footings, arched metal roof, skylight ridge, and night floodlights.
 */
export function createSportsDome(
  x: number,
  z: number,
  width: number,
  depth: number,
  sharedNightHandles: NightLightHandles,
  clickableMeshes: THREE.Object3D[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.name = 'sports_dome';

  const spanX = width + 1.4; // ~20.4m span
  const spanZ = depth + 1.2; // ~17.2m length
  const halfX = spanX / 2;
  const eaveH = 6.2;
  const crownRise = 3.4;

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.65,
    roughness: 0.35,
  });

  // 1. Structural Steel Columns & Concrete Footings along West & East sides
  const zStations = [-spanZ / 2 + 0.8, -spanZ / 6, spanZ / 6, spanZ / 2 - 0.8];
  const colGeom = new THREE.BoxGeometry(0.42, eaveH, 0.42);
  const footGeom = new THREE.BoxGeometry(0.85, 0.45, 0.85);

  for (const sx of [-halfX, halfX]) {
    for (const sz of zStations) {
      const foot = new THREE.Mesh(footGeom, plinthMat);
      foot.position.set(sx, 0.225, sz);
      foot.castShadow = true;
      foot.receiveShadow = true;
      g.add(foot);

      const col = new THREE.Mesh(colGeom, steelMat);
      col.position.set(sx, eaveH / 2 + 0.1, sz);
      col.castShadow = true;
      g.add(col);
    }
  }

  // Longitudinal eave beams connecting columns on West & East
  const beamGeom = new THREE.BoxGeometry(0.36, 0.36, spanZ);
  for (const sx of [-halfX, halfX]) {
    const beam = new THREE.Mesh(beamGeom, steelMat);
    beam.position.set(sx, eaveH, 0);
    beam.castShadow = true;
    g.add(beam);
  }

  // 2. Arched Curved Dome Roof Shell (ExtrudeGeometry along Z)
  const archShape = new THREE.Shape();
  const segs = 16;
  const overhang = 0.7;
  const outerHalfX = halfX + overhang;
  const thickness = 0.28;

  // Outer arch curve (parabolic arc)
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const px = -outerHalfX + t * (outerHalfX * 2);
    const norm = px / outerHalfX;
    const py = eaveH + crownRise * (1 - norm * norm);
    if (i === 0) archShape.moveTo(px, py);
    else archShape.lineTo(px, py);
  }
  // Inner arch return
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const px = -outerHalfX + t * (outerHalfX * 2);
    const norm = px / outerHalfX;
    const py = eaveH + crownRise * (1 - norm * norm) - thickness;
    archShape.lineTo(px, py);
  }
  archShape.closePath();

  const roofGeom = new THREE.ExtrudeGeometry(archShape, {
    depth: spanZ + 0.8,
    bevelEnabled: false,
    steps: 1,
  });
  roofGeom.translate(0, 0, -(spanZ + 0.8) / 2);

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0, // Clean architectural off-white/silver metal roof
    roughness: 0.42,
    metalness: 0.32,
  });
  const roofMesh = new THREE.Mesh(roofGeom, roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  g.add(roofMesh);

  // 3. Accent Blue Side Fascia Bands & Translucent Skylight Crown
  const skylightGeom = new THREE.BoxGeometry(3.2, 0.18, spanZ + 0.85);
  const skylightMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
  });
  const skylight = new THREE.Mesh(skylightGeom, skylightMat);
  skylight.position.set(0, eaveH + crownRise + 0.04, 0);
  g.add(skylight);

  const trimGeom = new THREE.BoxGeometry(0.45, 0.42, spanZ + 0.85);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7, // School sky-blue accent trim
    roughness: 0.45,
    metalness: 0.25,
  });
  for (const sx of [-outerHalfX, outerHalfX]) {
    const trim = new THREE.Mesh(trimGeom, trimMat);
    trim.position.set(sx, eaveH - 0.12, 0);
    g.add(trim);
  }

  // 4. Curved Steel Arch Trusses underneath roof at each column station
  const archPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const px = -halfX + t * (halfX * 2);
    const norm = px / outerHalfX;
    const py = eaveH + crownRise * (1 - norm * norm) - 0.36;
    archPoints.push(new THREE.Vector3(px, py, 0));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPoints);
  const trussGeom = new THREE.TubeGeometry(archCurve, 14, 0.16, 6, false);

  for (const sz of zStations) {
    const truss = new THREE.Mesh(trussGeom, steelMat);
    truss.position.z = sz;
    g.add(truss);
  }

  // 5. Interior Ceiling LED Floodlights (glow warmly at night)
  const domeBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    roughness: 0.2,
    emissive: new THREE.Color(0xffdf7a),
    emissiveIntensity: 0.05,
  });
  sharedNightHandles.lampBulbMaterials.push(domeBulbMat);

  for (const lz of [-3.6, 3.6]) {
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.6), domeBulbMat);
    fixture.position.set(0, eaveH + crownRise - 0.45, lz);
    g.add(fixture);

    const pt = new THREE.PointLight(0xffdf85, 0, 28, 1.5);
    pt.position.set(0, eaveH + crownRise - 0.8, lz);
    g.add(pt);
    sharedNightHandles.lampPointLights.push(pt);
  }

  // 6. Clickable Proxy Box for the Sports Dome
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(spanX + 1, eaveH + crownRise, spanZ + 1),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = (eaveH + crownRise) / 2;
  hit.userData.landmarkId = 'right_field';
  hit.layers.set(1);
  g.add(hit);
  clickableMeshes.push(hit);

  return g;
}

