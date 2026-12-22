// Turns a picture file into something small enough to travel inside a page.
import { limits } from "@/engine/project";
import { t } from "@/i18n";

const most = { width: 640, height: 480 };
const readable = () => new Error(t("This picture could not be read. Use a PNG, JPG, WebP, GIF or SVG file."));

const asAddress = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(readable());
    reader.readAsDataURL(blob);
  });
const paint = (canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export async function pictureOf(file: File): Promise<string> {
  // Drawings stay drawings as long as they are small: they are sharp at every size.
  if (file.type === "image/svg+xml") {
    const address = await asAddress(file);
    if (address.length <= limits.picture) return address;
    throw new Error(t("This drawing is too large. Use one below {size} KB, or a PNG or JPG picture.", { size: Math.floor((limits.picture * 0.75) / 1000) }));
  }
  const picture = await createImageBitmap(file).catch(() => {
    throw readable();
  });
  const canvas = document.createElement("canvas");
  for (const scale of [1, 0.7, 0.5]) {
    const part = Math.min(1, most.width / picture.width, most.height / picture.height) * scale;
    canvas.width = Math.max(1, Math.round(picture.width * part));
    canvas.height = Math.max(1, Math.round(picture.height * part));
    const context = canvas.getContext("2d");
    if (!context) throw readable();
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // WebP keeps see-through parts. Browsers that cannot write it answer with a PNG.
    const blob = await paint(canvas, "image/webp", 0.86);
    const address = blob ? await asAddress(blob) : "";
    if (address && address.length <= limits.picture) {
      picture.close();
      return address;
    }
  }
  picture.close();
  throw readable();
}
