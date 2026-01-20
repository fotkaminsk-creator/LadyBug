
export enum CallStatus {
  IDLE = 'IDLE',
  DIALING = 'DIALING',
  ACTIVE = 'ACTIVE',
  ENDED = 'ENDED'
}

export interface TranscriptionEntry {
  role: 'user' | 'ladybug';
  text: string;
}

export interface LadybugLocation {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  contextPrompt: string;
}
