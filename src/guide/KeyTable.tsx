"use client";
import { t } from "@/i18n";
import { printed } from "@/kit";
import { useDrawn } from "@/ui/useDrawn";
import { useLocale } from "@/use-locale";

/** The keys of the editor, the way they are printed on this keyboard. */
export function KeyTable() {
  useLocale();
  // The markup from the server cannot know whether this is a Mac.
  const drawn = useDrawn();
  const rows: [string, string[]][] = [
    [t("Undo"), ["mod+z"]],
    [t("Redo"), ["mod+shift+z", "mod+y"]],
    [t("Move question up"), ["alt+up"]],
    [t("Move question down"), ["alt+down"]],
    [t("Duplicate question"), ["mod+d"]],
    [t("Delete question"), ["delete"]],
    [t("Let go of the question"), ["escape"]],
    [t("Download HTML"), ["mod+s"]],
    [t("Save as a file"), ["mod+shift+s"]],
    [t("Open a file"), ["mod+o"]],
    [t("Find and run any command"), ["mod+k"]],
    [t("Show every shortcut"), ["?"]],
  ];
  return (
    <dl className="key-table" data-user-content="">
      {rows.map(([title, combinations]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd translate="no" dir="ltr">
            {combinations.map((combination) => (
              <span key={combination}>
                {printed(combination, drawn ? undefined : false).map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
