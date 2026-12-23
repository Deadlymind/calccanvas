"use client";
import { Eye, Redo2, Smartphone, Undo2 } from "lucide-react";
import { t } from "@/i18n";
import { printed, useApple } from "@/kit";
import type { ReactNode } from "react";

type Props = {
  /** The button with the name of the project. */
  children: ReactNode;
  status: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  preview: boolean;
  onPreview: (preview: boolean) => void;
  narrow: boolean;
  onNarrow: (narrow: boolean) => void;
};
/** What lies on the counter above the paper: the project and the way to look at it. */
export function Toolbar({ children, status, canUndo, canRedo, onUndo, onRedo, preview, onPreview, narrow, onNarrow }: Props) {
  const apple = useApple();
  const withKeys = (title: string, keys: string) => `${title} (${printed(keys, apple).join(apple ? "" : "+")})`;
  return (
    <div className="workspace-top">
      {children}
      <p className="saved">{status}</p>
      <div className="workspace-tools">
        <button type="button" className="icon-button" aria-label={t("Undo")} title={canUndo ? withKeys(t("Undo"), "mod+z") : t("Nothing to undo")} disabled={!canUndo} onClick={onUndo}>
          <Undo2 size={20} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button" aria-label={t("Redo")} title={canRedo ? withKeys(t("Redo"), "mod+shift+z") : t("Nothing to redo")} disabled={!canRedo} onClick={onRedo}>
          <Redo2 size={20} aria-hidden="true" />
        </button>
        <button type="button" className="icon-button narrow-button" aria-pressed={narrow} aria-label={t("As wide as a phone")} title={t("As wide as a phone")} onClick={() => onNarrow(!narrow)}>
          <Smartphone size={20} aria-hidden="true" />
        </button>
        <button type="button" className="view-button" aria-pressed={preview} title={t("See it as your visitors do")} onClick={() => onPreview(!preview)}>
          <Eye size={20} aria-hidden="true" />
          {t("Preview")}
        </button>
      </div>
    </div>
  );
}
