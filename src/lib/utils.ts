import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatValueMillions = (value: number) => {
  if (value < 1000000) {
    return '< 0.1 млн';
  } else {
    return `${(value / 1000000).toFixed(1)} млн.`;
  }
};
