"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Answers, type Kind, kinds } from "@/engine/config";
import { faultsOf, type Problem, problemsOf } from "@/engine/examine";
import { quotes, today } from "@/engine/kit";
import { check, type Draft, limits, openProject, readText, settleTexts, writeProject } from "@/engine/project";
import { fromTemplate, type TemplateId, templateIds, templates } from "@/engine/templates";
import { sayProblem } from "@/formula/say";
import { t } from "@/i18n";
import { type Command, fileName, save, toast, useCommands, useDraft, useHistory, useIntake } from "@/kit";
import { useLocale } from "@/use-locale";
import { page } from "@/widget/export";
import { wordsOf } from "@/widget/words";
import { Canvas } from "./Canvas";
import { DeskContext, type Ground, type Tab, useSmall } from "./desk";
import { Embed } from "./Embed";
import { kindTitle } from "./kinds";
import { Machine } from "./Machine";
import { Shelf } from "./Shelf";
import { draftOf, draftVersion, keepProject, newId, putOnShelf, readProject, rememberLast } from "./shelf-store";
import { TestOrders } from "./TestOrders";
import { Toolbar } from "./Toolbar";
import { addQuestion, duplicateQuestion, moveQuestion, newMark, nextTitle, opened, removeQuestion, type Work } from "./work";
import "./workspace.css";

export type Open = {
  id: string;
  draft: Draft;
  /** Worth keeping even before anything is changed. Untouched examples are not. */
  keep: boolean;
};
type Props = {
  open: Open;
  onOpen: (next: Open) => void;
  /** It is not clear yet whether this is the project to show. */
  opening: boolean;
};

const onCounter = (target: EventTarget): boolean => target instanceof Element && target.matches(".stage, .sheet");

