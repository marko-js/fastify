# @marko/fastify

## 2.0.0

### Major Changes

- [#10](https://github.com/marko-js/fastify/pull/10) [`9a777d3`](https://github.com/marko-js/fastify/commit/9a777d3cd9de0cb00646ceb88916c85bb60484bd) Thanks [@DylanPiercey](https://github.com/DylanPiercey)! - Support Fastify 5 and 6, and Marko 6. This version needs Node 22.12, Fastify 5 or 6, and Marko 5.44.4 or 6.6, and is published as ES modules.
  
  - `reply.marko` checks the input a template takes, and requires it when the template does.
  - `app.locals` and `reply.locals` are typed as `Marko.Global`, which checks `cspNonce`, `signal` and the globals an app declares there.
  - A page that waits for nothing is sent whole, with a `content-length`. This costs less than a stream, above all with `@fastify/compress`.
  - `app.locals.serializedGlobals` exists and is used, as its types said.
  - `reply.marko` no longer changes the input it is given, which could mix up the globals of requests sharing one.
  - With Marko 5, an asynchronous error handler can respond to an error in a template. Before, the client got part of the page with a 200 status.
