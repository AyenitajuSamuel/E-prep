import React, { useEffect, useState } from 'react';
import { getDriveFileId } from '../../helper/extractId';

type QuestionImageProps = {
  src?: string;
  alt?: string;
  loading?: 'eager' | 'lazy';
  compact?: boolean;
};

function getDriveThumbnail(src: string) {
  try {
    const url = new URL(src, window.location.href);
    if (url.hostname !== 'drive.google.com') return null;
    const fileId = getDriveFileId(url.toString());
    return fileId ? `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200` : null;
  } catch {
    return null;
  }
}

const QuestionImage: React.FC<QuestionImageProps> = ({ src, alt = 'Illustration for this question', loading = 'lazy', compact = false }) => {
  const [displaySrc, setDisplaySrc] = useState(src);
  const [failed, setFailed] = useState(!src);
  const [isLoading, setIsLoading] = useState(Boolean(src));

  useEffect(() => {
    setDisplaySrc(src);
    setFailed(!src);
    setIsLoading(Boolean(src));
  }, [src]);

  if (!src) return null;

  const handleError = () => {
    if (displaySrc !== src) {
      setFailed(true);
      setIsLoading(false);
      return;
    }
    const fallback = getDriveThumbnail(src);
    if (fallback) {
      setDisplaySrc(fallback);
      return;
    }
    setFailed(true);
    setIsLoading(false);
  };

  return (
    <figure className={`relative mt-5 flex min-h-24 items-center justify-center overflow-hidden rounded-2xl border border-[#E2EAF5] bg-[#F4F7FC] p-2 sm:p-3 ${compact ? 'max-w-2xl' : ''}`}>
      {isLoading && <span className="absolute inset-2 animate-pulse rounded-xl bg-[#EFEEE9]" aria-hidden="true" />}
      {failed || !displaySrc ? (
        <figcaption className="relative px-4 py-7 text-center text-[15px] font-medium text-[#60718B]">This question’s image could not be loaded.</figcaption>
      ) : (
        <img
          src={displaySrc}
          alt={alt}
          className="relative mx-auto max-h-[420px] max-w-full rounded-xl object-contain"
          loading={loading}
          decoding="async"
          onLoad={() => setIsLoading(false)}
          onError={handleError}
        />
      )}
    </figure>
  );
};

export default QuestionImage;
