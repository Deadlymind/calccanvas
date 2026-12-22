import type { Kind } from "@/engine/config";

/** What each kind of question looks like, drawn small. */
const drawings: Record<Kind, string> = {
  slider: "M2.5 12H7M14 12h7.5M7 8.5A1.5 1.5 0 0 1 8.5 7h4A1.5 1.5 0 0 1 14 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 7 15.5z",
  stepper: "M2.5 12h7M14.5 12h7M18 8.5v7",
  number: "M5 6h14a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 19 18H5a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 5 6zM7 9.5v5",
  switch: "M7.5 6.5h9a5.5 5.5 0 0 1 0 11h-9a5.5 5.5 0 0 1 0-11zM16.5 10.8v2.4",
  list: "M5 4h14a2.5 2.5 0 0 1 2.5 2.5V8A2.5 2.5 0 0 1 19 10.5H5A2.5 2.5 0 0 1 2.5 8V6.5A2.5 2.5 0 0 1 5 4zM5 15h12M5 19.5h8",
  pictures: "M4.5 5H9a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 9 19H4.5A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5zM15 5h4.5A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H15a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 15 5zM3.5 15l3-3 3.5 3.5M14 15l3-3 3.5 3.5",
  date: "M5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5zM4 10h16M8 3v4M16 3v4",
};
export const KindIcon = ({ kind, size = 22 }: { kind: Kind; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={drawings[kind]} />
  </svg>
);
