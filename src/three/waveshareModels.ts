import * as THREE from 'three';
import type { Esp32State, WaveshareComponentId } from '../types/micropython';
import {
  createWavesharePcbTexture,
  EpaperCanvasScreen,
  LcdCanvasScreen,
} from './textures';

export interface WaveshareWorkbenchRig {
  deckGroup: THREE.Group;
  moduleGroups: Record<WaveshareComponentId, THREE.Group>;
  wireGroups: Record<WaveshareComponentId, THREE.Group>;
  epaperScreen: EpaperCanvasScreen;
  rlcdScreen: LcdCanvasScreen;
  spiLcdScreen: LcdCanvasScreen;
  qspiLcdScreen: LcdCanvasScreen;
  rgbLcdScreen: LcdCanvasScreen;
  mipiLcdScreen: LcdCanvasScreen;
  relayLedMat: THREE.MeshStandardMaterial;
  relayLedLight: THREE.PointLight;
  relayIndicatorMesh: THREE.Mesh;
  servoArmGroup: THREE.Group;
  targetServoRad: number;
  currentServoRad: number;
  setMountedModules: (mounted: WaveshareComponentId[]) => void;
  updateState: (espState: Esp32State) => void;
  stepAnimations: (dt: number) => boolean;
  dispose: () => void;
}

function tagModule(
  obj: THREE.Object3D,
  componentId: WaveshareComponentId,
  label: string
): void {
  obj.traverse((child) => {
    child.userData.componentId = componentId;
    child.userData.componentLabel = label;
  });
}

