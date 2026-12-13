import { useState } from 'react';
import { AssetPlaceholder } from './AssetPlaceholder';

type AssetKey = 'hero' | 'boss' | 'pet' | 'camp' | 'skin' | 'cloak';

interface GameImageProps {
  url?: string | null;
  type: AssetKey;
  size?: number;
  className?: string;
  alt?: string;
}

export function GameImage({ url, type, size = 64, className = '', alt = 'game-asset' }: GameImageProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Если ссылки нет или произошла ошибка — показываем нашу SVG-заглушку
  if (!url || hasError) {
    return <AssetPlaceholder type={type} size={size} />;
  }

  return (
    <div 
      className={`relative flex items-center justify-center overflow-hidden rounded-xl bg-slate-800 ${className}`}
      style={{ width: size, height: size }}
    >
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-800 animate-pulse">
          <div className="h-1/2 w-1/2 rounded-full border-2 border-slate-600 border-t-amber-500 animate-spin" />
        </div>
      )}
      <img
        src={url}
        alt={alt}
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setHasError(true);
          setIsLoading(false);
        }}
        className={`h-full w-full object-cover transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
      />
    </div>
  );
}