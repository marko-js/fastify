/// <reference types="marko" preserve="true" />
import { Readable } from "stream";

import plugin from "fastify-plugin";

type Locals = Marko.Global & { serializedGlobals: Record<string, boolean> };

/** What the templates of Marko 5 and 6 have in common. */
interface Template {
  render(input: any): { pipe(html: Html): unknown };
}

type Input<T extends Template> = Parameters<T["render"]>[0];

declare module "fastify" {
  interface FastifyInstance {
    locals: Locals;
  }

  interface FastifyReply {
    locals: Locals;
    /** Renders a Marko template as the response. */
    marko<T extends Template>(
      template: T,
      ...[input]: {} extends Input<T> ? [input?: Input<T>] : [input: Input<T>]
    ): FastifyReply;
  }
}

export default plugin(
  (fastify, _options, done) => {
    fastify
      .decorate("locals", { serializedGlobals: {} })
      .addHook("onRequest", (_request, reply, done) => {
        reply.locals = { serializedGlobals: {} };
        done();
      })
      .decorateReply("marko", function (template, input) {
        const html = new Html();
        template
          .render({
            ...input,
            $global: {
              ...fastify.locals,
              ...this.locals,
              serializedGlobals: {
                ...fastify.locals.serializedGlobals,
                // Missing if an earlier hook ended the request.
                ...this.locals?.serializedGlobals,
              },
              ...input?.$global,
            },
          })
          .pipe(html);

        return this.type("text/html; charset=utf-8").send(html.payload());
      });

    done();
  },
  { fastify: "5.x || 6.x", name: "@marko/fastify" },
);

/**
 * What Marko writes a page to. A page that waits for nothing is complete once
 * piped, and is sent as a string, which is cheaper than a stream.
 */
class Html {
  #html = "";
  #ended = false;
  #stream?: Readable;

  write(html: string) {
    if (this.#stream) this.#stream.push(html);
    else this.#html += html;
  }

  end() {
    this.#ended = true;
    this.#stream?.push(null);
  }

  // Marko destroys what it writes to, and then emits the error.
  destroy() {}
  emit(_event: "error", error: Error) {
    this.#open().destroy(error);
    return true;
  }

  payload() {
    return this.#ended ? this.#html : this.#open();
  }

  #open() {
    if (!this.#stream) {
      this.#stream = new Readable({ read() {} });
      this.#stream.push(this.#html);
    }

    return this.#stream;
  }
}
