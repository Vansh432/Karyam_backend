# Karyam Management Backend

RESTful API service for **Productivity** — a passwordless, multi-tenant Project, Documentation Page, and Task Management platform built with **Node.js (ES Modules)**, **Express v5**, and **MongoDB / Mongoose v9**.

---

## 1. Tech Stack

- **Runtime:** Node.js (v22 recommended, `"type": "module"`)
- **Web Framework:** Express `^5.3.0`
- **Database / ODM:** MongoDB with Mongoose `^9.11.2`
- **Authentication & Security:**
  - `jsonwebtoken` (`^9.0.3`) — Access & Refresh JWT generation and verification
  - `cookie-parser` (`^1.4.7`) — HTTP-only cookie parsing (`accessA1`, `refreshA1`)
  - `helmet` (`^8.3.0`) — Security HTTP headers
  - `cors` (`^2.8.6`) — Origin allowlist with credential support
  - `argon2` (`^0.45.2`) — Listed in dependencies
- **Configuration:** `dotenv` (`^18.0.8`)
- **Testing:** Custom E2E integration suite (`tests/project.test.mjs`)

---

## 2. Project Structure

```text
backend/
├── Dockerfile                         # Multi-stage production container image
├── .dockerignore                      # Excludes node_modules, .env*, tests, etc.
├── .env.example                       # Sample environment configuration
├── .github/workflows/                 # CI/CD pipelines (AWS ECR + SSM EC2 deploy)
│   ├── main.yml
│   └── dumm.yml
├── package.json
├── tests/
│   └── project.test.mjs               # End-to-end API & multi-tenant test suite
└── src/
    ├── server.js                      # Connects to MongoDB and starts HTTP server
    ├── app.js                         # Express middleware, CORS, Helmet & route mounts
    ├── config/
    │   ├── cookies.js                 # HTTP-only cookie builders & helpers
    │   ├── cors.js                    # CORS configuration (credentials: true)
    │   ├── db.js                      # Mongoose connection handler
    │   └── env.js                     # Environment variable mapping & defaults
    ├── middlewares/
    │   ├── auth.middleware.js         # JWT verification & automatic refresh fallback
    │   ├── errorHandler.middleware.js # Centralized JSON error response formatter
    │   └── notFound.middleware.js     # 404 handler for unmatched routes
    ├── modules/
    │   ├── workspace/                 # Workspace lifecycle, switching & token refresh
    │   ├── project/                   # Project CRUD, starring & archiving
    │   ├── page/                      # Rich-text/docs page CRUD & ordering
    │   └── task/                      # Project task CRUD, priority & status
    └── shared/
        ├── constants/common.js        # STATUS enum & cookie names
        ├── errors/ApiError.js         # Operational HTTP error class
        ├── response/response.js       # sendSucces & sendError response helpers
        └── utils/
            ├── asyncHandler.js        # Express async error wrapper
            ├── common.utils.js        # ObjectId validation & response filtering
            ├── Token.utils.js         # JWT sign/verify helpers
            └── workspaceId.js         # Base32 ws_... ID generator
```

Each module under `src/modules/` follows a clean 5-file layered pattern:
`*.model.js` → `*.repository.js` → `*.services.js` → `*.controller.js` → `*.routes.js`.

---

## 3. Environment Variables

Variables are loaded via `dotenv` in [`src/config/env.js`](src/config/env.js). Configure a `.env` file in `backend/` (or inject environment variables in production):

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `8000` | HTTP port the Express server listens on |
| `DB_URL` | `mongodb://localhost:27017/test` | MongoDB connection string |
| `DB_NAME` | `test` | Target MongoDB database name |
| `ALLOWED_ORIGIN` | `*` | Comma-separated CORS origins (e.g. `http://localhost:5173,https://app.example.com`). The legacy name `allowedOrigin` is still read as a fallback |
| `JWT_SECRET` | `productivity_jwt_secret_key_2026_xyz` | Secret key used to sign/verify Access and Refresh JWTs *(override in production)* |
| `ADMIN_PASSWORD` | *(unset)* | Password for the feedback admin page, at least 16 characters. Admin access is off while it is unset or shorter. Changing it signs admins out |
| `ACCESS_EXPIRES_IN` | `15m` | Access JWT lifetime |
| `REFRESH_EXPIRES_IN` | `7d` | Refresh JWT lifetime |
| `SAME_SITE` | `lax` | Cookie `SameSite` policy (`lax`, `strict`, `none`) |
| `SECURE` | `false` | Set `true` in HTTPS production environments (`cookieSecure`) |
| `ACCESS_MAX_AGE` | `900000` | Access cookie max age in ms (default: 15 minutes) |
| `REFERSE_MAX_AGE` | `604800000` | Refresh cookie max age in ms (default: 7 days) |

