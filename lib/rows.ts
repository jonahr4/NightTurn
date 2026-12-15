/** Break a list into rows of `per`, starting a fresh row at every item that is not a member (a group head). */
export function inRows<T, M extends T>(items: T[], member: (i: T) => i is M, per: number): (T | { type: 'row'; members: M[] })[] {
  const out: (T | { type: 'row'; members: M[] })[] = [];
  let row: M[] = [];
  const flush = () => {
    if (row.length) out.push({ type: 'row', members: row });
    row = [];
  };
  for (const i of items) {
    if (!member(i)) {
      flush();
      out.push(i);
      continue;
    }
    row.push(i);
    if (row.length === per) flush();
  }
  flush();
  return out;
}
