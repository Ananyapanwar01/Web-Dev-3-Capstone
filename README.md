# CampusHire 2.0

CampusHire 2.0 is a full-stack campus placement and internship management platform built with MongoDB, Express.js, React, and Node.js (MERN). It provides role-specific portals for students, recruiters, and placement-cell administrators.

## Key Features

### Student portal
- Search and filter active job drives by keyword, role type, and minimum LPA
- View eligibility requirements and application status
- Save a resume URL to the student profile
- Apply to eligible drives through an automated eligibility check
- Track applications through the hiring pipeline
- Paginate available placement drives

### Recruiter portal
- Create, edit, and close job drives
- Define CGPA, backlog, branch, graduation-year, and application-deadline requirements
- Review applicants ranked by ATS skill-match score
- Advance candidates through the hiring stages or reject them

### Placement-cell (admin) portal
- Review placement KPIs and branch-wise placement rates
- Approve, flag, or activate recruitment drives
- View top recruiters and upcoming deadlines
- Export the current drive report as CSV

### Backend capabilities
- JWT authentication with seven-day tokens
- Password hashing with bcrypt
- Role-based route protection for student, recruiter, and admin users
- Server-side job search, filtering, and pagination
- Duplicate application prevention with a compound MongoDB index
- ATS-style skill-match score calculation
- MongoDB aggregation analytics
- Helmet and CORS security middleware

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 18, React Router 6, Vite, Tailwind CSS, Axios, Lucide React |
| Backend | Node.js, Express.js, Mongoose |
| Database | MongoDB |
| Authentication | JSON Web Tokens, bcryptjs |

## Screenshots

These screenshots show representative demo data from the running application.

### Login

![CampusHire login page](screenshots/login.png)

### Placement dashboard

![Placement analytics dashboard](screenshots/admin-dashboard.png)

### Drive approvals

![Recruitment drive approval controls](screenshots/admin-drive-approvals.png)

### Student job search and applications

![Student dashboard with job filters, eligibility, and application status](screenshots/student-dashboard.png)

## Project Structure

```text
campushire-capstone-v2/
├── backend/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   ├── api.js
    │   ├── App.jsx
    │   └── main.jsx
    └── package.json
```

## Prerequisites

- Node.js 18 or later
- npm 9 or later
- MongoDB Community Server or MongoDB Atlas

## Local Setup

If your terminal is currently in the parent workspace (the directory containing the `campushire-capstone-v2` folder), use the commands below as written. If you are already in the project root (the directory containing `backend` and `frontend`), replace `.\campushire-capstone-v2\` with `.\` in the commands.

### 1. Configure and start the backend

In the first PowerShell terminal:

```powershell
cd .\campushire-capstone-v2\backend
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

On macOS or Linux, use `cd campushire-capstone-v2/backend` instead and create `.env` with:

```bash
cp .env.example .env
```

Update `.env` when needed:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/campushire
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Use a MongoDB Atlas connection string for `MONGO_URI` if MongoDB is hosted remotely.

### 2. (Optional) Seed MongoDB

The seed command clears existing CampusHire users, jobs, and applications, then creates demo data. Run it only if you want to reset the database and load the demo data. From the backend directory:

```bash
npm run seed
```

Start the backend from the backend directory:

```bash
npm run dev
```

The API will be available at `http://localhost:5000`. Verify it with:

```text
GET http://localhost:5000/api/health
```

### 3. Start the frontend

Open a second terminal. In PowerShell, run:

```powershell
cd .\campushire-capstone-v2\frontend
npm install
npm run dev
```

On macOS or Linux, use `cd campushire-capstone-v2/frontend` instead.

Open `http://localhost:5173`.

The frontend uses `VITE_API_URL` when configured; otherwise it connects to `http://localhost:5000/api`.

For a custom API URL, create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

## Demo Accounts

All demo accounts use the password `Password@123`.

| Role | Email |
|---|---|
| Admin / TPO | `admin@campushire.edu` |
| Student | `ananya.cse@campushire.edu` |
| Recruiter | `hr@google.com` |

The seed script also creates additional student profiles and sample recruitment drives.

## API Overview

Protected routes require:

```text
Authorization: Bearer <JWT_TOKEN>
```

### Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a user |
| `POST` | `/api/auth/login` | Public | Log in and receive a JWT |
| `GET` | `/api/auth/me` | Authenticated | Get the current user |
| `PUT` | `/api/auth/profile` | Authenticated | Update profile or resume URL |
| `GET` | `/api/auth/users` | Admin | Audit user profiles |

### Jobs

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/jobs` | Authenticated | Search, filter, and paginate drives |
| `POST` | `/api/jobs` | Recruiter, Admin | Create a drive |
| `PUT` | `/api/jobs/:id` | Recruiter, Admin | Update a drive |
| `PATCH` | `/api/jobs/:id/status` | Recruiter, Admin | Close, approve, activate, or flag a drive |

### Applications

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/applications/apply/:jobId` | Student | Submit an application |
| `GET` | `/api/applications/my` | Student | Get the student's applications |
| `GET` | `/api/applications/all` | Recruiter, Admin | Get all applications |
| `GET` | `/api/applications/job/:jobId` | Recruiter, Admin | Get applicants for a drive |
| `PATCH` | `/api/applications/:id/stage` | Recruiter, Admin | Update an application stage |

### Analytics

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/analytics/overview` | Admin | Get KPIs, branch statistics, and top recruiters |

## Application Workflow

1. A recruiter posts a job drive.
2. The drive starts as `Pending Approval`.
3. An administrator approves or flags the drive.
4. An active drive becomes visible to eligible students.
5. A student applies; CampusHire checks CGPA, backlogs, branch, graduation year, deadline, and duplicate applications.
6. The recruiter reviews the ATS match score and advances the candidate through `Applied`, `Shortlisted`, `Interview Scheduled`, `Selected`, or `Rejected`.
7. Selecting a candidate marks the student as placed.

## Production Build

Build and preview the frontend from the parent workspace in PowerShell:

```powershell
cd .\campushire-capstone-v2\frontend
npm run build
npm run preview
```

On macOS or Linux, use `cd campushire-capstone-v2/frontend` instead.

Run the backend with Node from the parent workspace in a separate terminal:

```powershell
cd .\campushire-capstone-v2\backend
npm start
```

On macOS or Linux, use `cd campushire-capstone-v2/backend` instead.

Set production values for `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL`, and set `VITE_API_URL` during the frontend build.
