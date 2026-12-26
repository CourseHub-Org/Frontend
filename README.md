# CourseHub — Frontend

A readable, maintainable frontend for the CourseHub course-resource platform.

It was split from a single-file page into:

- **HTML:** `index.html`
- **CSS:** `css/base.css`, `css/layout.css`, `css/components/*.css`, `css/features/*.css`, `css/utilities.css`
- **Vanilla JS modules:** `js/*.js` plus one file per feature in `js/features/`

The app is an Arabic RTL, hash-based SPA. It uses the Tailwind CDN for utility classes and a small custom component layer for the theme.

---

## Requirements

- A modern browser
- Python 3 **or** Node.js/npm (to serve the frontend)
- .NET SDK (to run the backend API)
- Internet access (Tailwind CDN + Google Fonts)

No build step is required.

## Install CourseHub on a phone

CourseHub is installable as a Progressive Web App (PWA), so Chrome opens it in an app-like standalone window without a separate APK build. Deploy it over HTTPS, open it in Chrome on Android, then choose **Install app** from the browser menu or use the CourseHub install button when Chrome offers it. The mobile layout also shows a bottom bar for Home, Subjects, Files, and the AI assistant.

After an online visit, the app shell and successful read-only API responses are cached on the device per account. Opened resource files are also saved locally for that account. The app can show this cached content when offline; changes that need the server still require a connection.

---

## Run locally

### Option 1 — Python (recommended)

```bash
cd /home/saq0r/Projects/web-practical-project
python3 -m http.server 8000 --bind 0.0.0.0
```

Open:

```text
http://localhost:8000
```

### Option 2 — Node.js

```bash
cd /home/saq0r/Projects/web-practical-project
npx serve . -l 8000
```

Then open `http://localhost:8000`.

### Stop the server

Press `Ctrl+C` in the terminal, or kill the process:

```bash
kill <PID>
```

> Do not open `index.html` directly with `file://`. API calls and cookies require an HTTP origin.

---

## Run the full stack (.NET backend)

This folder contains **only the frontend**. The API is a separate **.NET** application.

### 1. Start the .NET backend

```bash
cd <path-to-your-dotnet-backend>
dotnet run
```

`dotnet run` prints the listening URLs, for example:

```text
Now listening on: http://localhost:5000
Now listening on: https://localhost:5001
```

Use the **HTTP** URL during local development if possible, so the refresh cookie works smoothly with the frontend on `http://localhost:8000`.

### 2. Start the frontend

In a second terminal:

```bash
cd /home/saq0r/Projects/web-practical-project
python3 -m http.server 8000 --bind 0.0.0.0
```

### 3. Point the frontend at the backend

Uncomment and edit the base-URL line in `index.html`:

```html
<script>window.CH_API_BASE_URL = "http://localhost:5000";</script>
```

Or, if the backend only listens on HTTPS:

```html
<script>window.CH_API_BASE_URL = "https://localhost:5001";</script>
```

Then open `http://localhost:8000`.

> If the backend uses HTTPS while the frontend uses HTTP, configure the refresh cookie with `SameSite=None; Secure` so the browser sends it cross-scheme.

---

## Connect the backend

By default the app calls `/api/...` on the **same origin** as the frontend.

If your backend runs on another host/port, uncomment and edit this line in `index.html` **before** the `js/*.js` scripts:

```html
<script>window.CH_API_BASE_URL = "http://localhost:5000";</script>
```

Examples:

```js
window.CH_API_BASE_URL = "http://localhost:5000";   // typical .NET dev HTTP
window.CH_API_BASE_URL = "https://localhost:5001"; // typical .NET dev HTTPS
window.CH_API_BASE_URL = "https://api.example.com";
```

> These ports come from the .NET launch profile. Check the URLs printed by `dotnet run` and use the matching one.

## Google sign-in

Create a Google Cloud **Web application** OAuth client and add the frontend's deployed URL (for GitHub Pages, `https://coursehub-org.github.io`) and local frontend origin (for example, `http://localhost:8000`) as Authorized JavaScript origins. Set its public client ID in `index.html` as `window.CH_GOOGLE_CLIENT_ID` and configure the same ID on the API as `Google__ClientId`. New Google users complete their student code, enrollment year, and specialization before the student account is created. The ID-token flow does not use a Google client secret.

### CORS requirements

Because sign-in uses an HttpOnly refresh cookie, the backend must allow:

- Origin: `http://localhost:8000`
- `Access-Control-Allow-Credentials: true`
- Headers: `Content-Type`, `Authorization`
- Methods: `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`

Use an explicit origin, not `*`, when credentials are enabled.

