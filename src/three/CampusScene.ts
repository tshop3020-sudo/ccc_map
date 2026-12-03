import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_LANDMARKS,
  OVERVIEW_CAMERA,
  type CampusLandmark,
} from '../data/campusData';
import {
  createLowPolyBuilding,
  createGuardHouse,
  createGazebo,
  createFlagpole,
  createStreetLamp,
  createInstancedTrees,
  createPerimeterFence,
  createSportsDome,
  type NightLightHandles,
} from './buildingFactory';
import {
  createFootballFieldTexture,
  createRoadTexture,
  createEntranceSignTexture,
} from './textures';

const _vec3 = new THREE.Vector3();
const _dayColor = new THREE.Color(0x9bd6ff);
const _sunsetColor = new THREE.Color(0xff9e6d);
const _nightColor = new THREE.Color(0x0b1528);
const _skyColor = new THREE.Color();

const _daySunColor = new THREE.Color(0xfff4dc);
const _sunsetSunColor = new THREE.Color(0xff8e47);
const _nightMoonColor = new THREE.Color(0x6488cc);

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface CampusSceneCallbacks {
  onSelectLandmark: (id: string | null) => void;
  onCameraUnlocked: () => void;
  onProjectLabels: (projected: ProjectedLabel[]) => void;
}

export class CampusSceneManager {
  private container: HTMLElement;
  private callbacks: CampusSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private nightHandles: NightLightHandles = {
    windowMaterials: [],
    lampBulbMaterials: [],
    lampPointLights: [],
    signEmissiveMaterials: [],
  };
  private starPoints: THREE.Points;
  private clouds: THREE.Group;
  private flagMesh: THREE.Mesh | null = null;
  private clickableMeshes: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  // Camera transition targets (null = manual / unlocked)
  private desiredCamPos: THREE.Vector3 | null = null;
  private desiredTarget: THREE.Vector3 | null = null;
  private timeOfDay = 0.12; // 0 = bright noon, 0.5 = sunset, 1 = night

  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  constructor(container: HTMLElement, callbacks: CampusSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Software WebGL guard
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd6ff);
    this.scene.fog = new THREE.FogExp2(0x9bd6ff, 0.0026);