export function buildWaveshareDeckRig(
  clickables: THREE.Object3D[]
): WaveshareWorkbenchRig {
  const deckGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared PBR materials
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6be53,
      metalness: 0.88,
      roughness: 0.22,
    })
  );
  const silverMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.25,
    })
  );
  const darkPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1f26,
      roughness: 0.6,
      metalness: 0.08,
    })
  );
  const glassBezelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f16,
      roughness: 0.14,
      metalness: 0.2,
    })
  );
  const whitePlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.42,
      metalness: 0.04,
    })
  );
  const copperFlexMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.34,
      metalness: 0.48,
    })
  );
  const wsEdgeBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x093c7d,
      roughness: 0.46,
      metalness: 0.14,
    })
  );

  // Rear Waveshare Expansion Carrier Deck + Anodized Bridge Rails (Tier 2: Z = -4.35)
  const deckBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18212b,
      roughness: 0.54,
      metalness: 0.22,
    })
  );
  const deckPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.6, 0.18, 2.5)),
    deckBaseMat
  );
  deckPlate.position.set(0, 0.11, -4.35);
  deckPlate.castShadow = true;
  deckPlate.receiveShadow = true;
  deckGroup.add(deckPlate);

  // Bridge joiner rails linking main ESP32 plate (Z=-3.1) to Waveshare Expansion Deck (Z=-4.35)
  for (const bx of [-3.6, 0, 3.6]) {
    const rail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.12, 0.72)),
      silverMat
    );
    rail.position.set(bx, 0.12, -3.12);
    rail.castShadow = true;
    deckGroup.add(rail);
  }

  // Waveshare Expansion Deck accent strip along front edge
  const deckStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b4ea2,
      roughness: 0.35,
      metalness: 0.2,
    })
  );
  const deckStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.2, 0.025, 0.1)),
    deckStripMat
  );
  deckStrip.position.set(0, 0.21, -3.22);
  deckGroup.add(deckStrip);

  // Tier 3: Waveshare RLCD + SPI/QSPI/RGB/MIPI Display Busbar Rack (Z = -6.85)
  const displayRackGroup = new THREE.Group();
  const displayRackBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(11.6, 0.2, 2.2)),
    deckBaseMat
  );
  displayRackBase.position.set(0.08, 0.12, -6.85);
  displayRackBase.castShadow = true;
  displayRackBase.receiveShadow = true;
  displayRackGroup.add(displayRackBase);

  for (const bx of [-3.8, -1.2, 1.4, 4.0]) {
    const bridgeRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.36, 0.12, 0.65)),
      silverMat
    );
    bridgeRail.position.set(bx, 0.12, -5.65);
    bridgeRail.castShadow = true;
    displayRackGroup.add(bridgeRail);
  }

  const displayRackStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(11.2, 0.028, 0.1)),
    deckStripMat
  );
  displayRackStrip.position.set(0.08, 0.23, -5.85);
  displayRackGroup.add(displayRackStrip);
  deckGroup.add(displayRackGroup);

  const wireGroups: Record<WaveshareComponentId, THREE.Group> = {
    'ws-epaper': new THREE.Group(),
    'ws-bme280': new THREE.Group(),
    'ws-relay': new THREE.Group(),
    'ws-servo': new THREE.Group(),
    'ws-rlcd': new THREE.Group(),
    'ws-lcd-spi': new THREE.Group(),
    'ws-lcd-qspi': new THREE.Group(),
    'ws-lcd-rgb': new THREE.Group(),
    'ws-lcd-mipi': new THREE.Group(),
  };

  const addJumperWire = (
    modId: WaveshareComponentId,
    from: [number, number, number],
    via: [number, number, number],
    to: [number, number, number],
    color: number
  ) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...from),
      new THREE.Vector3(...via),
      new THREE.Vector3(...to),
    ]);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 22, 0.025, 8, false));
    const tubeMat = track(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.42,
        metalness: 0.05,
      })
    );
    const wire = new THREE.Mesh(tubeGeo, tubeMat);
    wire.castShadow = true;
    wireGroups[modId].add(wire);
  };

  // =========================================================================
  // 1. Waveshare 1.54" e-Paper Module (V2) — X = -3.45, Z = -4.35
  // =========================================================================
  const epaperGroup = new THREE.Group();
  epaperGroup.position.set(-3.45, 0.3, -4.35);

  const epdStandoffGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 6));
  for (const [sx, sz] of [
    [-0.95, -0.82],
    [0.95, -0.82],
    [-0.95, 0.82],
    [0.95, 0.82],
  ]) {
    const st = new THREE.Mesh(epdStandoffGeo, goldMat);
    st.position.set(sx, -0.05, sz);
    epaperGroup.add(st);
  }

  const epdPcbTex = track(
    createWavesharePcbTexture('1.54" e-Paper V2', '200x200 SPI', ['CS', 'DC', 'RST', 'BUSY'])
  );
  const epdTopMat = track(
    new THREE.MeshStandardMaterial({ map: epdPcbTex, roughness: 0.4, metalness: 0.16 })
  );
  const epdPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.15, 0.08, 1.9)),
    [wsEdgeBlueMat, wsEdgeBlueMat, epdTopMat, wsEdgeBlueMat, wsEdgeBlueMat, wsEdgeBlueMat]
  );
  epdPcb.castShadow = true;
  epdPcb.receiveShadow = true;
  epaperGroup.add(epdPcb);

  const epdBezel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.52, 0.06, 1.52)),
    whitePlasticMat
  );
  epdBezel.position.set(-0.1, 0.065, -0.06);
  epdBezel.castShadow = true;
  epaperGroup.add(epdBezel);

  const epaperScreen = new EpaperCanvasScreen();
  const epdFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: epaperScreen.texture,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const epdFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.36, 1.36)), epdFaceMat);
  epdFace.rotation.x = -Math.PI / 2;
  epdFace.position.set(-0.1, 0.098, -0.06);
  epaperGroup.add(epdFace);

  const fpcRibbon = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.03, 0.62)), copperFlexMat);
  fpcRibbon.position.set(0.74, 0.055, -0.05);
  epaperGroup.add(fpcRibbon);

  const jstSocket = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.16, 0.84)),
    whitePlasticMat
  );
  jstSocket.position.set(0.9, 0.1, 0.12);
  epaperGroup.add(jstSocket);

  tagModule(epaperGroup, 'ws-epaper', 'Waveshare 1.54" e-Paper Module (V2)');
  clickables.push(epaperGroup);
  deckGroup.add(epaperGroup);

  addJumperWire('ws-epaper', [-2.55, 0.4, -3.55], [-2.55, 1.15, -2.5], [-1.31, 0.46, -1.14], 0x3b82f6);
  addJumperWire('ws-epaper', [-2.75, 0.4, -3.55], [-2.75, 1.05, -2.4], [-1.31, 0.46, -0.91], 0xfacc15);

  // =========================================================================
  // 2. Waveshare BME280 Environmental Sensor — X = -1.15, Z = -4.35
  // =========================================================================
  const bmeGroup = new THREE.Group();
  bmeGroup.position.set(-1.15, 0.3, -4.35);

  const bmePcbTex = track(
    createWavesharePcbTexture('BME280 SENSOR', 'I2C 0x76', ['VCC', 'GND', 'SDA', 'SCL'])
  );
  const bmeTopMat = track(
    new THREE.MeshStandardMaterial({ map: bmePcbTex, roughness: 0.4, metalness: 0.16 })
  );
  const bmePcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.58, 0.08, 1.58)),
    [wsEdgeBlueMat, wsEdgeBlueMat, bmeTopMat, wsEdgeBlueMat, wsEdgeBlueMat, wsEdgeBlueMat]
  );
  bmePcb.castShadow = true;
  bmePcb.receiveShadow = true;
  bmeGroup.add(bmePcb);

  const bmeSensorCap = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.1, 0.36)), silverMat);
  bmeSensorCap.position.set(0, 0.09, -0.05);
  bmeSensorCap.castShadow = true;
  bmeGroup.add(bmeSensorCap);

  const bmeVent = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16)),
    darkPlasticMat
  );
  bmeVent.position.set(0.06, 0.142, -0.05);
  bmeGroup.add(bmeVent);

  const bmeJst = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.15, 0.24)), whitePlasticMat);
  bmeJst.position.set(0, 0.11, 0.54);
  bmeGroup.add(bmeJst);

  const pinGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 0.2, 8));
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(pinGeo, goldMat);
    p.position.set(-0.24 + i * 0.16, 0.12, 0.68);
    bmeGroup.add(p);
  }

  tagModule(bmeGroup, 'ws-bme280', 'Waveshare BME280 Sensor (I2C 0x76)');
  clickables.push(bmeGroup);
  deckGroup.add(bmeGroup);

  addJumperWire('ws-bme280', [-1.07, 0.42, -3.67], [-1.05, 1.18, -2.3], [-1.31, 0.46, -0.68], 0x38bdf8);
  addJumperWire('ws-bme280', [-0.91, 0.42, -3.67], [-0.92, 1.08, -2.18], [-1.31, 0.46, -0.45], 0xa855f7);

  // =========================================================================
  // 3. Waveshare 1-Ch Opto-Isolated Relay Module — X = +1.15, Z = -4.35
  // =========================================================================
  const relayGroup = new THREE.Group();
  relayGroup.position.set(1.15, 0.3, -4.35);

  const relayPcbTex = track(
    createWavesharePcbTexture('1-CH RELAY', '10A 250V OPTO', ['VCC', 'GND', 'IN1'])
  );
  const relayTopMat = track(
    new THREE.MeshStandardMaterial({ map: relayPcbTex, roughness: 0.4, metalness: 0.16 })
  );
  const relayPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.96, 0.08, 1.72)),
    [wsEdgeBlueMat, wsEdgeBlueMat, relayTopMat, wsEdgeBlueMat, wsEdgeBlueMat, wsEdgeBlueMat]
  );
  relayPcb.castShadow = true;
  relayPcb.receiveShadow = true;
  relayGroup.add(relayPcb);

  const relayCube = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.86, 0.64, 0.72)),
    track(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.08 }))
  );
  relayCube.position.set(-0.22, 0.36, -0.14);
  relayCube.castShadow = true;
  relayGroup.add(relayCube);

  const termMat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 }));
  const termBlock = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.42, 0.96)), termMat);
  termBlock.position.set(0.62, 0.25, -0.14);
  termBlock.castShadow = true;
  relayGroup.add(termBlock);

  const screwGeo = track(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12));
  for (let i = 0; i < 3; i++) {
    const sc = new THREE.Mesh(screwGeo, silverMat);
    sc.position.set(0.62, 0.47, -0.44 + i * 0.3);
    relayGroup.add(sc);
  }

  const optoIc = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 0.24)), darkPlasticMat);
  optoIc.position.set(-0.46, 0.1, 0.46);
  relayGroup.add(optoIc);

  const relayLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.08,
      roughness: 0.2,
    })
  );
  const relayLed = new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 14, 12)), relayLedMat);
  relayLed.position.set(0.16, 0.09, 0.48);
  relayGroup.add(relayLed);

  const relayLedLight = new THREE.PointLight(0x22c55e, 0, 2.0, 2);
  relayLedLight.position.set(0.16, 0.34, 0.48);
  relayGroup.add(relayLedLight);

  const relayIndicatorMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.06, 0.12)),
    track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 }))
  );
  relayIndicatorMesh.position.set(-0.22, 0.7, -0.14);
  relayGroup.add(relayIndicatorMesh);

  tagModule(relayGroup, 'ws-relay', 'Waveshare 1-Ch Opto Relay (Click to toggle)');
  clickables.push(relayGroup);
  deckGroup.add(relayGroup);

  addJumperWire('ws-relay', [1.15, 0.42, -3.56], [0.25, 1.32, -2.1], [-1.31, 0.46, 0.01], 0x22c55e);

  // =========================================================================
  // 4. Waveshare Servo Driver + SG90 Micro Servo — X = +3.45, Z = -4.35
  // =========================================================================
  const servoGroup = new THREE.Group();
  servoGroup.position.set(3.45, 0.3, -4.35);

  const servoPcbTex = track(
    createWavesharePcbTexture('SERVO DRIVER', '50Hz PWM IO17', ['SIG', '5V', 'GND'])
  );
  const servoTopMat = track(
    new THREE.MeshStandardMaterial({ map: servoPcbTex, roughness: 0.4, metalness: 0.16 })
  );
  const servoPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.96, 0.08, 1.72)),
    [wsEdgeBlueMat, wsEdgeBlueMat, servoTopMat, wsEdgeBlueMat, wsEdgeBlueMat, wsEdgeBlueMat]
  );
  servoPcb.castShadow = true;
  servoPcb.receiveShadow = true;
  servoGroup.add(servoPcb);

  const sg90Mat = track(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.08 })
  );
  const sg90Body = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.56, 0.56)), sg90Mat);
  sg90Body.position.set(0, 0.32, -0.1);
  sg90Body.castShadow = true;
  servoGroup.add(sg90Body);

  const sg90Ears = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.07, 0.54)), sg90Mat);
  sg90Ears.position.set(0, 0.44, -0.1);
  servoGroup.add(sg90Ears);

  const gearDome = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.25, 0.16, 20)),
    sg90Mat
  );
  gearDome.position.set(-0.22, 0.64, -0.1);
  servoGroup.add(gearDome);

  const servoArmGroup = new THREE.Group();
  servoArmGroup.position.set(-0.22, 0.75, -0.1);

  const hornHub = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 18)),
    whitePlasticMat
  );
  servoArmGroup.add(hornHub);

  const hornWing = new THREE.Mesh(track(new THREE.BoxGeometry(0.94, 0.05, 0.16)), whitePlasticMat);
  hornWing.castShadow = true;
  servoArmGroup.add(hornWing);

  const hornPointer = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 0.06, 0.08)),
    track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 }))
  );
  hornPointer.position.set(0.36, 0.015, 0);
  servoArmGroup.add(hornPointer);

  servoGroup.add(servoArmGroup);

  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(pinGeo, goldMat);
    p.position.set(-0.22 + i * 0.22, 0.12, 0.62);
    servoGroup.add(p);
  }

  tagModule(servoGroup, 'ws-servo', 'Waveshare Servo Driver (Click to step angle)');
  clickables.push(servoGroup);
  deckGroup.add(servoGroup);

  addJumperWire('ws-servo', [3.23, 0.42, -3.73], [1.2, 1.48, -2.0], [-1.31, 0.46, 0.47], 0xf97316);

  // =========================================================================
  // Helper for Tier-3 Tilted Waveshare RLCD & SPI/QSPI/RGB/MIPI LCD Easel Modules
  // =========================================================================
  const buildDisplayEaselModule = (opts: {
    id: WaveshareComponentId;
    label: string;
    xPos: number;
    pcbW: number;
    pcbD: number;
    screenW: number;
    screenH: number;
    skuTitle: string;
    subtitle: string;
    pins: string[];
    screen: LcdCanvasScreen;
    isReflective?: boolean;
    connectorType: 'qspi-jst' | 'spi-pins' | 'qspi-ribbon' | 'rgb-40pin-fpc' | 'mipi-ffc';
  }): { group: THREE.Group; faceMat: THREE.MeshStandardMaterial } => {
    const group = new THREE.Group();
    group.position.set(opts.xPos, 0.22, -6.85);

    // Anodized wedge pedestal feet anchoring tilted PCB cleanly on the rack
    const footGeo = track(new THREE.BoxGeometry(0.22, 0.32, 0.56));
    for (const fx of [-opts.pcbW * 0.34, opts.pcbW * 0.34]) {
      const foot = new THREE.Mesh(footGeo, silverMat);
      foot.position.set(fx, 0.16, 0.25);
      foot.castShadow = true;
      group.add(foot);
    }

    // Tilted Carrier Sub-Group facing camera (+24 deg tilt upward)
    const tiltPivot = new THREE.Group();
    tiltPivot.position.set(0, 0.72, 0);
    tiltPivot.rotation.x = THREE.MathUtils.degToRad(56);

    const pcbTex = track(createWavesharePcbTexture(opts.skuTitle, opts.subtitle, opts.pins));
    const topMat = track(
      new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.38, metalness: 0.16 })
    );
    const pcb = new THREE.Mesh(
      track(new THREE.BoxGeometry(opts.pcbW, 0.08, opts.pcbD)),
      [wsEdgeBlueMat, wsEdgeBlueMat, topMat, wsEdgeBlueMat, wsEdgeBlueMat, wsEdgeBlueMat]
    );
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    tiltPivot.add(pcb);

    // Corner ENIG brass standoffs
    const stGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6));
    for (const [sx, sz] of [
      [-opts.pcbW * 0.44, -opts.pcbD * 0.42],
      [opts.pcbW * 0.44, -opts.pcbD * 0.42],
      [-opts.pcbW * 0.44, opts.pcbD * 0.42],
      [opts.pcbW * 0.44, opts.pcbD * 0.42],
    ]) {
      const st = new THREE.Mesh(stGeo, goldMat);
      st.position.set(sx, 0.045, sz);
      tiltPivot.add(st);
    }

    // Display Bezel (Matte anodized bezel for RLCD, glossy glass bezel for IPS LCDs)
    const bezelMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(opts.screenW + 0.18, 0.065, opts.screenH + 0.18)),
      opts.isReflective ? silverMat : glassBezelMat
    );
    bezelMesh.position.set(0, 0.068, -0.08);
    bezelMesh.castShadow = true;
    tiltPivot.add(bezelMesh);

    const faceMat = track(
      opts.isReflective
        ? new THREE.MeshStandardMaterial({
            map: opts.screen.texture,
            emissiveMap: opts.screen.texture,
            emissive: 0xdbeafe,
            emissiveIntensity: 0.0,
            roughness: 0.34,
            metalness: 0.24,
          })
        : new THREE.MeshStandardMaterial({
            map: opts.screen.texture,
            emissiveMap: opts.screen.texture,
            emissive: 0xffffff,
            emissiveIntensity: 0.85,
            roughness: 0.18,
            metalness: 0.04,
          })
    );
    const faceMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(opts.screenW, opts.screenH)),
      faceMat
    );
    faceMesh.rotation.x = -Math.PI / 2;
    faceMesh.position.set(0, 0.104, -0.08);
    tiltPivot.add(faceMesh);

    // Protocol-Specific Connector Hardware Detail along bottom PCB edge
    if (opts.connectorType === 'qspi-jst') {
      const jst = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.12, 0.22)), whitePlasticMat);
      jst.position.set(-0.25, 0.09, opts.pcbD * 0.38);
      tiltPivot.add(jst);
      const sw = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.09, 0.14)), darkPlasticMat);
      sw.position.set(0.45, 0.08, opts.pcbD * 0.38);
      tiltPivot.add(sw);
    } else if (opts.connectorType === 'spi-pins') {
      const hdr = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.12, 0.16)), darkPlasticMat);
      hdr.position.set(0, 0.09, opts.pcbD * 0.4);
      tiltPivot.add(hdr);
      for (let i = 0; i < 6; i++) {
        const pin = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.14, 0.04)), goldMat);
        pin.position.set(-0.42 + i * 0.168, 0.14, opts.pcbD * 0.4);
        tiltPivot.add(pin);
      }
    } else if (opts.connectorType === 'qspi-ribbon') {
      const ic = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.08, 0.28)), darkPlasticMat);
      ic.position.set(-0.48, 0.07, opts.pcbD * 0.38);
      tiltPivot.add(ic);
      const fpc = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.04, 0.24)), copperFlexMat);
      fpc.position.set(0.18, 0.06, opts.pcbD * 0.39);
      tiltPivot.add(fpc);
    } else if (opts.connectorType === 'rgb-40pin-fpc') {
      // Wide 40-pin copper FPC + black ZIF flip lock latch
      const zif = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.1, 0.18)), darkPlasticMat);
      zif.position.set(0, 0.09, opts.pcbD * 0.38);
      tiltPivot.add(zif);
      const wideFpc = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.025, 0.34)), copperFlexMat);
      wideFpc.position.set(0, 0.055, opts.pcbD * 0.46);
      tiltPivot.add(wideFpc);
    } else if (opts.connectorType === 'mipi-ffc') {
      // Shielded silver/gold 15-pin MIPI-DSI FFC socket + differential choke coils
      const dsiSocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.12, 0.2)), whitePlasticMat);
      dsiSocket.position.set(0, 0.09, opts.pcbD * 0.38);
      tiltPivot.add(dsiSocket);
      const ffcCable = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.84, 0.024, 0.38)),
        silverMat
      );
      ffcCable.position.set(0, 0.058, opts.pcbD * 0.48);
      tiltPivot.add(ffcCable);
      for (const cx of [-0.62, 0.62]) {
        const choke = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.08, 0.16)), darkPlasticMat);
        choke.position.set(cx, 0.08, opts.pcbD * 0.38);
        tiltPivot.add(choke);
      }
    }

    group.add(tiltPivot);
    tagModule(group, opts.id, opts.label);
    clickables.push(group);
    deckGroup.add(group);
    return { group, faceMat };
  };

  // =========================================================================
  // 5..9: Waveshare RLCD + SPI / QSPI / RGB / MIPI LCD Display Panels
  // =========================================================================
  const rlcdScreen = new LcdCanvasScreen('rlcd');
  const rlcdBuilt = buildDisplayEaselModule({
    id: 'ws-rlcd',
    label: 'Waveshare 4.2" RLCD (SPI/QSPI Reflective)',
    xPos: -4.55,
    pcbW: 2.05,
    pcbD: 1.85,
    screenW: 1.62,
    screenH: 1.24,
    skuTitle: '4.2" RLCD',
    subtitle: 'SPI / QSPI REFL',
    pins: ['SCK', 'MOSI', 'CS', 'BL'],
    screen: rlcdScreen,
    isReflective: true,
    connectorType: 'qspi-jst',
  });

  const spiLcdScreen = new LcdCanvasScreen('spi');
  const spiLcdBuilt = buildDisplayEaselModule({
    id: 'ws-lcd-spi',
    label: 'Waveshare 2.4" SPI LCD (ST7789 4-Wire)',
    xPos: -2.25,
    pcbW: 1.9,
    pcbD: 1.78,
    screenW: 1.48,
    screenH: 1.16,
    skuTitle: '2.4" SPI LCD',
    subtitle: 'ST7789 4W-SPI',
    pins: ['CLK', 'DIN', 'CS', 'DC'],
    screen: spiLcdScreen,
    connectorType: 'spi-pins',
  });

  const qspiLcdScreen = new LcdCanvasScreen('qspi');
  const qspiLcdBuilt = buildDisplayEaselModule({
    id: 'ws-lcd-qspi',
    label: 'Waveshare 1.85" QSPI LCD (Quad-SPI D0–D3)',
    xPos: 0.0,
    pcbW: 1.88,
    pcbD: 1.78,
    screenW: 1.42,
    screenH: 1.16,
    skuTitle: 'QSPI LCD',
    subtitle: 'QUAD D0-D3 80MHz',
    pins: ['CLK', 'CS', 'D0..D3'],
    screen: qspiLcdScreen,
    connectorType: 'qspi-ribbon',
  });

  const rgbLcdScreen = new LcdCanvasScreen('rgb');
  const rgbLcdBuilt = buildDisplayEaselModule({
    id: 'ws-lcd-rgb',
    label: 'Waveshare 4.3" RGB565 Parallel LCD (40-Pin FPC)',
    xPos: 2.3,
    pcbW: 2.15,
    pcbD: 1.82,
    screenW: 1.74,
    screenH: 1.18,
    skuTitle: '4.3" RGB565',
    subtitle: 'HSYNC VSYNC DE',
    pins: ['PCLK', 'DE', 'RGB565'],
    screen: rgbLcdScreen,
    connectorType: 'rgb-40pin-fpc',
  });

  const mipiLcdScreen = new LcdCanvasScreen('mipi');
  const mipiLcdBuilt = buildDisplayEaselModule({
    id: 'ws-lcd-mipi',
    label: 'Waveshare 5" MIPI-DSI LCD (2-Lane Diff FFC)',
    xPos: 4.7,
    pcbW: 2.25,
    pcbD: 1.86,
    screenW: 1.84,
    screenH: 1.22,
    skuTitle: '5" MIPI-DSI',
    subtitle: '2-LANE DIFF FFC',
    pins: ['CLK±', 'D0±', 'D1±'],
    screen: mipiLcdScreen,
    connectorType: 'mipi-ffc',
  });

  // Clean Bus Cables routing from Tier-3 Display Rack down into the rear bus channel
  addJumperWire('ws-rlcd', [-4.55, 0.38, -6.1], [-4.55, 0.72, -3.5], [-3.19, 0.46, -1.14], 0x94a3b8);
  addJumperWire('ws-lcd-spi', [-2.25, 0.38, -6.1], [-2.25, 0.85, -3.4], [-3.19, 0.46, -0.91], 0x38bdf8);
  addJumperWire('ws-lcd-qspi', [0.0, 0.38, -6.1], [-0.45, 0.92, -3.4], [-3.19, 0.46, -0.68], 0x22d3ee);
  addJumperWire('ws-lcd-rgb', [2.3, 0.38, -6.1], [0.85, 0.96, -3.3], [-1.31, 0.46, -1.37], 0xfacc15);
  addJumperWire('ws-lcd-mipi', [4.7, 0.38, -6.1], [2.4, 1.05, -3.2], [-1.31, 0.46, -1.6], 0xa855f7);

  for (const id of Object.keys(wireGroups) as WaveshareComponentId[]) {
    deckGroup.add(wireGroups[id]);
  }

  const moduleGroups: Record<WaveshareComponentId, THREE.Group> = {
    'ws-epaper': epaperGroup,
    'ws-bme280': bmeGroup,
    'ws-relay': relayGroup,
    'ws-servo': servoGroup,
    'ws-rlcd': rlcdBuilt.group,
    'ws-lcd-spi': spiLcdBuilt.group,
    'ws-lcd-qspi': qspiLcdBuilt.group,
    'ws-lcd-rgb': rgbLcdBuilt.group,
    'ws-lcd-mipi': mipiLcdBuilt.group,
  };

  let targetServoRad = 0;
  let currentServoRad = 0;

  const setMountedModules = (mounted: WaveshareComponentId[]) => {
    const set = new Set(mounted);
    for (const id of Object.keys(moduleGroups) as WaveshareComponentId[]) {
      const visible = set.has(id);
      moduleGroups[id].visible = visible;
      wireGroups[id].visible = visible;
    }
    const anyTier3 =
      set.has('ws-rlcd') ||
      set.has('ws-lcd-spi') ||
      set.has('ws-lcd-qspi') ||
      set.has('ws-lcd-rgb') ||
      set.has('ws-lcd-mipi');
    displayRackGroup.visible = anyTier3;
  };

  const updateState = (espState: Esp32State) => {
    epaperScreen.update(
      espState.epaperBuffer,
      espState.epaperActive,
      espState.epaperRevision
    );

    rlcdScreen.update(
      espState.rlcd.buffer,
      espState.rlcd.active,
      espState.rlcd.revision,
      espState.rlcd.protocol,
      espState.rlcd.backlight
    );
    rlcdBuilt.faceMat.emissiveIntensity = espState.rlcd.backlight ? 0.25 : 0.0;

    spiLcdScreen.update(
      espState.lcds.spi.buffer,
      espState.lcds.spi.active,
      espState.lcds.spi.revision,
      espState.lcds.spi.protocol,
      espState.lcds.spi.backlight
    );
    spiLcdBuilt.faceMat.emissiveIntensity = espState.lcds.spi.backlight ? 0.85 : 0.08;

    qspiLcdScreen.update(
      espState.lcds.qspi.buffer,
      espState.lcds.qspi.active,
      espState.lcds.qspi.revision,
      espState.lcds.qspi.protocol,
      espState.lcds.qspi.backlight
    );
    qspiLcdBuilt.faceMat.emissiveIntensity = espState.lcds.qspi.backlight ? 0.88 : 0.08;

    rgbLcdScreen.update(
      espState.lcds.rgb.buffer,
      espState.lcds.rgb.active,
      espState.lcds.rgb.revision,
      espState.lcds.rgb.protocol,
      espState.lcds.rgb.backlight
    );
    rgbLcdBuilt.faceMat.emissiveIntensity = espState.lcds.rgb.backlight ? 0.9 : 0.08;

    mipiLcdScreen.update(
      espState.lcds.mipi.buffer,
      espState.lcds.mipi.active,
      espState.lcds.mipi.revision,
      espState.lcds.mipi.protocol,
      espState.lcds.mipi.backlight
    );
    mipiLcdBuilt.faceMat.emissiveIntensity = espState.lcds.mipi.backlight ? 0.92 : 0.08;

    const on = espState.relayOn;
    relayLedMat.color.setHex(on ? 0x22c55e : 0x334155);
    relayLedMat.emissive.setHex(on ? 0x22c55e : 0x000000);
    relayLedMat.emissiveIntensity = on ? 2.4 : 0;
    relayLedLight.intensity = on ? 1.3 : 0;
    relayIndicatorMesh.rotation.z = on ? THREE.MathUtils.degToRad(16) : THREE.MathUtils.degToRad(-16);

    targetServoRad = THREE.MathUtils.degToRad(espState.servoAngle - 90);
  };

  const stepAnimations = (dt: number): boolean => {
    const diff = Math.abs(targetServoRad - currentServoRad);
    if (diff > 0.002) {
      currentServoRad = THREE.MathUtils.damp(currentServoRad, targetServoRad, 11, dt);
      servoArmGroup.rotation.y = currentServoRad;
      return true;
    }
    if (currentServoRad !== targetServoRad) {
      currentServoRad = targetServoRad;
      servoArmGroup.rotation.y = currentServoRad;
    }
    return false;
  };

  const dispose = () => {
    epaperScreen.dispose();
    rlcdScreen.dispose();
    spiLcdScreen.dispose();
    qspiLcdScreen.dispose();
    rgbLcdScreen.dispose();
    mipiLcdScreen.dispose();
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    deckGroup,
    moduleGroups,
    wireGroups,
    epaperScreen,
    rlcdScreen,
    spiLcdScreen,
    qspiLcdScreen,
    rgbLcdScreen,
    mipiLcdScreen,
    relayLedMat,
    relayLedLight,
    relayIndicatorMesh,
    servoArmGroup,
    targetServoRad,
    currentServoRad,
    setMountedModules,
    updateState,
    stepAnimations,
    dispose,
  };
}
