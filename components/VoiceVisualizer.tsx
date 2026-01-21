
import React, { useEffect, useRef } from 'react';
import { Character } from '../types';

interface VoiceVisualizerProps {
  analyser: AnalyserNode | null;
  isActive: boolean;
  theme?: Character;
}

export const VoiceVisualizer: React.FC<VoiceVisualizerProps> = ({ analyser, isActive, theme = 'spiderman' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!analyser || !isActive || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let animationId: number;

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = (dataArray[i] / 255) * canvas.height;

        if (theme === 'spiderman') {
          ctx.fillStyle = i % 2 === 0 ? `rgb(30, 80, ${dataArray[i] + 150})` : `rgb(${dataArray[i] + 150}, 30, 30)`;
        } else {
          // Ladybug: Red and Black/Dark-Gray
          ctx.fillStyle = i % 2 === 0 ? `rgb(${dataArray[i] + 150}, 20, 20)` : `rgb(20, 20, 20)`;
        }
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
      }
    };

    draw();
    return () => cancelAnimationFrame(animationId);
  }, [analyser, isActive, theme]);

  if (!isActive) return null;

  return (
    <div className="w-full max-w-[200px] h-12 flex items-center justify-center bg-black/20 rounded-lg overflow-hidden backdrop-blur-sm border border-white/20">
      <canvas ref={canvasRef} width={200} height={48} className="w-full h-full" />
    </div>
  );
};