    // Studio Environment Reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      44,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      600
    );
    this.camera.position.set(...OVERVIEW_CAMERA.position);

    // Controls: Full 360 rotation, smooth zoom & pan
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...OVERVIEW_CAMERA.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.minPolarAngle = 0.08;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 175;
    this.controls.screenSpacePanning = false;

    // Immediately unlock scripted camera fly-to when user grabs controls
    this.controls.addEventListener('start', () => {
      if (this.desiredCamPos || this.desiredTarget) {
        this.desiredCamPos = null;
        this.desiredTarget = null;
        this.callbacks.onCameraUnlocked();
      }
    });

    // 3-Point + Hemisphere Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b6e35, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 1.9);
    this.sunLight.position.set(62, 84, 52);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -64;
    this.sunLight.shadow.camera.right = 64;
    this.sunLight.shadow.camera.top = 64;
    this.sunLight.shadow.camera.bottom = -64;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 230;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    this.fillLight.position.set(-60, 42, -55);
    this.scene.add(this.fillLight);

    // Raycaster layer 1
    this.raycaster.layers.set(1);

    // Build Sky Stars & Clouds
    this.starPoints = this.buildStars();
    this.scene.add(this.starPoints);
    this.clouds = this.buildClouds();
    this.scene.add(this.clouds);

    // Build Entire Campus Geometry
    this.buildCampusWorld();

    // Apply initial lighting
    this.setTimeOfDay(this.timeOfDay);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);

    // Start render loop
    this.tick();
  }

  private buildStars(): THREE.Points {
    const count = 450;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 180 + Math.random() * 90;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 20;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    return new THREE.Points(geom, mat);
  }

  private buildClouds(): THREE.Group {
    const group = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true,
      transparent: true,
      opacity: 0.9,
    });
    const puffGeom = new THREE.IcosahedronGeometry(3.2, 0);
    const cloudCoords = [
      [-35, 42, -55],
      [25, 46, -68],
      [78, 40, -20],
      [-25, 44, 48],
      [55, 48, 55],
    ];
    cloudCoords.forEach(([cx, cy, cz], idx) => {
      const c = new THREE.Group();
      c.position.set(cx, cy, cz);
      for (let i = 0; i < 4; i++) {
        const puff = new THREE.Mesh(puffGeom, cloudMat);
        puff.position.set((i - 1.5) * 2.5, (i % 2) * 0.9, (i % 3) * 0.8);
        puff.scale.setScalar(0.75 + ((idx + i) % 3) * 0.25);
        c.add(puff);
      }
      group.add(c);
    });
    return group;
  }

  private buildCampusWorld() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Extended Suburban Ground Horizon Plane (y = -0.12)
    const outerGround = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 520),
      new THREE.MeshStandardMaterial({ color: 0x5c8d4a, roughness: 0.96 })
    );
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.12;
    outerGround.receiveShadow = true;
    this.scene.add(outerGround);

    // 2. Campus Paved Concrete / Courtyard Base (X: -6..52, Z: -34..30)
    const campusPad = new THREE.Mesh(
      new THREE.BoxGeometry(58, 0.2, 64),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 })
    );
    campusPad.position.set(23, -0.08, -2);
    campusPad.receiveShadow = true;
    this.scene.add(campusPad);

    // Lighter courtyard walkway
    const walkwayMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.85 });
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(54, 0.04, 58), walkwayMat);
    walkway.position.set(23, 0.01, -2);
    walkway.receiveShadow = true;
    this.scene.add(walkway);

    // 3. Roads (ถนนซุปเปอร์ & ถนนทิศใต้)
    const highwayTex = createRoadTexture(maxAniso, 4);
    highwayTex.repeat.set(1, 6);
    const superHighway = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 150),
      new THREE.MeshStandardMaterial({ map: highwayTex, roughness: 0.85 })
    );
    superHighway.rotation.x = -Math.PI / 2;
    superHighway.position.set(62, 0.02, -2);
    superHighway.receiveShadow = true;
    this.scene.add(superHighway);

    // Invisible click box for ถนนซุปเปอร์
    const highwayHit = new THREE.Mesh(
      new THREE.BoxGeometry(14, 3, 90),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    highwayHit.position.set(62, 1.5, -2);
    highwayHit.userData.landmarkId = 'superhighway';
    highwayHit.layers.set(1);
    this.scene.add(highwayHit);
    this.clickableMeshes.push(highwayHit);

    // Blue canal strip right beside ถนนซุปเปอร์
    const canal = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.12, 150),
      new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        roughness: 0.15,
        metalness: 0.1,
        clearcoat: 0.9,
      })
    );
    canal.position.set(53.8, -0.02, -2);
    canal.receiveShadow = true;
    this.scene.add(canal);

    // South road along bottom fence
    const southRoadTex = createRoadTexture(maxAniso, 2);
    southRoadTex.repeat.set(1, 5);
    const southRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 96),
      new THREE.MeshStandardMaterial({ map: southRoadTex, roughness: 0.85 })
    );
    southRoad.rotation.x = -Math.PI / 2;
    southRoad.rotation.z = Math.PI / 2;
    southRoad.position.set(22, 0.018, 37);
    southRoad.receiveShadow = true;
    this.scene.add(southRoad);

    // Bridge apron from ประตูหน้า over canal onto ถนนซุปเปอร์
    const mainBridge = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.14, 9),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 })
    );
    mainBridge.position.set(53.5, 0.02, 14.5);
    mainBridge.receiveShadow = true;
    this.scene.add(mainBridge);

    // 4. Sports Field & Fountain Garden (y = 0.04+ so no Z-fighting)
    const rightFieldTex = createFootballFieldTexture(maxAniso, 'สนามกีฬา');
    const rightField = new THREE.Mesh(
      new THREE.PlaneGeometry(19, 16),
      new THREE.MeshStandardMaterial({ map: rightFieldTex, roughness: 0.88 })
    );
    rightField.rotation.x = -Math.PI / 2;
    rightField.position.set(25, 0.05, -2);
    rightField.receiveShadow = true;
    this.scene.add(rightField);

    const rightFieldHit = new THREE.Mesh(
      new THREE.BoxGeometry(19, 2, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    rightFieldHit.position.set(25, 1, -2);
    rightFieldHit.userData.landmarkId = 'right_field';
    rightFieldHit.layers.set(1);
    this.scene.add(rightFieldHit);
    this.clickableMeshes.push(rightFieldHit);

    // Middle-right garden lawn
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3f8f34, roughness: 0.94 });
    const gardenLawn = new THREE.Mesh(new THREE.BoxGeometry(14, 0.06, 18), lawnMat);
    gardenLawn.position.set(43, 0.04, -2);
    gardenLawn.receiveShadow = true;
    this.scene.add(gardenLawn);

    // Round Blue Water Tank / Fountain in garden
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(2.0, 2.0, 0.9, 14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 })
    );
    wall.position.set(43.5, 0.45, -4);
    wall.castShadow = true;
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.92, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.1, clearcoat: 1 })
    );
    water.position.set(43.5, 0.46, -4);
    this.scene.add(wall, water);

    // Two blue-roofed tents in middle-right garden
    for (const tx of [40.5, 43.8]) {
      const tent = new THREE.Mesh(
        new THREE.ConeGeometry(1.7, 1.2, 4),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 })
      );
      tent.rotation.y = Math.PI / 4;
      tent.position.set(tx, 2.4, 4.2);
      tent.castShadow = true;
      const pole = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.8, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.8 })
      );
      pole.position.set(tx, 0.9, 4.2);
      this.scene.add(tent, pole);
    }

    // Covered Sports Dome over the sports field
    this.scene.add(
      createSportsDome(
        25,
        -2,
        19,
        16,
        this.nightHandles,
        this.clickableMeshes
      )
    );

    // Small ceremony shelter (ศาลา) at south edge of sports dome
    this.scene.add(createGazebo(25.2, 8.8, maxAniso));

    // 5. All School Buildings (Center + East/Right Zone)
    const buildings = [
      // Center-Left Spine: อาคาร จันทร (3 floors, bright blue roof)
      {
        id: 'chanthra',
        x: 2,
        z: -2,
        width: 9,
        depth: 46,
        floors: 3,
        roofColor: '#1d4ed8',
      },
      // Top-Right: อาคารโรงอาหาร (Lime Green roof, open-air ground floor)
      {
        id: 'canteen',
        x: 23,
        z: -28,
        width: 22,
        depth: 8,
        floors: 2,
        roofColor: '#84cc16',
        openGround: true,
      },
      // Upper-Right: อาคารมรกต (Crimson Red roof, 3 floors)
      {
        id: 'morakot',
        x: 23,
        z: -17,
        width: 24,
        depth: 9,
        floors: 3,
        roofColor: '#dc2626',
      },
      // Far Upper-Right: อาคารสมบูรณ์ (Golden Amber roof)
      {
        id: 'somboon',
        x: 42,
        z: -17,
        width: 12,
        depth: 8,
        floors: 2,
        roofColor: '#eab308',
      },
      // Bottom-Left (facing from main gate): อาคาร ED-TECH (Burnt Orange roof)
      {
        id: 'edtech',
        x: 17,
        z: 18,
        width: 15,
        depth: 8,
        floors: 2,
        roofColor: '#ea580c',
      },
      // Bottom-Left (facing from main gate): อาคารอำนวยการ (Golden Yellow roof)
      {
        id: 'admin',
        x: 35,
        z: 18,
        width: 17,
        depth: 9,
        floors: 2,
        roofColor: '#f59e0b',
      },
    ];

    buildings.forEach((b) => {
      const meshGroup = createLowPolyBuilding(
        b,
        maxAniso,
        this.nightHandles,
        this.clickableMeshes
      );
      this.scene.add(meshGroup);
    });

    // 6. Thai Flagpole (เสาธงชาติไทย) placed right beside the gazebo (ศาลา)
    const { group: flagpoleGroup, flagMesh } = createFlagpole(
      21.2,
      8.8,
      maxAniso,
      this.clickableMeshes
    );
    this.flagMesh = flagMesh;
    this.scene.add(flagpoleGroup);

    // 7. Guardhouse & Main Gate (ประตูหน้า)
    this.scene.add(createGuardHouse('guard_main', 47, 19, maxAniso, this.nightHandles));

    const mainGateHit = new THREE.Mesh(
      new THREE.BoxGeometry(10, 6, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mainGateHit.position.set(50, 3, 14.5);
    mainGateHit.userData.landmarkId = 'main_gate';
    mainGateHit.layers.set(1);
    this.scene.add(mainGateHit);
    this.clickableMeshes.push(mainGateHit);

    // 8. Architectural Entrance Sign "พณิชยการเชียงใหม่" at ประตูหน้า facing ถนนซุปเปอร์
    this.buildEntranceSign(maxAniso);

    // 9. Perimeter Fence (รอบรั้ว)
    this.scene.add(createPerimeterFence());

    // 10. Streetlamps along ถนนซุปเปอร์, South Road & Central Walkways
    const lampSpecs: Array<[number, number, number, boolean]> = [
      // Along ถนนซุปเปอร์ (facing highway)
      [55.2, -26, 0, false],
      [55.2, -10, 0, true],
      [55.2, -2, 0, true],
      [55.2, 22, 0, true],
      // Along South Road
      [4, 31.5, -Math.PI / 2, true],
      [28, 31.5, -Math.PI / 2, true],
      [46, 31.5, -Math.PI / 2, false],
      // Campus internal walkways
      [9.5, -14, 0, true],
      [9.5, 8, 0, true],
      [35, 9, Math.PI / 2, true],
    ];
    lampSpecs.forEach(([lx, lz, rot, hasLight]) => {
      this.scene.add(createStreetLamp(lx, lz, rot, this.nightHandles, hasLight));
    });

    // 11. Instanced Trees around perimeter & courtyard
    const treePositions: Array<{ x: number; z: number; scale?: number }> = [
      // Behind อาคารจันทร along west fence
      { x: -3.8, z: -26, scale: 1.0 },
      { x: -3.8, z: -12, scale: 1.05 },
      { x: -3.8, z: 4, scale: 1.0 },
      { x: -3.8, z: 20, scale: 1.05 },
      // South fence tree line (below ED-TECH & Admin)
      { x: 10, z: 26, scale: 1.05 },
      { x: 16, z: 26, scale: 1.05 },
      { x: 22, z: 26, scale: 1.05 },
      { x: 28, z: 26, scale: 1.05 },
      { x: 34, z: 26, scale: 1.05 },
      { x: 40, z: 26, scale: 1.05 },
      { x: 46, z: 26, scale: 1.05 },
      // East fence tree line (along ถนนซุปเปอร์, clear of sign)
      { x: 49.5, z: -26, scale: 1.0 },
      { x: 49.5, z: -20, scale: 1.0 },
      { x: 49.5, z: -12, scale: 1.0 },
      { x: 49.5, z: -6, scale: 1.0 },
      { x: 49.5, z: -1, scale: 1.0 },
      // Courtyard trees around Morakot & Sports Dome (kept clear of dome columns)
      { x: 13, z: -10.5, scale: 1.1 },
      { x: 20, z: -10.5, scale: 1.1 },
      { x: 32, z: -10.5, scale: 1.1 },
      { x: 12.2, z: 7.5, scale: 1.05 },
      { x: 37.8, z: 2.5, scale: 1.05 },
    ];
    this.scene.add(createInstancedTrees(treePositions));
  }

  private buildEntranceSign(anisotropy: number) {
    const signGroup = new THREE.Group();
    // Aligned dead-straight along the East perimeter (X = 52), connecting seamlessly to fence at z=0.4 and main gate at z=10
    signGroup.position.set(52.0, 0, 5.2);
    signGroup.rotation.y = Math.PI / 2;

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.75, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 })
    );
    base.position.y = 0.375;
    base.castShadow = true;
    base.receiveShadow = true;
    signGroup.add(base);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.65 });
    for (const px of [-4.45, 4.45]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, 0.85), pillarMat);
      col.position.set(px, 2.2, 0);
      col.castShadow = true;
      signGroup.add(col);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.18, 1.0), capMat);
      cap.position.set(px, 4.08, 0);
      signGroup.add(cap);
    }

    const dayTex = createEntranceSignTexture(anisotropy, false);
    const glowTex = createEntranceSignTexture(anisotropy, true);
    const boardFaceMat = new THREE.MeshStandardMaterial({
      map: dayTex,
      emissiveMap: glowTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.08,
      roughness: 0.35,
      metalness: 0.15,
    });
    const boardEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x172554,
      roughness: 0.5,
      metalness: 0.2,
    });
    this.nightHandles.signEmissiveMaterials.push(boardFaceMat);

    // Apply sign texture only to front (+Z) and back (-Z) faces so top/sides stay clean solid navy
    const board = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.2, 0.44), [
      boardEdgeMat,
      boardEdgeMat,
      boardEdgeMat,
      boardEdgeMat,
      boardFaceMat,
      boardFaceMat,
    ]);
    board.position.y = 2.65;
    board.castShadow = true;
    signGroup.add(board);

    this.scene.add(signGroup);
  }

  public setTimeOfDay(value: number) {
    this.timeOfDay = THREE.MathUtils.clamp(value, 0, 1);
    const t = this.timeOfDay;

    // Sky & Fog blend: 0..0.5 (Day -> Sunset), 0.5..1 (Sunset -> Night)
    if (t <= 0.5) {
      const k = t / 0.5;
      _skyColor.copy(_dayColor).lerp(_sunsetColor, k);
      this.sunLight.color.copy(_daySunColor).lerp(_sunsetSunColor, k);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.9, 1.25, k);
      this.sunLight.position.set(
        THREE.MathUtils.lerp(62, -75, k),
        THREE.MathUtils.lerp(84, 28, k),
        THREE.MathUtils.lerp(52, 42, k)
      );
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.88, 0.55, k);
      this.fillLight.intensity = THREE.MathUtils.lerp(0.45, 0.35, k);
    } else {
      const k = (t - 0.5) / 0.5;
      _skyColor.copy(_sunsetColor).lerp(_nightColor, k);
      this.sunLight.color.copy(_sunsetSunColor).lerp(_nightMoonColor, k);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.25, 0.42, k);
      this.sunLight.position.set(
        THREE.MathUtils.lerp(-75, -45, k),
        THREE.MathUtils.lerp(28, 72, k),
        THREE.MathUtils.lerp(42, -40, k)
      );
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.55, 0.24, k);
      this.fillLight.intensity = THREE.MathUtils.lerp(0.35, 0.18, k);
    }

    (this.scene.background as THREE.Color).copy(_skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyColor);
      this.scene.fog.density = THREE.MathUtils.lerp(0.0024, 0.0042, t);
    }

    // Night illumination ramp (starts turning on around sunset t > 0.42)
    const nightGlow = THREE.MathUtils.smoothstep(t, 0.4, 0.88);

    this.nightHandles.windowMaterials.forEach((m) => {
      m.emissiveIntensity = 0.04 + nightGlow * 2.1;
    });
    this.nightHandles.lampBulbMaterials.forEach((m) => {
      m.emissiveIntensity = 0.05 + nightGlow * 3.5;
    });
    this.nightHandles.lampPointLights.forEach((pt) => {
      pt.intensity = nightGlow * 26;
    });
    this.nightHandles.signEmissiveMaterials.forEach((m) => {
      m.emissiveIntensity = 0.08 + nightGlow * 1.45;
    });

    // Stars & Clouds visibility
    (this.starPoints.material as THREE.PointsMaterial).opacity = THREE.MathUtils.smoothstep(
      t,
      0.58,
      0.95
    );
    this.clouds.visible = t < 0.85;
  }

  public focusLandmark(landmark: CampusLandmark) {
    this.desiredCamPos = new THREE.Vector3(...landmark.cameraPos);
    this.desiredTarget = new THREE.Vector3(...landmark.targetPos);
  }

  public resetOverview() {
    this.desiredCamPos = new THREE.Vector3(...OVERVIEW_CAMERA.position);
    this.desiredTarget = new THREE.Vector3(...OVERVIEW_CAMERA.target);
  }

  public unlockCamera() {
    this.desiredCamPos = null;
    this.desiredTarget = null;
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist > 6) return; // Was a drag/orbit, not a click

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.landmarkId as string | undefined;
      if (id) {
        this.callbacks.onSelectLandmark(id);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private projectLabels() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const projected: ProjectedLabel[] = CAMPUS_LANDMARKS.map((lm) => {
      _vec3.set(lm.labelPos[0], lm.labelPos[1], lm.labelPos[2]);
      _vec3.project(this.camera);
      const visible = _vec3.z > -1 && _vec3.z < 1;
      return {
        id: lm.id,
        x: ((_vec3.x + 1) / 2) * w,
        y: ((-_vec3.y + 1) / 2) * h,
        visible,
      };
    });
    this.callbacks.onProjectLabels(projected);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.elapsedTime;

    // 1. Animate Thai Flag gentle wave
    if (this.flagMesh) {
      const posAttr = this.flagMesh.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const wave = Math.sin(x * 1.9 - elapsed * 4.5) * (x / 3.4) * 0.24;
        posAttr.setZ(i, wave);
      }
      posAttr.needsUpdate = true;
    }

    // 2. Drift clouds gently
    this.clouds.children.forEach((c, idx) => {
      c.position.x += dt * (0.45 + idx * 0.08);
      if (c.position.x > 110) c.position.x = -110;
    });

    // 3. Smooth exponential camera damping when flying to a landmark
    if (this.desiredCamPos && this.desiredTarget) {
      const lambda = 4.8;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.desiredCamPos.x,
        lambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.desiredCamPos.y,
        lambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.desiredCamPos.z,
        lambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.desiredTarget.x,
        lambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.desiredTarget.y,
        lambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.desiredTarget.z,
        lambda,
        dt
      );

      if (
        this.camera.position.distanceTo(this.desiredCamPos) < 0.25 &&
        this.controls.target.distanceTo(this.desiredTarget) < 0.15
      ) {
        this.desiredCamPos = null;
        this.desiredTarget = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.projectLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.controls.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
