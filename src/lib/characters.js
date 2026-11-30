// Prozedurale, geriggte Toon-Figuren aus Three.js-Primitiven. Keine externen Modelle nötig.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHARACTER_PRESETS } from './presets.js';
import { poseAtTime, placementAtTime, mouthOpen, blink } from './poses.js';

const HIP_HEIGHT = 0.935; // Hüfthöhe, damit die Füße bei Pose-Null auf dem Boden stehen

let gradientTex = null;
function toonGradient() {
  if (!gradientTex) {
    gradientTex = new THREE.DataTexture(new Uint8Array([70, 140, 210, 255]), 4, 1, THREE.RedFormat);
    gradientTex.minFilter = THREE.NearestFilter;
    gradientTex.magFilter = THREE.NearestFilter;
    gradientTex.needsUpdate = true;
  }
  return gradientTex;
}

const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x0d1018, side: THREE.BackSide });

function toonMat(color, extra = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra });
}

// Mesh mit Toon-Material und Umrisslinie (invertierte, leicht vergrößerte Hülle).
function part(geometry, color, { outline = true, outlineScale = 1.05, cast = true, matExtra } = {}) {
  const mesh = new THREE.Mesh(geometry, toonMat(color, matExtra));
  mesh.castShadow = cast;
  if (outline) {
    const o = new THREE.Mesh(geometry, OUTLINE_MAT);
    o.scale.setScalar(outlineScale);
    mesh.add(o);
  }
  return mesh;
}

// Gliedmaße mit Drehpunkt oben: Gruppe am Gelenk, Kapsel nach unten.
function limb(length, radius, color) {
  const group = new THREE.Group();
  const mesh = part(new THREE.CapsuleGeometry(radius, Math.max(0.001, length - 2 * radius), 6, 12), color, { outlineScale: 1.12 });
  mesh.position.y = -length / 2;
  group.add(mesh);
  return { group, mesh };
}

function buildHead(cfg) {
  const hs = cfg.headScale;
  const head = new THREE.Group();
  const R = 0.26 * hs;
  const box = cfg.headShape === 'box';
  const geo = box ? new RoundedBoxGeometry(0.5 * hs, 0.44 * hs, 0.46 * hs, 4, 0.08 * hs) : new THREE.SphereGeometry(R, 28, 20);
  const skull = part(geo, cfg.skin, { outlineScale: 1.035 });
  skull.position.y = R;
  head.add(skull);
  const faceZ = box ? 0.23 * hs : R * 0.93;
  const faceY = R + 0.03 * hs;

  const eyeMat = box ? new THREE.MeshBasicMaterial({ color: cfg.accent, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: 0x0b0b12 });
  const eyes = new THREE.Group();
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048 * hs, 14, 10), eyeMat);
    eye.scale.set(1, 1.3, 0.5);
    eye.position.set(sx * 0.095 * hs, 0, 0);
    eyes.add(eye);
    if (!box) {
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014 * hs, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      glint.position.set(sx * 0.095 * hs + 0.014 * hs, 0.022 * hs, 0.02 * hs);
      eyes.add(glint);
    }
  }
  eyes.position.set(0, faceY, faceZ);
  head.add(eyes);

  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.06 * hs, 14, 8),
    new THREE.MeshBasicMaterial({ color: box ? cfg.accent : 0x3a0f16, toneMapped: false }),
  );
  mouth.position.set(0, R - 0.1 * hs, faceZ - 0.01);
  mouth.scale.set(1, 0.2, 0.35);
  head.add(mouth);

  const acc = cfg.accessory;
  if (acc === 'cap') {
    const dome = part(new THREE.SphereGeometry(R * 1.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cfg.accent, { outlineScale: 1.03 });
    dome.position.set(0, R + 0.03 * hs, 0);
    dome.rotation.x = -0.12;
    head.add(dome);
    const brim = part(new THREE.CylinderGeometry(0.17 * hs, 0.17 * hs, 0.025, 20, 1, false, -Math.PI / 2, Math.PI), cfg.accent);
    brim.rotation.y = Math.PI / 2;
    brim.position.set(0, R * 1.5 + 0.0, R * 0.78);
    brim.scale.set(1, 1, 1.0);
    head.add(brim);
  } else if (acc === 'antenna') {
    const stick = part(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), 0x8894a6, { outline: false });
    stick.position.set(0, R * 2 + 0.07, 0);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshBasicMaterial({ color: cfg.accent, toneMapped: false }));
    bulb.position.set(0, R * 2 + 0.17, 0);
    head.add(stick, bulb);
  } else if (acc === 'horns') {
    for (const sx of [-1, 1]) {
      const horn = part(new THREE.ConeGeometry(0.05 * hs, 0.2 * hs, 10), cfg.accent, { outlineScale: 1.1 });
      horn.position.set(sx * 0.14 * hs, R * 2 - 0.02, 0);
      horn.rotation.z = -sx * 0.4;
      head.add(horn);
    }
  } else if (acc === 'glasses') {
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x15151f });
    for (const sx of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08 * hs, 0.013 * hs, 8, 22), frameMat);
      ring.position.set(sx * 0.095 * hs, faceY, faceZ + 0.015);
      head.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.008 * hs, 0.008 * hs, 0.05 * hs, 6), frameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, faceY, faceZ + 0.015);
    head.add(bridge);
  }
  return { head, eyes, mouth };
}

