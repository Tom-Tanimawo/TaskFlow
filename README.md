# TaskFlow React App

A React client for the TaskFlow task-management service. The browser app handles the UI while TaskFlow owns authentication, task validation, authorization, and persistence.

## Technologies

- React 19
- TypeScript 6
- Vite 8
- Native `fetch` with a reusable API service layer
- CSS (no component or routing library)

## Requirements

- Node.js and npm
- Access to the TaskFlow backend at `https://task-flow-six-rouge.vercel.app`

## Installation

```sh
npm ci
```

## Environment configuration

Copy `.env.example` to `.env` and set:

```dotenv
VITE_API_BASE_URL=/api
```

`VITE_` variables are included in the browser bundle and must contain public configuration only. Do not put passwords, API tokens, database credentials, or other secrets in them.

The client API base must include the `/api` path. In local development, `/api` is proxied to TaskFlow by `vite.config.ts`.

## Development

```sh
npm run dev
```

Vite starts the React development server. API calls use relative `/api/...` paths so Auth.js cookies remain with the same-origin proxy.

## API integration

Reusable requests are in `src/services/`:

- `apiClient.ts` centralizes JSON/form-encoded requests, cookies, network errors, and structured API errors.
- `authService.ts` uses registration, Auth.js credentials login, session retrieval, and logout endpoints.
- `taskService.ts` uses the session-authenticated task endpoints, including search, filters, and pagination.

Task endpoints used:

- `GET /api/tasks` (including documented search, filter, and pagination query parameters)
- `GET /api/tasks/{id}` (available from the task service)
- `POST /api/tasks`
- `PATCH /api/tasks/{id}`
- `DELETE /api/tasks/{id}`

Task operations use the signed-in session. The client does not send an owner ID or Bearer token. TaskFlow enforces ownership.

## Authentication

The app uses Auth.js Credentials session cookies, not `/api/v1` personal access tokens. Login and logout fetch a fresh CSRF token and submit URL-encoded data to the Auth.js endpoints. The app restores session state from `/api/auth/session` and only renders the task dashboard when a session is available.

Authentication endpoints used:

- `POST /api/register`
- `GET /api/auth/csrf`
- `POST /api/auth/callback/credentials`
- `GET /api/auth/session`
- `POST /api/auth/signout`

Passwords are sent only for the submitted authentication request, cleared from form state after submission, and are not written to browser storage. The app does not log credentials or API responses.

## Features

- Account registration, login, session restoration, and logout
- Authenticated task listing and CRUD
- Search by title/description with debouncing
- Status, priority, assignee, and due-date filters
- Server-side pagination
- Loading, success, empty, validation, and error states
- Responsive dashboard layout

## Validation commands

```sh
npm run build
npm run lint
```

There is currently no automated test framework or test script configured.

## Deployment

The Render static-site Blueprint in `render.yaml` rewrites same-origin `/api/*` requests to the TaskFlow backend. This keeps Auth.js cookies and CSRF requests on the frontend origin; the Vite proxy remains for local development only. The deployed Render origin has been checked against the backend's unauthenticated task and registration endpoints. Sign-in and task flows still need an end-to-end check with a real account after the Blueprint rewrite is applied.

Do not point the browser directly at the backend, disable CSRF checks, or rewrite request origin headers. `npm run preview` serves only the static build and does not apply the Render API rewrite.
