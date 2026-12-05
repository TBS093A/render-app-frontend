# xgpu frontend

Gatsby 5 + React 18 + Redux Toolkit dashboard for the xgpu backend (API v2): 3D/AI models,
GPU nodes, jobs with live progress, renders and groups.

## Backend API

The app always calls the backend under the relative `/api` prefix, so one build works everywhere:

| where              | who proxies `/api/*` → backend                                    |
|--------------------|-------------------------------------------------------------------|
| `npm run develop`  | `developMiddleware` in `gatsby-config.js` (`XGPU_BACKEND_UPSTREAM`, default `http://localhost:9090`) |
| container / Helm   | nginx, `nginx/default.conf.template` (`XGPU_BACKEND_UPSTREAM`, default `http://backend:9090`) |

Live job events use a WebSocket on `/api/jobs/{id}/events?token=…`; both proxies forward the upgrade.
Files never go through the backend: it hands out presigned MinIO/S3 URLs that the browser uses directly,
so the storage endpoint must be reachable from the browser.

## Layout

- `src/services/` – one module per backend resource on a shared HTTP client (`client.js`, `resource.js`).
  Not `src/api/`: Gatsby would build files there as serverless functions.
- `src/redux/` – `createResourceSlice` gives every paged resource the same slice and thunks.
- `src/components/dashboard/views/` – one view per menu entry; forms in `src/components/forms/`.

## Run

```shell
npm ci
XGPU_BACKEND_UPSTREAM=http://localhost:9090 npm run develop   # http://localhost:8000
npm run build                                                # static site in public/
docker build -t render-app-frontend .
docker run -p 8080:8080 -e XGPU_BACKEND_UPSTREAM=http://host.docker.internal:9090 render-app-frontend
```

## UI tests

Playwright scenarios in `e2e/tests/` run against the frontend image and the released backend.
`e2e/compose.yml` starts both with PostgreSQL, Redis and MinIO. Nodes are fake agents driven from
the tests through the agent API, so no GPU is needed. The scenarios:
- sign up and log in;
- upload a scene, register a node, render, open the render;
- result verification: a re-render on another owner's node confirms or rejects a result.

CI runs them in `pre-merge` (`ui-e2e` job).

```shell
docker build -t render-app-frontend:e2e .
docker compose -f e2e/compose.yml up -d        # XGPU_BACKEND_TAG picks the backend release
cd e2e && npm ci && npx playwright install chromium && npx playwright test
docker compose -f e2e/compose.yml down -v
```

The tests use fresh users. They cancel their jobs and delete their nodes, so they can be
repeated on the same stack. A failed run leaves a trace in `e2e/test-results/`
(`npx playwright show-trace ...`) and an HTML report in `e2e/report/`.
