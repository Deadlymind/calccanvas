import { useSyncExternalStore } from "react";

const never = () => () => undefined;
/** False in the markup from the server and while the browser takes it over, true from then on. */
export const useDrawn = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