---

## 4. Authentication & Multi-Tenant Architecture

1. **Workspace-Based Tenancy (No Passwords):**
   - A workspace is created via `POST /api/v1/workspace/create`, generating a unique Base32-encoded identifier prefixed with `ws_` (e.g. `ws_Z5AZ5PW23LOEYZS5UFKAI`) in [`src/shared/utils/workspaceId.js`](src/shared/utils/workspaceId.js).
   - Users can connect from another browser or device by submitting their `workspaceId` to `POST /api/v1/workspace/switch` (or `/join`).
2. **HTTP-Only JWT Cookies:**
   - Authentication sets two `httpOnly` cookies defined in [`src/shared/constants/common.js`](src/shared/constants/common.js):
     - `accessA1` (short-lived access token)
     - `refreshA1` (long-lived refresh token)
   - Token payloads carry `{ wId: workspaceId, sys: ipAddress }`.
3. **Middleware Verification & Transparent Refresh ([`src/middlewares/auth.middleware.js`](src/middlewares/auth.middleware.js)):**
   - Reads `accessA1` from `req.cookies` or an `Authorization: Bearer <token>` header.
   - If the access token is missing or expired, the middleware automatically verifies `refreshA1`, issues a fresh `accessA1` cookie retaining the original `workspaceId`, and continues the request seamlessly.
   - If both fail, cookies are cleared and a `401` error is returned.
4. **Tenant Isolation (IDOR Protection) & Soft Deletes:**
   - Services resolve the public `ws_...` ID to its MongoDB `_id` and scope all queries/mutations for projects, pages, and tasks to that `workspaceId`.
   - Deleting a project, page, or task sets `isDelete: true` rather than removing documents from MongoDB, and active queries filter out `isDelete: true` records.

---

## 5. Data Models (Mongoose)

| Model | Collection | Fields & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| **`Workspace`** | `workspaces` | `workspaceId` (String, unique, auto `ws_...`), `status` (`Active` \| `InActive`), `systemDetails` (`ipAddress`, `origin`), `isDelete` (Boolean, default `false`), timestamps | `workspaceId` (unique) |
| **`Project`** | `projects` | `workspaceId` (ObjectId ref `workspace`), `name` (required, max 100), `description` (max 500), `icon`, `color` (default `#4263eb`), `isStarred`, `isArchived`, `status` (`Active` \| `InActive`), `isDelete`, timestamps | `{ workspaceId: 1, isDelete: 1 }` |
| **`Page`** | `pages` | `projectId` (ObjectId ref `project`), `workspaceId` (ObjectId ref `workspace`), `title` (required, max 150), `content` (String), `type` (default `"docs"`), `order` (Number, default `0`), `status`, `isDelete`, timestamps | `{ projectId: 1, isDelete: 1 }`, `{ workspaceId: 1, isDelete: 1 }` |
| **`Task`** | `tasks` | `projectId` (ObjectId ref `project`), `workspaceId` (ObjectId ref `workspace`), `title` (required, max 200), `priority` (`low` \| `medium` \| `high`, default `medium`), `status` (`todo` \| `in_progress` \| `done`, default `todo`), `dueDate` (Date \| `null`), `isDelete`, timestamps | `{ projectId: 1, isDelete: 1 }`, `{ workspaceId: 1, isDelete: 1 }` |

---

## 6. REST API Reference

### Response Envelope
Defined in [`src/shared/response/response.js`](src/shared/response/response.js) and [`src/middlewares/errorHandler.middleware.js`](src/middlewares/errorHandler.middleware.js):

- **Success:**
  ```json
  {
    "status": true,
    "data": {},
    "message": "Successfully done"
  }
  ```
- **Error:**
  ```json
  {
    "status": false,
    "message": "Error description",
    "errors": []
  }
  ```

### Endpoints

#### System Health
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Returns `{ "status": true, "message": "Server is runing" }` |

