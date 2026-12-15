// src/components/AvatarStage.jsx
export function AvatarStage({ canvasRef, obsMode, onExitObs }) {
  return (
    <main
      style={{
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        width: '100%',
        height: '100%',
        background: obsMode
          ? 'transparent'
          : 'repeating-conic-gradient(#22222c 0% 25%, #17171e 0% 50%) 50% / 24px 24px'
      }}
    >
      {obsMode && (
        <button
          type="button"
          onClick={onExitObs}
          style={{
            position: 'fixed',
            top: 12,
            right: 12,
            padding: '6px 10px',
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.22)',
            background: 'rgba(20,20,28,0.72)',
            color: '#fff',
            fontSize: 12,
            cursor: 'pointer',
            opacity: 0.4,
            zIndex: 20
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = '1';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = '0.4';
          }}
        >
          Salir OBS (Esc)
        </button>
      )}
      <canvas ref={canvasRef} />
    </main>
  );
}