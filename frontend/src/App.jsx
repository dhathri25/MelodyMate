import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";

import Navbar from "./components/Navbar";
import AudioPlayer from "./components/AudioPlayer";
import YouTubePlayer from "./components/YouTubePlayer";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Songs from "./pages/Songs";
import UploadSong from "./pages/UploadSong";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import CreatePlaylist from "./pages/CreatePlaylist";
import Playlist from "./pages/Playlist";

import { AuthProvider } from "./context/AuthContext";
import { SidebarProvider } from "./context/SidebarContext";
import { FetchProvider } from "./context/FetchContext";
import { PlayerProvider } from "./context/PlayerContext";

const Layout = () => {
  return (
    <div className="relative z-0 w-full min-h-screen">
      <Navbar />
      <main>
        <Outlet />
      </main>
      <YouTubePlayer />
      <AudioPlayer />
    </div>
  );
};

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      {
        path: "/",
        element: <Home />,
      },
      {
        path: "/explore",
        element: <Songs />,
      },
      {
        path: "/upload",
        element: (
          <ProtectedRoute>
            <UploadSong />
          </ProtectedRoute>
        ),
      },
      {
        path: "/playlists",
        element: (
          <ProtectedRoute>
            <CreatePlaylist />
          </ProtectedRoute>
        ),
      },
      {
        path: "/playlist/:id",
        element: (
          <ProtectedRoute>
            <Playlist />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/register",
    element: <Register />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPassword />,
  },
  {
    path: "/reset-password/:token",
    element: <ResetPassword />,
  },
]);

const App = () => {
  return (
    <AuthProvider>
      <SidebarProvider>
        <FetchProvider>
          <PlayerProvider>
            <RouterProvider router={router} />
          </PlayerProvider>
        </FetchProvider>
      </SidebarProvider>
    </AuthProvider>
  );
};

export default App;
