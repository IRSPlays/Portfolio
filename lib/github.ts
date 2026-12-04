import snapshot from "./repos-snapshot.json";

export type Repo = {
  name: string; owner: string; description: string; language: string | null; stars: number; fork: boolean;
  pushed: string; created: string; homepage: string; url: string; topics: string[];
};

type GhRepo = {
  name: string; description: string | null; language: string | null; stargazers_count: number; fork: boolean;
  pushed_at: string; created_at: string; homepage: string | null; html_url: string; topics?: string[];
};

const map = (owner: string) => (r: GhRepo): Repo => ({
  name: r.name, owner, description: r.description ?? "", language: r.language, stars: r.stargazers_count, fork: r.fork,
  pushed: r.pushed_at.slice(0, 10), created: r.created_at.slice(0, 10), homepage: r.homepage ?? "", url: r.html_url, topics: r.topics ?? [],
});

// Pulled at build time and refreshed daily (ISR). Falls back to a committed snapshot if GitHub is unreachable.
export async function getRepos(): Promise<Repo[]> {
  try {
    const opts = { next: { revalidate: 86400 }, headers: { Accept: "application/vnd.github+json" } } as RequestInit;
    const [a, b] = await Promise.all([
      fetch("https://api.github.com/users/IRSPlays/repos?per_page=100&sort=pushed", opts),
      fetch("https://api.github.com/orgs/Asirive/repos?per_page=100", opts),
    ]);
    if (!a.ok) throw new Error(`github ${a.status}`);
    const mine = ((await a.json()) as GhRepo[]).map(map("IRSPlays"));
    const org = b.ok ? ((await b.json()) as GhRepo[]).map(map("Asirive")) : [];
    return sortRepos([...mine, ...org]);
  } catch {
    return sortRepos(snapshot as Repo[]);
  }
}

const HIDE = new Set(["IRSPlays", ".github"]);
function sortRepos(r: Repo[]) {
  return r.filter((x) => !HIDE.has(x.name)).sort((a, b) => b.pushed.localeCompare(a.pushed));
}
