"use client";
import { isAddress, isMail } from "@/engine/project";
import { t } from "@/i18n";
import { KeyChoice, SwitchKey, TextField } from "@/ui/fields";
import { useDesk, useSetDraft } from "../desk";

/** What visitors can do with their estimate. */
export function VisitorsPanel() {
  const { config } = useDesk();
  const set = useSetDraft();
  const { request } = config;
  const change = (part: Partial<typeof request>, label = "request") => set("request", { ...request, ...part }, label);
  return (
    <>
      <div className="panel-part">
        <h2>{t("Request a quote")}</h2>
        <KeyChoice
          bare
          label={t("How a request reaches you")}
          value={request.way}
          options={[
            { value: "off", title: t("No button") },
            { value: "mail", title: t("By mail") },
            { value: "form", title: t("With a form") },
          ]}
          onChange={(way) => change({ way }, `request-${way}`)}
        />
        {request.way === "off" ? <p>{t("Visitors see the price and can copy or print it. There is no button to contact you.")}</p> : null}
        {request.way === "mail" ? (
          <>
            <TextField code type="email" label={t("Your mail address")} value={request.mail} placeholder="hello@bounce.example" wrong={request.mail && isMail(request.mail) ? undefined : t("The button appears once this is a complete mail address.")} onChange={(mail) => change({ mail: mail.trim() }, "request-mail-address")} />
            <p className="field-hint">{t("The visitor’s mail program opens with every line of the estimate written out. They send it themselves.")}</p>
          </>
        ) : null}
        {request.way === "form" ? (
          <>
            <TextField code type="url" label={t("Address that receives the form")} value={request.address} placeholder="https://" wrong={request.address && isAddress(request.address) ? undefined : t("The button appears once this is a complete address that begins with https://.")} onChange={(address) => change({ address: address.trim() }, "request-form-address")} />
            <SwitchKey on={request.phone} onChange={(phone) => change({ phone })}>
              {t("Ask for a phone number")}
            </SwitchKey>
            <SwitchKey on={request.note} onChange={(note) => change({ note })}>
              {t("Leave room for a message")}
            </SwitchKey>
            <p className="field-hint">{t("Any service that takes an ordinary web form works. The manual lists the fields it receives.")}</p>
          </>
        ) : null}
      </div>
      <div className="panel-part">
        <h3>{t("Compare")}</h3>
        <SwitchKey on={config.compare} onChange={(compare) => set("compare", compare)}>
          {t("Keep up to three estimates side by side")}
        </SwitchKey>
        <p className="field-hint">{t("Visitors put combinations next to each other and see where they differ.")}</p>
      </div>
    </>
  );
}
