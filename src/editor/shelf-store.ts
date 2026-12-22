// The projects on this device. Each one is a draft of its own; this list says
// which there are. All tabs share them and tell each other what they change.
import { checkDraft, type Draft } from "@/engine/project";
import { readKey, removeKey, writeKey } from "@/kit";

export type Entry = { id: string; title: string; at: number };
/** A project from the shelf, and when it was written. */
export type Stored = { draft: Draft; at: number };
const place = "projects";
const last = "calccanvas:last";
const note = "calccanvas:note";
export const draftOf = (id: string) => `project-${id}`;
/** Raise it when older drafts can no longer be read. */
export const draftVersion = 2;

export const newId = (): string => Math.random().toString(36).slice(2, 10);

let tabs: BroadcastChannel | undefined;
const channel = (): BroadcastChannel => {
  tabs ??= new BroadcastChannel("calccanvas");
  return tabs;
};
/** Tells the other tabs that a project was written or deleted. Nothing instead of an id means all of them. */
export const tellTabs = (id: string | null): void => channel().postMessage(id);
export function hearTabs(hear: (id: string | null) => void): () => void {
  const heard = ({ data }: MessageEvent<string | null>) => hear(data);
  channel().addEventListener("message", heard);
  return () => channel().removeEventListener("message", heard);
}

// One thing after another: whoever looks at the shelf also finds the project
// that is still being put there. The note of the last page comes first.
let line: Promise<unknown> | undefined;
const inTurn = <Result>(work: () => Promise<Result>): Promise<Result> => {
  line ??= readNote().catch(() => undefined);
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
async function store(entry: Entry, draft: Draft): Promise<Entry[]> {
  await writeKey(draftOf(entry.id), { version: draftVersion, at: entry.at, value: draft } satisfies Saved);
  const list = await arrange(first(entry));
  tellTabs(entry.id);
  return list;
}

type Note = { entry: Entry; draft: Draft };
/** For a page that is being closed: the database would need more time than it has left. */
export function jotDown(entry: Entry, draft: Draft): void {
  try {
    localStorage.setItem(note, JSON.stringify({ entry, draft } satisfies Note));
  } catch {
    // It is too long for a note, or there is no storage at all.
  }
}
async function readNote(): Promise<void> {
  const text = localStorage.getItem(note);
  if (!text) return;
  const { entry, draft } = JSON.parse(text) as Note;
  const saved = await readKey<Saved>(draftOf(entry.id));
  if (!saved || saved.at < entry.at) {
    await store(entry, draft);
    rememberLast(entry.id);
  }
  localStorage.removeItem(note);
}

/** Reads one project, if there still is one. */
export const readProject = (id: string): Promise<Stored | undefined> =>
  inTurn(async () => {
    const saved = await readKey<Saved>(draftOf(id));
    return saved?.version === draftVersion ? { draft: checkDraft(saved.value), at: saved.at } : undefined;
  });
/** Writes a project down at once and puts it on the shelf. */
export const keepProject = (entry: Entry, draft: Draft): Promise<Entry[]> => inTurn(() => store(entry, draft));
export const readShelf = (): Promise<Entry[]> => inTurn(look);
export const putOnShelf = (entry: Entry): Promise<Entry[]> => inTurn(() => arrange(first(entry)));
export const takeOffShelf = (id: string): Promise<Entry[]> =>
  inTurn(async () => {
    // A note left behind would bring the project back.
    await readNote().catch(() => undefined);
    await removeKey(draftOf(id)).catch(() => undefined);
    const list = await arrange((before) => before.filter((one) => one.id !== id));
    tellTabs(id);
    return list;
  });
export const clearShelf = (): Promise<number> =>
  inTurn(async () => {
    await readNote().catch(() => undefined);
    const list = await look();
    for (const { id } of list) await removeKey(draftOf(id)).catch(() => undefined);
    await removeKey(place).catch(() => undefined);
    forgetLast();
    tellTabs(null);
    return list.length;
  });

export const lastOpen = (): Promise<string | null> => inTurn(async () => localStorage.getItem(last));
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
