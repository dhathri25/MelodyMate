import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AiOutlineLogin } from "react-icons/ai";
import { authApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [inputs, setInputs] = useState({
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setInputs((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");
      const data = await authApi.login(inputs);
      if (data.status === "success" && data.token) {
        login(data.token);
        const redirectTo = location.state?.from?.pathname || "/";
        navigate(redirectTo, { replace: true });
      } else {
        setError(data.message || "Invalid login response");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Login failed. Please check your credentials."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen flex justify-center items-center bg-slate-900 px-4">
      <form
        className="bg-white flex flex-col px-6 py-10 shadow-2xl rounded-xl w-full max-w-sm"
        onSubmit={handleSubmit}
      >
        <h1 className="text-center text-purple-800 text-2xl font-bold underline underline-offset-4 font-mono mb-4">
          Login
        </h1>

        <div className="flex flex-col space-y-4">
          <input
            type="email"
            placeholder="Email"
            name="email"
            value={inputs.email}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            onChange={handleChange}
            required
          />
          <input
            type="password"
            placeholder="Password"
            name="password"
            value={inputs.password}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            onChange={handleChange}
            required
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs text-purple-800 font-medium hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="flex justify-center items-center space-x-2 bg-purple-800 text-white py-2 rounded shadow-md hover:bg-purple-900 font-mono disabled:opacity-50"
          >
            <span>{loading ? "Logging in..." : "Login"}</span>
            <AiOutlineLogin />
          </button>

          <div className="flex justify-center items-center space-x-2 text-sm text-gray-700 pt-2">
            <span>Don&apos;t have an account?</span>
            <Link to="/register" className="text-purple-800 font-semibold hover:underline">
              Register
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Login;
