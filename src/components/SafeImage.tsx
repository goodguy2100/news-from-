import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
}

export function SafeImage({ src, alt, title, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 text-white px-6 py-10 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-7 h-7 text-accent-orange" strokeWidth={1.75} />
        {title && (
          <p className="text-center text-sm font-medium text-white/90 max-w-xs line-clamp-2">
            {title}
          </p>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
