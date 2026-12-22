"use client";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { clearShelf, hearShelf, readShelf } from "@/editor/shelf-store";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { useLocale } from "@/use-locale";

/** Deletes the projects this browser keeps, after asking once. */
export function ClearWork() {
  useLocale();
  const [count, setCount] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => {
    const look = () => setCount(readShelf().length);
    look();
    return hearShelf(look);
  }, []);
  const clear = async () => {
    const gone = await clearShelf();
    setCount(0);
    setSure(false);
    toast.success(plural(gone, "{count} project deleted from this browser", "{count} projects deleted from this browser"));
  };
  return (
    <div data-user-content="">
      <p role="status">{count === null ? t("Looking for saved projects") : count ? plural(count, "{count} project is saved in this browser.", "{count} projects are saved in this browser.") : t("No projects are saved in this browser.")}</p>
      {count && !sure ? (
        <button type="button" className="key" onClick={() => setSure(true)}>
          <Trash2 size={18} aria-hidden="true" />
          {t("Clear saved work")}
        </button>
      ) : null}
      {count && sure ? (
        <div className="lost-links">
          <button type="button" className="key" data-tone="action" onClick={() => void clear()}>
            {t("Delete all projects for good")}
          </button>
          <button type="button" className="key" onClick={() => setSure(false)}>
            {t("Keep them")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
