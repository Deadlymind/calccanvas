"use client";
// Keeps the open project on the shelf of this browser, and in step with other
// tabs that show it. The kit writes it down, also when the page is closed.
import { useEffect, useRef } from "react";
import { checkDraft, type Draft, readText } from "@/engine/project";
import { useDraft } from "@/kit";
import { draftOf, draftVersion, hearShelf, putOnShelf, readProject, readShelf, rememberLast, type Stored } from "./shelf-store";

type Project = {
  id: string;
  draft: Draft;
  /** When the stored version was written that was opened here, if it was one. */
  at?: number;
  /** Worth keeping even before anything is changed. */
  keep: boolean;
  /** Something has been changed here. */
  changed: boolean;
  /** Two tabs had different versions, and the visitor goes on with this one. */
  onSwap: (draft: Draft) => void;
  /** Another tab has written a newer version. Without one, it has deleted the project. */
  onOther: (stored: Stored | undefined) => void;
};
type Kept = {
  saved: boolean;
  /** This browser stores nothing. */
  refused: boolean;
  /** Deletes the project and writes nothing more of it. */
  forget: () => Promise<void>;
};

const same = (one: Draft, other: Draft): boolean => JSON.stringify(one) === JSON.stringify(other);

export function useKept({ id, draft, at, keep, changed, onSwap, onOther }: Project): Kept {
  const title = readText(draft.title);
  // What was read is not written again until something changes: another tab may have a newer version by now.
  const writes = changed || (keep && at === undefined);
  const restore = (value: Draft) => {
    let other: Draft;
    try {
      other = checkDraft(value);
    } catch {
      // What cannot be read stays where it is.
      return;
    }
    if (same(other, now.current.draft)) return;
    putOnShelf({ id, title: readText(other.title), at: Date.now() });
    onSwap(other);
  };
  const { savedAt, pending, ready, refused, forget } = useDraft<Draft>(draftOf(id), writes ? draft : null, restore, draftVersion);

  const latest = { draft, title, savedAt, writes: writes && ready && !refused };
  const now = useRef(latest);
  const hear = useRef(onOther);
  useEffect(() => {
    now.current = latest;
    hear.current = onOther;
  });
  const changedAt = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: notes the moment of every change
  useEffect(() => {
    if (changed) changedAt.current = Date.now();
  }, [draft, changed]);
  const gone = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the shelf notes the title a project has whenever it is saved
  useEffect(() => {
    if (!savedAt || gone.current) return;
    rememberLast(id);
    putOnShelf({ id, title, at: savedAt });
  }, [savedAt]);

  useEffect(() => {
    let here = true;
    const unsaved = () => !gone.current && now.current.writes && changedAt.current >= (now.current.savedAt ?? 0);
    // The kit writes the project itself at these moments.
    const leave = () => {
      if (!unsaved()) return;
      rememberLast(id);
      putOnShelf({ id, title: now.current.title, at: Date.now() });
    };
    /** What is being written here goes first. The kit puts the version of the other tab aside then. */
    const look = async () => {
      const entry = readShelf().find((one) => one.id === id);
      const { savedAt: mine } = now.current;
      if (!mine || gone.current || unsaved() || (entry && entry.at <= mine)) return;
      const stored = entry && (await readProject(id).catch(() => undefined));
      if (!here || unsaved() || (entry && !stored) || (stored && same(stored.draft, now.current.draft))) return;
      hear.current(stored);
    };
    const turn = () => (document.visibilityState === "hidden" ? leave() : void look());
    const silence = hearShelf(() => void look());
    addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", turn);
    return () => {
      here = false;
      leave();
      silence();
      removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", turn);
    };
  }, [id]);

  return {
    saved: !writes || (savedAt !== null && !pending),
    refused,
    forget: async () => {
      gone.current = true;
      await forget();
    },
  };
}
