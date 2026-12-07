import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Compose conditional class names and dedupe conflicting Tailwind utilities. */
export const cn = (...inputs) => twMerge(clsx(inputs));
