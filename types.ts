
export enum CallStatus {
  IDLE = 'IDLE',
  DIALING = 'DIALING',
  ACTIVE = 'ACTIVE',
  ENDED = 'ENDED'
}

export type Language = 'ru' | 'en';
export type Character = 'spiderman' | 'ladybug';

export interface TranscriptionEntry {
  role: 'user' | 'hero';
  text: string;
}

export interface HeroLocation {
  id: string;
  name: { ru: string; en: string };
  description: { ru: string; en: string };
  imageUrl: string;
  contextPrompt: string;
}

/**
 * Interface for generated videos as used in VideoShorts component.
 * Fixes: Module '"../types"' has no exported member 'GeneratedVideo'.
 */
export interface GeneratedVideo {
  id: string;
  url: string;
  prompt: string;
}
