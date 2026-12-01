import * as THREE from 'three';
import type { Esp32BoardSpec, WaveshareComponentId } from '../types/micropython';
import {
  createContactShadowTexture,
  createPcbTexture,
  createRfShieldTexture,
  OledCanvasScreen,
} from './textures';
import { buildWaveshareDeckRig, type WaveshareWorkbenchRig } from './waveshareModels';

export type InspectableComponentId =
  | 'esp32'
  | 'oled'
  | 'dht22'
  | 'neopixels'
  | 'potentiometer'
  | 'button'
  | 'mpu6050'
  | 'hcsr04'
  | 'encoder'
  | 'buzzer'
  | 'keypad'
  | WaveshareComponentId;

export interface WorkbenchRig {
  root: THREE.Group;
  clickables: THREE.Object3D[];
  onboardLedMesh: THREE.Mesh;
  onboardLedMat: THREE.MeshStandardMaterial;
  onboardLedLight: THREE.PointLight;
  neoLedMeshes: THREE.Mesh[];
  neoLedMats: THREE.MeshStandardMaterial[];
  potKnobGroup: THREE.Group;
  buttonPlunger: THREE.Mesh;
  imuTiltGroup: THREE.Group;
  encoderKnobGroup: THREE.Group;
  buzzerLedMat: THREE.MeshStandardMaterial;
  keypadKeyMats: Record<string, THREE.MeshStandardMaterial>;
  oledScreen: OledCanvasScreen;
  pcbMesh: THREE.Mesh;
  rfShieldMesh: THREE.Mesh;
  waveshareRig: WaveshareWorkbenchRig;
  updateBoardTextures: (boardSpec: Esp32BoardSpec) => void;
  dispose: () => void;
}

