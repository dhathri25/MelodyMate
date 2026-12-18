# MelodyMate 🎶

### A Full-Stack Music Streaming, Discovery & Playlist Management Platform

**MelodyMate** is a full-stack music streaming and discovery web application designed to bring regional Indian movie songs, independent music, and live radio together in one unified listening experience.

Built using **React, Vite, Tailwind CSS, Node.js, Express, and MongoDB**, the platform combines multi-source music discovery, cloud-based audio storage, secure authentication, playlist management, and integrated playback.

The application supports direct audio uploads through MongoDB GridFS, range-based streaming, curated Indian movie-song catalogues through YouTube, independent music through Jamendo, and live radio discovery through Radio Browser.

---

## ✨ Key Features

### 🎵 Multi-Source Music Discovery

Discover music from multiple providers within one application.

- **Indian Movie Songs:** Curated Telugu, Tamil, Hindi, Malayalam, and Kannada music through official YouTube music-label playlists.
- **Jamendo:** Independent music discovery and playback through the Jamendo API.
- **Radio Browser:** Discover and stream live radio stations.
- **Personal Library:** Upload, store, stream, and manage personal audio tracks.

### 🎬 Indian Movie Songs Integration

Integrated using **YouTube Data API v3** and the official **YouTube IFrame Player API**.

- Five supported Indian languages:
  - Telugu
  - Tamil
  - Hindi
  - Malayalam
  - Kannada
- Curated registry of 44 official music-label playlists and upload feeds.
- Language-based music discovery.
- Release-era filtering.
- Video thumbnails and channel attribution.
- Video availability and embeddability verification.
- Quota-conscious playlist synchronization.
- Embedded YouTube playback without redirecting users away from MelodyMate.

### 🎧 Unified Music Player

A coordinated playback architecture supporting multiple music sources.

- YouTube embedded playback.
- HTML5 audio playback.
- Seamless switching between supported providers.
- Queue management.
- Next and previous track controls.
- Mixed-source playlists.
- Playback coordination to prevent simultaneous audio sources.
- Responsive player interface.

### ☁️ Cloud Audio Storage & Streaming

- MongoDB GridFS-based audio storage.
- Direct and chunked upload support.
- Audio uploads up to 50 MB.
- Memory-buffered upload processing.
- Automatic chunked uploads for larger files.
- HTTP Range-based streaming.
- Seeking support without downloading the entire audio file.
- Upload session management with TTL-backed metadata.

### 🔐 Authentication & User Management

- User registration and login.
- JWT-based authentication.
- Protected API routes.
- User-specific playlist management.
- Secure authorization middleware.

### 📂 Playlist Management

- Create and manage personal playlists.
- Add and remove songs.
- Support for mixed-source playlists.
- Preserve playback metadata across supported providers.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| File Storage | MongoDB GridFS |
| Authentication | JSON Web Tokens (JWT) |
| HTTP Client | Axios |
| Audio Streaming | HTML5 Audio, HTTP Range Requests |
| Movie Music Catalogue | YouTube Data API v3 |
| Video Playback | YouTube IFrame Player API |
| Independent Music | Jamendo API |
| Live Radio | Radio Browser |
| Deployment | Vercel |

---

## 🏗️ System Architecture

```text
                         MELODY MATE
                              |
                    React + Vite Frontend
                              |
                       Axios API Client
                              |
                       Express Backend
                              |
          +-------------------+-------------------+
          |                   |                   |
       MongoDB             YouTube              Jamendo
          |                Data API              API
          |                   |                   |
     +----+----+         Curated Movie       Independent
     |         |         Song Catalogue        Music
    Users   Playlists
     |
   GridFS
     |
 Personal Audio
     |
 Range-Based
   Streaming

                       Radio Browser API
                              |
                         Live Radio
```

### Multi-Source Playback Architecture

MelodyMate uses separate playback mechanisms depending on the music source:

| Source | Playback Mechanism |
|---|---|
| Personal uploads | HTML5 Audio + GridFS |
| Jamendo | HTML5 Audio |
| Live Radio | HTML5 Audio |
| YouTube | Official YouTube IFrame Player API |

The frontend coordinates these playback engines through a unified player context to manage source switching, queue operations, and playback state.

---

## 📁 Project Structure

