// Loads `.marko` files in Node, and those in `marko-6` with Marko 6.
import { registerHooks } from "module";
import { fileURLToPath } from "url";

import { compileFileSync } from "@marko/compiler";

const MARKO_6 = new URL("../fixtures/marko-6/", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(
      context.parentURL?.startsWith(MARKO_6)
        ? specifier.replace(/^marko\//, "marko-6/")
        : specifier,
      context,
    );
  },
  load(url, context, nextLoad) {
    if (!url.endsWith(".marko")) return nextLoad(url, context);
    const { code } = compileFileSync(fileURLToPath(url), {
      modules: "esm",
      translator: url.startsWith(MARKO_6) ? "marko-6/translator" : undefined,
    });
    return { format: "module", shortCircuit: true, source: code };
  },
});
