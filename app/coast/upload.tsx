'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';

const clearPixel =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function CoastUploadPreview({
  file,
  saved,
  label,
}: {
  file: File | null;
  saved?: string | null;
  label: string;
}) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = image.current;
    if (!element || !file) return;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (!file && !saved) return null;
  return (
    <Image
      ref={image}
      src={file ? clearPixel : (saved ?? clearPixel)}
      width={760}
      height={440}
      unoptimized
      className="coast-upload-preview coast-only"
      alt={label}
    />
  );
}
