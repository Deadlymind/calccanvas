// The three websites have typefaces of their own. They load when they are seen.
import { Chakra_Petch, Grandstander, Vollkorn } from "next/font/google";

export const plain = Vollkorn({ subsets: ["latin"], display: "swap", preload: false });
export const night = Chakra_Petch({ subsets: ["latin"], weight: ["400", "600", "700"], display: "swap", preload: false });
export const play = Grandstander({ subsets: ["latin"], display: "swap", preload: false });
