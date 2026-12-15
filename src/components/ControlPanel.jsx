export function ControlPanel({
  username,
  onUsernameChange,
  onSkinUpload,
  onLoadUsername,
  camStatus,
  onStartCamera,
  micStatus,
  onStartMic,
  onStopMic,
  onCalibrate,
  onResetCalibration,
  settings,
  onUpdateSetting,
  onEnterObs,
  onCopyObsUrl,
  statusMsg,
  videoRef
}) {
  return (
    <aside
      style={{
        padding: 16,
        background: '#1b1b24',
        borderRight: '1px solid #2b2b38',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        overflowY: 'auto'
      }}
    >
      <h2 style={{ margin: 0, fontSize: 18 }}>BETAAA</h2>

      <label style={{ fontSize: 13 }}>
        Subir skin (.png)
        <input
          type="file"
          accept="image/png"
          onChange={onSkinUpload}
          style={{ display: 'block', marginTop: 6 }}
        />
      </label>

      <form onSubmit={onLoadUsername} style={{ display: 'flex', gap: 6 }}>
        <input
          type="text"
          placeholder="Nombre en Minecraft"
          value={username}
          onChange={(e) => onUsernameChange(e.target.value)}
          style={{
            flex: 1,
            padding: '8px 10px',
            borderRadius: 6,
            border: '1px solid #343446',
            background: '#252532',
            color: '#fff'
          }}
        />
        <button
          type="submit"
          style={{
            padding: '8px 12px',
            borderRadius: 6,
            border: '1px solid #343446',
            background: '#2f2f40',
            color: '#fff',
            cursor: 'pointer'
          }}
        >
          Cargar
        </button>
      </form>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <button
          type="button"
          onClick={onStartCamera}
          disabled={camStatus !== 'idle'}
          style={{
            padding: '9px 10px',
            borderRadius: 6,
            border: '1px solid #3e3e54',
            background: camStatus === 'active' ? '#234232' : '#2f2f40',
            color: '#fff',
            cursor: camStatus === 'idle' ? 'pointer' : 'default',
            fontSize: 12
          }}
        >
          {camStatus === 'loading'
            ? 'Cargando...'
            : camStatus === 'active'
            ? 'Cámara ON'
            : 'Activar cámara'}
        </button>

        <button
          type="button"
          onClick={micStatus === 'active' ? onStopMic : onStartMic}
          style={{
            padding: '9px 10px',
            borderRadius: 6,
            border: '1px solid #3e3e54',
            background: micStatus === 'active' ? '#234232' : '#2f2f40',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          {micStatus === 'active' ? 'Micrófono ON' : 'Activar mic'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <button
          type="button"
          onClick={onCalibrate}
          style={{
            padding: '8px 10px',
            borderRadius: 6,
            border: '1px solid #343446',
            background: '#252532',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          Calibrar centro
        </button>
        <button
          type="button"
          onClick={onResetCalibration}
          style={{
            padding: '8px 10px',
            borderRadius: 6,
            border: '1px solid #343446',
            background: '#252532',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          Reset centro
        </button>
      </div>

      <button
        type="button"
        onClick={() => onUpdateSetting('fullBodyView', !settings.fullBodyView)}
        style={{
          padding: '8px 10px',
          borderRadius: 6,
          border: '1px solid #3a3a4e',
          background: settings.fullBodyView ? '#34344a' : '#252532',
          color: '#fff',
          cursor: 'pointer',
          fontSize: 12
        }}
      >
        {settings.fullBodyView ? 'Ver medio cuerpo (foco)' : 'Ver skin completa'}
      </button>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input
          type="checkbox"
          checked={settings.nametagEnabled}
          onChange={(e) => onUpdateSetting('nametagEnabled', e.target.checked)}
        />
        Mostrar etiqueta de nombre
      </label>

      <label style={{ fontSize: 13 }}>
        Suavizado: {Math.round(settings.smoothness * 100)}%
        <input
          type="range"
          min="0.04"
          max="0.35"
          step="0.01"
          value={settings.smoothness}
          onChange={(e) => onUpdateSetting('smoothness', parseFloat(e.target.value))}
          style={{ width: '100%', marginTop: 4 }}
        />
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input
          type="checkbox"
          checked={settings.mouthEnabled}
          onChange={(e) => onUpdateSetting('mouthEnabled', e.target.checked)}
        />
        Boca 3D reactiva
      </label>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input
          type="checkbox"
          checked={settings.audioEnabled}
          onChange={(e) => onUpdateSetting('audioEnabled', e.target.checked)}
        />
        Reaccionar al audio del mic
      </label>

      {settings.audioEnabled && (
        <label style={{ fontSize: 12 }}>
          Ganancia voz: {settings.audioGain.toFixed(1)}x
          <input
            type="range"
            min="0.5"
            max="4.0"
            step="0.1"
            value={settings.audioGain}
            onChange={(e) => onUpdateSetting('audioGain', parseFloat(e.target.value))}
            style={{ width: '100%', marginTop: 4 }}
          />
        </label>
      )}

      {settings.mouthEnabled && (
        <label style={{ fontSize: 12 }}>
          Altura boca: {settings.mouthOffsetY.toFixed(2)}
          <input
            type="range"
            min="-2.4"
            max="-0.6"
            step="0.05"
            value={settings.mouthOffsetY}
            onChange={(e) => onUpdateSetting('mouthOffsetY', parseFloat(e.target.value))}
            style={{ width: '100%', marginTop: 4 }}
          />
        </label>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <button
          type="button"
          onClick={onEnterObs}
          style={{
            padding: '9px 10px',
            borderRadius: 6,
            border: '1px solid #494966',
            background: '#383852',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          Modo OBS
        </button>
        <button
          type="button"
          onClick={onCopyObsUrl}
          style={{
            padding: '9px 10px',
            borderRadius: 6,
            border: '1px solid #3c4d66',
            background: '#263345',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12
          }}
        >
          Copiar URL OBS
        </button>
      </div>

      {statusMsg && (
        <p style={{ margin: 0, fontSize: 12, color: '#b7bdd4' }}>{statusMsg}</p>
      )}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          borderRadius: 8,
          background: '#000',
          transform: 'scaleX(-1)'
        }}
      />
    </aside>
  );
}