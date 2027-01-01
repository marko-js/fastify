// Only type checked: what `reply.marko` takes for a template's input.
import type { FastifyReply } from "fastify";

import type {} from "../index.ts";
import Dynamic from "./fixtures/marko-6/dynamic.marko";
import Simple from "./fixtures/marko-6/simple.marko";

declare const reply: FastifyReply;
declare const Untyped: any;

reply.marko(Simple);
reply.marko(Simple, { $global: { locale: "en-US" } });
reply.marko(Dynamic, { name: "Dylan" }).code(200);
reply.marko(Untyped);
reply.marko(Untyped, { name: "Dylan" });

// @ts-expect-error `name` is required.
reply.marko(Dynamic);
// @ts-expect-error `name` is a string.
reply.marko(Dynamic, { name: 1 });
// @ts-expect-error It takes no `name`.
reply.marko(Simple, { name: "Dylan" });
// @ts-expect-error Not a template.
reply.marko({});

declare global {
  namespace Marko {
    interface Global {
      locale?: string;
    }
  }
}

reply.locals.locale = "en-US";
reply.locals.cspNonce = "abc";
reply.locals.anything = 1;
// @ts-expect-error `Marko.Global` says it is a string.
reply.locals.locale = 1;

// @ts-expect-error A map of names, not a list.
reply.locals.serializedGlobals = ["locale"];
