import { Editor } from "@/editor/Editor";
import { Waits } from "@/editor/Waits";
import { metaOf } from "../meta";

export const metadata = metaOf("/editor/", "Editor", "Build your price calculator by clicking on it, test the prices and download it or copy the code for your website.");
export default function Page() {
  return (
    <>
      <Waits />
      <Editor />
    </>
  );
}