function createRoundedBoardGeometry(width: number, depth: number, thickness: number, radius: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hd);
  shape.lineTo(hw - radius, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + radius);
  shape.lineTo(hw, hd - radius);
  shape.quadraticCurveTo(hw, hd, hw - radius, hd);
  shape.lineTo(-hw + radius, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - radius);
  shape.lineTo(-hw, -hd + radius);
  shape.quadraticCurveTo(-hw, -hd, -hw + radius, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function tagClickable(obj: THREE.Object3D, id: InspectableComponentId, label: string): void {
  obj.traverse((child) => {
    child.userData.componentId = id;
    child.userData.componentLabel = label;
  });
}

export function buildEsp32WorkbenchRig(boardSpec: Esp32BoardSpec): WorkbenchRig {
  const root = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared materials
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6be53,
      metalness: 0.88,
      roughness: 0.22,
    })
  );
  const silverMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc5cdd4,
      metalness: 0.85,
      roughness: 0.28,
    })
  );
  const darkPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.65,
      metalness: 0.06,
    })
  );
  const chipSiliconeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x15171b,
      roughness: 0.42,
      metalness: 0.12,
    })
  );

  // Soft contact shadow under assembly (covers front sensor bay, ESP32 carrier & rear Waveshare deck)
  const shadowTex = track(createContactShadowTexture());
  const shadowPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(14.2, 16.8)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    )
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.005, -1.2);
  root.add(shadowPlane);

  // 1. Half-size Solderless Breadboard & Peripheral Carrier Plate
  const carrierGroup = new THREE.Group();
  const carrierBase = new THREE.Mesh(
    track(createRoundedBoardGeometry(9.4, 6.2, 0.18, 0.28)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x20272e,
        roughness: 0.52,
        metalness: 0.18,
      })
    )
  );
  carrierBase.position.set(0, 0.11, 0);
  carrierBase.receiveShadow = true;
  carrierBase.castShadow = true;
  carrierGroup.add(carrierBase);

  // White breadboard slab on right half
  const breadboardBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.2, 0.34, 4.9)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f3ef,
        roughness: 0.55,
        metalness: 0.04,
      })
    )
  );
  breadboardBody.position.set(2.05, 0.37, 0.05);
  breadboardBody.castShadow = true;
  breadboardBody.receiveShadow = true;
  carrierGroup.add(breadboardBody);

  // Breadboard red/blue power stripes
  const redStripeMat = track(new THREE.MeshStandardMaterial({ color: 0xd94848, roughness: 0.5 }));
  const blueStripeMat = track(new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 }));
  for (const offsetX of [-1.72, 1.72]) {
    const rLine = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.015, 4.55)), redStripeMat);
    rLine.position.set(2.05 + offsetX - 0.1, 0.545, 0.05);
    carrierGroup.add(rLine);

    const bLine = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.015, 4.55)), blueStripeMat);
    bLine.position.set(2.05 + offsetX + 0.1, 0.545, 0.05);
    carrierGroup.add(bLine);
  }

  // Breadboard center trough
  const trough = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.05, 4.7)),
    track(new THREE.MeshStandardMaterial({ color: 0xd9ddd6, roughness: 0.7 }))
  );
  trough.position.set(2.05, 0.53, 0.05);
  carrierGroup.add(trough);

  // Breadboard tie holes via InstancedMesh
  const holeGeo = track(new THREE.BoxGeometry(0.065, 0.02, 0.065));
  const holeMat = track(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.8 }));
  const rows = 20;
  const cols = 10;
  const holeInst = new THREE.InstancedMesh(holeGeo, holeMat, rows * cols);
  const dummy = new THREE.Object3D();
  let hIdx = 0;
  for (let r = 0; r < rows; r++) {
    const z = -2.0 + r * 0.215;
    for (let c = 0; c < cols; c++) {
      const sideOffset = c < 5 ? -1.18 + c * 0.22 : 0.3 + (c - 5) * 0.22;
      dummy.position.set(2.05 + sideOffset, 0.542, z);
      dummy.updateMatrix();
      holeInst.setMatrixAt(hIdx++, dummy.matrix);
    }
  }
  holeInst.instanceMatrix.needsUpdate = true;
  carrierGroup.add(holeInst);
  root.add(carrierGroup);

  // 2. Main ESP32 DevKitC Board Assembly (Composite 10+ Parts)
  const espGroup = new THREE.Group();
  espGroup.position.set(-2.25, 0.42, 0.05);

  // 4 brass standoffs supporting PCB
  const standoffGeo = track(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 6));
  for (const [sx, sz] of [
    [-0.92, -1.98],
    [0.92, -1.98],
    [-0.92, 1.98],
    [0.92, 1.98],
  ]) {
    const standoff = new THREE.Mesh(standoffGeo, goldMat);
    standoff.position.set(sx, -0.11, sz);
    standoff.castShadow = true;
    espGroup.add(standoff);
  }

  // PCB Substrate
  let pcbTex = createPcbTexture(boardSpec);
  const pcbMat = track(
    new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.45,
      metalness: 0.14,
    })
  );
  const pcbGeo = track(new THREE.BoxGeometry(2.2, 0.11, 4.45));
  const pcbMesh = new THREE.Mesh(pcbGeo, [
    darkPlasticMat,
    darkPlasticMat,
    pcbMat,
    darkPlasticMat,
    darkPlasticMat,
    darkPlasticMat,
  ]);
  pcbMesh.castShadow = true;
  pcbMesh.receiveShadow = true;
  espGroup.add(pcbMesh);

  // Metallic RF Shield Module
  let rfTex = createRfShieldTexture(boardSpec);
  const rfTopMat = track(
    new THREE.MeshStandardMaterial({
      map: rfTex,
      metalness: 0.72,
      roughness: 0.28,
    })
  );
  const rfShieldMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.42, 0.24, 1.48)),
    [silverMetalMat, silverMetalMat, rfTopMat, silverMetalMat, silverMetalMat, silverMetalMat]
  );
  rfShieldMesh.position.set(0, 0.175, -0.92);
  rfShieldMesh.castShadow = true;
  espGroup.add(rfShieldMesh);

  // PCB Meander Antenna trace block at top
  const antennaBacking = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.42, 0.04, 0.48)),
    darkPlasticMat
  );
  antennaBacking.position.set(0, 0.075, -1.92);
  espGroup.add(antennaBacking);

  const antennaGold = new THREE.Mesh(track(new THREE.BoxGeometry(1.02, 0.02, 0.28)), goldMat);
  antennaGold.position.set(0, 0.1, -1.92);
  espGroup.add(antennaGold);

  // USB-C Connector Shell + Inner Tongue
  const usbShell = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.68, 0.22, 0.56)),
    silverMetalMat
  );
  usbShell.position.set(0, 0.165, 2.02);
  usbShell.castShadow = true;
  espGroup.add(usbShell);

  const usbCavity = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.52, 0.12, 0.08)),
    track(new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.9 }))
  );
  usbCavity.position.set(0, 0.165, 2.27);
  espGroup.add(usbCavity);

  // CP2102 USB-UART IC & AMS1117 3.3V Voltage Regulator
  const uartChip = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.07, 0.38)), chipSiliconeMat);
  uartChip.position.set(0, 0.09, 1.18);
  uartChip.castShadow = true;
  espGroup.add(uartChip);

  const vregBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.1, 0.26)), chipSiliconeMat);
  vregBody.position.set(-0.38, 0.1, 0.55);
  espGroup.add(vregBody);

  const vregTab = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.07, 0.14)), silverMetalMat);
  vregTab.position.set(-0.38, 0.09, 0.72);
  espGroup.add(vregTab);

  // Tactile EN & BOOT buttons
  const btnCollarGeo = track(new THREE.BoxGeometry(0.28, 0.09, 0.22));
  const btnCapGeo = track(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 16));
  for (const bx of [-0.62, 0.62]) {
    const collar = new THREE.Mesh(btnCollarGeo, silverMetalMat);
    collar.position.set(bx, 0.1, 1.85);
    espGroup.add(collar);

    const cap = new THREE.Mesh(btnCapGeo, darkPlasticMat);
    cap.position.set(bx, 0.17, 1.85);
    espGroup.add(cap);
  }

  // Onboard Status LED + PointLight
  const onboardLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    })
  );
  const onboardLedMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.07, 0.1)), onboardLedMat);
  onboardLedMesh.position.set(0.42, 0.09, 1.48);
  espGroup.add(onboardLedMesh);

  const onboardLedLight = new THREE.PointLight(0x38bdf8, 0, 2.2, 2);
  onboardLedLight.position.set(0.42, 0.28, 1.48);
  espGroup.add(onboardLedLight);

  // Dual 15-pin Header Pins (InstancedMesh)
  const pinCount = 30;
  const headerPinGeo = track(new THREE.BoxGeometry(0.055, 0.42, 0.055));
  const headerInst = new THREE.InstancedMesh(headerPinGeo, goldMat, pinCount);
  const pinCollarGeo = track(new THREE.BoxGeometry(0.14, 0.12, 0.14));
  const collarInst = new THREE.InstancedMesh(pinCollarGeo, darkPlasticMat, pinCount);

  let pIdx = 0;
  for (let i = 0; i < 15; i++) {
    const z = -1.6 + i * 0.23;
    for (const x of [-0.94, 0.94]) {
      dummy.position.set(x, -0.05, z);
      dummy.updateMatrix();
      headerInst.setMatrixAt(pIdx, dummy.matrix);

      dummy.position.set(x, -0.11, z);
      dummy.updateMatrix();
      collarInst.setMatrixAt(pIdx, dummy.matrix);
      pIdx++;
    }
  }
  headerInst.instanceMatrix.needsUpdate = true;
  collarInst.instanceMatrix.needsUpdate = true;
  headerInst.castShadow = true;
  espGroup.add(headerInst);
  espGroup.add(collarInst);

  tagClickable(espGroup, 'esp32', boardSpec.name);
  clickables.push(espGroup);
  root.add(espGroup);

  // 3. External SSD1306 OLED Display Module on Breadboard (Composite 4 Parts)
  const oledGroup = new THREE.Group();
  oledGroup.position.set(2.05, 0.63, -1.25);

  const oledPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.09, 1.55)),
    track(new THREE.MeshStandardMaterial({ color: 0x0f3b72, roughness: 0.42, metalness: 0.16 }))
  );
  oledPcb.castShadow = true;
  oledGroup.add(oledPcb);

  const oledBezel = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.9, 0.07, 1.12)),
    track(new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.25, metalness: 0.2 }))
  );
  oledBezel.position.set(0, 0.08, 0.06);
  oledGroup.add(oledBezel);

  const oledScreen = new OledCanvasScreen();
  const oledFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: oledScreen.texture,
      emissiveMap: oledScreen.texture,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.05,
    })
  );
  const oledFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.74, 0.92)), oledFaceMat);
  oledFace.rotation.x = -Math.PI / 2;
  oledFace.position.set(0, 0.118, 0.06);
  oledGroup.add(oledFace);

  // 4 I2C pins (VCC, GND, SCL, SDA)
  const oledPinGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8));
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(oledPinGeo, goldMat);
    p.position.set(-0.33 + i * 0.22, -0.09, -0.62);
    oledGroup.add(p);
  }
  tagClickable(oledGroup, 'oled', 'SSD1306 128x64 OLED');
  clickables.push(oledGroup);
  root.add(oledGroup);

  // 4. 8-Pixel WS2812 NeoPixel Stick (Composite 10 Parts)
  const neoGroup = new THREE.Group();
  neoGroup.position.set(2.05, 0.59, 0.22);

  const neoBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.35, 0.08, 0.56)),
    darkPlasticMat
  );
  neoBar.castShadow = true;
  neoGroup.add(neoBar);

  const neoLedMeshes: THREE.Mesh[] = [];
  const neoLedMats: THREE.MeshStandardMaterial[] = [];
  const diodeFrameGeo = track(new THREE.BoxGeometry(0.28, 0.05, 0.28));
  const diodeEmitterGeo = track(new THREE.SphereGeometry(0.095, 16, 12));
  const frameWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.4 }));

  for (let i = 0; i < 8; i++) {
    const x = -1.36 + i * 0.388;
    const frame = new THREE.Mesh(diodeFrameGeo, frameWhiteMat);
    frame.position.set(x, 0.06, 0);
    neoGroup.add(frame);

    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.16,
      })
    );
    const dome = new THREE.Mesh(diodeEmitterGeo, mat);
    dome.position.set(x, 0.085, 0);
    neoGroup.add(dome);
    neoLedMeshes.push(dome);
    neoLedMats.push(mat);
  }
  tagClickable(neoGroup, 'neopixels', 'WS2812 NeoPixel Strip (8 LEDs)');
  clickables.push(neoGroup);
  root.add(neoGroup);

  // 5. DHT22 Environmental Sensor Module (Composite 4 Parts)
  const dhtGroup = new THREE.Group();
  dhtGroup.position.set(0.82, 0.57, 1.48);

  const dhtBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.84, 0.54, 1.06)),
    track(new THREE.MeshStandardMaterial({ color: 0xf5f7f8, roughness: 0.48 }))
  );
  dhtBody.position.y = 0.27;
  dhtBody.castShadow = true;
  dhtGroup.add(dhtBody);

  // Sensor vent grille slats
  const ventMat = track(new THREE.MeshStandardMaterial({ color: 0xb7c2ca, roughness: 0.6 }));
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const vent = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.02, 0.14)), ventMat);
      vent.position.set(-0.22 + col * 0.22, 0.55, -0.24 + row * 0.24);
      dhtGroup.add(vent);
    }
  }
  const dhtPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.86, 0.06, 0.22)),
    track(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5 }))
  );
  dhtPcb.position.set(0, 0.04, 0.62);
  dhtGroup.add(dhtPcb);

  tagClickable(dhtGroup, 'dht22', 'DHT22 Temp & Humidity Sensor');
  clickables.push(dhtGroup);
  root.add(dhtGroup);

  // 6. Interactive Rotary Potentiometer (Clickable)
  const potGroup = new THREE.Group();
  potGroup.position.set(2.15, 0.56, 1.52);

  const potBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.68, 0.22, 0.68)),
    track(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.48 }))
  );
  potBase.position.y = 0.11;
  potBase.castShadow = true;
  potGroup.add(potBase);

  const potCollar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 24)),
    silverMetalMat
  );
  potCollar.position.y = 0.28;
  potGroup.add(potCollar);

  const potKnobGroup = new THREE.Group();
  potKnobGroup.position.y = 0.44;
  const potShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.19, 0.24, 24)),
    darkPlasticMat
  );
  potKnobGroup.add(potShaft);

  const potPointer = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.045, 0.05, 0.16)),
    track(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.2 }))
  );
  potPointer.position.set(0, 0.11, -0.08);
  potKnobGroup.add(potPointer);
  potGroup.add(potKnobGroup);

  tagClickable(potGroup, 'potentiometer', 'ADC Rotary Potentiometer (Click to step)');
  clickables.push(potGroup);
  root.add(potGroup);

  // 7. Interactive Tactile User Button (Clickable)
  const userBtnGroup = new THREE.Group();
  userBtnGroup.position.set(3.38, 0.56, 1.52);

  const btnHousing = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.66, 0.18, 0.66)),
    silverMetalMat
  );
  btnHousing.position.y = 0.09;
  btnHousing.castShadow = true;
  userBtnGroup.add(btnHousing);

  const buttonPlunger = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.36 }))
  );
  buttonPlunger.position.y = 0.24;
  buttonPlunger.castShadow = true;
  userBtnGroup.add(buttonPlunger);

  tagClickable(userBtnGroup, 'button', 'Tactile Button (Click to toggle)');
  clickables.push(userBtnGroup);
  root.add(userBtnGroup);

  // 8. Jumper Wires (CatmullRomCurve3 + TubeGeometry) linking ESP32 to Breadboard
  const wireSpecs: Array<{ from: [number, number, number]; via: [number, number, number]; to: [number, number, number]; color: number }> = [
    // I2C SDA/SCL to OLED
    { from: [-1.31, 0.46, -0.68], via: [0.2, 1.38, -1.32], to: [1.82, 0.64, -1.87], color: 0xfacc15 },
    { from: [-1.31, 0.46, -0.45], via: [0.3, 1.24, -1.18], to: [2.04, 0.64, -1.87], color: 0x38bdf8 },
    // NeoPixel data wire
    { from: [-1.31, 0.46, 0.24], via: [-0.25, 1.15, 0.22], to: [0.44, 0.6, 0.22], color: 0x34d399 },
    // DHT22 signal wire
    { from: [-1.31, 0.46, 0.7], via: [-0.3, 1.08, 1.25], to: [0.82, 0.6, 2.02], color: 0xa78bfa },
    // ADC potentiometer wire
    { from: [-3.19, 0.46, -0.22], via: [-0.55, 1.48, 1.75], to: [1.9, 0.6, 1.85], color: 0xf97316 },
    // Tactile button wire
    { from: [-1.31, 0.46, 1.16], via: [0.85, 1.26, 2.15], to: [3.38, 0.6, 1.85], color: 0xf43f5e },
  ];

  for (const w of wireSpecs) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...w.from),
      new THREE.Vector3(...w.via),
      new THREE.Vector3(...w.to),
    ]);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 24, 0.032, 8, false));
    const tubeMat = track(
      new THREE.MeshStandardMaterial({
        color: w.color,
        roughness: 0.42,
        metalness: 0.05,
      })
    );
    const wire = new THREE.Mesh(tubeGeo, tubeMat);
    wire.castShadow = true;
    root.add(wire);
  }

  // 9. Rear Waveshare Brand Expansion Deck (e-Paper, BME280, Relay, Servo, RLCD, LCDs)
  const waveshareRig = buildWaveshareDeckRig(clickables);
  root.add(waveshareRig.deckGroup);

  // 10. Front Sensor & Actuator Expansion Bay (Z = +4.15)
  const sensorBayBase = new THREE.Mesh(
    track(createRoundedBoardGeometry(9.4, 1.85, 0.16, 0.24)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x1d252c,
        roughness: 0.52,
        metalness: 0.18,
      })
    )
  );
  sensorBayBase.position.set(0, 0.1, 4.15);
  sensorBayBase.castShadow = true;
  sensorBayBase.receiveShadow = true;
  root.add(sensorBayBase);

  // 10a. MPU6050 3D IMU Sensor Module
  const imuGroup = new THREE.Group();
  imuGroup.position.set(-3.55, 0.21, 4.15);
  const imuTiltGroup = new THREE.Group();
  const imuPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.08, 0.92)),
    track(new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.45, metalness: 0.14 }))
  );
  imuPcb.castShadow = true;
  imuTiltGroup.add(imuPcb);
  const imuChip = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.07, 0.34)), chipSiliconeMat);
  imuChip.position.set(0, 0.07, 0);
  imuTiltGroup.add(imuChip);
  const imuPinGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8));
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(imuPinGeo, goldMat);
    p.position.set(-0.375 + i * 0.15, 0.05, -0.34);
    imuTiltGroup.add(p);
  }
  imuGroup.add(imuTiltGroup);
  tagClickable(imuGroup, 'mpu6050', 'MPU6050 6-Axis IMU (Click to cycle tilt)');
  clickables.push(imuGroup);
  root.add(imuGroup);

  // 10b. HC-SR04 Ultrasonic & ToF Distance Sensor
  const hcsrGroup = new THREE.Group();
  hcsrGroup.position.set(-1.65, 0.21, 4.15);
  const hcsrPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.75, 0.09, 0.88)),
    track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.16 }))
  );
  hcsrPcb.castShadow = true;
  hcsrGroup.add(hcsrPcb);
  const coneGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.38, 24));
  const meshGrilleMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
  const grilleGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 20));
  for (const cx of [-0.46, 0.46]) {
    const barrel = new THREE.Mesh(coneGeo, silverMetalMat);
    barrel.position.set(cx, 0.23, 0);
    barrel.castShadow = true;
    hcsrGroup.add(barrel);
    const grille = new THREE.Mesh(grilleGeo, meshGrilleMat);
    grille.position.set(cx, 0.415, 0);
    hcsrGroup.add(grille);
  }
  const xtal = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.1, 0.12)), silverMetalMat);
  xtal.position.set(0, 0.09, -0.2);
  hcsrGroup.add(xtal);
  tagClickable(hcsrGroup, 'hcsr04', 'HC-SR04 / VL53L0X Distance (Click to cycle cm)');
  clickables.push(hcsrGroup);
  root.add(hcsrGroup);

  // 10c. KY-040 Rotary Encoder Module
  const encoderGroup = new THREE.Group();
  encoderGroup.position.set(0.25, 0.21, 4.15);
  const encPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.08, 1.05)),
    darkPlasticMat
  );
  encPcb.castShadow = true;
  encoderGroup.add(encPcb);
  const encBaseBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.2, 0.56)), silverMetalMat);
  encBaseBox.position.y = 0.14;
  encoderGroup.add(encBaseBox);
  const encoderKnobGroup = new THREE.Group();
  encoderKnobGroup.position.y = 0.38;
  const encKnob = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.22, 0.24, 0.28, 24)),
    track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.45 }))
  );
  encKnob.castShadow = true;
  encoderKnobGroup.add(encKnob);
  const encMarker = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.05, 0.04, 0.18)),
    track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }))
  );
  encMarker.position.set(0, 0.15, -0.09);
  encoderKnobGroup.add(encMarker);
  encoderGroup.add(encoderKnobGroup);
  tagClickable(encoderGroup, 'encoder', 'KY-040 Rotary Encoder (Click to step +1)');
  clickables.push(encoderGroup);
  root.add(encoderGroup);

  // 10d. Passive PWM Piezo Buzzer (GPIO 18)
  const buzzerGroup = new THREE.Group();
  buzzerGroup.position.set(1.7, 0.21, 4.15);
  const buzzerPcb = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.85, 0.07, 0.85)),
    track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }))
  );
  buzzerGroup.add(buzzerPcb);
  const buzzerShell = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.32, 0.32, 0.36, 24)),
    chipSiliconeMat
  );
  buzzerShell.position.y = 0.21;
  buzzerShell.castShadow = true;
  buzzerGroup.add(buzzerShell);
  const buzzerLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x14b8a6,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.05,
      roughness: 0.25,
    })
  );
  const buzzerRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.16, 0.035, 10, 24)),
    buzzerLedMat
  );
  buzzerRing.rotation.x = Math.PI / 2;
  buzzerRing.position.y = 0.395;
  buzzerGroup.add(buzzerRing);
  tagClickable(buzzerGroup, 'buzzer', 'Piezo Buzzer IO18 (Click to play test tone)');
  clickables.push(buzzerGroup);
  root.add(buzzerGroup);

  // 10e. 4x4 Matrix Membrane Keypad
  const keypadGroup = new THREE.Group();
  keypadGroup.position.set(3.45, 0.21, 4.15);
  const keypadPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.68, 0.08, 1.48)),
    darkPlasticMat
  );
  keypadPlate.castShadow = true;
  keypadGroup.add(keypadPlate);

  const keypadLabels = [
    '1', '2', '3', 'A',
    '4', '5', '6', 'B',
    '7', '8', '9', 'C',
    '*', '0', '#', 'D',
  ];
  const keypadKeyMats: Record<string, THREE.MeshStandardMaterial> = {};
  const capGeo = track(new THREE.BoxGeometry(0.28, 0.07, 0.24));
  keypadLabels.forEach((lbl, idx) => {
    const r = Math.floor(idx / 4);
    const c = idx % 4;
    const isLetter = c === 3;
    const baseCol = isLetter ? 0xb91c1c : 0x1d4ed8;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: baseCol,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.4,
      })
    );
    keypadKeyMats[lbl] = mat;
    const cap = new THREE.Mesh(capGeo, mat);
    cap.position.set(-0.54 + c * 0.36, 0.075, -0.48 + r * 0.32);
    keypadGroup.add(cap);
  });
  tagClickable(keypadGroup, 'keypad', '4x4 Matrix Keypad (Click to cycle key)');
  clickables.push(keypadGroup);
  root.add(keypadGroup);

  const updateBoardTextures = (nextBoard: Esp32BoardSpec) => {
    const nextPcb = createPcbTexture(nextBoard);
    const nextRf = createRfShieldTexture(nextBoard);
    pcbMat.map = nextPcb;
    pcbMat.needsUpdate = true;
    rfTopMat.map = nextRf;
    rfTopMat.needsUpdate = true;
    pcbTex.dispose();
    rfTex.dispose();
    pcbTex = nextPcb;
    rfTex = nextRf;
    tagClickable(espGroup, 'esp32', nextBoard.name);
  };

  const dispose = () => {
    oledScreen.dispose();
    waveshareRig.dispose();
    pcbTex.dispose();
    rfTex.dispose();
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    root,
    clickables,
    onboardLedMesh,
    onboardLedMat,
    onboardLedLight,
    neoLedMeshes,
    neoLedMats,
    potKnobGroup,
    buttonPlunger,
    imuTiltGroup,
    encoderKnobGroup,
    buzzerLedMat,
    keypadKeyMats,
    oledScreen,
    pcbMesh,
    rfShieldMesh,
    waveshareRig,
    updateBoardTextures,
    dispose,
  };
}
