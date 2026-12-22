export type Place = { on: "line" | "bridge" | "water"; i: number; at?: number };
export function places(n: number, bridge?: number): Place[];
