import { appManifest } from "@/kit/manifest";
import { site } from "./meta";

export const dynamic = "force-static";
export default function manifest() {
  return appManifest("calccanvas", { description: site.description, themeColor: "#2a2350", backgroundColor: "#e6e3f2" });
}
