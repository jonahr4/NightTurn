// Hands a scanned ISBN back to the screen that opened the scanner (the Add sheet or Discover).
let pending: string | null = null;
export const putScanned = (isbn: string) => {
  pending = isbn;
};
export const takeScanned = () => {
  const v = pending;
  pending = null;
  return v;
};