In a .NET minimal API, this usually looks like:

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("CourseHubFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:8000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

app.UseCors("CourseHubFrontend");
```

---

## API endpoints used

Auth:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register a student |
| `POST` | `/api/auth/login` | Sign in; returns access token + sets refresh cookie |
| `POST` | `/api/auth/refresh` | Rotate refresh token / get new access token |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Current user |

Specializations:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/specializations?includeInactive=` | List specializations |
| `POST` | `/api/specializations` | Create (Admin) |
| `PUT` | `/api/specializations/{id}` | Update (Admin) |
| `DELETE` | `/api/specializations/{id}` | Delete (Admin) |

Subjects:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/subjects?level=&semester=&specializationId=&includeInactive=` | List/filter subjects |
| `GET` | `/api/subjects/{id}` | Get subject |
| `POST` | `/api/subjects` | Create (Admin) |
| `PUT` | `/api/subjects/{id}` | Update (Admin) |
| `DELETE` | `/api/subjects/{id}` | Delete (Admin) |

Resources:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/resources/subject/{subjectId}?page=&pageSize=&order=` | List resources for a subject (auth) |
| `GET` | `/api/resources/search?query=&subjectId=&category=&page=&pageSize=` | Search resources (auth) |
| `GET` | `/api/resources/{id}` | Resource metadata (auth) |
| `POST` | `/api/resources` | Upload PDF or HTML via `multipart/form-data` |
| `DELETE` | `/api/resources/{id}` | Delete resource |
| `GET` | `/api/resources/{id}/download?inline=` | Preview/download PDF or HTML (auth) |

API reference: <https://l72qm55bob.apidog.io/>

---

## Project structure

```text
.
├── index.html              # App shell, Tailwind config, asset loading
├── README.md               # This file
├── css/
│   ├── base.css            # Theme tokens, reset, typography, icons
│   ├── layout.css          # Header, main, footer
│   ├── utilities.css       # Small helpers (loaded last)
│   ├── components/         # Shared UI pieces
│   │   ├── cards.css
│   │   ├── buttons.css
│   │   ├── forms.css
│   │   ├── pills.css
│   │   ├── tags.css
│   │   └── toast.css
│   └── features/           # One stylesheet per feature (mirrors js/features/)
│       ├── home.css        # Hero banner
│       ├── auth.css        # Auth tabs
│       ├── login.css       # Sign-in form
│       ├── register.css    # Registration form
│       ├── subjects.css    # Subject cards
│       ├── resources.css   # Resource cards
│       ├── upload.css      # Upload form
│       ├── profile.css     # Profile grid
│       └── admin.css       # Admin tables
└── js/
    ├── config.js           # Backend URL, token key, static options
    ├── utils.js            # Escaping, formatting, toasts, downloads
    ├── api.js              # fetch wrapper + all API calls
    ├── store.js            # Runtime state, selectors, filters
    ├── ui.js               # Shared template helpers + header
    ├── data.js             # Shared API → store loaders
    ├── router.js           # Hash routing + render
    ├── init.js             # App global + bootstrap
    └── features/           # One file per feature
        ├── home.js         # Landing page
        ├── login.js        # Sign-in form + submit
        ├── register.js     # Registration form + submit
        ├── auth.js         # Auth tabs, session load, logout
        ├── subjects.js     # Subject list/detail + filters
        ├── resources.js    # Library view, card, filters, preview
        ├── upload.js       # PDF upload form + submit
        ├── profile.js      # Account summary
        └── admin.js        # Admin dashboard + all CRUD
```

`index.html` loads the scripts in this order:

```text
config → utils → api → store → ui → data
→ features (home, login, register, auth, resources, subjects, upload, profile, admin)
→ router → init
```

Each feature module exports `render()` and an `actions` object. `init.js` merges every feature's actions into the global `App` object used by inline handlers, so templates stay simple.

Stylesheets are loaded in this order:

```text
base → layout → components/* → features/* → utilities
```

Feature CSS files use class hooks added by their matching JS feature module (for example `.subject-card`, `.resource-card`, `.admin-table`), mirroring the JS split.

---

## Auth / storage model

- The **access token** is kept in memory and mirrored to `localStorage` under `coursehub_access_token`.
- The **refresh token** is an HttpOnly cookie set by the backend; requests use `credentials: "include"`.
- No local demo database is used anymore. The former `js/storage.js` module was removed.
- File uploads accept PDF only, max 20 MiB.

---

## Test with the backend

### 1. Prove the API works without the frontend

```bash
# Public endpoint — should return specialization data
curl -i http://localhost:5000/api/specializations

# Login — save the refresh cookie
curl -i -c cookies.txt \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@coursehub.dev","password":"6SwE8x9tNg4d9u7QtNpNuhUq"}' \
  http://localhost:5000/api/auth/login

# Use the returned accessToken from the login response
curl -i -b cookies.txt \
  -H "Authorization: Bearer <accessToken>" \
  http://localhost:5000/api/auth/me
```

The credentials above come from the API docs example and only work if that account was seeded.

### 2. Check the frontend wiring

1. Confirm `CH_API_BASE_URL` in `index.html` matches the URL printed by `dotnet run`.
2. Open `http://localhost:8000`.
3. Open **DevTools → Network** and reload.
4. You should see calls to:
   - `GET /api/auth/me` (only if a token already exists)
   - `GET /api/specializations`
   - `GET /api/subjects`
   - `GET /api/resources/subject/{id}` (for each subject, after login)
5. All responses should have HTTP `200` and `{ "success": true, ... }`.

### 3. Test each feature

| Area | What to try | Expected result |
| --- | --- | --- |
| Public pages | Open `#home`, `#subjects` | Subjects/specializations load from the API |
| Login | Sign in as seeded admin/student | Token appears in **Application → Local Storage → `coursehub_access_token`**; refresh cookie appears under the backend domain in **Application → Cookies** |
| Library | Open `#resources` | Files load (requires auth) |
| Upload | Upload a small PDF | File appears in `#resources` and in its subject detail |
| Preview/download | Click «فتح» and «تحميل» | PDF opens in a tab / downloads |
| Admin | Sign in as Admin | «لوحة الأدمن» appears; create/edit/delete specialization, subject and resource |
| Refresh | Let the access token expire, then trigger a protected request | `POST /api/auth/refresh` appears in Network and the request succeeds |
| Logout | Click the logout icon | Token is cleared; `/api/auth/logout` is called |

### 4. Quick checks in DevTools

- **Console:** no CORS, 401, or `Failed to load resource` errors.
- **Network → Headers:** requests to protected routes include `Authorization: Bearer ...`.
- **Network → Cookies:** login response includes `Set-Cookie: refreshToken=...; HttpOnly`.
- **Application → Local Storage:** `coursehub_access_token` is present after login and gone after logout.

---

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Empty subjects/resources | Backend not running or wrong `CH_API_BASE_URL` |
| CORS error in console | .NET backend does not allow `http://localhost:8000` with credentials |
| Backend refuses connection | `dotnet run` not started, or wrong port in `CH_API_BASE_URL` |
| 401 after login | Refresh cookie not sent/stored; check CORS `AllowCredentials` and cookie `SameSite` settings |
| Unstyled page | Tailwind CDN blocked / no internet |
| Missing icons/fonts | Google Fonts blocked / no internet |
| `404` for a JS/CSS file | Server not started from the project root |

---

## Notes

PDF previews render one page at a time using the locally bundled PDF.js 4.10.38 legacy build in `vendor/pdfjs`. The viewer adapts to the available width and keeps the resource download button available. PDF.js license files are included with the bundle.

- Routing is hash-based (`#home`, `#subjects`, `#resources`, `#auth`, `#admin`, ...), so no server rewrite rules are needed.
- Admin-only screens appear only when `/api/auth/me` returns `role: "Admin"`.
- Search/filter inputs update results without losing keyboard focus.
- All API responses are expected in the `ApiResponse` envelope: `{ success, data, error, traceId }`.


## Guest Mode (Live API)

Guest Mode is an anonymous, read-only browsing state. It does not use a Demo API or Demo data.
All catalog, subject, resource, search, preview, and download requests go to the configured Live API.

Upload form subject and doctor fields use sliding-window fuzzy matching for suggestions. Doctor suggestions are populated from doctor/instructor name fields returned on subjects or resources (`doctorName`, `professorName`, `instructorName`, or nested `doctor`/`professor`/`instructor.fullName`). If the API does not return a doctor directory or those fields, the doctor name remains free text; expose a doctor list or those resource fields from the backend to enable populated suggestions.
The browser does not attach an Authorization header when no access token is present, and anonymous
401 responses do not trigger token refresh.

Permissions enforced by the frontend:
- Guest: browse, search, preview, and download.
- Student: Guest capabilities plus resource upload.
- Admin: resource upload is also available from the Admin dashboard. The backend `POST /api/resources` authorization must allow both `Admin` and `Student` roles; the frontend cannot override a backend 403 response.
- Admin: browse and administrative CRUD operations; resource deletion is Admin-only.

The backend must independently permit anonymous GET access to the resource listing, search, metadata,
and download endpoints. It must continue enforcing Student-only upload and Admin-only management/deletion.
Frontend visibility checks are not a substitute for backend authorization.

The former `js/demo.js` runtime is no longer loaded or included because the application no longer
uses Demo API fallback behavior.
