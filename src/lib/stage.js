// Baut aus einer scene.json eine renderbare 3D-Szene. renderFrame(i) ist rein zeitgesteuert
// und deterministisch: gleiche Szene + gleiche Frame-Nummer = gleiches Bild.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createCharacter } from './characters.js';
import { createEnvironment } from './environments.js';
import { createLighting } from './lights.js';
import { createParticles } from './particles.js';
import { createOverlay } from './overlay.js';
import { resolveShotCamera, activeShot } from './cameras.js';
import { activeAt } from './util.js';

export async function createStage(config, canvas) {
  const W = config.renderWidth ?? config.width;
  const H = config.renderHeight ?? config.height;
  const fps = config.fps;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 300);

  const env = createEnvironment(config.environment);
  scene.add(env.group);
  if (env.fog) scene.fog = env.fog;

  const lighting = createLighting(config.lighting);
  scene.add(lighting.group);
  renderer.toneMappingExposure = (config.exposure ?? 1) * lighting.exposure;

  const characters = new Map();
  for (const spec of config.characters || []) {
    const ch = createCharacter(spec);
    ch.spec = spec;
    characters.set(spec.id, ch);
    scene.add(ch.root);
  }

  const particles = (config.particles || []).map((p, i) => createParticles({ seed: 100 + i, ...p }));
  particles.forEach((p) => scene.add(p.mesh));

  const overlay = createOverlay(config, W, H);

  let composer = null;
  if (config.bloom) {
    const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, target);
    composer.setSize(W, H);
    composer.addPass(new RenderPass(scene, camera));
    const strength = typeof config.bloom === 'number' ? config.bloom : 0.4;
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), strength, 0.5, 0.95));
    composer.addPass(new OutputPass());
  }

  const shots = [...config.shots].sort((a, b) => a.start - b.start);
  const captions = config.captions || [];
  const envelopes = config.mouthEnvelope || {};
  const speakerOfCaption = (t) => {
    const hit = activeAt(captions, t);
    return hit ? hit.item.speaker : null;
  };

  function resolveTarget(spec) {
    if (Array.isArray(spec)) return spec;
    const ch = characters.get(spec);
    if (!ch) throw new Error(`Kamera-Ziel ${spec} ist keine Figur`);
    return ch.chestPoint();
  }

  function renderFrame(frame) {
    const t = frame / fps;

    const speaker = speakerOfCaption(t);
    for (const ch of characters.values()) {
      const envelope = envelopes[ch.id];
      ch.update(t, {
        speaking: speaker === ch.id,
        envelope: envelope ? envelope[Math.min(envelope.length - 1, frame)] : undefined,
      });
    }

    const shot = activeShot(shots, t);
    const cam = resolveShotCamera(shot, t, resolveTarget);
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
    camera.position.set(...cam.pos);
    camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0);
    camera.lookAt(...cam.target);

    env.update(t);
    lighting.update(t);
    particles.forEach((p) => p.update(t));
    overlay.update(t);

    renderer.autoClear = true;
    if (composer) composer.render();
    else renderer.render(scene, camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(overlay.scene, overlay.camera);
    renderer.autoClear = true;
  }

  return { renderFrame, canvas: renderer.domElement, renderer, width: W, height: H };
}
