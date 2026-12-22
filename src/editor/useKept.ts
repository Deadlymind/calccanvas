"use client";
// Keeps the open project in this browser: a moment after every change, also
// when the page is closed at once, and in step with other tabs that show it.
import { useEffect, useRef } from "react";
import { type Draft, readText } from "@/engine/project";
import { useDraft } from "@/kit";
import { draftOf, draftVersion, hearTabs, jotDown, keepProject, putOnShelf, readProject, rememberLast, type Stored, tellTabs } from "./shelf-store";

type Project = {
  id: string;
  draft: Draft;
  /** When the stored version was written that was opened here, if it was one. */
  at?: number;
  /** Worth keeping even before anything is changed. */
  keep: boolean;
  /** Something has been changed here. */
  changed: boolean;
  /** Another tab has written this project, or deleted it. Then there is nothing to hand over. */
  onOther: (stored: Stored | undefined) => void;
};
type Kept = {
  saved: boolean;
  /** This browser stores nothing. */
  refused: boolean;
  /** Writes down what is not written yet, before another project takes the place of this one. */
  finish: () => void;
};

export function useKept({ id, draft, at, keep, changed, onOther }: Project): Kept {
  const title = readText(draft.title);
  // What was read is not written again until something changes: another tab may have a newer version by now.
  const writes = changed || (keep && at === undefined);
  const { savedAt, refused } = useDraft(draftOf(id), writes ? draft : null, () => undefined, draftVersion);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the shelf notes the title a project has whenever it is saved
  useEffect(() => {
    if (!savedAt) return;
    rememberLast(id);
    void putOnShelf({ id, title, at: savedAt }).then(() => {
      if (savedAt !== at) tellTabs(id);
    });
  }, [savedAt]);

  const latest = { draft, title, savedAt, writes: writes && !refused };
  const now = useRef(latest);
  const changedAt = useRef(0);
  const here = useRef(true);
  useEffect(() => {
    now.current = latest;
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: notes the moment of every change
  useEffect(() => {
    if (changed) changedAt.current = Date.now();
  }, [draft, changed]);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const unsaved = () => now.current.writes && changedAt.current >= (now.current.savedAt ?? 0);
  const entry = () => ({ id, title: now.current.title, at: Date.now() });
  useEffect(() => {
    const leave = () => {
      if (unsaved()) jotDown(entry(), now.current.draft);
    };
    const hide = () => {
      if (document.visibilityState === "hidden") leave();
    };
    // What is being written here goes first. Otherwise the newest version counts, wherever it was written.
    const look = async (which: string | null) => {
      if ((which !== null && which !== id) || !now.current.savedAt || unsaved()) return;
      const stored = await readProject(id);
      if (!here.current || unsaved() || (stored && JSON.stringify(stored.draft) === JSON.stringify(now.current.draft))) return;
      onOther(stored);
    };
    const silence = hearTabs((which) => void look(which).catch(() => undefined));
    addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      silence();
      removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  });

  return {
    saved: !writes || savedAt !== null,
    refused,
    finish: () => {
      if (unsaved()) void keepProject(entry(), now.current.draft).catch(() => undefined);
    },
  };
}