#### Workspace (`/api/v1/workspace`)
| Method | Endpoint | Auth | Body / Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/workspace/create` | Public | Optional `{ systemDetails: { ipAddress, origin } }`; creates workspace & sets `accessA1`/`refreshA1` cookies |
| `POST` | `/api/v1/workspace/switch` <br> `/api/v1/workspace/join` | Public | `{ workspaceId, systemDetails? }`; verifies existing workspace & sets fresh auth cookies |
| `POST` | `/api/v1/workspace/refresh` <br> `/api/v1/workspace/refresh-token` | Cookie (`refreshA1`) | Issues new `accessA1` cookie retaining original `workspaceId` |
| `GET` | `/api/v1/workspace` | Protected | Returns current authenticated workspace |

#### Projects (`/api/v1/projects` & `/api/v1/project`)
*All project routes require `authMiddleware`.*

| Method | Endpoint | Body / Params | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/projects` | `{ name, description?, color?, icon? }` | Create a project in current workspace |
| `GET` | `/api/v1/projects` | — | List active projects in current workspace |
| `GET` | `/api/v1/projects/:id` | `:id` (ObjectId) | Get project by ID (tenant-isolated) |
| `PATCH` / `PUT` | `/api/v1/projects/:id` | `{ name?, description?, color?, icon?, isStarred?, starred?, isArchived?, status? }` | Update project details or state |
| `DELETE` | `/api/v1/projects/:id` | `:id` (ObjectId) | Soft-delete project (`isDelete: true`) |

#### Pages (`/api/v1/pages`, `/api/v1/page`, & nested `/api/v1/projects/:projectId/pages`)
*All page routes require `authMiddleware`.*

| Method | Endpoint | Body / Query / Params | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/pages` <br> `/api/v1/projects/:projectId/pages` | `{ projectId?, title, content?, type? }` | Create a page (auto-increments `order`) |
| `GET` | `/api/v1/pages` <br> `/api/v1/projects/:projectId/pages` | `?projectId=` (if flat route) | List active pages in a project |
| `GET` | `/api/v1/pages/:id` | `:id` (ObjectId) | Get page by ID |
| `PATCH` / `PUT` | `/api/v1/pages/:id` | `{ title?, content?, type?, order? }` | Update page title, content, type, or order |
| `DELETE` | `/api/v1/pages/:id` | `:id` (ObjectId) | Soft-delete page (`isDelete: true`) |

#### Today's tasks (`/api/v1/today`)
*All routes require `authMiddleware`. These tasks belong to the workspace, not to a project. `date` is the user's local day as `YYYY-MM-DD`.*

| Method | Endpoint | Body / Query | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/today` | `{ title (max 200 characters), date }` | Add a task for a day |
| `GET` | `/api/v1/today` | `?date=` | That day's tasks, plus unfinished tasks from earlier days |
| `GET` | `/api/v1/today/history` | `?before=&page=` | Finished tasks from days before `before`, newest day first, 50 per page; returns `{ items, hasMore }` |
| `PATCH` | `/api/v1/today/:id` | `{ isDone, date }` | Tick or untick a task. It moves to `date`, the day it was ticked |
| `DELETE` | `/api/v1/today/:id` | — | Soft-delete a task |

#### Feedback (`/api/v1/feedback`)
| Method | Endpoint | Auth | Body |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/feedback` | Protected | `{ rating (integer 1-5), category? (general, idea, bug), message? (max 1000 characters) }`; stored in the `feedbacks` collection |

#### Admin (`/api/v1/admin`)
| Method | Endpoint | Auth | Notes |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/login` | Public | `{ password }`; sets the `adminA1` cookie for 8 hours. Returns `503` while `ADMIN_PASSWORD` is not configured |
| `POST` | `/api/v1/admin/logout` | Public | Clears the cookie |
| `GET` | `/api/v1/admin/feedback` | Admin cookie | `?page=&rating=&category=`; feedback from every workspace, 20 per page, newest first, with an overall rating summary |

#### Tasks (`/api/v1/tasks`, `/api/v1/task`, & nested `/api/v1/projects/:projectId/tasks`)
*All task routes require `authMiddleware`.*

| Method | Endpoint | Body / Query / Params | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/tasks` <br> `/api/v1/projects/:projectId/tasks` | `{ projectId?, title, priority?, status?, dueDate? }` | Create a task under a project |
| `GET` | `/api/v1/tasks` <br> `/api/v1/projects/:projectId/tasks` | `?projectId=` (if flat route) | List active tasks in a project |
| `GET` | `/api/v1/tasks/:id` | `:id` (ObjectId) | Get task by ID |
| `PATCH` / `PUT` | `/api/v1/tasks/:id` | `{ title?, priority?, status?, dueDate? }` | Update task fields |
| `DELETE` | `/api/v1/tasks/:id` | `:id` (ObjectId) | Soft-delete task (`isDelete: true`) |

---

## 7. Local Setup & Scripts

```bash
# Install dependencies
npm install

