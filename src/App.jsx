import { useCallback, useEffect, useRef, useState } from 'react';
import { SkinViewer } from 'skinview3d';
import { CAMERA_PRESETS, getObsShareUrl } from './constants/vtuberConfig';
import { loadSettings, saveSettings } from './utils/storage';
import {
  applyCameraPreset,
  enhanceSceneLighting,
  ensureMouthMesh,
  syncNameTag
} from './utils/avatarRig';
import { useAudioLevel } from './hooks/useAudioLevel';
import { useFaceTracker } from './hooks/useFaceTracker';
import { ControlPanel } from './components/ControlPanel';
import { AvatarStage } from './components/AvatarStage';

function getUrlObsOptions() {
  if (typeof window === 'undefined') {
    return { obs: false, user: '', full: false, mic: false };
  }
  const params = new URLSearchParams(window.location.search);
  const obsParam = params.get('obs');
  const fullParam = params.get('full');
  const micParam = params.get('mic');

  return {
    obs: obsParam === '1' || obsParam === 'true',
    user: (params.get('user') || '').trim(),
    full: fullParam === '1' || fullParam === 'true',
    mic: micParam === '1' || micParam === 'true'
  };
}

export default function App() {
  const urlOptsRef = useRef(null);
  if (!urlOptsRef.current) {
    urlOptsRef.current = getUrlObsOptions();
  }

  const initialSettingsRef = useRef(null);
  if (!initialSettingsRef.current) {
    const base = loadSettings();
    initialSettingsRef.current = {
      ...base,
      ...(urlOptsRef.current.user ? { username: urlOptsRef.current.user } : {}),
      ...(urlOptsRef.current.full ? { fullBodyView: true } : {})
    };
  }

  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const viewerRef = useRef(null);
  const uploadedSkinUrlRef = useRef(null);
  const autoMicAttemptedRef = useRef(false);

  const [settings, setSettings] = useState(initialSettingsRef.current);
  const [usernameInput, setUsernameInput] = useState(
    initialSettingsRef.current.username ?? ''
  );
  const [obsMode, setObsMode] = useState(() => urlOptsRef.current.obs);
  const [statusMsg, setStatusMsg] = useState('');

  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
    saveSettings(settings);
  }, [settings]);

  const { micStatus, audioLevelRef, startAudio, stopAudio } = useAudioLevel({
    onStatus: setStatusMsg
  });

  const micStatusRef = useRef(micStatus);
  useEffect(() => {
    micStatusRef.current = micStatus;
  }, [micStatus]);

  const {
    camStatus,
    startCamera,
    calibrateCenter,
    resetCalibration,
    syncMouthMesh
  } = useFaceTracker({
    viewerRef,
    videoRef,
    settingsRef,
    audioLevelRef,
    micActive: micStatus === 'active',
    obsMode,
    onStatus: setStatusMsg
  });

  useEffect(() => {
    if (!urlOptsRef.current.mic || autoMicAttemptedRef.current) return;
    autoMicAttemptedRef.current = true;
    startAudio().catch(() => {});
  }, [startAudio]);

  useEffect(() => {
    if (!urlOptsRef.current.mic || micStatus === 'active') return;

    const handleFirstGesture = () => {
      if (micStatusRef.current !== 'active') {
        startAudio().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [micStatus, startAudio]);

  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    const targetBg = obsMode ? 'transparent' : '#121217';

    document.documentElement.style.background = targetBg;
    document.body.style.background = targetBg;

    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, [obsMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    const viewer = new SkinViewer({
      canvas,
      width: CAMERA_PRESETS.halfBody.width,
      height: CAMERA_PRESETS.halfBody.height,
      alpha: true
    });

    enhanceSceneLighting(viewer);
    applyCameraPreset(viewer, settingsRef.current.fullBodyView);

    const head = viewer.playerObject?.skin?.head;
    if (head) {
      ensureMouthMesh(
        head,
        settingsRef.current.mouthOffsetY,
        settingsRef.current.mouthOffsetZ
      );
    }

    const initialUser = (settingsRef.current.username || '').trim();
    syncNameTag(
      viewer,
      initialUser,
      settingsRef.current.nametagEnabled,
      settingsRef.current.fullBodyView
    );

    if (!cancelled) {
      viewerRef.current = viewer;
      syncMouthMesh();
    }

    if (initialUser) {
      viewer
        .loadSkin(`https://mineskin.eu/skin/${encodeURIComponent(initialUser)}`)
        .then(() => {
          if (cancelled) return;
          syncMouthMesh();
          syncNameTag(
            viewer,
            initialUser,
            settingsRef.current.nametagEnabled,
            settingsRef.current.fullBodyView
          );
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      viewerRef.current = null;
      if (uploadedSkinUrlRef.current) {
        URL.revokeObjectURL(uploadedSkinUrlRef.current);
        uploadedSkinUrlRef.current = null;
      }
      try {
        viewer.dispose();
      } catch {}
    };
  }, [syncMouthMesh]);

  useEffect(() => {
    applyCameraPreset(viewerRef.current, settings.fullBodyView);
  }, [settings.fullBodyView]);

  useEffect(() => {
    const activeName = (settings.username || usernameInput || '').trim();
    syncNameTag(
      viewerRef.current,
      activeName,
      settings.nametagEnabled,
      settings.fullBodyView
    );
  }, [settings.username, settings.nametagEnabled, settings.fullBodyView, usernameInput]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    applyCameraPreset(viewer, settingsRef.current.fullBodyView);
    const activeName = (settingsRef.current.username || usernameInput || '').trim();
    syncNameTag(
      viewer,
      activeName,
      settingsRef.current.nametagEnabled,
      settingsRef.current.fullBodyView
    );
  }, [obsMode, usernameInput]);

  useEffect(() => {
    if (!obsMode) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setObsMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [obsMode]);

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleUsernameChange = useCallback((nextName) => {
    setUsernameInput(nextName);
  }, []);

  const handleSkinUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      const viewer = viewerRef.current;
      if (!file || !viewer) return;

      if (uploadedSkinUrlRef.current) {
        URL.revokeObjectURL(uploadedSkinUrlRef.current);
      }

      const objectUrl = URL.createObjectURL(file);
      uploadedSkinUrlRef.current = objectUrl;
      setStatusMsg('Cargando skin local...');

      try {
        await viewer.loadSkin(objectUrl);
        syncMouthMesh();
        syncNameTag(
          viewer,
          settingsRef.current.username || usernameInput,
          settingsRef.current.nametagEnabled,
          settingsRef.current.fullBodyView
        );
        setStatusMsg(`Skin cargada: ${file.name}`);
      } catch {
        setStatusMsg('No se pudo cargar el archivo de skin.');
      } finally {
        e.target.value = '';
      }
    },
    [syncMouthMesh, usernameInput]
  );

  const handleLoadUsername = useCallback(
    async (e) => {
      e.preventDefault();
      const clean = usernameInput.trim();
      const viewer = viewerRef.current;
      if (!clean || !viewer) return;

      updateSetting('username', clean);
      setStatusMsg('Cargando skin...');

      try {
        await viewer.loadSkin(
          `https://mineskin.eu/skin/${encodeURIComponent(clean)}`
        );
        syncMouthMesh();
        syncNameTag(
          viewer,
          clean,
          settingsRef.current.nametagEnabled,
          settingsRef.current.fullBodyView
        );
        setStatusMsg(`Skin cargada: ${clean}`);
      } catch {
        setStatusMsg('No se pudo cargar la skin de ese usuario.');
      }
    },
    [syncMouthMesh, updateSetting, usernameInput]
  );

  const handleCopyObsUrl = useCallback(async () => {
    const shareUrl = getObsShareUrl(settingsRef.current);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setStatusMsg(`URL OBS copiada: ${shareUrl}`);
    } catch {
      setStatusMsg(`Usa esta URL en OBS: ${shareUrl}`);
    }
  }, []);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: obsMode ? '1fr' : '330px 1fr',
        height: '100vh',
        background: obsMode ? 'transparent' : '#121217',
        color: '#f3f4f8',
        fontFamily: 'system-ui, sans-serif'
      }}
    >
      {!obsMode && (
        <ControlPanel
          username={usernameInput}
          onUsernameChange={handleUsernameChange}
          onSkinUpload={handleSkinUpload}
          onLoadUsername={handleLoadUsername}
          camStatus={camStatus}
          onStartCamera={startCamera}
          micStatus={micStatus}
          onStartMic={startAudio}
          onStopMic={stopAudio}
          onCalibrate={calibrateCenter}
          onResetCalibration={resetCalibration}
          settings={settings}
          onUpdateSetting={updateSetting}
          onEnterObs={() => setObsMode(true)}
          onCopyObsUrl={handleCopyObsUrl}
          statusMsg={statusMsg}
          videoRef={videoRef}
        />
      )}

      <AvatarStage
        canvasRef={canvasRef}
        obsMode={obsMode}
        onExitObs={() => setObsMode(false)}
      />
    </div>
  );
}