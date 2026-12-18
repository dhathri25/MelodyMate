import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import laptopBg from "../assets/laptop.jpg";
import phoneBg from "../assets/phone.jpg";
import { useSidebar } from "../context/SidebarContext";
import { useAuth } from "../context/AuthContext";
import "../utils/style.css";

const Home = () => {
  const { showMenu, setShowMenu } = useSidebar();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (showMenu) setShowMenu(false);
  }, [showMenu, setShowMenu]);

  return (
    <div className="relative w-full min-h-[calc(100vh-4rem)] flex justify-center items-center flex-col overflow-hidden">
      <img
        src={phoneBg}
        alt=""
        aria-hidden="true"
        className="block md:hidden absolute top-0 left-0 w-full h-full object-cover"
      />
      <img
        src={laptopBg}
        alt=""
        aria-hidden="true"
        className="hidden md:block absolute top-0 left-0 w-full h-full object-cover"
      />
      <div className="flex flex-col justify-center items-center text-center px-4 space-y-6 bg-[rgba(0,0,0,0.55)] w-full min-h-[calc(100vh-4rem)] lg:space-y-8 z-10 pb-20">
        <h1 className="text-4xl lg:text-6xl text-white font-extrabold drop-shadow-lg">
          Melody Mate
        </h1>
        <p className="text-white text-xl lg:text-3xl drop-shadow-md max-w-2xl">
          Upload & Listen to your favorite songs
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
          {isAuthenticated ? (
            <Link
              to="/upload"
              className="bg-lime-300 w-36 py-2 rounded-md flex justify-center font-semibold text-[#461e74] hover:bg-lime-200 transition-colors"
            >
              Upload
            </Link>
          ) : (
            <Link
              to="/login"
              className="bg-lime-300 w-36 py-2 rounded-md flex justify-center font-semibold text-[#461e74] hover:bg-lime-200 transition-colors"
            >
              Login
            </Link>
          )}
          <Link
            to="/explore"
            className="bg-lime-300 w-36 py-2 rounded-md flex justify-center font-semibold text-[#461e74] hover:bg-lime-200 transition-colors"
          >
            Stream
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Home;