# Run in production mode
npm start

# Run in development watch mode (Node --watch)
npm run dev:watch

# Run all tests (unit, then E2E)
npm test

# Unit tests only (node:test, no database needed)
npm run test:unit

# E2E integration tests only (needs MongoDB)
npm run test:e2e
```

### Integration Test Suite ([`tests/project.test.mjs`](tests/project.test.mjs))
`npm run test:e2e` runs an end-to-end suite covering health checks, workspace creation, HTTP-only cookies, project/page/task CRUD, input validation, soft-delete database invariants, automatic token refresh and refresh-token rotation, expired-session handling, cross-browser workspace switching, and multi-tenant IDOR isolation.

`npm run test:unit` runs the `node:test` files in `tests/unit/`, covering the auth middleware's token handling and the `ALLOWED_ORIGIN` CORS allowlist without a database.

> **Note:** The suite needs a reachable MongoDB and uses the database named by `TEST_DB_NAME` (default `karyam_test`). It connects in this order:
>
> 1. A remote/Atlas URI from `TEST_DB_URL`, `DB_URL` or `MONGODB_URI`, if that URI is not local.
> 2. An already-running local MongoDB at that URI, or at `mongodb://127.0.0.1:${MONGO_PORT}` (default port `27017`).
> 3. A `mongod` it spawns itself, but only if `MONGOD_PATH` (the binary) and `MONGO_DB_PATH` (the dbpath) are both set.
>
> **Warning:** The suite deletes every document in the `tasks`, `pages`, `projects` and `workspaces` collections (and `feedbacks`, `todaytasks`) of that database, both before and after the run. Never point it at a database with real data.

---

## 8. Production Docker Deployment

The multi-stage [`Dockerfile`](Dockerfile) builds a minimal production container:

1. **Stage 1 (`builder`):** Uses `node:22-bookworm-slim` (glibc compatibility for `argon2`), copies `package*.json`, and runs `npm ci --omit=dev && npm cache clean --force`.
2. **Stage 2 (`production`):** Copies `node_modules` from `builder` plus `package*.json` and `src/` with `node:node` ownership, switches to non-root `USER node`, exposes port `8000`, configures a Node `fetch` `HEALTHCHECK` against `/health`, and starts `CMD ["node", "src/server.js"]`.

[`.dockerignore`](.dockerignore) prevents local `node_modules`, `.env` files, `tests/`, `.git`, and `.github` from being included in the image context.

### Build & Run

```bash
# Build production image (from backend/)
docker build -t productivity-backend .

# Run container with runtime environment file
docker run -d \
  --name productivity-backend \
  -p 7000:7000 \
  --env-file .env \
  productivity-backend
```

---

## 9. CI/CD Pipelines (`.github/workflows/`)

Workflow definitions in [`.github/workflows/main.yml`](.github/workflows/main.yml) and [`.github/workflows/dumm.yml`](.github/workflows/dumm.yml) automate deployment on pushes to `main` (or manual `workflow_dispatch`):

1. **Checkout & Setup:** Checks out code and sets up Node.js 22 with npm caching.
2. **Install & Test:** Runs `npm ci` and `npm test --if-present`.
3. **AWS Authentication:** Uses GitHub OIDC (`aws-actions/configure-aws-credentials@v4`) to assume `vars.AWS_ROLE_ARN` in `vars.AWS_REGION`.
4. **Build & Push to ECR:** Logs into Amazon ECR (`aws-actions/amazon-ecr-login@v2`), builds the Docker image tagged with `${{ github.sha }}`, and pushes it to `vars.ECR_REPOSITORY`.
5. **EC2 Deployment via SSM:** Executes `sudo /opt/productivity-backend/deploy.sh '<IMAGE_URI>'` on `vars.EC2_INSTANCE_ID` via `aws ssm send-command` and polls until completion.

*(Note: Ensure the workflow file you intend to use has valid GitHub Actions syntax—for example, `dumm.yml` fixes the `environment:` key spelling, `concurrency` guard, and `amazon-ecr-login@v2` casing compared to `main.yml`.)*