```text
MelodyMate-main/
│
├── backend/                         # Vercel Project 1
│   ├── config/
│   │   ├── db.js                    # Cached Mongoose & GridFS connection
│   │   └── curatedYouTubeRegistry.js
│   │
│   ├── controllers/
│   │   ├── authController.js        # Registration and login
│   │   ├── catalogController.js     # Multi-source music catalogue
│   │   ├── playlistController.js    # Playlist CRUD and song management
│   │   └── songController.js        # Upload, delete and streaming
│   │
│   ├── middlewares/
│   │   ├── authMiddleware.js        # JWT verification
│   │   ├── errorMiddleware.js       # Centralized error handling
│   │   └── uploadMiddleware.js      # Multer memory storage
│   │
│   ├── models/
│   │   ├── Playlist.js
│   │   ├── Song.js
│   │   ├── UploadSession.js         # TTL-backed upload metadata
│   │   └── User.js
│   │
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── catalogRoutes.js
│   │   ├── playlistRoutes.js
│   │   └── songRoutes.js
│   │
│   ├── services/
│   │   └── youtubeService.js        # YouTube API integration
│   │
│   ├── .env.example
│   ├── .vercelignore
│   ├── app.js
│   ├── package.json
│   ├── server.js
│   └── vercel.json
│
├── frontend/                        # Vercel Project 2
│   ├── public/
│   │
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.js
│   │   │   └── services.js
│   │   │
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── AudioPlayer.jsx
│   │   │   └── YouTubePlayer.jsx
│   │   │
│   │   ├── context/
│   │   │   └── PlayerContext.jsx
│   │   │
│   │   ├── pages/
│   │   │   ├── Songs.jsx
│   │   │   └── Playlist.jsx
│   │   │
│   │   ├── utils/
│   │   │   └── youtube.js
│   │   │
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   │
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

*Note: The structure highlights the major application modules. Individual files may evolve as development continues.*

---

## 🚀 Local Development Setup

### Prerequisites

- Node.js (v18 or later recommended)
- npm
- MongoDB Community Server or MongoDB Atlas
- YouTube Data API v3 key
- Jamendo API Client ID (if using Jamendo integration)

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd MelodyMate-main
```

### 2. Configure the Backend

```bash
cd backend
npm install
```

Create a `.env` file using `backend/.env.example` as a reference.

Example configuration:

```env
PORT=1337

MONGO_URI=mongodb://127.0.0.1:27017/music_streaming
MONGO_DB_NAME=music_streaming

JWT_SECRET=replace_with_a_strong_random_secret

CORS_ORIGIN=http://localhost:5173

YOUTUBE_API_KEY=your_youtube_api_key
YOUTUBE_REGION_CODE=IN

JAMENDO_CLIENT_ID=your_jamendo_client_id
```

Start the backend:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:1337
```

Health check:

```http
GET /api/v1/health
```

### 3. Configure the Frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:1337
```

Start the frontend:

```bash
npm run dev
```

The application runs at:

```text
http://localhost:5173
```

---

## 🔑 Environment Variables

### Backend

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGO_URI` | MongoDB connection string |
| `MONGO_DB_NAME` | Database name |
| `JWT_SECRET` | JWT signing secret |
| `CORS_ORIGIN` | Permitted frontend origin |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key |
| `YOUTUBE_REGION_CODE` | YouTube region configuration |
| `JAMENDO_CLIENT_ID` | Jamendo API client ID |

### Frontend

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API base URL |

**Security requirements:**

- Never expose backend secrets in frontend environment variables.
- Never commit `.env` files.
- Keep `YOUTUBE_API_KEY` exclusively on the backend.
- Restrict the YouTube API key to YouTube Data API v3.
- Use strong, unique JWT and database credentials.

---

## 🔌 API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Register a user |
| POST | `/api/v1/auth/login` | Authenticate a user |

### Music Catalogue

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/catalog` | Retrieve music catalogue |
| GET | `/api/v1/catalog/youtube/playlists` | Retrieve curated YouTube playlists |
| GET | `/api/v1/catalog/youtube/verify/:videoId` | Verify video availability |
| POST | `/api/v1/catalog/sync/youtube` | Synchronize movie songs |

### Audio and Playlists

The application also provides song upload, streaming, deletion, and playlist management endpoints through the existing song and playlist route modules.

Refer to the backend route files for the complete endpoint definitions and request formats.

---

## 🎬 YouTube Integration Details

The YouTube integration uses two official technologies:

1. **YouTube Data API v3** – Retrieves public playlist and video metadata.
2. **YouTube IFrame Player API** – Provides embedded video playback.

### Synchronization

- Curated playlist registry.
- Playlist-based catalogue synchronization.
- API response caching.
- Duplicate-aware song storage.
- Video availability verification.
- Public and embeddable video filtering.
- API quota-conscious implementation.

### Production Catalogue Synchronization

The local development database and production MongoDB database are separate.

