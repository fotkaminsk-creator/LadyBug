
import React from 'react';
import { GeneratedVideo } from '../types';

interface VideoShortsProps {
  videos: GeneratedVideo[];
}

export const VideoShorts: React.FC<VideoShortsProps> = ({ videos }) => {
  if (videos.length === 0) return null;

  return (
    <div className="flex flex-row md:flex-col gap-3 md:gap-4 overflow-x-auto md:overflow-y-auto no-scrollbar py-4 px-4 md:py-6 pointer-events-auto max-w-full">
      {videos.map((item, index) => (
        <div 
          key={item.id} 
          className={`relative flex-shrink-0 w-20 h-32 md:w-28 md:h-48 rounded-xl md:rounded-2xl overflow-hidden border-2 border-white/20 shadow-xl transition-all duration-500 animate-in fade-in zoom-in ${
            index === 0 ? 'scale-105 z-10 border-white/60' : 'opacity-70 scale-95'
          }`}
        >
          <img 
            src={item.url} 
            alt="Hero Moment"
            className="w-full h-full object-cover"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none" />
          
          <div className="absolute top-1 left-1 md:top-2 md:left-2 bg-red-500 text-white text-[6px] md:text-[7px] font-black px-1 md:px-1.5 py-0.5 rounded-full uppercase tracking-tighter shadow-lg">
            Live
          </div>
          
          <div className="absolute bottom-1 left-1 right-1">
             <p className="text-[6px] md:text-[8px] text-white font-bold uppercase leading-tight line-clamp-2 drop-shadow-md">
               {item.prompt}
             </p>
          </div>
        </div>
      ))}
    </div>
  );
};
