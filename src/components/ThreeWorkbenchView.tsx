import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Esp32BoardId,
  Esp32BoardSpec,
  Esp32State,
  HardwareInputs,
  WaveshareComponentId,
} from '../types/micropython';
import { BoardSelector } from './BoardSelector';
import { WAVESHARE_COMPONENTS } from '../data/waveshareComponents';
import { pwmBuzzerSynth } from '../utils/pwmAudio';
import { createWorkbenchMatTextures } from '../three/textures';
import {
  buildEsp32WorkbenchRig,
  type InspectableComponentId,
  type WorkbenchRig,
} from '../three/hardwareBuilders';

interface ThreeWorkbenchViewProps {
  boardSpec: Esp32BoardSpec;
  selectedBoardId: Esp32BoardId;
  onSelectBoard: (id: Esp32BoardId) => void;
  espState: Esp32State;
  onChangeEspState: Dispatch<SetStateAction<Esp32State>>;
  inputs: HardwareInputs;
  onChangeInputs: (next: HardwareInputs) => void;
  mountedWaveshare: WaveshareComponentId[];
  onToggleWaveshare: (id: WaveshareComponentId) => void;
  onOpenLab: () => void;
}

interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'iso', label: 'Workbench', position: [0.3, 9.6, 12.0], target: [0.0, 0.55, -1.6] },
  { id: 'top', label: 'Top PCB', position: [0.0, 13.4, 0.4], target: [0.0, 0.45, -1.5] },
  { id: 'esp', label: 'ESP32 Close', position: [-2.4, 3.8, 4.3], target: [-2.25, 0.55, 0.05] },
  { id: 'oled', label: 'OLED & LEDs', position: [2.3, 3.4, 3.9], target: [2.05, 0.65, -0.35] },
  { id: 'waveshare', label: 'Waveshare', position: [0.25, 4.55, 0.15], target: [0.0, 0.55, -4.3] },
  { id: 'displays', label: 'Displays', position: [0.0, 5.1, -1.4], target: [0.0, 0.85, -6.85] },
  { id: 'sensors', label: 'Sensors Bay', position: [0.2, 4.6, 8.7], target: [0.0, 0.35, 4.15] },
];

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      const name = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|Software Rasterizer|Microsoft Basic Render/i.test(name);
    }
  } catch {
    // Ignore context extension query errors
  }
  return false;
}