Deploying the application does not automatically copy locally synchronized songs into production.

An authenticated MelodyMate user must trigger the movie-song synchronization through the application.

The synchronization endpoint is protected by JWT authentication.

---

## ☁️ Vercel Deployment

MelodyMate uses two separate Vercel projects.

### Project 1 — Backend

| Setting | Configuration |
|---|---|
| Root Directory | `backend` |
| Framework | Express / Other |
| Install Command | `npm install` |
| Build Command | Leave empty if not required |
| Environment | Production |

Required environment variables:

```env
MONGO_URI=
MONGO_DB_NAME=music_streaming
JWT_SECRET=
CORS_ORIGIN=
YOUTUBE_API_KEY=
YOUTUBE_REGION_CODE=IN
JAMENDO_CLIENT_ID=
```

### Project 2 — Frontend

| Setting | Configuration |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Required environment variable:

```env
VITE_API_URL=https://your-backend-domain.vercel.app
```

After changing environment variables, redeploy the relevant Vercel project.

### Production Verification

After deployment, verify:

- Backend health endpoint.
- Frontend routes.
- Authentication.
- YouTube API configuration.
- Production catalogue synchronization.
- YouTube embedded playback.
- Jamendo and Radio Browser playback.
- Mixed playlist functionality.

---

## 🧪 Testing & Quality Assurance

The Stage 1 YouTube integration was tested locally for:

- Backend syntax and service validation.
- Curated playlist verification.
- Five-language catalogue synchronization.
- Video availability and embeddability filtering.
- API quota error handling.
- Frontend production build.
- Actual YouTube IFrame playback.
- Queue and mixed-playlist behaviour.
- Switching between YouTube, Jamendo, and Live Radio.

Existing authentication, GridFS streaming, and music integrations should also be regression-tested when making changes.

---

## 🔐 Security & Compliance

MelodyMate follows a backend-oriented approach to sensitive configuration.

- JWT-protected operations.
- Backend-only third-party API credentials.
- Environment-based secret management.
- MongoDB-backed application data.
- Authenticated catalogue synchronization.
- No API key exposure in frontend bundles.

### Third-Party Content Policies

YouTube playback uses the official embedded player.

- YouTube advertisements may be displayed.
- Playback remains subject to regional availability.
- The application does not extract YouTube audio.
- The application does not bypass YouTube advertisements.
- Embedded playback must comply with YouTube branding and player requirements.

Jamendo music and live radio streams remain subject to their respective providers' terms and licensing conditions.

---

## 📌 Development Roadmap

### Implemented

- [x] Full-stack React and Express application.
- [x] MongoDB and Mongoose integration.
- [x] JWT authentication.
- [x] Personal audio uploads.
- [x] GridFS audio storage.
- [x] Chunked audio uploads.
- [x] Range-based audio streaming.
- [x] Personal playlist management.
- [x] Jamendo music integration.
- [x] Radio Browser live radio integration.
- [x] Regional Indian music integration.
- [x] YouTube Data API v3 integration.
- [x] Five-language Indian movie-song catalogue.
- [x] Official YouTube embedded playback.
- [x] Multi-source player coordination.
- [x] Mixed-source playlists.

### Future Enhancements

- [ ] Enhanced music recommendations.
- [ ] Advanced music search and discovery.
- [ ] Improved metadata enrichment.
- [ ] Expanded curated music catalogues.
- [ ] Enhanced mobile experience.
- [ ] Better synchronization monitoring.
- [ ] Additional accessibility improvements.

---

## 📜 Third-Party Services

| Service | Purpose |
|---|---|
| [YouTube Data API](https://developers.google.com/youtube/v3) | Video and playlist metadata |
| [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) | Embedded playback |
| [Jamendo API](https://developer.jamendo.com/) | Independent music |
| [Radio Browser](https://www.radio-browser.info/) | Live radio discovery |
| [MongoDB](https://www.mongodb.com/) | Database and GridFS storage |
| [Vercel](https://vercel.com/) | Application hosting |

---

## 🤝 Contributing

Contributions and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Run relevant tests and production builds.
5. Submit a pull request with a clear description.

Please avoid committing secrets, local environment files, database dumps, or generated build directories.

---

## 📄 License

No license has currently been specified for this repository. Add an appropriate license before permitting external redistribution or reuse.

Third-party music, videos, APIs, trademarks, and other content remain subject to their respective owners' terms and licensing conditions.

---

<div align="center">

### 🎶 MelodyMate

**Discover. Listen. Experience.**

*A unified destination for music discovery, personal audio, and live radio.*

</div>
