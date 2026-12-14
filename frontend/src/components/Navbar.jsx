import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoHome } from "react-icons/go";
import { GiMusicSpell } from "react-icons/gi";
import { FiUpload, FiMenu } from "react-icons/fi";
import { CgPlayList } from "react-icons/cg";
import { BiWindowClose } from "react-icons/bi";

import { useSidebar } from "../context/SidebarContext";
import { useAuth } from "../context/AuthContext";
import "../utils/style.css";

const Navbar = () => {
  const { showMenu, setShowMenu } = useSidebar();
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const toggleMenu = () => setShowMenu((prev) => !prev);
  const closeMenu = () => setShowMenu(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  return (
    <header className="z-50 w-full sticky bg-gray-900 text-white top-0 flex flex-col justify-between items-center py-1 lg:py-5 px-6 lg:px-10 shadow-2xl h-14 lg:h-16">
      <nav className="mx-auto w-full flex justify-between items-center">
        <Link to="/" onClick={closeMenu} className="text-xl font-bold text-white hover:text-[#ffd700] transition-colors">
          MelodyMate
        </Link>

        <button
          type="button"
          onClick={toggleMenu}
          className="lg:hidden p-2 rounded-md text-gray-300 hover:text-white hover:bg-gray-700 transition-colors duration-200"
          aria-label="Toggle Menu"
        >
          <FiMenu size={25} />
        </button>

        {/* Mobile Nav */}
        <div
          className={`lg:hidden text-xl flex flex-col bg-gray-900 w-64 fixed z-50 top-0 p-6 h-screen items-start justify-start space-y-6 pt-20 transition-transform duration-300 ease-in-out shadow-2xl ${
            showMenu ? "right-0 translate-x-0" : "right-0 translate-x-full"
          }`}
        >
          <Link to="/" onClick={closeMenu} className="flex items-center space-x-3 hover:text-[#ffd700]">
            <GoHome />
            <span>Home</span>
          </Link>
          <Link to="/explore" onClick={closeMenu} className="flex items-center space-x-3 hover:text-[#ffd700]">
            <GiMusicSpell />
            <span>Songs</span>
          </Link>
          <Link to="/upload" onClick={closeMenu} className="flex items-center space-x-3 hover:text-[#ffd700]">
            <FiUpload />
            <span>Upload</span>
          </Link>
          <Link to="/playlists" onClick={closeMenu} className="flex items-center space-x-3 hover:text-[#ffd700]">
            <CgPlayList />
            <span>Playlists</span>
          </Link>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              className="bg-[#ffd700] px-5 py-1.5 rounded-md shadow-lg text-[#7d0000] text-sm font-semibold"
            >
              Log Out
            </button>
          ) : (
            <div className="flex flex-col space-y-3 w-full">
              <Link
                to="/login"
                onClick={closeMenu}
                className="bg-[#ffd700] px-5 py-1.5 rounded-md shadow-lg text-[#7d0000] text-sm font-semibold text-center"
              >
                Log In
              </Link>
              <Link
                to="/register"
                onClick={closeMenu}
                className="bg-[#ffd700] px-5 py-1.5 rounded-md shadow-lg text-[#7d0000] text-sm font-semibold text-center"
              >
                Sign Up
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={closeMenu}
            className="flex items-center text-base space-x-2 text-gray-300 hover:text-white pt-4"
          >
            <BiWindowClose />
            <span>Close</span>
          </button>
        </div>

        {/* Desktop Nav */}
        <div className="hidden lg:flex justify-between items-center space-x-8 text-white text-lg">
          <Link to="/" className="flex items-center space-x-2 hover:text-[#ffd700] transition-colors">
            <GoHome />
            <span>Home</span>
          </Link>
          <Link to="/explore" className="flex items-center space-x-2 hover:text-[#ffd700] transition-colors">
            <GiMusicSpell />
            <span>Songs</span>
          </Link>
          <Link to="/upload" className="flex items-center space-x-2 hover:text-[#ffd700] transition-colors">
            <FiUpload />
            <span>Upload</span>
          </Link>
          <Link to="/playlists" className="flex items-center space-x-2 hover:text-[#ffd700] transition-colors">
            <CgPlayList />
            <span>Playlists</span>
          </Link>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              className="bg-[#ffd700] px-5 py-1.5 rounded-xl shadow-lg text-[#7d0000] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              Log Out
            </button>
          ) : (
            <div className="flex items-center space-x-3">
              <Link
                to="/login"
                className="bg-[#ffd700] px-5 py-1.5 rounded-xl shadow-lg text-[#7d0000] text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="bg-[#ffd700] px-5 py-1.5 rounded-xl shadow-lg text-[#7d0000] text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