function getComponentDetails(
  id: InspectableComponentId,
  board: Esp32BoardSpec,
  espState: Esp32State,
  inputs: HardwareInputs
): { title: string; detail: string } {
  switch (id) {
    case 'esp32': {
      const ledPin = espState.pins[board.ledPin];
      const ledBrightness = ledPin
        ? ledPin.mode === 'PWM'
          ? Math.round((ledPin.pwmDuty / 1023) * 100)
          : ledPin.value
            ? 100
            : 0
        : 0;
      return {
        title: `${board.name} (${board.architecture})`,
        detail: `${board.cores} @ ${board.maxFreqMhz} MHz · LED GPIO ${board.ledPin} (${ledBrightness}%)`,
      };
    }
    case 'oled':
      return {
        title: 'SSD1306 128×64 I2C OLED',
        detail: `SCL GPIO ${board.i2cScl} / SDA GPIO ${board.i2cSda} · ${espState.oledActive ? 'Active display' : 'Standby'}`,
      };
    case 'neopixels':
      return {
        title: 'WS2812 NeoPixel 8-LED Bar',
        detail: `Data Pin GPIO ${board.neoPixelPin} · ${espState.neopixels.filter(([r, g, b]) => r + g + b > 0).length}/8 lit`,
      };
    case 'dht22':
      return {
        title: 'DHT22 Temp & Humidity Sensor',
        detail: `GPIO ${board.dhtPin} · ${inputs.dhtTemp.toFixed(1)}°C / ${Math.round(inputs.dhtHumidity)}% RH`,
      };
    case 'potentiometer':
      return {
        title: 'Rotary ADC Potentiometer (Click 3D knob)',
        detail: `ADC GPIO ${board.adcPin} · Raw ${inputs.potentiometer}/4095 (${((inputs.potentiometer / 4095) * 3.3).toFixed(2)}V)`,
      };
    case 'button':
      return {
        title: 'User Tactile Push Button (Click 3D cap)',
        detail: `GPIO ${board.buttonPin} · ${inputs.buttonPressed ? 'PRESSED (LOW)' : 'RELEASED (HIGH)'}`,
      };
    case 'ws-epaper':
      return {
        title: 'Waveshare 1.54" e-Paper Module (V2)',
        detail: `SPI CS 15 · DC 27 · RST 26 · BUSY 25 · ${espState.epaperActive ? 'Image Latched (200×200)' : 'Standby Ink Screen'}`,
      };
    case 'ws-bme280':
      return {
        title: 'Waveshare BME280 Environmental Sensor (Click to step hPa)',
        detail: `I2C 0x76 (SCL ${board.i2cScl}/SDA ${board.i2cSda}) · ${inputs.dhtTemp.toFixed(1)}°C · ${Math.round(inputs.dhtHumidity)}% · ${inputs.pressureHpa.toFixed(1)} hPa`,
      };
    case 'ws-relay':
      return {
        title: 'Waveshare 1-Ch Opto Relay Module (Click 3D relay to toggle)',
        detail: `IN1 GPIO 16 · Contact: ${espState.relayOn ? 'ENERGIZED (NO-COM CLOSED)' : 'IDLE (NC-COM CLOSED)'}`,
      };
    case 'ws-servo':
      return {
        title: 'Waveshare Servo Driver + SG90 (Click 3D horn to step)',
        detail: `PWM 50 Hz GPIO 17 · Horn Angle: ${espState.servoAngle}°`,
      };
    case 'ws-rlcd':
      return {
        title: 'Waveshare 4.2" RLCD (Click 3D panel to toggle frontlight)',
        detail: `Protocol: ${espState.rlcd.protocol} · Frontlight: ${espState.rlcd.backlight ? 'ON' : 'OFF'} · ${espState.rlcd.active ? 'Frame Active' : 'Reflective Standby'}`,
      };
    case 'ws-lcd-spi':
      return {
        title: 'Waveshare 2.4" ST7789 SPI LCD (Click 3D panel to toggle backlight)',
        detail: `4-Wire SPI (CLK 18 / MOSI 23 / CS 5 / DC 16) · BL: ${espState.lcds.spi.backlight ? 'ON' : 'OFF'} · ${espState.lcds.spi.active ? 'Frame Active' : 'Standby'}`,
      };
    case 'ws-lcd-qspi':
      return {
        title: 'Waveshare 1.85" QSPI LCD (Click 3D panel to toggle backlight)',
        detail: `Quad-SPI D0–D3 (IO11–14 / CLK 9 / CS 10) · BL: ${espState.lcds.qspi.backlight ? 'ON' : 'OFF'} · ${espState.lcds.qspi.active ? 'Frame Active' : 'Standby'}`,
      };
    case 'ws-lcd-rgb':
      return {
        title: 'Waveshare 4.3" RGB565 Parallel LCD (Click 3D panel to toggle backlight)',
        detail: `16-Bit RGB565 (PCLK/HSYNC/VSYNC/DE · 40-pin FPC) · BL: ${espState.lcds.rgb.backlight ? 'ON' : 'OFF'} · ${espState.lcds.rgb.active ? 'Frame Active' : 'Standby'}`,
      };
    case 'ws-lcd-mipi':
      return {
        title: 'Waveshare 5" MIPI-DSI LCD (Click 3D panel to toggle backlight)',
        detail: `2-Lane Differential MIPI-DSI (CLK±/D0±/D1± FFC) · BL: ${espState.lcds.mipi.backlight ? 'ON' : 'OFF'} · ${espState.lcds.mipi.active ? 'Frame Active' : 'Standby'}`,
      };
    case 'mpu6050':
      return {
        title: 'MPU6050 6-Axis IMU Sensor (Click 3D PCB to cycle tilt)',
        detail: `I2C 0x68 (SCL ${board.i2cScl}/SDA ${board.i2cSda}) · Pitch ${inputs.imu.pitch}° · Roll ${inputs.imu.roll}°`,
      };
    case 'hcsr04':
      return {
        title: 'HC-SR04 Ultrasonic / VL53L0X Laser (Click 3D sensor to step cm)',
        detail: `TRIG 19 / ECHO 21 / I2C 0x29 · Target Distance: ${inputs.distanceCm.toFixed(1)} cm`,
      };
    case 'encoder':
      return {
        title: 'KY-040 Rotary Encoder (Click 3D knob to step +1)',
        detail: `CLK 32 / DT 33 / SW 35 · Step Position: ${inputs.encoder.position} ${inputs.encoder.buttonPressed ? '(SW LOW)' : ''}`,
      };
    case 'buzzer':
      return {
        title: 'Passive Piezo Buzzer Module (Click to play test tone)',
        detail: `PWM GPIO ${espState.buzzer.pin} · ${espState.buzzer.active ? `${espState.buzzer.freq} Hz · Duty ${espState.buzzer.duty}` : 'Silent (Standby)'}`,
      };
    case 'keypad':
      return {
        title: '4×4 Matrix Membrane Keypad (Click to cycle active key)',
        detail: `8-Pin Row/Col Matrix · Active Key: ${inputs.keypadKey ?? 'None'}`,
      };
  }
}

