
import React from 'react';
import Lottie from 'lottie-react';

interface LottieBackgroundProps {
  isActive: boolean;
}

export const LottieBackground: React.FC<LottieBackgroundProps> = ({ isActive }) => {
  // Анимация магических искр и частиц (красно-розовые тона)
  const lottieUrl = "https://lottie.host/57523f66-3d77-4475-847c-504746686311/p9EovmI7Xj.json";

  return (
    <div 
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden transition-opacity duration-1000 ${
        isActive ? 'opacity-50' : 'opacity-20'
      }`}
    >
      <Lottie 
        animationData={null}
        path={lottieUrl}
        loop={true}
        style={{ 
          width: '100vw', 
          height: '100vh', 
          objectFit: 'cover',
          transform: 'scale(1.2)' 
        }}
      />
    </div>
  );
};