/**
 * @param spec {id, preset, position:[x,y,z], rotationY, scale, look:{...Überschreibungen}, actions:[...]}
 */
export function createCharacter(spec) {
  const base = CHARACTER_PRESETS[spec.preset];
  if (!base) throw new Error(`Unbekanntes Figuren-Preset: ${spec.preset}`);
  const cfg = { ...base, ...(spec.look || {}) };
  const actions = [...(spec.actions || [])].sort((a, b) => a.start - b.start);
  const bodyScale = (spec.scale ?? 1) * cfg.bodyScale;

  const root = new THREE.Group();
  root.scale.setScalar(bodyScale);

  const hips = new THREE.Group();
  hips.position.y = HIP_HEIGHT;
  root.add(hips);
  const pelvis = part(new THREE.SphereGeometry(0.17, 16, 12), cfg.pants);
  pelvis.scale.set(1.15, 0.75, 0.85);
  hips.add(pelvis);

  const spine = new THREE.Group();
  spine.position.y = 0.04;
  hips.add(spine);
  const torso = part(new THREE.CapsuleGeometry(0.21, 0.3, 6, 16), cfg.outfit);
  torso.position.y = 0.3;
  torso.scale.set(1.0, 1.0, 0.82);
  spine.add(torso);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: cfg.accent, toneMapped: false }));
  chest.position.set(0, 0.42, 0.16);
  chest.scale.set(1, 1, 0.4);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.position.y = 0.6;
  spine.add(neck);
  const { head, eyes, mouth } = buildHead(cfg);
  neck.add(head);

  function buildArm(sx) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.29, 0.52, 0);
    spine.add(shoulder);
    const upper = limb(0.3, 0.068, cfg.outfit);
    shoulder.add(upper.group);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    upper.group.add(elbow);
    const fore = limb(0.28, 0.06, cfg.skin);
    elbow.add(fore.group);
    const hand = part(new THREE.SphereGeometry(0.072, 12, 10), cfg.skin, { outlineScale: 1.1 });
    hand.position.y = -0.3;
    elbow.add(hand);
    return { shoulder, elbow };
  }
  function buildLeg(sx) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.115, -0.02, 0);
    hips.add(hip);
    const thigh = limb(0.46, 0.085, cfg.pants);
    hip.add(thigh.group);
    const knee = new THREE.Group();
    knee.position.y = -0.46;
    thigh.group.add(knee);
    const shin = limb(0.44, 0.07, cfg.pants);
    knee.add(shin.group);
    const foot = part(new RoundedBoxGeometry(0.12, 0.08, 0.26, 3, 0.03), cfg.accent, { outlineScale: 1.08 });
    foot.position.set(0, -0.44, 0.05);
    knee.add(foot);
    return { hip, knee };
  }
  const armL = buildArm(-1);
  const armR = buildArm(1);
  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  const position = spec.position ?? [0, 0, 0];
  const placementBase = { position, rotationY: spec.rotationY ?? 0 };

  function update(t, ctx = {}) {
    const pose = poseAtTime(actions, t);
    hips.position.y = HIP_HEIGHT + pose.rootY;
    spine.rotation.set(pose.spineX, 0, pose.spineZ);
    neck.rotation.set(pose.headX, pose.headY, pose.headZ);
    armL.shoulder.rotation.set(pose.armLX, 0, pose.armLZ);
    armL.elbow.rotation.set(pose.elbowLX, 0, 0);
    armR.shoulder.rotation.set(pose.armRX, 0, pose.armRZ);
    armR.elbow.rotation.set(pose.elbowRX, 0, 0);
    legL.hip.rotation.x = pose.legLX;
    legL.knee.rotation.x = pose.kneeLX;
    legR.hip.rotation.x = pose.legRX;
    legR.knee.rotation.x = pose.kneeRX;

    const pl = placementAtTime(placementBase, actions, t);
    root.position.set(pl.x, position[1] ?? 0, pl.z);
    root.rotation.y = pl.rotY;

    eyes.scale.y = blink(t + (spec.blinkOffset ?? 0));
    mouth.scale.y = 0.2 + mouthOpen(t, ctx.speaking, ctx.envelope) * 1.9;
  }

  function headPoint() {
    return [root.position.x, root.position.y + 1.5 * bodyScale, root.position.z];
  }
  function chestPoint() {
    return [root.position.x, root.position.y + 1.25 * bodyScale, root.position.z];
  }

  update(0);
  return { id: spec.id, root, update, headPoint, chestPoint };
}
