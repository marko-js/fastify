import { once } from "events";
import { createRequire } from "module";

import compress5 from "@fastify/compress";
import compress6 from "compress-6";
import { expect } from "expect";
import fastify5, { type FastifyInstance } from "fastify";
import fastify6 from "fastify-6";

import markoPlugin from "../index.ts";
import Await5 from "./fixtures/marko-5/await.marko";
import Dynamic5 from "./fixtures/marko-5/dynamic.marko";
import Error5 from "./fixtures/marko-5/error.marko";
import Globals5 from "./fixtures/marko-5/globals.marko";
import Simple5 from "./fixtures/marko-5/simple.marko";
import Throw5 from "./fixtures/marko-5/throw.marko";
import Await6 from "./fixtures/marko-6/await.marko";
import Dynamic6 from "./fixtures/marko-6/dynamic.marko";
import Error6 from "./fixtures/marko-6/error.marko";
import Globals6 from "./fixtures/marko-6/globals.marko";
import Simple6 from "./fixtures/marko-6/simple.marko";
import Throw6 from "./fixtures/marko-6/throw.marko";

const templates = {
  5: {
    Await: Await5,
    Dynamic: Dynamic5,
    Error: Error5,
    Globals: Globals5,
    Simple: Simple5,
    Throw: Throw5,
  },
  6: {
    Await: Await6,
    Dynamic: Dynamic6,
    Error: Error6,
    Globals: Globals6,
    Simple: Simple6,
    Throw: Throw6,
  },
};

