import { LANGUAGES } from "./language";
import ca from "./locales/ca.json";
import en from "./locales/en.json";
import es from "./locales/es.json";

const catalogs = { ca, en, es };

function parameters(message: string) {
  return [...message.matchAll(/{{\s*(\w+)\s*}}/g)]
    .map(([, parameter]) => parameter)
    .sort();
}

describe("interface translation catalogs", () => {
  it.each(LANGUAGES)(
    "includes every nonempty message and its parameters in %s",
    (language) => {
      const catalog = catalogs[language];
      expect(Object.keys(catalog).sort()).toEqual(Object.keys(en).sort());

      for (const key of Object.keys(en) as (keyof typeof en)[]) {
        expect(catalog[key].trim()).not.toBe("");
        expect(parameters(catalog[key])).toEqual(parameters(en[key]));
      }
    },
  );
});
