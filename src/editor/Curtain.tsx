// Goes before the editor in the page. Whoever comes back to a project, or brings one along,
// does not see the example first: paper and till stand empty until the right one is there.
// The names are those in shelf-store.ts and handover.ts.
const script = `try{if(sessionStorage.getItem("calccanvas:open")||localStorage.getItem("calccanvas:last")||new URLSearchParams(location.search).has("template"))document.documentElement.dataset.curtain=""}catch(e){}`;

export function Curtain() {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed text, nothing from outside goes in
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
