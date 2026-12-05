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
