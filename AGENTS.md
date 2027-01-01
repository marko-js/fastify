# @marko/fastify

A Fastify plugin that adds `reply.marko(template, input)`, and `locals` on the app and the reply for `$global`. All of it is in `src/index.ts`.

## Commands

```sh
pnpm test         # mocha, on the TypeScript source
pnpm run lint     # types (strict and not), oxlint, oxfmt
pnpm run format   # fix what lint can
pnpm run build    # tsc -> dist/
pnpm run change   # add a changeset (for changes users see)
```

## What to keep in mind

- One code path serves Marko 5 and 6: `template.render(input).pipe(html)`. A page which waits for nothing is written before `pipe` returns, and sent as a string: that costs Fastify less than a stream, and `@fastify/compress` has a fast path for it. Marko 6 templates, and Marko 5 ones using the tags API, have no `template.stream`.
- Tests run on Fastify 5 and 6 (`fastify-6`, a release candidate until 6.0.0 is out), and for each Marko version, with a fixture of the same name in `fixtures/marko-5` and `fixtures/marko-6`. `src/__tests__/util/marko.ts` compiles them as they are imported.
- `src/__tests__/types.ts` is only type checked. `tsc` reads `.marko` files through `@marko/language-tools`, which needs `--runExternalCode`.
- The plugin must not slow down routes that do not render Marko, as its `onRequest` hook runs for them too.

## Agent feedback

Anything actionable but out of scope for the current task (suspected bug, cleanup, perf or size win, tooling friction, confusing code) must be filed in [`agent-feedback/`](agent-feedback/README.md) before finishing. Never drop it silently. Never fix it inside an unrelated diff.
