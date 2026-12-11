// Hands a scanned ISBN back to the Add sheet that opened the scanner.
let pending: string | null = null;
export const putScanned = (isbn: string) => {
  pending = isbn;
};
export const takeScanned = () => {
  const v = pending;
  pending = null;
  return v;
};
