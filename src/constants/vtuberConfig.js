export const STORAGE_KEY = 'mc_vtuber_settings_v1';

export const DEFAULT_SETTINGS = {
  username: '',
  nametagEnabled: true,
  fullBodyView: false,
  smoothness: 0.14,
  mouthEnabled: true,
  mouthThreshold: 0.02,
  mouthSensitivity: 0.22,
  mouthOffsetY: -1.45,
  mouthOffsetZ: 4.88,
  audioEnabled: true,
  audioThreshold: 0.012,
  audioGain: 4.5,
  torsoFollowY: 0.25,
  torsoFollowZ: 0.14,
  armTalkBoost: 0.18
};

export const AXIS_MULTIPLIERS = {
  headX: 0.75,
  headY: 0.85,
  headZ: 0.55
};

export const ANGLE_LIMITS = {
  headX: 0.55,
  headY: 0.85,
  headZ: 0.45,
  bodyY: 0.32,
  bodyZ: 0.18
};

export const CAMERA_PRESETS = {
  halfBody: {
    width: 480,
    height: 580,
    zoom: 1.35,
    position: { x: 0, y: 12, z: 36 }
  },
  fullBody: {
    width: 480,
    height: 580,
    zoom: 0.85,
    position: { x: 0, y: 0, z: 54 }
  }
};

export function getObsShareUrl(settings = {}) {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.set('obs', '1');
  if (settings.username) {
    url.searchParams.set('user', settings.username.trim());
  }
  if (settings.fullBodyView) {
    url.searchParams.set('full', '1');
  }
  if (settings.audioEnabled !== false) {
    url.searchParams.set('mic', '1');
  }
  return url.toString();
}