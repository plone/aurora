import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Joins class names and resolves Tailwind conflicts, as in @plone/plate. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
