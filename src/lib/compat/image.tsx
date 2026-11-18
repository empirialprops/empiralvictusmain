import type { ImgHTMLAttributes } from 'react';
import { availableImageUrl } from '@/lib/compat/available-image-url';

type Props = ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; priority?: boolean; unoptimized?: boolean; quality?: number };

export default function Image({ fill, priority, unoptimized, quality, className, ...props }: Props) {
  const src = availableImageUrl(props.src);

  return (
    <img
      {...props}
      src={src}
      className={`${fill ? 'absolute inset-0 h-full w-full ' : ''}${className || ''}`}
      loading={priority ? 'eager' : props.loading || 'lazy'}
    />
  );
}
