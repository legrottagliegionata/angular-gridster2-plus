# Browser tests

Playwright tests that drag, resize and scroll items in the demo app, in Chromium and Firefox. They come from upstream
(tiberiuzuld/angular-gridster2 9e92a50) and run on CI (the `e2e` job of `.github/workflows/ci.yml`) for every push to
master and every pull request.

```sh
npx playwright install --with-deps chromium firefox   # once
npm run build-e2e   # the library, and a development build of the demo
npm run e2e         # serves dist/demo/browser on port 4311 and runs the tests
```

The tests need the development build: they use Angular's `ng` debugging API to set the grid's options and items
(`setup()` in `helpers.ts`) and to read the layout. Rebuild after changing the library.

Without the system libraries the browsers need, run the tests in the Playwright image instead:

```sh
docker run --rm --network host --ipc host --user $(id -u):$(id -g) -e HOME=/tmp -v "$PWD":/repo -w /repo \
  mcr.microsoft.com/playwright:v1.66.0-noble npx playwright test -c e2e
```

Keep the image version the same as `@playwright/test` in `package.json`.

Where `playwright install` cannot download Chromium, point the tests to another build of it with
`E2E_CHROMIUM_PATH=/path/to/chrome npm run e2e -- --project=chromium`.

Each test can make several checks with `check()`, a soft expect: a failing check is reported with its
details and the test goes on.
