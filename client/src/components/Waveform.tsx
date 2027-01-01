import { useEffect, useRef } from 'react';

interface WaveformProps {
  active: boolean;
  receiving?: boolean;
}

export function Waveform({ active, receiving = false }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let frame = 0;
    let stream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let data: Uint8Array<ArrayBuffer> | null = null;
    let cancelled = false;

    const draw = (time: number) => {
      const width = canvas.width;
      const height = canvas.height;
      context.clearRect(0, 0, width, height);
      context.strokeStyle = 'rgba(151, 190, 124, 0.12)';
      context.lineWidth = 1;
      for (let x = 0; x < width; x += 32) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, height);
        context.stroke();
      }
      context.beginPath();
      context.moveTo(0, height / 2);
      context.lineTo(width, height / 2);
      context.stroke();

      context.strokeStyle = receiving ? '#d5a84d' : '#9bc984';
      context.lineWidth = 1.6;
      context.shadowColor = context.strokeStyle;
      context.shadowBlur = 6;
      context.beginPath();

      for (let x = 0; x < width; x += 2) {
        let amplitude = 0;
        if (analyser && data) {
          analyser.getByteTimeDomainData(data);
          const index = Math.floor((x / width) * (data.length - 1));
          amplitude = ((data[index] ?? 128) - 128) / 128;
        } else if (active) {
          amplitude =
            Math.sin(x * 0.11 + time * 0.012) * 0.22 +
            Math.sin(x * 0.037 - time * 0.007) * 0.16 +
            (Math.random() - 0.5) * 0.12;
        }
        const y = height / 2 + amplitude * height * 0.42;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
      context.shadowBlur = 0;
      frame = requestAnimationFrame(draw);
    };

    const start = async () => {
      if (active && !receiving && navigator.mediaDevices?.getUserMedia) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          audioContext = new AudioContext();
          const source = audioContext.createMediaStreamSource(stream);
          analyser = audioContext.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          data = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        } catch {
          analyser = null;
        }
      }
      if (!cancelled) frame = requestAnimationFrame(draw);
    };

    void start();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      void audioContext?.close();
    };
  }, [active, receiving]);

  return <canvas ref={canvasRef} width={720} height={92} className="waveform-canvas" aria-label="Radio audio waveform" />;
}
