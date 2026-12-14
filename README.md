# MelodyMate 🎶

**MelodyMate** is a full-stack music streaming web application built with **React**, **Vite**, **Tailwind CSS**, **Node.js**, **Express**, and **MongoDB (Mongoose + GridFS)**. Users can register, log in, upload audio tracks (up to 50 MB via memory-buffered / chunked GridFS upload), stream songs with range-based seeking, and manage personal playlists.

---

## 📁 Project Structure

```text
MelodyMate-main/
├── backend/                      # Vercel Project 1 (Root Directory: backend)
│   ├── api/
│   │   └── index.js              # Vercel Serverless Function entry (delegates to ../app.js)
│   ├── config/
│   │   └── db.js                 # Cached Mongoose & GridFS connection
│   ├── controllers/
│   │   ├── authController.js     # Register & login handlers (with legacy email compatibility)
│   │   ├── playlistController.js # Playlist CRUD & song management
│   │   └── songController.js     # Direct & chunked GridFS upload, delete, list & Range streaming
│   ├── middlewares/
│   │   ├── authMiddleware.js     # JWT verification
│   │   ├── errorMiddleware.js    # 404 & centralized JSON error handler
│   │   └── uploadMiddleware.js   # Multer memoryStorage audio filter (no disk dependency)
│   ├── models/
│   │   ├── Playlist.js
│   │   ├── Song.js
│   │   ├── UploadSession.js      # Temporary TTL-backed metadata for chunked GridFS uploads
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── playlistRoutes.js
│   │   └── songRoutes.js
│   ├── .env.example
│   ├── .vercelignore
│   ├── app.js                    # Express app export (used by both local server & Vercel)
│   ├── package.json
│   ├── server.js                 # Local development server
│   └── vercel.json
│
├── frontend/                     # Vercel Project 2 (Root Directory: frontend)
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.js         # Axios instance (VITE_API_URL in prod, localhost:1337 in dev)
│   │   │   └── services.js       # authApi, songsApi (auto-chunked >3.5MB), playlistsApi
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── .vercelignore
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.cjs
│   ├── vercel.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

---

## 🛠️ Local Development Setup

### Prerequisites
* **Node.js** (v18+ recommended)
* **MongoDB** (local MongoDB Community Server or MongoDB Atlas cluster)

### 1️⃣ Configure Environment Variables

Create `backend/.env` from `backend/.env.example`:

```env
PORT=1337
MONGO_URI=mongodb://127.0.0.1:27017/music_streaming
MONGO_DB_NAME=music_streaming
JWT_SECRET=replace_with_a_strong_random_secret
CORS_ORIGIN=http://localhost:5173
```

### 2️⃣ Run the Backend

```bash
cd backend
npm install
npm run dev   # or: npm start
```

* API runs on `http://localhost:1337` (health check: `GET /api/v1/health`).

### 3️⃣ Run the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

* App runs on `http://localhost:5173`.

---

## 🚀 Vercel Deployment (Two Separate Projects)

### Project 1 — Backend (`Root Directory: backend`)
* **Install Command**: `npm install`
* **Build Command**: *(leave empty / none)*
* **Environment Variables**:
  * `MONGO_URI`
  * `MONGO_DB_NAME=music_streaming`
  * `JWT_SECRET`
  * `CORS_ORIGIN=https://<your-frontend-domain>.vercel.app`

### Project 2 — Frontend (`Root Directory: frontend`)
* **Framework Preset**: `Vite`
* **Install Command**: `npm install`
* **Build Command**: `npm run build`
* **Output Directory**: `dist`
* **Environment Variables**:
  * `VITE_API_URL=https://<your-backend-domain>.vercel.app`
