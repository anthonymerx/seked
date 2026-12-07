import { startSettings } from "./kit/dom";
import { mountSettings } from "./kit/panel";
import { mountFooter, mountMoreWorkshops, mountShelfMark, type ShelfSnapshot } from "./kit/shelf";
import shelfData from "./kit/shelf.json";
import { kitConfig } from "./kit.config";

/** Mounts Settings and the shelf navigation onto the slots both Seked pages render. */
export function mountKit(): void {
  const slot = (id: string) => {
    const found = document.getElementById(id);
    if (!found) throw new Error(`Missing #${id}`);
    return found;
  };
  const shelf = shelfData as ShelfSnapshot;
  const kit = startSettings(kitConfig);
  mountSettings(slot("kit-settings"), kit);
  mountShelfMark(slot("kit-mark"), shelf);
  mountMoreWorkshops(slot("kit-more"), shelf);
  mountFooter(slot("kit-footer"), shelf, {
    licence: "PolyForm Noncommercial 1.0.0",
    repository: "https://github.com/anthonymerx/seked",
    sources: "https://github.com/anthonymerx/seked/blob/main/THIRD_PARTY.md",
    language: "Ancient Egyptian",
  });
}
