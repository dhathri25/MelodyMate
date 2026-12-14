import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../api/services";
import { getErrorMessage } from "../api/client";

const Register = () => {
  const navigate = useNavigate();
  const [inputs, setInputs] = useState({
    fullName: "",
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
      const data = await authApi.register(inputs);
      if (data.status === "success") {
        alert("Registration successful! Please log in.");
        navigate("/login");
      } else {
        setError(data.message || "Registration failed");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed. Please try again."));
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
          Register
        </h1>

        <div className="flex flex-col space-y-4">
          <input
            type="text"
            placeholder="Full Name"
            name="fullName"
            value={inputs.fullName}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            required
            minLength={3}
            onChange={handleChange}
          />
          <input
            type="email"
            placeholder="Email"
            name="email"
            value={inputs.email}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            required
            onChange={handleChange}
          />
          <input
            type="password"
            placeholder="Password (min 6 characters)"
            name="password"
            value={inputs.password}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            required
            minLength={6}
            onChange={handleChange}
          />

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="bg-purple-800 text-white py-2 rounded shadow-md hover:bg-purple-900 font-mono disabled:opacity-50"
          >
            {loading ? "Creating account..." : "Submit"}
          </button>

          <div className="flex justify-center items-center space-x-2 text-sm text-gray-700 pt-2">
            <span>Already have an account?</span>
            <Link to="/login" className="text-purple-800 font-semibold hover:underline">
              Login
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
};

export default Register;
