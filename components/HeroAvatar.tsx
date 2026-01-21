
import React from 'react';
import { Language, Character } from '../types';

interface HeroAvatarProps {
  isSpeaking: boolean;
  isListening: boolean;
  isDialing?: boolean;
  imageUrl?: string;
  lang?: Language;
  character?: Character;
}

export const HeroAvatar: React.FC<HeroAvatarProps> = ({ 
  isSpeaking, 
  isListening, 
  isDialing,
  imageUrl, 
  lang = 'en',
  character = 'spiderman'
}) => {
  const images = {
    spiderman: "https://images.unsplash.com/photo-1635805737707-575885ab0820?q=80&w=400&h=400&auto=format&fit=crop",
    ladybug: "https://images.unsplash.com/photo-1610476059902-861f681a26d7?q=80&w=400&h=400&auto=format&fit=crop"
  };

  const labels = {
    spiderman: {
      ru: { name: 'Человек-Паук', speaking: 'Говорит...', listening: 'Слушает...', dialing: 'Соединение...', status: 'В сети' },
      en: { name: 'Spider-Man', speaking: 'Speaking...', listening: 'Listening...', dialing: 'Connecting...', status: 'Online' }
    },
    ladybug: {
      ru: { name: 'Леди Баг', speaking: 'Говорит...', listening: 'Слушает...', dialing: 'Соединение...', status: 'В сети' },
      en: { name: 'Ladybug', speaking: 'Speaking...', listening: 'Listening...', dialing: 'Connecting...', status: 'Online' }
    }
  };

  const currentLabels = labels[character][lang];
  const pulseColor = character === 'spiderman' ? 'bg-blue-500' : 'bg-red-500';
  const borderColor = character === 'spiderman' ? 'border-blue-600' : 'border-red-600';

  return (
    <div className="relative flex flex-col items-center">
      {/* Pulse Effect */}
      <div className={`absolute -inset-12 rounded-full opacity-20 transition-all duration-1000 ${
        isSpeaking ? `${pulseColor} scale-110 animate-pulse` : 
        isListening ? `${pulseColor} scale-105 animate-ping` : 
        isDialing ? 'bg-white/20 scale-100 animate-pulse' : 'bg-transparent'
      }`} />
      
      <div className={`absolute -inset-4 rounded-full blur-2xl opacity-40 transition-all duration-500 ${isSpeaking ? `${pulseColor} scale-125` : isListening ? pulseColor : isDialing ? 'bg-white/10' : 'bg-transparent'}`} />
      
      <div className={`relative w-56 h-56 rounded-full border-[10px] overflow-hidden shadow-2xl transition-all duration-500 ${isSpeaking ? 'scale-110 border-white' : isDialing ? 'grayscale opacity-50 border-white/20' : borderColor}`}>
        <img 
          src={imageUrl || images[character]} 
          alt={character}
          className={`w-full h-full object-cover transition-transform duration-1000 ${isSpeaking ? 'scale-110' : 'scale-100'}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      </div>

      <div className="mt-6 text-center">
        <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter drop-shadow-lg">{currentLabels.name}</h2>
        <div className="flex items-center justify-center gap-2 mt-2 bg-black/40 backdrop-blur-md px-4 py-1 rounded-full border border-white/10">
          <div className={`w-2 h-2 rounded-full ${isSpeaking ? 'bg-white animate-pulse' : isListening ? 'bg-red-500 animate-bounce' : isDialing ? 'bg-yellow-400 animate-ping' : 'bg-green-400'}`} />
          <span className="text-white text-[10px] font-black uppercase tracking-widest">
            {isSpeaking ? currentLabels.speaking : isListening ? currentLabels.listening : isDialing ? currentLabels.dialing : currentLabels.status}
          </span>
        </div>
      </div>
    </div>
  );
};
