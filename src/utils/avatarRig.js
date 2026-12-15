import * as THREE from 'three';
import { ANGLE_LIMITS, CAMERA_PRESETS } from '../constants/vtuberConfig';
import { clamp, clamp01, lerp } from './faceMath';

const MOUTH_MESH_NAME = 'vtuberDynamicMouth';
const LIGHTS_GROUP_NAME = 'vtuberCustomLights';
const NAMETAG_NAME = 'vtuberNameTagSprite';

export function applyBodyVisibility(viewer, fullBodyView) {
  const skin = viewer?.playerObject?.skin;
  if (!skin) return;

  const showLegs = Boolean(fullBodyView);
  if (skin.leftLeg) skin.leftLeg.visible = showLegs;
  if (skin.rightLeg) skin.rightLeg.visible = showLegs;
}

export function applyCameraPreset(viewer, fullBodyView) {
  if (!viewer) return;
  const preset = fullBodyView ? CAMERA_PRESETS.fullBody : CAMERA_PRESETS.halfBody;
  const targetY = fullBodyView ? 0 : 7.5;

  viewer.zoom = preset.zoom;
  viewer.camera.position.set(preset.position.x, preset.position.y, preset.position.z);

  if (viewer.controls?.target) {
    viewer.controls.target.set(0, targetY, 0);
    viewer.controls.update();
  } else {
    viewer.camera.lookAt(0, targetY, 0);
  }

  applyBodyVisibility(viewer, fullBodyView);
}

export function enhanceSceneLighting(viewer) {
  const scene = viewer?.scene;
  if (!scene || scene.getObjectByName(LIGHTS_GROUP_NAME)) return;

  const group = new THREE.Group();
  group.name = LIGHTS_GROUP_NAME;

  const hemiLight = new THREE.HemisphereLight(0xf3f6ff, 0x242030, 1.05);
  const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.25);
  keyLight.position.set(7, 11, 14);

  const rimLight = new THREE.DirectionalLight(0x9ec2ff, 0.65);
  rimLight.position.set(-9, 5, -7);

  group.add(hemiLight, keyLight, rimLight);
  scene.add(group);
}

export function ensureMouthMesh(head, offsetY = -1.45, offsetZ = 4.88) {
  if (!head) return null;

  let mouth = head.getObjectByName(MOUTH_MESH_NAME);
  if (!mouth) {
    const geometry = new THREE.PlaneGeometry(1.75, 0.95);
    const material = new THREE.MeshBasicMaterial({
      color: 0x18090c,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthTest: false
    });

    mouth = new THREE.Mesh(geometry, material);
    mouth.name = MOUTH_MESH_NAME;
    mouth.renderOrder = 25;
    mouth.position.set(0, offsetY, offsetZ);
    mouth.scale.set(1, 0.05, 1);
    mouth.visible = false;
    head.add(mouth);
  } else {
    mouth.position.y = offsetY;
    mouth.position.z = offsetZ;
  }

  return mouth;
}

export function updateMouthMesh(mouth, jawOpen, options) {
  if (!mouth) return;

  const { enabled, threshold, sensitivity, offsetY, offsetZ } = options;
  mouth.position.y = offsetY;
  mouth.position.z = offsetZ;

  if (!enabled) {
    mouth.visible = false;
    return;
  }

  const span = Math.max(0.04, sensitivity);
  const normalized = jawOpen > threshold ? clamp01((jawOpen - threshold) / span) : 0;

  if (normalized <= 0.01) {
    mouth.visible = false;
    mouth.scale.y = 0.05;
    return;
  }

  mouth.visible = true;
  mouth.scale.x = lerp(0.85, 1.28, normalized);
  mouth.scale.y = lerp(0.28, 1.65, normalized);
}

export function syncNameTag(viewer, labelText, enabled, fullBodyView = false) {
  const playerObject = viewer?.playerObject;
  if (!playerObject) return;

  let sprite = playerObject.getObjectByName(NAMETAG_NAME);
  const cleanText = (labelText || '').trim();

  if (!enabled || !cleanText) {
    if (sprite) sprite.visible = false;
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(12, 12, 18, 0.72)';
  ctx.fillRect(48, 22, canvas.width - 96, canvas.height - 44);

  ctx.font = 'bold 54px monospace, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cleanText, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  const targetY = fullBodyView ? 16.5 : 17.6;

  if (!sprite) {
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    });
    sprite = new THREE.Sprite(material);
    sprite.name = NAMETAG_NAME;
    sprite.renderOrder = 30;
    sprite.scale.set(13.5, 3.3, 1);
    sprite.position.set(0, targetY, 0);
    playerObject.add(sprite);
  } else {
    if (sprite.material.map) {
      sprite.material.map.dispose();
    }
    sprite.material.map = texture;
    sprite.material.needsUpdate = true;
    sprite.position.y = targetY;
    sprite.visible = true;
  }
}

export function updateUpperBody(skin, headRot, talkScore, elapsedSec, smoothFactor, bodyCfg) {
  if (!skin) return;

  const { body, leftArm, rightArm } = skin;
  const rotFactor = Math.min(smoothFactor, 0.25);

  if (body) {
    const targetBodyY = clamp(headRot.y * bodyCfg.torsoFollowY, -ANGLE_LIMITS.bodyY, ANGLE_LIMITS.bodyY);
    const targetBodyZ = clamp(headRot.z * bodyCfg.torsoFollowZ, -ANGLE_LIMITS.bodyZ, ANGLE_LIMITS.bodyZ);
    body.rotation.y = lerp(body.rotation.y, targetBodyY, rotFactor * 0.6);
    body.rotation.z = lerp(body.rotation.z, targetBodyZ, rotFactor * 0.6);
  }

  const breath = Math.sin(elapsedSec * 2.0) * 0.025;
  const talkPulse = talkScore > 0.02 ? clamp01(talkScore) * bodyCfg.armTalkBoost : 0;

  if (rightArm) {
    const targetRightX = -0.32 - breath * 0.6 - talkPulse * 0.85 - headRot.x * 0.14;
    const targetRightZ = 0.22 + breath + talkPulse * 0.5;
    rightArm.rotation.x = lerp(rightArm.rotation.x, targetRightX, rotFactor * 0.65);
    rightArm.rotation.z = lerp(rightArm.rotation.z, targetRightZ, rotFactor * 0.65);
  }

  if (leftArm) {
    const targetLeftX = -0.32 - breath * 0.6 - talkPulse * 0.85 - headRot.x * 0.14;
    const targetLeftZ = -0.22 - breath - talkPulse * 0.5;
    leftArm.rotation.x = lerp(leftArm.rotation.x, targetLeftX, rotFactor * 0.65);
    leftArm.rotation.z = lerp(leftArm.rotation.z, targetLeftZ, rotFactor * 0.65);
  }
}