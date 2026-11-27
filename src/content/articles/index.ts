import type { Article } from "./types";
import { winterPreparedness } from "./winter-preparedness";

/** Full article for each slug listed in src/data/updates.ts */
export const articles: Record<string, Article> = {
  "winter-preparedness-nursing-homes-domiciliary-care": winterPreparedness,
};
