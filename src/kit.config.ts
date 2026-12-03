import type { KitConfig } from "./kit/settings";

/** What Seked registers with the workshop kit's settings. */
export const kitConfig: KitConfig = {
  workshop: "seked",
  reading: [
    { id: "transliteration", label: "Transliterations", sample: "mr", lang: "egy-Latn" },
    { id: "translation", label: "English glosses", sample: "pyramid" },
  ],
};
