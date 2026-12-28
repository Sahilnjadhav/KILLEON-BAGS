import { useState } from 'react';
import { Package } from 'lucide-react';
import { resolveImageUrl } from '../../utils/helpers';

export default function ProductThumbnail({ src, alt = '', size = 38 }) {
  const resolved = resolveImageUrl(src);
  const [failedSrc, setFailedSrc] = useState('');
  const showImage = Boolean(resolved) && failedSrc !== resolved;

  if (!showImage) {
    return (
      <div
        aria-label={alt || 'Product image placeholder'}
        style={{
          width: size,
          height: size,
          borderRadius: 'var(--radius-sm)',
          backgroundColor: 'var(--color-cream-bg)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-muted)',
          flexShrink: 0,
        }}
      >
        <Package size={Math.max(14, Math.round(size * 0.44))} />
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailedSrc(resolved)}
      style={{
        width: size,
        height: size,
        borderRadius: 'var(--radius-sm)',
        objectFit: 'cover',
        border: '1px solid var(--color-border)',
        flexShrink: 0,
        backgroundColor: 'var(--color-cream-bg)',
      }}
    />
  );
}
