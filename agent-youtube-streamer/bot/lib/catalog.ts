/** Shared catalog types and session-scoped kv helpers for streamer tools. */

export type VideoSourceKind = "local" | "upload" | "youtube_url";

export type VideoRef = {
  id: string;
  title: string;
  source: string;
  sourceKind: VideoSourceKind;
  durationSeconds?: number;
  format?: string;
  createdAt: string;
};

export type Playlist = {
  id: string;
  name: string;
  videoIds: string[];
  loop: boolean;
  updatedAt: string;
};

export type LivePrivacy = "public" | "unlisted" | "private";

export type LiveDraft = {
  id: string;
  title: string;
  description: string;
  privacy: LivePrivacy;
  scheduledStartTime?: string;
  tags: string[];
  categoryId?: string;
  playlistId?: string;
  policyReminder: string;
  createdAt: string;
};

export type StreamerState = {
  videos: VideoRef[];
  playlists: Playlist[];
  liveDrafts: LiveDraft[];
};

type Kv = {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
};

const EMPTY: StreamerState = {
  videos: [],
  playlists: [],
  liveDrafts: [],
};

export function stateKey(sessionId: string): string {
  return `streamer:${sessionId}:state`;
}

export async function loadState(kv: Kv, sessionId: string): Promise<StreamerState> {
  const raw = await kv.get(stateKey(sessionId));
  if (!raw || typeof raw !== "object") return { ...EMPTY, videos: [], playlists: [], liveDrafts: [] };
  const obj = raw as Partial<StreamerState>;
  return {
    videos: Array.isArray(obj.videos) ? (obj.videos as VideoRef[]) : [],
    playlists: Array.isArray(obj.playlists) ? (obj.playlists as Playlist[]) : [],
    liveDrafts: Array.isArray(obj.liveDrafts) ? (obj.liveDrafts as LiveDraft[]) : [],
  };
}

export async function saveState(kv: Kv, sessionId: string, state: StreamerState): Promise<void> {
  await kv.put(stateKey(sessionId), state);
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export const YOUTUBE_LIVE_POLICY_REMINDER =
  "YouTube Live may restrict or reject pre-recorded / looped content. Confirm your use complies with YouTube's Live Streaming and Community Guidelines before going live. This agent does not grant policy clearance.";
