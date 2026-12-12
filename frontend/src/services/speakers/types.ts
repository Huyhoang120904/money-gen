export interface MediaSpeaker {
  id: string;
  media_id: string;
  label: string;
  display_name: string | null;
  voice_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SpeakerCreateInput {
  label: string;
  display_name?: string | null;
  voice_id?: string | null;
}

export interface SpeakerChanges {
  label?: string;
  display_name?: string | null;
  voice_id?: string | null;
}
