// Order numbers read like "CHNW-CLILLA-0007": the brand, a word from the first piece in the
// order, then a running number. Easy to say on the phone or type into Instagram.

const SKIP = new Set(["THE", "A", "AN", "AND", "OF", "IN", "WITH", "SET", "PIECE"]);

/** The most telling word of a product name, in capitals: "The Clilla Set, Black" -> "CLILLA". */
export function pieceCode(productName: string) {
  const words = productName
    .split(",")[0]
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const word = words.find((item) => !SKIP.has(item) && item.length >= 3) || words.find((item) => !SKIP.has(item)) || "ORDER";
  return word.slice(0, 8);
}

/** "CHNW-CLILLA-0007". Numbers past 9999 simply grow longer. */
export function formatOrderNumber(productName: string, sequence: number) {
  return `CHNW-${pieceCode(productName)}-${String(sequence).padStart(4, "0")}`;
}
