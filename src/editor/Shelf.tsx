"use client";
import { ChevronDown, Copy, FilePlus, FolderOpen, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Draft } from "@/engine/project";
import { type TemplateId, templateIds, templates } from "@/engine/templates";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { closePopup, hangFrom, Popup } from "@/ui/Popup";
import { useLocale } from "@/use-locale";
import { type Entry, keepProject, readProject, readShelf, takeOffShelf } from "./shelf-store";
import "./shelf.css";

type Props = {
  /** The open project. */
  id: string;
  title: string;
  draft: Draft;
  onOpen: (id: string) => void;
  onDuplicate: (draft: Draft, titles: string[]) => void;
  /** The open project is being deleted. Opens another one, or the example. */
  onLeave: (next: string | undefined) => Promise<void>;
  onTemplate: (id: TemplateId) => void;
  onPick: () => void;
  onSave: () => void;
};

/** The projects in this browser, new ones from a template, and files. */
export function Shelf({ id, title, draft, onOpen, onDuplicate, onLeave, onTemplate, onPick, onSave }: Props) {
  const language = useLocale();
  const [list, setList] = useState<Entry[] | null>(null);
  const close = () => closePopup("shelf");
  const day = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  const read = async (entry: Entry) => (entry.id === id ? draft : (await readProject(entry.id).catch(() => undefined))?.draft);
  const duplicate = async (entry: Entry) => {
    const source = await read(entry);
    if (!source) {
      toast.error(t("This project could not be read."));
      return;
    }
    close();
    onDuplicate(
      source,
      (list ?? []).map((one) => one.title),
    );
  };
  const remove = async (entry: Entry) => {
    const kept = await read(entry);
    if (entry.id === id) {
      close();
      await onLeave(list?.find((one) => one.id !== id)?.id);
    }
    setList(await takeOffShelf(entry.id));
    toast.success(t("Deleted “{name}”", { name: entry.title || t("Untitled") }), {
      action: kept && {
        label: t("Undo"),
        onClick: () => {
          void keepProject(entry, kept)
            .then(setList)
            .catch(() => toast.error(t("This browser did not take the project back.")));
        },
      },
    });
  };
  return (
    <>
      <button type="button" className="project-button" popoverTarget="shelf" onClick={(event) => hangFrom(event.currentTarget, "shelf")}>
        <FolderOpen size={20} aria-hidden="true" />
        <span className="project-word">{t("Projects")}</span>
        <span className="project-title" dir="auto">
          {title || t("Untitled")}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <Popup id="shelf" label={t("Projects")} className="shelf" onOpen={() => void readShelf().then(setList)}>
        <div className="shelf-files">
          <button
            type="button"
            className="key"
            data-size="small"
            onClick={() => {
              close();
              onPick();
            }}
          >
            <FolderOpen size={17} aria-hidden="true" />
            {t("Open a file")}
          </button>
          <button
            type="button"
            className="key"
            data-size="small"
            onClick={() => {
              close();
              onSave();
            }}
          >
            <Save size={17} aria-hidden="true" />
            {t("Save as a file")}
          </button>
        </div>
        <h2>{t("In this browser")}</h2>
        {list === null ? <p className="shelf-empty">{t("Looking for saved projects")}</p> : null}
        {list?.length === 0 ? <p className="shelf-empty">{t("Nothing yet. A project is saved here as soon as you change something.")}</p> : null}
        {list?.length ? (
          <ul className="shelf-list" aria-label={plural(list.length, "{count} project", "{count} projects")}>
            {list.map((entry) => {
              const name = entry.title || t("Untitled");
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className="shelf-open"
                    aria-current={entry.id === id || undefined}
                    onClick={() => {
                      close();
                      if (entry.id !== id) onOpen(entry.id);
                    }}
                  >
                    <strong dir="auto">{name}</strong>
                    <small>{day.format(entry.at)}</small>
                  </button>
                  <button type="button" className="icon-button" aria-label={t("Duplicate “{name}”", { name })} title={t("Duplicate")} onClick={() => void duplicate(entry)}>
                    <Copy size={17} aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-button" aria-label={t("Delete “{name}”", { name })} title={t("Delete")} onClick={() => void remove(entry)}>
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        <h2>{t("Start a new one")}</h2>
        <ul className="shelf-templates">
          {templateIds.map((one) => (
            <li key={one}>
              <button
                type="button"
                onClick={() => {
                  close();
                  onTemplate(one);
                }}
              >
                <FilePlus size={17} aria-hidden="true" />
                {t(templates[one].name)}
              </button>
            </li>
          ))}
        </ul>
      </Popup>
    </>
  );
}
