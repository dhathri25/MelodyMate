import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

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
