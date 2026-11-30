# CivicPulse AI — Frontend (Stitch → React + Vite)

Six screens converted from the Google Stitch designs, wired to the **real FastAPI backend**. No mock data:
every number comes from an API response, and every failure shows an error state (never fake data or a fake success).

| Route | Screen | Backend endpoints used |
|---|---|---|
| `/citizen-portal` | Citizen Portal | `GET /api/meta`, `GET /api/wards`, `POST /api/analyze` (live triage), `POST /api/complaints`, `GET /api/complaints?ward=` |
| `/admin-dashboard` | Admin Dashboard | `GET /api/dashboard`, `GET /api/complaints`, `GET /api/wards` |
| `/complaint-management` | Complaint Queue (+ detail drawer) | `GET /api/complaints` (q/category/ward/priority/status/paging), `GET /api/complaints/{id}`, `PATCH /api/complaints/{id}` |
| `/ai-intelligence` | AI Intelligence Centre | `GET /api/complaints`, `GET /api/complaints/{id}` (analysis + factors), `GET /api/wards` (clusters) |
| `/analytics` | Analytics & Wards | `GET /api/analytics`, `GET /api/wards` |
| `/intervention-simulator` | Intervention Simulator | `POST /api/interventions/simulate` (**planned; shows "not available" until the backend has it**) |

## Run (Windows PowerShell)
```powershell
# 1) backend (existing project)
cd C:\Users\ADMIN\Downloads\CivicPulse-AI\backend
.\.venv\Scripts\Activate.ps1
uvicorn main:app --reload --port 8000

# 2) frontend (new PowerShell window)
cd C:\Users\ADMIN\Downloads\CivicPulse-AI\civicpulse-frontend
npm install
copy .env.example .env
npm run dev
```
Open http://localhost:5173 (CORS in the backend already allows `http://localhost:5173`).
The API base URL is `VITE_API_BASE_URL` in `.env` (default `http://127.0.0.1:8000`).

## Merge into your existing React + Vite project (keeps your landing page)
Your landing page keeps `/`. Nothing here replaces it.
```powershell
$src = "C:\Users\ADMIN\Downloads\CivicPulse-AI\civicpulse-frontend\src"
$dst = "C:\Users\ADMIN\Downloads\CivicPulse-AI\frontend\src\console"      # adjust to your frontend folder
New-Item -ItemType Directory -Force $dst | Out-Null
Copy-Item "$src\components","$src\hooks","$src\lib","$src\pages","$src\styles" $dst -Recurse
Copy-Item "$src\App.jsx" "$dst\routes.jsx"
```
Then in your `App.jsx`:
```jsx
import { ConsoleRoutes } from './console/routes.jsx';
// inside your existing <Routes> ... </Routes>:
{ConsoleRoutes()}
```
Also: `npm i react-router-dom` (if missing), copy the font `<link>` tags from `index.html` into yours, and merge
`theme.extend` + the two plugins from `tailwind.config.js` (`@tailwindcss/forms`, `@tailwindcss/container-queries`) into your Tailwind config.

## Known limitations (stated, not hidden)
* **Photo upload:** the backend has no upload endpoint, so the photo is previewed locally and **not submitted** (the UI says so).
* **Cascading impacts / simulator:** the backend does not expose them yet; those panels show a clear "not available" state instead of the Stitch demo numbers.
* **Dashboard watchlist & AI centre** rank the 200 most recent complaints (the API's maximum page size), using the backend's own at-risk definition.
* **Stitch demo content not carried over** because the API cannot supply it: fabricated trend (61%→84%), "gradient-boost v3", rainfall forecasts, 400 m radius, Stitch ward names (Saheed Nagar etc.). The backend's wards are "Ward 1–20" and its five categories.
* Styling: Stitch's Tailwind tokens are reused verbatim (`tailwind.config.js`); shared/page CSS lives in `src/styles/components.css` and `src/pages/CitizenPortal.css`.
