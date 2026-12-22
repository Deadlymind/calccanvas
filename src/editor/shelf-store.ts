// The projects on this device. Each one is a draft of the kit. This is the list
// of them. It is short and kept in localStorage: there, even a page that is
// being closed can still write it, and other tabs hear of every change.
import { checkDraft, type Draft } from "@/engine/project";
import { readKey, removeKey, writeKey } from "@/kit";

export type Entry = { id: string; title: string; at: number };
/** A project from the shelf, and when it was written. */
export type Stored = { draft: Draft; at: number };
const place = "calccanvas:projects";
const last = "calccanvas:last";
export const draftOf = (id: string) => `project-${id}`;
/** Raise it when older drafts can no longer be read. */
export const draftVersion = 2;

export const newId = (): string => Math.random().toString(36).slice(2, 10);

const remember = (key: string, value: string | null): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Without storage every visit starts with the example.
  }
};
const recall = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const isEntry = (one: Partial<Entry> | null): one is Entry => typeof one?.id === "string" && typeof one.title === "string" && Number.isFinite(one.at);
/** What is on the shelf, the newest first. */
export function readShelf(): Entry[] {
  try {
    const list: unknown = JSON.parse(recall(place) ?? "[]");
    return Array.isArray(list) ? list.filter(isEntry).sort((a, b) => b.at - a.at) : [];
  } catch {
    return [];
  }
}
function arrange(list: Entry[]): Entry[] {
  remember(place, JSON.stringify(list.sort((a, b) => b.at - a.at)));
  return readShelf();
}
export const putOnShelf = (entry: Entry): Entry[] => arrange([entry, ...readShelf().filter(({ id }) => id !== entry.id)]);
/** Calls back whenever another tab has changed the shelf. */
export function hearShelf(hear: () => void): () => void {
  const heard = ({ key }: StorageEvent) => {
    if (key === place || key === null) hear();
  };
  addEventListener("storage", heard);
  return () => removeEventListener("storage", heard);
}

type Saved = { version: number; at: number; value: unknown };
/** Reads one project, if there still is one. */
export async function readProject(id: string): Promise<Stored | undefined> {
  const saved = await readKey<Saved>(draftOf(id));
  return saved?.version === draftVersion ? { draft: checkDraft(saved.value), at: saved.at } : undefined;
}
/** Puts a project back that was taken off the shelf. */
export async function keepProject(entry: Entry, draft: Draft): Promise<Entry[]> {
  await writeKey(draftOf(entry.id), { version: draftVersion, at: entry.at, value: draft } satisfies Saved);
  return putOnShelf(entry);
}
const throwAway = (id: string): Promise<void> => removeKey(draftOf(id)).catch(() => undefined);
export async function takeOffShelf(id: string): Promise<Entry[]> {
  const list = arrange(readShelf().filter((entry) => entry.id !== id));
  await throwAway(id);
  return list;
}
export async function clearShelf(): Promise<number> {
  const ids = readShelf().map(({ id }) => id);
  remember(place, null);
  remember(last, null);
  await Promise.all(ids.map(throwAway));
  return ids.length;
}

/** The project that was open last. */
export const lastOpen = (): string | null => recall(last);
export const rememberLast = (id: string): void => remember(last, id);
