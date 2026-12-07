// Mirrors the chat server's JSON (chat-server/src/db.js).
export type Profile = { id: string; name: string; color: string; emoji: string };

export type Message = {
  id: number; clientId: string; profileId: string; createdAt: number;
  kind: "text" | "image" | "voice"; text: string | null;
  mediaId: string | null; width: number | null; height: number | null;
  duration: number | null; peaks: number[] | null;
  replyTo: number | null; deleted: boolean;
  reactions: Record<string, string[]>;
};

export type ServerEvent =
  | { t: "msg"; m: Message }
  | { t: "update"; m: Message }
  | { t: "typing"; profileId: string; on: boolean }
  | { t: "presence"; online: string[] }
  | { t: "read"; profileId: string; upTo: number };

// What the thread shows while a send is in flight (no server id yet).
export type Pending = {
  clientId: string; profileId: string; createdAt: number; kind: Message["kind"];
  text?: string; previewUrl?: string; width?: number; height?: number; duration?: number; peaks?: number[];
  replyTo: number | null; progress: number; failed: boolean; error?: string; retry: () => void;
};
