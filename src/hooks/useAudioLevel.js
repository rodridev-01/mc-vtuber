import { useCallback, useEffect, useRef, useState } from 'react';
import { clamp01 } from '../utils/faceMath';

export function useAudioLevel({ onStatus }) {
  const levelRef = useRef(0);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const dataArrayRef = useRef(null);

  const [micStatus, setMicStatus] = useState('idle');

  const stopAudio = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    dataArrayRef.current = null;
    levelRef.current = 0;
    setMicStatus('idle');
  }, []);

  const startAudio = useCallback(async () => {
    if (micStatus === 'active') return true;
    onStatus?.('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('error');
      onStatus?.('Este entorno no permite acceso al micrófono.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });

      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;

      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      dataArrayRef.current = dataArray;
      setMicStatus('active');

      const sample = () => {
        if (!analyserRef.current || !dataArrayRef.current) return;

        if (audioCtxRef.current?.state === 'suspended') {
          audioCtxRef.current.resume().catch(() => {});
        }

        analyserRef.current.getByteTimeDomainData(dataArrayRef.current);

        let sumSquares = 0;
        for (let i = 0; i < dataArrayRef.current.length; i += 1) {
          const centered = (dataArrayRef.current[i] - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / dataArrayRef.current.length);
        levelRef.current = clamp01(rms * 6.5);

        rafRef.current = requestAnimationFrame(sample);
      };

      rafRef.current = requestAnimationFrame(sample);
      return true;
    } catch {
      stopAudio();
      setMicStatus('error');
      onStatus?.('No se pudo acceder al micrófono.');
      return false;
    }
  }, [micStatus, onStatus, stopAudio]);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  return {
    micStatus,
    audioLevelRef: levelRef,
    startAudio,
    stopAudio
  };
}