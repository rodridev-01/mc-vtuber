import { useCallback, useEffect, useRef, useState } from 'react';
import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';
import { ANGLE_LIMITS, AXIS_MULTIPLIERS } from '../constants/vtuberConfig';
import { clamp, clamp01, lerp, matrixToEuler } from '../utils/faceMath';
import { ensureMouthMesh, updateMouthMesh, updateUpperBody } from '../utils/avatarRig';

export function useFaceTracker({
  viewerRef,
  videoRef,
  settingsRef,
  audioLevelRef,
  micActive,
  obsMode = false,
  onStatus
}) {
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);
  const runningRef = useRef(false);
  const lastVideoTimeRef = useRef(-1);
  const lastTimestampRef = useRef(0);
  const startTimeRef = useRef(performance.now());

  const currentRotRef = useRef({ x: 0, y: 0, z: 0 });
  const targetRotRef = useRef({ x: 0, y: 0, z: 0 });
  const neutralRotRef = useRef({ x: 0, y: 0, z: 0 });
  const currentJawRef = useRef(0);
  const targetJawRef = useRef(0);
  const mouthMeshRef = useRef(null);

  const [camStatus, setCamStatus] = useState('idle');

  const syncMouthMesh = useCallback(() => {
    const head = viewerRef.current?.playerObject?.skin?.head;
    if (head) {
      mouthMeshRef.current = ensureMouthMesh(
        head,
        settingsRef.current.mouthOffsetY,
        settingsRef.current.mouthOffsetZ
      );
    }
  }, [viewerRef, settingsRef]);

  const initMediaPipe = async () => {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm'
    );
    landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task',
        delegate: 'GPU'
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFacialTransformationMatrixes: true,
      outputFaceBlendshapes: true
    });
  };

  const startLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    startTimeRef.current = performance.now();
    lastTimestampRef.current = 0;

    const tick = (now) => {
      if (!runningRef.current && !micActive && !obsMode) {
        rafRef.current = null;
        return;
      }

      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      const viewer = viewerRef.current;
      const cfg = settingsRef.current;

      let faceJaw = 0;

      if (
        runningRef.current &&
        video &&
        landmarker &&
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTimeRef.current
      ) {
        lastVideoTimeRef.current = video.currentTime;
        const safeNow = Math.max(now, lastTimestampRef.current + 1);
        lastTimestampRef.current = safeNow;

        const results = landmarker.detectForVideo(video, safeNow);

        const matrix = results?.facialTransformationMatrixes?.[0]?.data;
        if (matrix) {
          const euler = matrixToEuler(matrix);
          targetRotRef.current = {
            x: clamp(-euler.x * AXIS_MULTIPLIERS.headX, -ANGLE_LIMITS.headX, ANGLE_LIMITS.headX),
            y: clamp(-euler.y * AXIS_MULTIPLIERS.headY, -ANGLE_LIMITS.headY, ANGLE_LIMITS.headY),
            z: clamp(-euler.z * AXIS_MULTIPLIERS.headZ, -ANGLE_LIMITS.headZ, ANGLE_LIMITS.headZ)
          };
        }

        const categories = results?.faceBlendshapes?.[0]?.categories;
        if (categories) {
          const jawShape = categories.find((c) => c.categoryName === 'jawOpen');
          targetJawRef.current = jawShape ? jawShape.score : 0;
        }
      }

      if (runningRef.current) {
        faceJaw = targetJawRef.current;
      }

      let voiceJaw = 0;
      if (cfg.audioEnabled && micActive && audioLevelRef?.current != null) {
        const rawLevel = audioLevelRef.current;
        if (rawLevel > cfg.audioThreshold) {
          voiceJaw = clamp01((rawLevel - cfg.audioThreshold) * cfg.audioGain);
        }
      }

      const combinedTargetJaw = Math.max(faceJaw, voiceJaw);

      const t = clamp(cfg.smoothness, 0.03, 0.35);
      const elapsedSec = (now - startTimeRef.current) / 1000;

      let talkHeadX = 0;
      let talkHeadY = 0;
      let talkHeadZ = 0;

      if (!runningRef.current && voiceJaw > 0.02) {
        const intensity = clamp01(voiceJaw);
        talkHeadX = Math.sin(elapsedSec * 6.5) * 0.075 * intensity;
        talkHeadY = Math.sin(elapsedSec * 3.1) * 0.11 * intensity;
        talkHeadZ = Math.cos(elapsedSec * 4.4) * 0.055 * intensity;
      }

      const desiredX = clamp(
        targetRotRef.current.x - neutralRotRef.current.x + talkHeadX,
        -ANGLE_LIMITS.headX,
        ANGLE_LIMITS.headX
      );
      const desiredY = clamp(
        targetRotRef.current.y - neutralRotRef.current.y + talkHeadY,
        -ANGLE_LIMITS.headY,
        ANGLE_LIMITS.headY
      );
      const desiredZ = clamp(
        targetRotRef.current.z - neutralRotRef.current.z + talkHeadZ,
        -ANGLE_LIMITS.headZ,
        ANGLE_LIMITS.headZ
      );

      currentRotRef.current.x = lerp(currentRotRef.current.x, desiredX, t);
      currentRotRef.current.y = lerp(currentRotRef.current.y, desiredY, t);
      currentRotRef.current.z = lerp(currentRotRef.current.z, desiredZ, t);

      currentJawRef.current = lerp(
        currentJawRef.current,
        combinedTargetJaw,
        clamp(t * 1.6, 0.1, 0.55)
      );

      const skin = viewer?.playerObject?.skin;
      if (skin?.head) {
        skin.head.rotation.x = currentRotRef.current.x;
        skin.head.rotation.y = currentRotRef.current.y;
        skin.head.rotation.z = currentRotRef.current.z;
      }

      updateUpperBody(skin, currentRotRef.current, currentJawRef.current, elapsedSec, t, cfg);

      if (!mouthMeshRef.current && skin?.head) {
        mouthMeshRef.current = ensureMouthMesh(skin.head, cfg.mouthOffsetY, cfg.mouthOffsetZ);
      }

      updateMouthMesh(mouthMeshRef.current, currentJawRef.current, {
        enabled: cfg.mouthEnabled,
        threshold: cfg.mouthThreshold,
        sensitivity: cfg.mouthSensitivity,
        offsetY: cfg.mouthOffsetY,
        offsetZ: cfg.mouthOffsetZ
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [audioLevelRef, micActive, obsMode, settingsRef, videoRef, viewerRef]);

  useEffect(() => {
    if ((micActive || obsMode) && !rafRef.current) {
      startLoop();
    }
  }, [micActive, obsMode, startLoop]);

  const startCamera = async () => {
    if (runningRef.current) return;
    onStatus('');
    try {
      if (!landmarkerRef.current) {
        setCamStatus('loading');
        await initMediaPipe();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false
      });

      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      runningRef.current = true;
      setCamStatus('active');
      startLoop();
    } catch {
      setCamStatus('idle');
      onStatus('No se pudo activar la cámara o cargar MediaPipe.');
    }
  };

  const calibrateCenter = () => {
    neutralRotRef.current = { ...targetRotRef.current };
    onStatus('Centro calibrado.');
  };

  const resetCalibration = () => {
    neutralRotRef.current = { x: 0, y: 0, z: 0 };
    onStatus('Calibración reiniciada a cero.');
  };

  useEffect(() => {
    return () => {
      runningRef.current = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop());
      }
    };
  }, [videoRef]);

  return {
    camStatus,
    startCamera,
    calibrateCenter,
    resetCalibration,
    syncMouthMesh
  };
}