for (const { version, fastify, compress } of [
  { version: 5, fastify: fastify5, compress: compress5 },
  {
    version: 6,
    fastify: fastify6 as unknown as typeof fastify5,
    compress: compress6 as unknown as typeof compress5,
  },
]) {
  describe(`Fastify ${version}`, () => {
    let app: FastifyInstance;
    beforeEach(async () => {
      app = fastify({ forceCloseConnections: true });
      await app.register(markoPlugin);
    });
    afterEach(() => app.close());

    for (const marko of [5, 6] as const) {
      const {
        Await,
        Dynamic,
        Error: Failing,
        Globals,
        Simple,
        Throw,
      } = templates[marko];

      describe(`Marko ${marko}`, () => {
        it("renders a template", async () => {
          app.get("/", (_, reply) => reply.marko(Simple));
          const res = await app.inject("/");

          expect(res.statusCode).toBe(200);
          expect(res.headers["content-type"]).toBe("text/html; charset=utf-8");
          expect(res.headers["content-length"]).toBe("22");
          expect(res.body).toBe("<div>Hello world</div>");
        });

        it("renders with input", async () => {
          app.get("/", async (_, reply) => {
            await reply.marko(Dynamic, { name: "Dylan" });
          });
          const res = await app.inject("/");

          expect(res.statusCode).toBe(200);
          expect(res.body).toBe("<div>Hello Dylan</div>");
        });

        it("merges the globals of the app, the reply and the input", async () => {
          Object.assign(app.locals, { greeting: "Hi", name: "App", mark: "." });
          app.get("/", (_, reply) => {
            Object.assign(reply.locals, { name: "Reply", mark: "?" });
            return reply.marko(Globals, { $global: { mark: "!" } });
          });

          expect((await app.inject("/")).body).toContain("<body>Hi Reply!");
        });

        it("sends the browser the globals which the app and the reply serialize", async () => {
          app.locals.greeting = "Hi";
          app.locals.serializedGlobals.greeting = true;
          app.addHook("onRequest", async (_, reply) => {
            reply.locals.name = "Michael";
            reply.locals.serializedGlobals.name = true;
          });
          app.get("/", (_, reply) => {
            reply.locals.mark = "!";
            return reply.marko(Globals);
          });
          const { body } = await app.inject("/");

          expect(body).toMatch(/greeting"?:"Hi"/);
          expect(body).toMatch(/name"?:"Michael"/);
          expect(body).not.toMatch(/mark"?:/);
        });

        it("keeps requests which share an input apart", async () => {
          const input = Object.freeze({});
          app.get<{ Params: { name: string } }>("/:name", (request, reply) => {
            reply.locals.name = request.params.name;
            return reply.marko(Globals, input);
          });
          const [first, second] = await Promise.all([
            app.inject("/first"),
            app.inject("/second"),
          ]);

          expect(first.body).toContain("first");
          expect(second.body).toContain("second");
        });

        describe("with async content", () => {
          let first: PromiseWithResolvers<string>;
          let second: PromiseWithResolvers<string>;
          let closed: Promise<unknown>;

          beforeEach(async () => {
            first = Promise.withResolvers();
            second = Promise.withResolvers();
            await app.register(compress, { flushOnIdle: true });
            app.get("/", (_, reply) => reply.marko(Simple));
            app.get("/await", (_, reply) => {
              closed = once(reply.raw, "close");
              return reply.marko(Await, {
                first: first.promise,
                second: second.promise,
              });
            });
          });

          /** Requests the template, to read its response as it arrives. */
          async function request({
            encoding = "identity",
            signal,
          }: { encoding?: string; signal?: AbortSignal } = {}) {
            const url = await app.listen();
            const { body, headers } = await fetch(`${url}/await`, {
              headers: { "accept-encoding": encoding },
              signal,
            });
            const reader = body!
              .pipeThrough(new TextDecoderStream())
              .getReader();
            return { url, headers, read: () => reader.read() };
          }

          for (const encoding of ["identity", "gzip", "br"]) {
            it(`streams (${encoding})`, async () => {
              const { headers, read } = await request({ encoding });
              expect(headers.get("content-encoding") ?? "identity").toBe(
                encoding,
              );
              expect((await read()).value).toBe("<div>start</div>");
              first.resolve("first");
              expect((await read()).value).toBe("first");
              second.resolve("second");
              expect((await read()).value).toBe("second");
              expect((await read()).done).toBe(true);
            });
          }

          it("cuts off a response which fails after it started", async () => {
            const { url, read } = await request();
            expect((await read()).value).toBe("<div>start</div>");
            first.reject(new Error("first"));
            second.reject(new Error("second"));
            await expect(read()).rejects.toThrow();

            expect((await fetch(url)).status).toBe(200);
          });

          it("survives failures after the client is gone", async () => {
            const client = new AbortController();
            const { url, read } = await request({ signal: client.signal });
            expect((await read()).value).toBe("<div>start</div>");
            client.abort();
            await closed;
            first.reject(new Error("first"));
            second.reject(new Error("second"));

            expect((await fetch(url)).status).toBe(200);
          });
        });

        for (const [when, Template] of [
          ["while rendering", Throw],
          ["before the response started", Failing],
        ] as const)
          it(`hands an error ${when} to Fastify`, async () => {
            app.get("/", (_, reply) => reply.marko(Template));
            const res = await app.inject("/");

            expect(res.statusCode).toBe(500);
            expect(res.headers["content-type"]).toBe(
              "application/json; charset=utf-8",
            );
            expect(res.json()).toEqual({
              statusCode: 500,
              error: "Internal Server Error",
              message: expect.stringMatching(/^fail/),
            });
          });

        it("lets an error handler render another template", async () => {
          app.setErrorHandler(async (_error, _request, reply) => {
            await new Promise(setImmediate);
            return reply.code(503).marko(Simple);
          });
          app.get("/", (_, reply) => reply.marko(Failing));
          const res = await fetch(await app.listen());

          expect(res.status).toBe(503);
          expect(res.headers.get("content-type")).toBe(
            "text/html; charset=utf-8",
          );
          expect(await res.text()).toBe("<div>Hello world</div>");
        });
      });
    }

    it("keeps the HTML written before a page waits", async () => {
      const template = {
        render: (_input: object) => ({
          pipe(html: { write(html: string): void; end(): void }) {
            html.write("first");
            setImmediate(() => {
              html.write(" second");
              html.end();
            });
          },
        }),
      };
      app.get("/", (_, reply) => reply.marko(template));

      expect((await app.inject("/")).body).toBe("first second");
    });

    it("renders for a request stopped by a hook which ran before the plugin's", async () => {
      const app = fastify();
      app.addHook("onRequest", async () => {
        throw new Error("stop");
      });
      await app.register(markoPlugin);
      app.setErrorHandler((_error, _request, reply) => reply.marko(Simple6));
      app.get("/", () => "never");

      expect((await app.inject("/")).body).toBe("<div>Hello world</div>");
    });

    it("can be loaded with `require`", async () => {
      const app = fastify();
      await app.register(createRequire(import.meta.url)("../index.ts"));

      expect(app.hasReplyDecorator("marko")).toBe(true);
    });
  });
}
