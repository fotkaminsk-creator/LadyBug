
import React from 'react';
import { TranscriptionEntry } from '../types';

interface TranscriptionDisplayProps {
  entries: TranscriptionEntry[];
}

export const TranscriptionDisplay: React.FC<TranscriptionDisplayProps> = ({ entries }) => {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  // If no transcriptions, return a placeholder to maintain space but not too much
  if (entries.length === 0) return <div className="h-8" />;

  return (
    <div 
      ref={scrollRef}
      className="max-h-24 overflow-y-auto px-4 py-1 space-y-1.5 w-full max-w-sm mx-auto scroll-smooth"
    >
      {entries.map((entry, idx) => (
        <div 
          key={idx} 
          className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-1`}
        >
          <div className={`px-3 py-1.5 rounded-xl text-xs font-medium max-w-[85%] ${
            entry.role === 'user' 
              ? 'bg-white/20 text-white rounded-br-none border border-white/10' 
              : 'bg-red-600 text-white rounded-bl-none shadow-md'
          }`}>
            {entry.text}
          </div>
        </div>
      ))}
    </div>
  );
};