export function ThreeWorkbenchView({
  boardSpec,
  selectedBoardId,
  onSelectBoard,
  espState,
  onChangeEspState,
  inputs,
  onChangeInputs,
  mountedWaveshare,
  onToggleWaveshare,
  onOpenLab,
}: ThreeWorkbenchViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<WorkbenchRig | null>(null);
  const presetTargetPosRef = useRef<THREE.Vector3 | null>(null);
  const presetTargetLookRef = useRef<THREE.Vector3 | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const matTextureUpdaterRef = useRef<((dark: boolean) => void) | null>(null);
  const inputsRef = useRef<HardwareInputs>(inputs);
  inputsRef.current = inputs;
  const espStateRef = useRef<Esp32State>(espState);
  espStateRef.current = espState;
  const onChangeInputsRef = useRef(onChangeInputs);
  onChangeInputsRef.current = onChangeInputs;
  const onChangeEspStateRef = useRef(onChangeEspState);
  onChangeEspStateRef.current = onChangeEspState;

  const [selectedPart, setSelectedPart] = useState<InspectableComponentId>('esp32');
  const [activePreset, setActivePreset] = useState<string>('iso');
  const [dockExpanded, setDockExpanded] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Initialize Three.js WebGL stage once inside ref
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL context is unavailable on this device.'
      );
      return;
    }

    const softwareGl = detectSoftwareGl(renderer);
    if (softwareGl) {
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const isDarkInitially = document.documentElement.classList.contains('dark');
    const bgHex = isDarkInitially ? 0x101614 : 0xdde8e4;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.024);

    // RoomEnvironment PMREM for realistic metal & gold reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || 800) / Math.max(container.clientHeight || 560, 1),
      0.1,
      60
    );
    camera.position.set(...CAMERA_PRESETS[0].position);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.5;
    controls.maxDistance = 18.0;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI * 0.455;
    controls.target.set(...CAMERA_PRESETS[0].target);
    controls.update();
    controlsRef.current = controls;

    // Three-point + Hemisphere lighting
    const hemiLight = new THREE.HemisphereLight(0xc2dcf5, 0x25302d, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
    keyLight.position.set(5.5, 10.5, 5.2);
    if (!softwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 32;
      keyLight.shadow.camera.left = -10.8;
      keyLight.shadow.camera.right = 10.8;
      keyLight.shadow.camera.top = 10.8;
      keyLight.shadow.camera.bottom = -10.8;
      keyLight.shadow.bias = -0.0002;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7be0c3, 0.52);
    rimLight.position.set(-6, 4.5, -7.5);
    scene.add(rimLight);

    // ESD workbench desk plane
    let matTextures = createWorkbenchMatTextures(isDarkInitially);
    const deskMat = new THREE.MeshStandardMaterial({
      map: matTextures.map,
      roughnessMap: matTextures.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    });
    const deskGeo = new THREE.PlaneGeometry(46, 46);
    const deskMesh = new THREE.Mesh(deskGeo, deskMat);
    deskMesh.rotation.x = -Math.PI / 2;
    deskMesh.receiveShadow = true;
    scene.add(deskMesh);

    const rig = buildEsp32WorkbenchRig(boardSpec);
    rig.waveshareRig.setMountedModules(mountedWaveshare);
    rig.waveshareRig.updateState(espStateRef.current);
    scene.add(rig.root);
    rigRef.current = rig;

    matTextureUpdaterRef.current = (dark: boolean) => {
      const nextHex = dark ? 0x101614 : 0xdde8e4;
      scene.background = new THREE.Color(nextHex);
      scene.fog = new THREE.FogExp2(nextHex, 0.024);
      const nextMats = createWorkbenchMatTextures(dark);
      deskMat.map = nextMats.map;
      deskMat.roughnessMap = nextMats.roughnessMap;
      deskMat.needsUpdate = true;
      matTextures.map.dispose();
      matTextures.roughnessMap.dispose();
      matTextures = nextMats;
    };

    // Raycaster interaction with drag-vs-click threshold
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      presetTargetPosRef.current = null;
      presetTargetLookRef.current = null;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster
        .intersectObjects(rig.clickables, true)
        .filter((h) => {
          let cur: THREE.Object3D | null = h.object;
          while (cur) {
            if (!cur.visible) return false;
            cur = cur.parent;
          }
          return true;
        });
      if (hits.length === 0) return;

      const compId = hits[0].object.userData.componentId as InspectableComponentId | undefined;
      if (!compId) return;

      setSelectedPart(compId);

      const cur = inputsRef.current;
      if (compId === 'button') {
        onChangeInputsRef.current({ ...cur, buttonPressed: !cur.buttonPressed });
      } else if (compId === 'potentiometer') {
        const steps = [0, 1024, 2048, 3072, 4095];
        const nextStep = steps.find((s) => s > cur.potentiometer + 120) ?? 0;
        onChangeInputsRef.current({ ...cur, potentiometer: nextStep });
      } else if (compId === 'ws-bme280') {
        const pressureSteps = [992.0, 1005.5, 1013.2, 1024.0, 1036.5];
        const nextP = pressureSteps.find((p) => p > cur.pressureHpa + 2) ?? pressureSteps[0];
        onChangeInputsRef.current({ ...cur, pressureHpa: nextP });
      } else if (compId === 'ws-relay') {
        onChangeEspStateRef.current((prev) => ({
          ...prev,
          relayOn: !prev.relayOn,
          pins: {
            ...prev.pins,
            16: {
              pin: 16,
              mode: 'OUT',
              pull: 'NONE',
              value: prev.relayOn ? 0 : 1,
              pwmFreq: 0,
              pwmDuty: 0,
            },
          },
        }));
      } else if (compId === 'ws-servo') {
        const curAngle = espStateRef.current.servoAngle;
        const angleSteps = [0, 45, 90, 135, 180];
        const nextAngle = angleSteps.find((a) => a > curAngle + 10) ?? 0;
        const duty = Math.round(26 + (nextAngle / 180) * (128 - 26));
        onChangeEspStateRef.current((prev) => ({
          ...prev,
          servoAngle: nextAngle,
          pins: {
            ...prev.pins,
            17: {
              pin: 17,
              mode: 'PWM',
              pull: 'NONE',
              value: duty / 1023,
              pwmFreq: 50,
              pwmDuty: duty,
            },
          },
        }));
      } else if (compId === 'ws-rlcd') {
        onChangeEspStateRef.current((prev) => ({
          ...prev,
          rlcd: {
            ...prev.rlcd,
            backlight: !prev.rlcd.backlight,
            revision: prev.rlcd.revision + 1,
          },
        }));
      } else if (
        compId === 'ws-lcd-spi' ||
        compId === 'ws-lcd-qspi' ||
        compId === 'ws-lcd-rgb' ||
        compId === 'ws-lcd-mipi'
      ) {
        const protoKey =
          compId === 'ws-lcd-spi'
            ? 'spi'
            : compId === 'ws-lcd-qspi'
              ? 'qspi'
              : compId === 'ws-lcd-rgb'
                ? 'rgb'
                : 'mipi';
        onChangeEspStateRef.current((prev) => ({
          ...prev,
          lcds: {
            ...prev.lcds,
            [protoKey]: {
              ...prev.lcds[protoKey],
              backlight: !prev.lcds[protoKey].backlight,
              revision: prev.lcds[protoKey].revision + 1,
            },
          },
        }));
      } else if (compId === 'mpu6050') {
        const presets = [
          { pitch: 0, roll: 0 },
          { pitch: 22, roll: -15 },
          { pitch: -30, roll: 24 },
          { pitch: 45, roll: 35 },
        ];
        const idx = presets.findIndex(
          (p) => Math.abs(p.pitch - cur.imu.pitch) < 4 && Math.abs(p.roll - cur.imu.roll) < 4
        );
        const nextTilt = presets[(idx + 1) % presets.length];
        onChangeInputsRef.current({
          ...cur,
          imu: { ...cur.imu, pitch: nextTilt.pitch, roll: nextTilt.roll },
        });
      } else if (compId === 'hcsr04') {
        const steps = [15, 45, 84, 160, 300];
        const nextCm = steps.find((d) => d > cur.distanceCm + 4) ?? steps[0];
        onChangeInputsRef.current({ ...cur, distanceCm: nextCm });
      } else if (compId === 'encoder') {
        onChangeInputsRef.current({
          ...cur,
          encoder: { ...cur.encoder, position: cur.encoder.position + 1 },
        });
      } else if (compId === 'buzzer') {
        pwmBuzzerSynth.unlock();
        pwmBuzzerSynth.playTestBeep(880, 150);
      } else if (compId === 'keypad') {
        const keys = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'];
        const curIdx = cur.keypadKey ? keys.indexOf(cur.keypadKey) : -1;
        const nextKey = keys[(curIdx + 1) % keys.length];
        onChangeInputsRef.current({ ...cur, keypadKey: nextKey });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp viewport sizing
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 800;
      const h = Math.max(container.clientHeight || 500, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // WebGL context loss/restore handlers
    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Animation loop with exponential damping & software-GL frame pacing
    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let prevTime = performance.now();

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - prevTime) / 1000, 0.08);
      prevTime = now;

      if (!contextLost && !document.hidden) {
        if (presetTargetPosRef.current && presetTargetLookRef.current) {
          const factor = 1 - Math.exp(-8 * dt);
          camera.position.lerp(presetTargetPosRef.current, factor);
          controls.target.lerp(presetTargetLookRef.current, factor);
          if (
            camera.position.distanceTo(presetTargetPosRef.current) < 0.02 &&
            controls.target.distanceTo(presetTargetLookRef.current) < 0.02
          ) {
            presetTargetPosRef.current = null;
            presetTargetLookRef.current = null;
          }
        }
        rig.waveshareRig.stepAnimations(dt);
        controls.update();
        renderer.render(scene, camera);
      }

      if (softwareGl) {
        timeoutId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 16);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      prevTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      controls.dispose();
      rig.dispose();
      deskGeo.dispose();
      deskMat.dispose();
      matTextures.map.dispose();
      matTextures.roughnessMap.dispose();
      envRenderTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
      matTextureUpdaterRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Watch dark/light class changes on <html> cleanly
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const dark = document.documentElement.classList.contains('dark');
      matTextureUpdaterRef.current?.(dark);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Sync PCB & RF Shield textures when selected board changes
  useEffect(() => {
    rigRef.current?.updateBoardTextures(boardSpec);
  }, [boardSpec]);

  // Sync mounted Waveshare expansion modules
  useEffect(() => {
    rigRef.current?.waveshareRig.setMountedModules(mountedWaveshare);
  }, [mountedWaveshare]);

  // Sync live simulation hardware state (onboard LED, NeoPixels, OLED, Pot knob, Button plunger, Waveshare Deck)
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;

    // 1. Onboard LED
    const ledPin = espState.pins[boardSpec.ledPin];
    const brightness = ledPin
      ? ledPin.mode === 'PWM'
        ? ledPin.pwmDuty / 1023
        : ledPin.value > 0
          ? 1
          : 0
      : 0;
    rig.onboardLedMat.emissiveIntensity = 0.08 + brightness * 2.6;
    rig.onboardLedLight.intensity = brightness * 1.4;

    // 2. NeoPixels
    for (let i = 0; i < 8; i++) {
      const [r, g, b] = espState.neopixels[i] ?? [0, 0, 0];
      const mat = rig.neoLedMats[i];
      if (!mat) continue;
      if (r + g + b === 0) {
        mat.color.setRGB(0.15, 0.17, 0.2);
        mat.emissive.setRGB(0, 0, 0);
        mat.emissiveIntensity = 0;
      } else {
        mat.color.setRGB(r / 255, g / 255, b / 255);
        mat.emissive.setRGB(r / 255, g / 255, b / 255);
        mat.emissiveIntensity = 2.0;
      }
    }

    // 3. SSD1306 OLED Screen
    rig.oledScreen.update(espState.oledBuffer, espState.oledActive);

    // 4. Potentiometer knob rotation (-135deg to +135deg)
    const normPot = inputs.potentiometer / 4095;
    rig.potKnobGroup.rotation.y = THREE.MathUtils.degToRad(135 - normPot * 270);

    // 5. Tactile button plunger height
    rig.buttonPlunger.position.y = inputs.buttonPressed ? 0.175 : 0.24;

    // 6. Front Sensor Bay live states (MPU6050 tilt, KY-040 knob, Buzzer LED ring, 4x4 Keypad highlight)
    rig.imuTiltGroup.rotation.x = THREE.MathUtils.degToRad(inputs.imu.pitch * 0.45);
    rig.imuTiltGroup.rotation.z = THREE.MathUtils.degToRad(-inputs.imu.roll * 0.45);
    rig.encoderKnobGroup.rotation.y = THREE.MathUtils.degToRad(-inputs.encoder.position * 18);
    rig.buzzerLedMat.emissiveIntensity = espState.buzzer.active ? 2.4 : 0.05;
    for (const [k, mat] of Object.entries(rig.keypadKeyMats)) {
      const isPressed = inputs.keypadKey === k;
      mat.emissive.setHex(isPressed ? 0x14b8a6 : 0x000000);
      mat.emissiveIntensity = isPressed ? 1.8 : 0;
    }

    // 7. Waveshare Expansion Deck live updates
    rig.waveshareRig.updateState(espState);
  }, [espState, inputs, boardSpec]);

  const applyCameraPreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    presetTargetPosRef.current = new THREE.Vector3(...preset.position);
    presetTargetLookRef.current = new THREE.Vector3(...preset.target);
  };

  const selectedInfo = getComponentDetails(selectedPart, boardSpec, espState, inputs);

  return (
    <div className="relative w-full h-[calc(100dvh-7.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] lg:h-[calc(100dvh-4.25rem)] min-h-[400px] overflow-hidden bg-md-surface">
      {/* WebGL Viewport Stage */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-md-surface">
          <div className="max-w-md bg-md-card border border-md-outline-variant rounded-3xl p-6 text-center space-y-2 m3-elev-2">
            <h2 className="font-display text-lg font-bold text-md-on-surface">
              3D Hardware View Unavailable
            </h2>
            <p className="text-sm text-md-on-surface-variant">{webglError}</p>
          </div>
        </div>
      )}

      {/* Compact Top Overlay Controls (Solid M3 surfaces, no blur over WebGL) */}
      <div className="absolute top-3 inset-x-3 sm:inset-x-5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto max-w-full flex items-center gap-2 bg-md-surface-container-high border border-md-outline-variant/80 rounded-2xl px-3 py-1.5 m3-elev-2">
          <Cpu className="w-4 h-4 text-md-primary shrink-0" />
          <span className="text-xs font-semibold text-md-on-surface whitespace-nowrap">
            3D Workbench
          </span>
          <div className="hidden sm:block pl-1">
            <BoardSelector
              selectedBoardId={selectedBoardId}
              onSelectBoard={onSelectBoard}
              variant="select"
            />
          </div>
        </div>

        <div className="pointer-events-auto max-w-full flex flex-wrap items-center gap-1 bg-md-surface-container-high border border-md-outline-variant/80 rounded-2xl p-1 m3-elev-2">
          <Camera className="w-3.5 h-3.5 text-md-on-surface-variant ml-2 mr-0.5 hidden sm:block" />
          {CAMERA_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyCameraPreset(preset)}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap ${
                activePreset === preset.id
                  ? 'bg-md-primary text-md-on-primary'
                  : 'text-md-on-surface-variant hover:bg-md-surface-container hover:text-md-on-surface'
              }`}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyCameraPreset(CAMERA_PRESETS[0])}
            title="Reset camera"
            aria-label="Reset 3D camera"
            className="min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Compact Bottom Control Dock (Solid surface) */}
      <div className="absolute bottom-3 inset-x-3 sm:inset-x-5 z-10 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-5xl bg-md-surface-container-high border border-md-outline-variant/80 rounded-2xl m3-elev-3 overflow-hidden">
          <div className="px-4 py-2 flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-2.5">
              <SlidersHorizontal className="w-4 h-4 text-md-primary shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-md-on-surface truncate">
                  {selectedInfo.title}
                </p>
                <p className="text-[11px] text-md-on-surface-variant truncate">
                  {selectedInfo.detail}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenLab}
                title="Run in ESP32 Lab"
                aria-label="Open and run in ESP32 Lab"
                className="m3-pressable inline-flex items-center justify-center min-w-[34px] min-h-[34px] rounded-xl bg-md-secondary-container text-md-on-secondary-container hover:brightness-95 transition-all shrink-0"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDockExpanded((v) => !v)}
                aria-label={dockExpanded ? 'Collapse 3D controls' : 'Expand 3D controls'}
                className="min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center text-md-on-surface-variant hover:bg-md-surface-container"
              >
                {dockExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {dockExpanded && (
            <div className="px-4 pb-2.5 pt-2 border-t border-md-outline-variant/50 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeInputs({ ...inputs, buttonPressed: !inputs.buttonPressed })
                  }
                  className={`min-h-[32px] px-2.5 rounded-xl font-semibold border transition-colors ${
                    inputs.buttonPressed
                      ? 'bg-rose-600 text-white border-rose-500'
                      : 'bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container'
                  }`}
                >
                  Btn IO{boardSpec.buttonPin}: {inputs.buttonPressed ? 'LOW' : 'HIGH'}
                </button>

                <label className="flex items-center gap-2 bg-md-card border border-md-outline-variant rounded-xl px-2.5 py-1">
                  <span className="text-[11px] font-semibold text-md-on-surface-variant whitespace-nowrap">
                    ADC:
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={4095}
                    value={inputs.potentiometer}
                    onChange={(e) =>
                      onChangeInputs({ ...inputs, potentiometer: Number(e.target.value) })
                    }
                    className="w-20 sm:w-24 accent-md-primary"
                  />
                  <span className="font-mono text-[11px] text-md-on-surface w-9 text-right">
                    {inputs.potentiometer}
                  </span>
                </label>

                {mountedWaveshare.includes('ws-relay') && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEspState((prev) => ({
                        ...prev,
                        relayOn: !prev.relayOn,
                        pins: {
                          ...prev.pins,
                          16: {
                            pin: 16,
                            mode: 'OUT',
                            pull: 'NONE',
                            value: prev.relayOn ? 0 : 1,
                            pwmFreq: 0,
                            pwmDuty: 0,
                          },
                        },
                      }))
                    }
                    className={`min-h-[32px] px-2.5 rounded-xl font-semibold border transition-colors ${
                      espState.relayOn
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container'
                    }`}
                  >
                    WS Relay: {espState.relayOn ? 'ON' : 'OFF'}
                  </button>
                )}

                {mountedWaveshare.includes('ws-servo') && (
                  <label className="flex items-center gap-2 bg-md-card border border-md-outline-variant rounded-xl px-2.5 py-1">
                    <span className="text-[11px] font-semibold text-md-on-surface-variant whitespace-nowrap">
                      WS Servo:
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={180}
                      value={espState.servoAngle}
                      onChange={(e) => {
                        const deg = Number(e.target.value);
                        const duty = Math.round(26 + (deg / 180) * (128 - 26));
                        onChangeEspState((prev) => ({
                          ...prev,
                          servoAngle: deg,
                          pins: {
                            ...prev.pins,
                            17: {
                              pin: 17,
                              mode: 'PWM',
                              pull: 'NONE',
                              value: duty / 1023,
                              pwmFreq: 50,
                              pwmDuty: duty,
                            },
                          },
                        }));
                      }}
                      className="w-20 sm:w-24 accent-[#0B4EA2]"
                    />
                    <span className="font-mono text-[11px] text-md-on-surface w-8 text-right">
                      {espState.servoAngle}°
                    </span>
                  </label>
                )}
                {mountedWaveshare.includes('ws-rlcd') && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEspState((prev) => ({
                        ...prev,
                        rlcd: {
                          ...prev.rlcd,
                          protocol: prev.rlcd.protocol === 'SPI' ? 'QSPI' : 'SPI',
                          revision: prev.rlcd.revision + 1,
                        },
                      }))
                    }
                    className="min-h-[32px] px-2.5 rounded-xl font-semibold border bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container transition-colors"
                  >
                    RLCD: {espState.rlcd.protocol}
                  </button>
                )}

                {mountedWaveshare.includes('ws-rlcd') && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEspState((prev) => ({
                        ...prev,
                        rlcd: {
                          ...prev.rlcd,
                          backlight: !prev.rlcd.backlight,
                          revision: prev.rlcd.revision + 1,
                        },
                      }))
                    }
                    className={`min-h-[32px] px-2.5 rounded-xl font-semibold border transition-colors ${
                      espState.rlcd.backlight
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container'
                    }`}
                  >
                    RLCD Light: {espState.rlcd.backlight ? 'ON' : 'OFF'}
                  </button>
                )}

                <label className="flex items-center gap-2 bg-md-card border border-md-outline-variant rounded-xl px-2.5 py-1">
                  <span className="text-[11px] font-semibold text-md-on-surface-variant whitespace-nowrap">
                    Dist:
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={400}
                    value={inputs.distanceCm}
                    onChange={(e) =>
                      onChangeInputs({ ...inputs, distanceCm: Number(e.target.value) })
                    }
                    className="w-16 sm:w-20 accent-cyan-600"
                  />
                  <span className="font-mono text-[11px] text-md-on-surface w-11 text-right">
                    {Math.round(inputs.distanceCm)}cm
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() =>
                    onChangeInputs({
                      ...inputs,
                      encoder: { ...inputs.encoder, position: inputs.encoder.position + 1 },
                    })
                  }
                  className="min-h-[32px] px-2.5 rounded-xl font-semibold border bg-md-card text-md-on-surface border-md-outline-variant hover:bg-md-surface-container transition-colors"
                >
                  Enc: {inputs.encoder.position} (+1)
                </button>
              </div>

              {/* Waveshare Deck Mount Toggles */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-md-outline-variant/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0B4EA2] dark:text-sky-400 mr-1">
                  Waveshare Deck:
                </span>
                {WAVESHARE_COMPONENTS.map((ws) => {
                  const mounted = mountedWaveshare.includes(ws.id);
                  const isTier3Display =
                    ws.id === 'ws-rlcd' || ws.id.startsWith('ws-lcd-');
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        onToggleWaveshare(ws.id);
                        if (!mounted) {
                          setSelectedPart(ws.id);
                          applyCameraPreset(
                            CAMERA_PRESETS[isTier3Display ? 5 : 4]
                          );
                        }
                      }}
                      aria-pressed={mounted}
                      className={`min-h-[28px] px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                        mounted
                          ? 'bg-[#0B4EA2] text-white border-[#0B4EA2]'
                          : 'bg-md-card text-md-on-surface-variant border-md-outline-variant hover:text-md-on-surface'
                      }`}
                    >
                      {ws.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
