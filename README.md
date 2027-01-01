<h1 align="center">
  <!-- Logo -->
  <br/>
  @marko/fastify
	<br/>

  <!-- Language -->
  <a href="http://typescriptlang.org">
    <img src="https://img.shields.io/badge/%3C%2F%3E-typescript-blue.svg" alt="TypeScript"/>
  </a>
  <!-- CI -->
  <a href="https://github.com/marko-js/fastify/actions/workflows/ci.yml">
    <img src="https://github.com/marko-js/fastify/actions/workflows/ci.yml/badge.svg" alt="Build status"/>
  </a>
  <!-- Coverage -->
  <a href="https://codecov.io/gh/marko-js/fastify">
    <img src="https://codecov.io/gh/marko-js/fastify/branch/main/graph/badge.svg" alt="Coverage"/>
  </a>
  <!-- NPM Version -->
  <a href="https://npmjs.org/package/@marko/fastify">
    <img src="https://img.shields.io/npm/v/@marko/fastify.svg" alt="NPM Version"/>
  </a>
  <!-- Downloads -->
  <a href="https://npmjs.org/package/@marko/fastify">
    <img src="https://img.shields.io/npm/dm/@marko/fastify.svg" alt="Downloads"/>
  </a>
</h1>

Render [Marko](https://markojs.com/) templates in a [Fastify](https://fastify.dev/) application.

# Installation

```console
npm install @marko/fastify
```

It works with Fastify 5 and 6, Marko 5.44.4 or 6.6 and later, and Node 22.12 and later.

# Usage

> [!NOTE]
> Node does not load `.marko` files itself, so your app needs a [bundler plugin](https://markojs.com/docs/introduction/integrations#bundlers) such as [`@marko/vite`](https://github.com/marko-js/vite) or [`@marko/webpack`](https://github.com/marko-js/webpack).
> For a complete example, run `npm init marko -- --template vite-fastify-marko-5`.

```js
import markoPlugin from "@marko/fastify";
import fastify from "fastify";

import Template from "./template.marko";

const app = fastify();

await app.register(markoPlugin);

app.get("/", (request, reply) => reply.marko(Template, { name: "Marko" }));

await app.listen({ port: 3000 });
```

`reply.marko` takes a template and its [input](https://markojs.com/docs/reference/language#input), and responds with the HTML. A page that [waits for something](https://markojs.com/docs/explanation/streaming) is streamed as its parts are ready.

An error thrown before any HTML is sent goes to Fastify's [error handler](https://fastify.dev/docs/latest/Reference/Errors/), which can use `reply.marko` too. After that the status is already sent, so the error is logged and the connection is closed, which tells the browser that the page is incomplete.

The package is published as ES modules. In a CommonJS app, `app.register(require("@marko/fastify"))` works as well.

## Global data

The plugin adds a `locals` object to the app and to each reply. Templates get both as [`$global`](https://markojs.com/docs/reference/template#inputglobal), along with any `$global` in the input. Where they have the same property, the reply's is used over the app's, and the input's over both.

```js
app.locals.appName = "My App";

app.addHook("onRequest", async (request, reply) => {
  reply.locals.locale = "en-US";
});
```

```marko
<div>${$global.appName}: ${$global.locale}</div>
```

In Marko 5 templates using the class API, [`$global` is `out.global`](https://v5.markojs.com/docs/rendering/#global-data):

```marko
<div>${out.global.appName}: ${out.global.locale}</div>
```

With TypeScript, both are checked as `Marko.Global`, where you can [declare your own globals](https://markojs.com/docs/reference/typescript#typing-global).

These values stay on the server. To also send one to the browser, name it in [`serializedGlobals`](https://markojs.com/docs/reference/template#globalserializedglobals) on the app or the reply:

```js
app.locals.serializedGlobals.appName = true;
```

## Compression

By default [`@fastify/compress`](https://github.com/fastify/fastify-compress) holds on to a streamed page until it has enough to compress well, so the browser may get nothing until the whole page is done. Turn on its `flushOnIdle` option, added in version 9.3, to send each part of the page as Marko writes it:

```js
import compress from "@fastify/compress";

await app.register(compress, { flushOnIdle: true });
```

Like any Fastify plugin that changes routes, register it before them.

# Code of Conduct

This project adheres to the [eBay Code of Conduct](./.github/CODE_OF_CONDUCT.md). By participating in this project you agree to abide by its terms.
