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

type Saved = { version: number; at: number; value: unknown };
/** Reads one project. It fails when the project is gone or too old. */
export async function readProject(id: string): Promise<Draft> {
  const saved = await readKey<Saved>(draftOf(id));
  if (saved?.version !== draftVersion) throw new Error("There is no such project.");
  return checkDraft(saved.value);
}
/** Writes a project down at once and puts it on the shelf. */
export async function keepProject({ id, title, at }: Entry, draft: Draft): Promise<Entry[]> {
  await writeKey(draftOf(id), { version: draftVersion, at, value: draft } satisfies Saved);
  return putOnShelf({ id, title, at });
}

export async function readShelf(): Promise<Entry[]> {
  const list = await readKey<Entry[]>(place).catch(() => undefined);
  return Array.isArray(list) ? [...list].sort((a, b) => b.at - a.at) : [];
}
/** Puts a project first, or takes it off the shelf. */
export async function putOnShelf(entry: Entry): Promise<Entry[]> {
  const list = [entry, ...(await readShelf()).filter((one) => one.id !== entry.id)];
  await writeKey(place, list).catch(() => undefined);
  return list;
}
export async function takeOffShelf(id: string): Promise<Entry[]> {
  const list = (await readShelf()).filter((one) => one.id !== id);
  await writeKey(place, list).catch(() => undefined);
  await removeKey(draftOf(id)).catch(() => undefined);
  return list;
}
export async function clearShelf(): Promise<number> {
  const list = await readShelf();
  for (const { id } of list) await removeKey(draftOf(id)).catch(() => undefined);
  await removeKey(place).catch(() => undefined);
  forgetLast();
  return list.length;
}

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
