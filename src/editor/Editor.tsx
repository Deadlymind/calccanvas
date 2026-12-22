"use client";
import { useEffect, useRef, useState } from "react";
import { checkDraft } from "@/engine/project";
import { fromTemplate, type TemplateId, templates } from "@/engine/templates";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { takeOver } from "./handover";
import { lastOpen, newId, readProject } from "./shelf-store";
import { type Open, Workspace } from "./Workspace";

/** What the visitor came for: something from the home page, a template, or the last project. */
async function find(): Promise<Open | undefined> {
  // This comes first, because it also puts away what the last page had no time for.
  const id = await lastOpen().catch(() => null);
  const given = takeOver();
  if (given) {
    try {
      return { id: newId(), draft: checkDraft(given), keep: true };
    } catch {
      toast.error(t("This project could not be read."));
    }
  }
  const address = new URL(location.href);
  const template = address.searchParams.get("template");
  if (template !== null) {
    // Reloading the page then opens the project, not another copy of the template.
    address.searchParams.delete("template");
    history.replaceState(history.state, "", address);
    if (Object.hasOwn(templates, template)) return { id: newId(), draft: fromTemplate(template as TemplateId), keep: false };
  }
  if (id === null) return undefined;
  // It may have been deleted meanwhile, for example on the privacy page.
  const stored = await readProject(id).catch(() => undefined);
  return stored && { id, ...stored, keep: true };
}

export function Editor() {
  const [open, setOpen] = useState<Open>(() => ({ id: newId(), draft: fromTemplate("castle"), keep: false }));
  const [opening, setOpening] = useState(true);
  const looked = useRef(false);
  useEffect(() => {
    // What was handed over is only there once, but effects may run twice while developing.
    if (looked.current) return;
    looked.current = true;
    void find().then((found) => {
      if (found) setOpen(found);
      setOpening(false);
    });
  }, []);
  return (
    <>
      <h1 className="aloud">Editor</h1>
      <Workspace key={`${open.id} ${open.at ?? ""}`} open={open} onOpen={setOpen} opening={opening} />
    </>
  );
}
