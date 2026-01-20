
import React from 'react';

interface LadybugAvatarProps {
  isSpeaking: boolean;
  isListening: boolean;
  imageUrl?: string;
}

export const LadybugAvatar: React.FC<LadybugAvatarProps> = ({ isSpeaking, isListening, imageUrl }) => {
  const defaultImage = "https://images.unsplash.com/photo-1534447677768-be436bb09401?q=80&w=400&h=400&auto=format&fit=crop";
  
  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Background Pulse - Slightly smaller */}
      {(isSpeaking || isListening) && (
        <div className={`absolute w-56 h-56 rounded-full opacity-30 pulse-animation transition-colors duration-500 ${isSpeaking ? 'bg-white' : 'bg-red-400'}`} />
      )}
      
      {/* Main Avatar Container - Reduced size from 64 to 48 */}
      <div className={`relative w-48 h-48 rounded-full border-[8px] shadow-2xl overflow-hidden bg-white transition-all duration-500 ${isSpeaking ? 'scale-105 border-white' : 'scale-100 border-red-600'}`}>
        <img 
          src={imageUrl || defaultImage} 
          alt="Ladybug"
          className={`w-full h-full object-cover transition-transform duration-700 ${isSpeaking ? 'scale-110 rotate-1' : 'scale-100'}`}
        />
        {/* Thematic Overlays */}
        <div className="absolute inset-0 pointer-events-none bg-red-600/10 mix-blend-overlay" />
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/60 via-transparent to-transparent" />
      </div>

      <div className="mt-4 text-center drop-shadow-md">
        <h2 className="text-2xl font-black text-white tracking-widest uppercase italic">Леди Баг</h2>
        <div className="flex items-center justify-center gap-2 mt-1">
          <div className={`w-2.5 h-2.5 rounded-full ${isSpeaking ? 'bg-green-400 animate-pulse' : isListening ? 'bg-blue-400 animate-bounce' : 'bg-white'}`} />
          <p className="text-white font-bold text-sm">
            {isSpeaking ? 'Говорит...' : isListening ? 'Слушает тебя...' : 'На связи'}
          </p>
        </div>
      </div>
    </div>
  );
};
