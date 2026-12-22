// Three bouncy castles, drawn for the sample business. They travel inside the
// project like any picture of an option: as a data address.
const shades = {
  o: "#E8552B", O: "#BF3C15", // orange tubes
  y: "#FFC633", Y: "#E89B12",
  b: "#4F6DE6", B: "#3550BD",
  v: "#8464E0", V: "#6243BC",
  g: "#46B883", G: "#2C9465",
  p: "#FF94B4", P: "#E76C92",
  w: "#FFFFFF",
  k: "#2A2350",
};
type Shade = keyof typeof shades;
const tube = (x: number, y: number, width: number, height: number, shade: Shade, round = Math.min(width, height) / 2) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${round}" fill="${shades[shade]}"/>`;
const shape = (path: string, shade: Shade) => `<path d="${path}" fill="${shades[shade]}"/>`;
const line = (path: string, shade: Shade, width = 3) => `<path d="${path}" fill="none" stroke="${shades[shade]}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, size: number, shade: Shade) => `<circle cx="${x}" cy="${y}" r="${size}" fill="${shades[shade]}"/>`;
const picture = (...parts: string[]) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180">${parts.join("")}</svg>`)}`;

const mattress = (shade: Shade, seam: Shade) => [tube(12, 134, 216, 34, shade, 17), line("M48 140v22M84 140v22M120 140v22M156 140v22M192 140v22", seam)];
const tower = (x: number, body: Shade, seam: Shade, roof: Shade, ridge: Shade) => [
  line(`M${x + 21} 6v18`, "V", 3),
  shape(`M${x + 22} 6l20 7-20 7z`, "y"),
  tube(x, 54, 42, 92, body, 15),
  line(`M${x + 7} 84h28M${x + 7} 112h28`, seam),
  shape(`M${x + 21} 18c3 0 5 2 7 5l17 30c3 6 0 11-6 11H${x + 3}c-6 0-9-5-6-11l17-30c2-3 4-5 7-5z`, roof),
  line(`M${x + 21} 28v28`, ridge),
];

export const castles = {
  classic: picture(
    tube(52, 62, 136, 90, "y", 12),
    ...[52, 80, 108, 136, 164].map((x) => tube(x, 46, 24, 34, "b", 10)),
    line("M66 88v44M174 88v44", "Y"),
    shape("M88 140v-24a32 32 0 0 1 64 0v24z", "k"),
    shape("M100 140v-22a20 20 0 0 1 40 0v22z", "V"),
    ...tower(18, "o", "O", "v", "V"),
    ...tower(180, "o", "O", "v", "V"),
    ...mattress("b", "B"),
    tube(86, 150, 68, 22, "p", 11),
    line("M108 156v10M132 156v10", "P"),
  ),
  dragon: picture(
    tube(126, 70, 88, 80, "v", 14),
    line("M148 84v50M170 84v50M192 84v50", "V"),
    // The dragon looks over the tower and down the slide.
    ...["M202 40l24 2-14 18z", "M212 66l24 6-17 16z", "M214 96l24 10-19 13z"].map((path) => shape(path, "o")),
    line("M200 142c12-34 12-62-4-86", "g", 36),
    line("M214 128c4-20 4-38-2-54", "G", 3),
    shape("M214 52c0 18-14 28-36 28h-34c-14 0-22-8-22-18 0-9 7-15 18-17l14-3c4-14 14-22 30-22 18 0 30 13 30 32z", "g"),
    shape("M124 64c6 6 14 8 26 8h26c-4 6-12 8-22 8h-10c-12 0-19-6-20-16z", "G"),
    dot(180, 42, 11, "w"),
    dot(177, 43, 5.5, "k"),
    dot(136, 56, 3, "k"),
    shape("M186 22l4-20 14 16z", "y"),
    shape("M202 28l14-14 4 18z", "y"),
    shape("M144 72l5 11 6-11zM160 72l5 11 6-11z", "w"),
    // The slide.
    shape("M132 84h28v52H28c-10 0-13-10-5-15z", "y"),
    shape("M128 96h18v44H34c-7 0-9-7-3-11z", "b"),
    line("M58 126l74-22M82 130l52-16", "B"),
    ...mattress("o", "O"),
    tube(14, 146, 70, 24, "p", 12),
    line("M38 152v12M60 152v12", "P"),
  ),
  pirate: picture(
    line("M120 10v104", "Y", 9),
    shape("M122 6l36 10-36 11z", "v"),
    shape("M66 38c-3-8 3-13 10-11 30 7 58 7 88 0 7-2 13 3 10 11-6 16-6 32 0 48 3 8-3 13-10 11-30-7-58-7-88 0-7 2-13-3-10-11 6-16 6-32 0-48z", "p"),
    shape("M69 48c34 8 68 8 102 0-2 7-3 12-3 16-32 5-64 5-96 0 0-4-1-9-3-16z", "w"),
    // A skull that is having a nice day.
    dot(120, 59, 15, "k"),
    tube(111, 66, 18, 14, "k", 5),
    dot(114.5, 59, 4, "w"),
    dot(125.5, 59, 4, "w"),
    line("M114 70c4 3 8 3 12 0", "w", 2.5),
    // The ship.
    shape("M14 92c-1-7 5-11 11-8 14 8 28 12 44 12h102c16 0 30-4 44-12 6-3 12 1 11 8-4 34-22 56-52 56H66c-30 0-48-22-52-56z", "o"),
    line("M24 104c14 8 30 11 48 11h96c18 0 34-3 48-11", "y", 9),
    ...[78, 120, 162].flatMap((x) => [dot(x, 128, 8, "y"), dot(x, 128, 4.8, "k")]),
    // The sea.
    ...[26, 63, 101, 139, 177, 214].map((x) => dot(x, 155, 18, "b")),
    tube(8, 152, 224, 24, "b", 12),
    line("M14 159c6-10 18-10 25 0M52 159c6-10 18-10 25 0M89 159c6-10 18-10 25 0M127 159c6-10 18-10 25 0M165 159c6-10 18-10 25 0M202 159c6-10 18-10 25 0", "B"),
  ),
};
