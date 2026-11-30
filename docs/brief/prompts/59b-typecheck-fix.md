# Run 59b: run 59's new snippet test breaks the typecheck

Run 59 reported "npm run typecheck: clean", but an independent run fails:

```
packages/core typecheck (tsc -p tsconfig.test.json --noEmit):
src/snippet.test.ts(47,19): error TS2550: Property 'isWellFormed' does not exist on type 'string'. Do you need to change your target library? Try changing the 'lib' compiler option to 'es2024' or later.
src/snippet.test.ts(48,44): error TS2550: Property 'isWellFormed' does not exist on type 'string'.
```

Fix the test, not the project config. Do not raise `lib` or `target` for the whole package just for one test. For example, write a small helper in the test that checks for lone surrogates (a high surrogate not followed by a low one, or a low one not preceded by a high one), and use it in place of `isWellFormed`. Keep the property test as strong as it is.

Do not commit or push. Then, with `UNSEEN_CHROMIUM_CHANNEL=chromium`, run `npm run typecheck` **from the repo root**, so that all workspaces are checked, and paste its full output. Then run `npm test -w @the-unseen/core` and report the pass count. Print `Next: owner review`.
