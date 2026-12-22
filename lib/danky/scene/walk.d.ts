import type { Content } from "../doc.ts";
export type Unlock = { ok?: true; wrong?: true; slow?: true; offline?: true; openAt?: number };
export type WalkOptions = {
  inside: boolean;
  unlock(word: string): Promise<Unlock>;
  load(): Promise<Content>;
  url(id: string, small?: boolean): string;
  reply(text: string): Promise<"sent" | "preview" | "failed">;
  save(postcard: Blob, content: Content, step: (i: number, n: number) => void): Promise<void>;
  debug?: boolean;
};
export function mount(root: HTMLElement, opts: WalkOptions): () => void;
