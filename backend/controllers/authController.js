import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  isResendConfigured,
  resolveFrontendBaseUrl,
  sendPasswordResetEmail,
} from "../services/emailService.js";

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const generateToken = (id) => {
  if (!process.env.JWT_SECRET) {
    const error = new Error("Server JWT configuration missing");
    error.statusCode = 500;
    throw error;
  }
  return jwt.sign({ id: String(id) }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

export const hashResetToken = (rawToken = "") =>
  crypto.createHash("sha256").update(String(rawToken)).digest("hex");

export const validatePasswordStrength = (password = "") => {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters long";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include at least one letter and one number";
  }
  return "";
};

const GENERIC_FORGOT_MESSAGE =
  "If an account exists for this email, a password reset link has been sent.";

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
export const login = async (req, res, next) => {
  try {
    const rawEmail = req.body.email?.trim();
    const password = req.body.password;

    if (!rawEmail || !password) {
      return res
        .status(400)
        .json({ status: "error", message: "Please provide email and password" });
    }

    // Match exact lowercase first, and fall back to case-insensitive lookup for legacy accounts
    const normalizedEmail = rawEmail.toLowerCase();
    const user =
      (await User.findOne({ email: normalizedEmail })) ||
      (await User.findOne({
        email: new RegExp(`^${escapeRegExp(rawEmail)}$`, "i"),
      }));

    if (!user) {
      return res
        .status(401)
        .json({ status: "error", message: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ status: "error", message: "Invalid email or password" });
    }

    return res.status(200).json({
      status: "success",
      message: "User logged in",
      token: generateToken(user._id),
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Register a new user
// @route   POST /api/v1/auth/register
// @access  Public
export const register = async (req, res, next) => {
  try {
    const fullName = req.body.fullName?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!fullName || !email || !password) {
      return res
        .status(400)
        .json({ status: "error", message: "Please fill in all fields" });
    }

    if (password.length < 6) {
      return res.status(400).json({
        status: "error",
        message: "Password must be at least 6 characters long",
      });
    }

    const userExists = await User.findOne({
      email: new RegExp(`^${escapeRegExp(email)}$`, "i"),
    });
    if (userExists) {
      return res
        .status(409)
        .json({ status: "error", message: "User already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    await User.create({
      fullName,
      email,
      password: hashedPassword,
    });

    return res.status(201).json({
      status: "success",
      message: "User registered successfully",
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Request a password reset email (anti-enumeration generic response)
// @route   POST /api/v1/auth/forgot-password
// @access  Public
export const forgotPassword = async (req, res, next) => {
  try {
    const rawEmail = req.body.email?.trim();
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return res
        .status(400)
        .json({ status: "error", message: "Please provide a valid email address" });
    }

    const normalizedEmail = rawEmail.toLowerCase();
    const user =
      (await User.findOne({ email: normalizedEmail })) ||
      (await User.findOne({
        email: new RegExp(`^${escapeRegExp(rawEmail)}$`, "i"),
      }));

    if (user && isResendConfigured()) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashResetToken(rawToken);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpiresAt = expiresAt;
      await user.save();

      const resetUrl = `${resolveFrontendBaseUrl()}/reset-password/${rawToken}`;

      try {
        await sendPasswordResetEmail({
          toEmail: user.email,
          fullName: user.fullName,
          resetUrl,
        });
      } catch {
        // Clear token if email delivery fails, while keeping generic response
        user.resetPasswordTokenHash = undefined;
        user.resetPasswordExpiresAt = undefined;
        await user.save();
      }
    }

    return res.status(200).json({
      status: "success",
      message: GENERIC_FORGOT_MESSAGE,
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Reset password using a one-time hashed token
// @route   POST /api/v1/auth/reset-password
// @access  Public
export const resetPassword = async (req, res, next) => {
  try {
    const rawToken = req.body.token?.trim();
    const password = req.body.password;
    const confirmPassword = req.body.confirmPassword;

    if (!rawToken || !/^[a-f0-9]{64}$/i.test(rawToken)) {
      return res.status(400).json({
        status: "error",
        message: "Reset link is invalid or has expired",
      });
    }

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      return res.status(400).json({ status: "error", message: strengthError });
    }

    if (password !== confirmPassword) {
      return res
        .status(400)
        .json({ status: "error", message: "Passwords do not match" });
    }

    const tokenHash = hashResetToken(rawToken);
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select("+resetPasswordTokenHash +resetPasswordExpiresAt");

    if (!user) {
      return res.status(400).json({
        status: "error",
        message: "Reset link is invalid or has expired",
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.passwordChangedAt = new Date();
    // Immediately delete one-time reset token
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
    await user.save();

    return res.status(200).json({
      status: "success",
      message: "Password reset successfully. Please log in with your new password.",
    });
  } catch (error) {
    return next(error);
  }
};
