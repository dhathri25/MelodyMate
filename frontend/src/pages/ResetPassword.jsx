import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { authApi } from "../api/services";
import { getErrorMessage } from "../api/client";

const ResetPassword = () => {
  const { token } = useParams();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError("Password must include at least one letter and one number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const data = await authApi.resetPassword({
        token,
        password,
        confirmPassword,
      });
      setSuccess(
        data.message ||
          "Password reset successfully. Please log in with your new password."
      );
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        getErrorMessage(err, "Reset link is invalid or has expired.")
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
          Reset Password
        </h1>
        <p className="text-center text-xs text-gray-600 mb-5">
          Choose a strong password with at least 8 characters, including a
          letter and a number.
        </p>

        <div className="flex flex-col space-y-4">
          <input
            type="password"
            placeholder="New Password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            autoComplete="new-password"
            required
          />
          <input
            type="password"
            placeholder="Confirm New Password"
            name="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="border border-blue-900/40 outline-none rounded px-3 h-10 text-gray-900 focus:border-purple-800"
            autoComplete="new-password"
            required
          />

          {error && <p className="text-red-600 text-sm">{error}</p>}
          {success && (
            <p className="text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2 text-sm">
              {success}
            </p>
          )}

          {!success && (
            <button
              type="submit"
              disabled={loading}
              className="bg-purple-800 text-white py-2 rounded shadow-md hover:bg-purple-900 font-mono disabled:opacity-50"
            >
              {loading ? "Updating..." : "Reset Password"}
            </button>
          )}

          <div className="flex justify-center items-center space-x-2 text-sm text-gray-700 pt-2">
            <Link
              to="/login"
              className="text-purple-800 font-semibold hover:underline"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
};

export default ResetPassword;