/** One open project. Another project gets a workspace of its own. */
export function Workspace({ open, onOpen, opening }: Props) {
  const language = useLocale();
  const small = useSmall();
  const history = useHistory<Work>(() => opened(open.draft));
  // A drag shows its result all the time and becomes one step when it ends.
  const [held, setHeld] = useState<Work | null>(null);
  const holding = useRef<Work | null>(null);
  const work = held ?? history.value;
  const { draft } = work;
  const config = useMemo(() => settleTexts(draft, language), [draft, language]);
  const [given, setAnswers] = useState<Answers>(() => quotes.begin(config));
  const answers = useMemo(() => quotes.fit(config, given), [config, given]);
  const written = useMemo(() => quotes.write(config, answers, today(), wordsOf()), [config, answers]);
  const mistakes = useMemo(() => problemsOf(config), [config]);
  // Some mistakes need certain answers to show, such as dividing by a zero. They are pointed out, but they stop nothing.
  const problems = useMemo(() => [...mistakes, ...faultsOf(written.quote.faults).filter(({ where }) => !mistakes.some((one) => one.where === where))], [mistakes, written]);

  const [marked, mark] = useState<string | null>(null);
  const index = marked === null ? -1 : work.ids.indexOf(marked);
  const selected = index < 0 ? null : marked;
  const [tab, setTab] = useState<Tab>("question");
  const [docked, setDocked] = useState(false);
  const [preview, setPreview] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [ground, setGround] = useState<Ground | null>(null);
  const [embedding, setEmbedding] = useState(false);
  const fresh = useRef<string | null>(null);
  const pressed = useRef(false);

  const title = readText(draft.title);
  const keep = open.keep || history.canUndo || history.canRedo;
  // What is stored was read before the project was opened.
  const { savedAt, refused } = useDraft(draftOf(open.id), keep ? draft : null, () => undefined, draftVersion);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the shelf notes the title a project has whenever it is saved
  useEffect(() => {
    if (!savedAt || !keep) return;
    rememberLast(open.id);
    void putOnShelf({ id: open.id, title, at: savedAt });
  }, [savedAt]);
  /** Opens another project. What has just been written into this one is kept first. */
  const leave = (next: Open) => {
    if (keep && !refused) void keepProject({ id: open.id, title, at: Date.now() }, draft).catch(() => undefined);
    onOpen(next);
  };
  const start = (id: TemplateId) => leave({ id: newId(), draft: fromTemplate(id), keep: false });
  const reopen = async (id: string) => {
    try {
      leave({ id, draft: await readProject(id), keep: true });
    } catch {
      toast.error(t("This project could not be read."));
    }
  };
  const abandon = async (next: string | undefined) => {
    const other = next === undefined ? undefined : await readProject(next).catch(() => undefined);
    onOpen(next !== undefined && other ? { id: next, draft: other, keep: true } : { id: newId(), draft: fromTemplate("castle"), keep: false });
  };

  const change = history.set;
  const hold = (to: ((now: Work) => Work) | null) => {
    if (to) {
      holding.current = to(holding.current ?? history.value);
      setHeld(holding.current);
      return;
    }
    const done = holding.current;
    holding.current = null;
    setHeld(null);
    if (done) change(done);
  };
  const select = (id: string | null) => {
    mark(id);
    if (id !== null && !small) setTab("question");
  };
  const full = work.ids.length >= limits.questions;
  const add = (kind: Kind, at?: number) => {
    if (full) {
      toast.error(t("A calculator can hold up to {count} questions", { count: limits.questions }));
      return;
    }
    const id = newMark();
    fresh.current = id;
    change((now) => addQuestion(now, id, kind, at));
    setPreview(false);
    setDocked(false);
    select(id);
  };
  const duplicate = (id: string) => {
    const copy = newMark();
    change((now) => duplicateQuestion(now, id, copy));
    select(copy);
  };
  /** Goes to a mistake: the right question, the right panel, the right field. */
  const show = ({ where }: Problem) => {
    const dot = where.lastIndexOf(".");
    const own = where.slice(dot) === ".own";
    flushSync(() => {
      if (!own) mark(work.ids[config.questions.findIndex((question) => question.key === where.slice(0, dot))] ?? null);
      setTab(own ? "money" : "question");
      setDocked(true);
    });
    const place = document.querySelector<HTMLElement>(`.machine [data-wrong="${CSS.escape(where)}"]`);
    (place?.querySelector("textarea") ?? place)?.focus();
  };

  /** Says what is missing before anything leaves the house. */
  const sound = (): boolean => {
    if (mistakes.length) {
      toast.error(t("A formula needs attention first."), { id: "sound", description: sayProblem(mistakes[0]), action: { label: t("Show it"), onClick: () => show(mistakes[0]) } });
      return false;
    }
    try {
      check(config);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Something in this calculator is missing."), { id: "sound" });
      return false;
    }
  };
  const download = () => {
    if (sound()) save(new Blob([page(config)], { type: "text/html" }), fileName(config.title, "html"));
  };
  const embed = () => {
    if (sound()) setEmbedding(true);
  };
  const saveFile = () => save(new Blob([writeProject(config)], { type: "application/json" }), fileName(title, "json"));
  const take = async (file: File) => {
    try {
      if (file.size > limits.file) throw new Error(t("It is larger than any project can be."));
      const next = openProject(await file.text());
      leave({ id: newId(), draft: next, keep: true });
      toast.success(t("Opened {name}", { name: file.name }));
    } catch (error) {
      toast.error(t("{name} could not be opened.", { name: file.name }), { description: error instanceof Error ? error.message : undefined });
    }
  };
  const intake = useIntake({ accept: ".json,application/json", dropText: t("Drop to open the project"), onFiles: ([file]) => void take(file) });

  const [edit, questions, files, looks] = [t("Edit"), t("Questions"), t("File"), t("View")];
  const commands: Command[] = [
    { id: "undo", title: t("Undo"), group: edit, keys: "mod+z", run: history.undo, when: history.canUndo },
    { id: "redo", title: t("Redo"), group: edit, keys: ["mod+shift+z", "mod+y"], run: history.redo, when: history.canRedo },
    { id: "move-up", title: t("Move question up"), group: edit, keys: "alt+up", run: () => selected && change((now) => moveQuestion(now, selected, index - 1)), when: index > 0 },
    { id: "move-down", title: t("Move question down"), group: edit, keys: "alt+down", run: () => selected && change((now) => moveQuestion(now, selected, index + 1)), when: index >= 0 && index < work.ids.length - 1 },
    { id: "duplicate", title: t("Duplicate question"), group: edit, keys: "mod+d", run: () => selected && duplicate(selected), when: index >= 0 && !full },
    { id: "delete", title: t("Delete question"), group: edit, keys: "delete", run: () => selected && change((now) => removeQuestion(now, selected)), when: index >= 0 && work.ids.length > 1 },
    {
      id: "deselect",
      title: t("Let go of the question"),
      group: edit,
      keys: "escape",
      onlyKeys: true,
      when: index >= 0,
      run: () => {
        // The key belongs to an open sheet first.
        const sheet = document.querySelector<HTMLElement>("[popover]:popover-open");
        if (sheet) sheet.hidePopover();
        else mark(null);
      },
    },
    { id: "download", title: t("Download HTML"), group: files, keys: "mod+s", run: download },
    { id: "embed", title: t("Copy embed code"), group: files, run: embed, also: "html iframe website" },
    { id: "save-file", title: t("Save as a file"), group: files, keys: "mod+shift+s", run: saveFile, also: "json project" },
    { id: "open-file", title: t("Open a file"), group: files, keys: "mod+o", run: intake.pick, also: "json project" },
    { id: "preview", title: t("Preview"), group: looks, run: () => setPreview(!preview) },
    { id: "narrow", title: t("As wide as a phone"), group: looks, run: () => setNarrow(!narrow), when: !small },
    ...kinds.map((kind) => ({ id: `add-${kind}`, title: t("Add a question: {kind}", { kind: kindTitle(kind) }), group: questions, run: () => add(kind), when: !full })),
    ...templateIds.map((id) => ({ id: `new-${id}`, title: t("New project: {name}", { name: t(templates[id].name) }), group: files, run: () => start(id) })),
  ];
  // The palette may hold on to a command from an earlier moment. It still has to work on the project as it is now.
  const newest = useRef(commands);
  useEffect(() => {
    newest.current = commands;
  });
  useCommands(commands.map((command) => ({ ...command, run: () => newest.current.find(({ id }) => id === command.id)?.run() })));

  const status = refused ? t("This browser keeps nothing. Save the project as a file.") : !keep ? t("An example to start from") : savedAt ? t("Saved in this browser") : t("Saving");
  return (
    <DeskContext value={{ work, config, answers, setAnswers, written, problems, selected, select, change, hold, add, duplicate, show, ground, setGround, small }}>
      <div className="workspace" data-user-content="" inert={opening}>
        <Toolbar status={status} canUndo={history.canUndo} canRedo={history.canRedo} onUndo={history.undo} onRedo={history.redo} preview={preview} onPreview={setPreview} narrow={narrow} onNarrow={setNarrow}>
          <Shelf
            id={open.id}
            title={title}
            draft={draft}
            onOpen={(id) => void reopen(id)}
            onDuplicate={(source, titles) => leave({ id: newId(), draft: { ...source, title: nextTitle(readText(source.title), titles) }, keep: true })}
            onLeave={abandon}
            onTemplate={start}
            onPick={intake.pick}
            onSave={saveFile}
          />
        </Toolbar>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a click on the empty counter lets go of the question, and so does Escape */}
        <div
          className="stage"
          onPointerDown={(event) => {
            pressed.current = onCounter(event.target);
          }}
          onPointerUp={(event) => {
            // A finger that only scrolls is never lifted here: the browser takes it over.
            if (pressed.current && onCounter(event.target)) mark(null);
          }}
        >
          <div className="sheet" data-ground={ground ?? undefined} data-narrow={(narrow && !small) || undefined} data-preview={preview || undefined}>
            <Canvas
              preview={preview}
              fresh={fresh}
              openPanel={() => {
                setTab("question");
                setDocked(true);
              }}
            />
          </div>
        </div>
        {small ? null : (
          <div className="rail enamel">
            <TestOrders />
          </div>
        )}
        <Machine
          tab={tab}
          open={docked}
          onTab={(next, wanted) => {
            setTab(next);
            setDocked(wanted);
          }}
          onDownload={download}
          onEmbed={embed}
        />
      </div>
      {embedding ? <Embed config={config} onClose={() => setEmbedding(false)} /> : null}
      {intake.field}
    </DeskContext>
  );
}
