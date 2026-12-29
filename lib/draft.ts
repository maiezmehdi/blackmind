import { uid } from './b';

// What the author typed on the home page, handed over to the creation page.
export interface Draft { id: string; text: string; auto?: boolean; source?: { name: string; text: string } }
let current: Draft | null = null;

export const startDraft = (d: Omit<Draft, 'id'>): string => {
  current = { ...d, id: uid() };
  return `/create?new=${current.id}`;
};
export const readDraft = (id: string | null): Draft | null => (id && current?.id === id ? current : null);

// Text put back in the home composer after a build is stopped.
let kept = '';
export const keepText = (text: string): void => { kept = text; };
export const takeKept = (): string => kept;
