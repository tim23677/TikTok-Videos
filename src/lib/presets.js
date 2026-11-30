// Gemeinsame Konstanten für Browser (Stage) und Node (Validierung, QC).
// Diese Datei darf keine Imports haben, damit sie überall lädt.

export const ENVIRONMENTS = ['studio', 'neonCity', 'space', 'room'];
export const LIGHTING = ['threePoint', 'rim', 'neon', 'sunset', 'noir'];
export const CAMERA_PRESETS = ['static', 'pushIn', 'pullOut', 'orbit', 'dolly', 'craneUp'];
export const ANIMATIONS = ['idle', 'wave', 'walk', 'talk', 'jump', 'celebrate', 'think', 'point', 'shock'];
export const TRANSITIONS = ['cut', 'fade', 'flash'];
export const PARTICLE_TYPES = ['confetti', 'sparkles', 'snow', 'embers'];
export const SFX_TYPES = ['whoosh', 'hit', 'pop', 'riser', 'ding'];

// Wiederverwendbare Figuren. Maße in Metern, Figurhöhe ca. 1.8 bei scale 1.
export const CHARACTER_PRESETS = {
  hero: { skin: '#f2c9a0', outfit: '#2f6fe4', pants: '#26324d', accent: '#ffd23f', headScale: 1.0, bodyScale: 1.0, headShape: 'sphere', accessory: 'cap' },
  robo: { skin: '#b9c7d6', outfit: '#3d4a5c', pants: '#2a3342', accent: '#00f0ff', headScale: 1.05, bodyScale: 1.05, headShape: 'box', accessory: 'antenna' },
  villain: { skin: '#d9b08c', outfit: '#4b1f6f', pants: '#1c1530', accent: '#ff3c7e', headScale: 1.0, bodyScale: 1.1, headShape: 'sphere', accessory: 'horns' },
  kid: { skin: '#f6d2b0', outfit: '#ff7a3d', pants: '#3b5ba5', accent: '#7cf29a', headScale: 1.35, bodyScale: 0.8, headShape: 'sphere', accessory: 'glasses' },
};

// TikTok-Safe-Zone bei 1080x1920 in Pixeln (die App-Oberfläche verdeckt den Rand).
export const SAFE_ZONE = { top: 150, bottom: 480, left: 60, right: 120 };

export const LIMITS = {
  targetWidth: 1080,
  targetHeight: 1920,
  targetFps: 30,
  minDuration: 60,
  maxDuration: 100,
  hookMaxSeconds: 2.5,
  captionMaxChars: 90,
  // GitHub lehnt Dateien über 100 MB ab. Ab warnSizeMB gibt die Qualitätsprüfung eine Warnung, ab maxSizeMB einen Fehler.
  warnSizeMB: 80,
  maxSizeMB: 95,
};

// Regeln für die Zuschauerbindung (Retention). Werden von src/qc/retention.mjs geprüft.
export const RETENTION = {
  maxAvgShotSeconds: 4.5,
  maxShotSeconds: 7,
  minShotsPerMinute: 11,
  minCaptionCoverage: 0.8,
  maxCaptionGapSeconds: 2.5,
  maxSameCameraInRow: 2,
  minPassScore: 80,
};
