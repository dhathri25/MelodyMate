import React, { useState } from "react";
import { Link } from "react-router-dom";
import { authApi } from "../api/services";
import { getErrorMessage } from "../api/client";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");
      setSuccess("");
      const data = await authApi.forgotPassword(email.trim());
      setSuccess(
        data.message ||
          "If an account exists for this email, a password reset link has been sent."
      );
      setEmail("");
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to process request. Please try again.")
      );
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
        <h1 className="text-center text-purple-800 text-2xl font-bold underline underline-offset-4 font-mono mb-3">
          Forgot Password
        </h1>
        <p className="text-center text-xs text-gray-600 mb-5">
          Enter your registered email address. If an account exists, we&apos;ll
          send a secure one-time reset link valid for 15 minutes.
        </p>

        <div className="flex flex-col space-y-4">
          <input
            type="email"
            placeholder="Email"
            name="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            required
          />

          {error && <p className="text-red-600 text-sm">{error}</p>}
          {success && (
            <p className="text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2 text-sm">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-purple-800 text-white py-2 rounded shadow-md hover:bg-purple-900 font-mono disabled:opacity-50"
          >
            {loading ? "Sending link..." : "Send Reset Link"}
          </button>

          <div className="flex justify-center items-center space-x-2 text-sm text-gray-700 pt-2">
            <span>Remembered your password?</span>
            <Link
              to="/login"
              className="text-purple-800 font-semibold hover:underline"
            >
              Login
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
};

export default ForgotPassword;
