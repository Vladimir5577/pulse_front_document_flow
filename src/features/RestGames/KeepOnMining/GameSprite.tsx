'use client';

import Image from 'next/image';
import { getSpriteUrl } from './spriteLoader';

interface GameSpriteProps {
  spriteKey: string;
  size: number;
  alt?: string;
  className?: string;
}

export function GameSprite({ spriteKey, size, alt = '', className }: GameSpriteProps) {
  return (
    <Image
      src={getSpriteUrl(spriteKey)}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      draggable={false}
      className={className}
      style={{ objectFit: 'contain' }}
    />
  );
}
