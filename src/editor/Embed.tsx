"use client";
import { Copy, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Config } from "@/engine/config";
import { t } from "@/i18n";
import { copy, readableSize } from "@/kit";
import { AmountField } from "@/ui/AmountField";
import { KeyChoice } from "@/ui/fields";
import { Calculator } from "@/widget/Calculator";
import { frame, snippet } from "@/widget/export";
import "./embed.css";

type Way = "code" | "frame";
/** The code for a website: either a script that blends in, or a sealed frame. */
export function Embed({ config, onClose }: { config: Config; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sample = useRef<HTMLDivElement>(null);
  const [way, setWay] = useState<Way>("code");
  const [height, setHeight] = useState(900);
  useEffect(() => {
    dialog.current?.showModal();
    // As tall as the calculator is on a page of ordinary width, with its margins.
    if (sample.current) setHeight(Math.ceil((sample.current.scrollHeight + 72) / 10) * 10);
  }, []);
  const code = useMemo(() => (way === "code" ? snippet(config) : frame(config, height)), [config, way, height]);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a dialog without any help
    <dialog
      ref={dialog}
      className="embed"
      aria-labelledby="embed-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="embed-sheet">
        <div className="embed-head">
          <h2 id="embed-title">{t("Put it on your website")}</h2>
          <button type="button" className="icon-button" aria-label={t("Close")} onClick={() => dialog.current?.close()}>
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <KeyChoice
          bare
          label={t("Kind of code")}
          value={way}
          options={[
            { value: "code", title: t("Code that blends in") },
            { value: "frame", title: t("Sealed frame") },
          ]}
          onChange={setWay}
        />
        <p>{way === "code" ? t("Paste it into an HTML or code block of your page. The calculator takes on the look of what is around it.") : t("For website builders that remove scripts. The calculator is cut off from your page, so it cannot take on its look.")}</p>
        {way === "frame" ? <AmountField label={t("Height in pixels")} value={height} min={200} max={5000} step={10} whole onChange={setHeight} className="embed-height" /> : null}
        <label className="embed-code">
          <span className="field-name">{t("Embed code")}</span>
          <textarea readOnly rows={7} value={code} dir="ltr" translate="no" onFocus={(event) => event.currentTarget.select()} />
        </label>
        <div className="embed-foot">
          <button type="button" className="key" data-tone="action" onClick={() => void copy(code, t("Copied the embed code"))}>
            <Copy size={19} aria-hidden="true" />
            {t("Copy embed code")}
          </button>
          <p>{t("{size}, with everything it needs. Your page loads nothing else for it.", { size: readableSize(new Blob([code]).size) })}</p>
        </div>
      </div>
      <div ref={sample} className="embed-sample" aria-hidden="true" inert>
        <Calculator config={config} />
      </div>
    </dialog>
  );
}
