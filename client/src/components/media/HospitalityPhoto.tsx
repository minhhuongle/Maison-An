import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { HospitalityImage } from '../../data/hospitalityMedia';

export function HospitalityPhoto({ image, className = '', eager = false }: {
  image?: HospitalityImage;
  className?: string;
  eager?: boolean;
}) {
  const [failure, setFailure] = useState<{ path: string; stage: 'remote' | 'missing' }>();
  const stage = failure?.path === image?.localPath ? failure?.stage : undefined;

  if (!image || stage === 'missing') {
    return <div role="img" aria-label="Ảnh minh họa chưa có" className={`grid place-items-center bg-[#eee2cb] text-[#8b6528] ${className}`}><ImageOff size={20} /></div>;
  }

  return <img key={image.localPath + (stage ?? '')}
    src={stage === 'remote' ? image.url : import.meta.env.BASE_URL + image.localPath}
    alt={image.alt} loading={eager ? 'eager' : 'lazy'} decoding="async"
    className={`block bg-[#eee2cb] object-cover ${className}`} style={{ objectPosition: image.position }}
    onError={() => setFailure({ path: image.localPath, stage: stage === 'remote' ? 'missing' : 'remote' })} />;
}

