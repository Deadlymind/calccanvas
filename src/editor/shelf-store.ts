// The projects on this device. Each one is a draft of its own; this list says
// which there are.
import { checkDraft, type Draft } from "@/engine/project";
import { readKey, removeKey, writeKey } from "@/kit";

export type Entry = { id: string; title: string; at: number };
const place = "projects";
const last = "calccanvas:last";
export const draftOf = (id: string) => `project-${id}`;
/** Raise it when older drafts can no longer be read. */
export const draftVersion = 2;

export const newId = (): string => Math.random().toString(36).slice(2, 10);

// One thing after another: whoever looks at the shelf also finds the project
// that is still being put there.
let line: Promise<unknown> = Promise.resolve();
const inTurn = <Result>(work: () => Promise<Result>): Promise<Result> => {
  const result = line.then(work);
  line = result.catch(() => undefined);
  return result;
};
async function look(): Promise<Entry[]> {
  const list = await readKey<Entry[]>(place).catch(() => undefined);
  return Array.isArray(list) ? [...list].sort((a, b) => b.at - a.at) : [];
}
async function arrange(to: (list: Entry[]) => Entry[]): Promise<Entry[]> {
  const list = to(await look());
  await writeKey(place, list).catch(() => undefined);
  return list;
}
const first = (entry: Entry) => (list: Entry[]) => [entry, ...list.filter((one) => one.id !== entry.id)];

type Saved = { version: number; at: number; value: unknown };
/** Reads one project. It fails when the project is gone or too old. */
export const readProject = (id: string): Promise<Draft> =>
  inTurn(async () => {
    const saved = await readKey<Saved>(draftOf(id));
    if (saved?.version !== draftVersion) throw new Error("There is no such project.");
    return checkDraft(saved.value);
  });
/** Writes a project down at once and puts it on the shelf. */
export const keepProject = (entry: Entry, draft: Draft): Promise<Entry[]> =>
  inTurn(async () => {
    await writeKey(draftOf(entry.id), { version: draftVersion, at: entry.at, value: draft } satisfies Saved);
    return arrange(first(entry));
  });
export const readShelf = (): Promise<Entry[]> => inTurn(look);
export const putOnShelf = (entry: Entry): Promise<Entry[]> => inTurn(() => arrange(first(entry)));
export const takeOffShelf = (id: string): Promise<Entry[]> =>
  inTurn(async () => {
    await removeKey(draftOf(id)).catch(() => undefined);
    return arrange((list) => list.filter((one) => one.id !== id));
  });
export const clearShelf = (): Promise<number> =>
  inTurn(async () => {
    const list = await look();
    for (const { id } of list) await removeKey(draftOf(id)).catch(() => undefined);
    await removeKey(place).catch(() => undefined);
    forgetLast();
    return list.length;
  });

export function lastOpen(): string | null {
  try {
    return localStorage.getItem(last);
  } catch {
    return null;
  }
}
export function rememberLast(id: string): void {
  try {
    localStorage.setItem(last, id);
  } catch {
    // Without storage every visit starts with the sample.
  }
}
function forgetLast(): void {
  try {
    localStorage.removeItem(last);
  } catch {
    // There was nothing to forget.
  }
}
