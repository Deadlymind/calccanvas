"use client";
import { useMemo } from "react";
import { settleTexts } from "@/engine/project";
import { fromTemplate } from "@/engine/templates";
import { useLocale } from "@/use-locale";
import { Calculator } from "@/widget/Calculator";

export function Editor() {
  const language = useLocale();
  const config = useMemo(() => settleTexts(fromTemplate("castle"), language), [language]);
  return (
    <div className="wide">
      <h1 className="aloud">Editor</h1>
      <Calculator config={config} />
    </div>
  );
}
