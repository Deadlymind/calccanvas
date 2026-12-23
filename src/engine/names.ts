// The short names that formulas use for the questions of a calculator.
const reserved = new Set(["rate", "subtotal", "and", "or", "not", "true", "false"]);

/** Größe becomes große and café becomes cafe. Other scripts keep their marks: й and ё are letters of their own. */
export const bare = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, "$1")
    .normalize("NFC")
    .toLowerCase();

/** "How many children?" becomes how_many_children. */
export function nameFor(text: string, taken: readonly string[] = []): string {
  const words = bare(text)
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
  // A name cannot begin with a number, or it would be read as one.
  while (words.length > 1 && /^\p{N}/u.test(words[0])) words.shift();
  let name = "";
  for (const word of words) {
    if (name && `${name}_${word}`.length > 28) break;
    name = name ? `${name}_${word}` : word;
  }
  name = name.replace(/^[^\p{L}_]+/u, "").slice(0, 40) || "answer";
  if (!reserved.has(name) && !taken.includes(name)) return name;
  for (let count = 2; ; count += 1) if (!taken.includes(`${name}_${count}`)) return `${name}_${count}`;
}

export const isName = (text: string) => /^[\p{L}_][\p{L}\p{M}\p{N}_]{0,39}$/u.test(text) && text === text.toLowerCase() && !reserved.has(text);
