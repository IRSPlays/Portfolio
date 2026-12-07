// What to fetch whenever the live connection (re)opens or the tab comes back:
// nothing loaded yet → the latest page; otherwise everything from the oldest loaded message on, so
// new messages AND deletes / reactions made while we were away all land.
export function syncQuery(loaded: { id: number }[]): { after?: number } {
  return loaded.length ? { after: loaded[0].id - 1 } : {};
}
