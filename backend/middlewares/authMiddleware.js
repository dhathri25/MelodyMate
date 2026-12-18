import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const userJwtMiddleware = async (req, res, next) => {
  const authHeader = req.header("authorization");
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;
  const token = req.header("x-auth-token") || bearerToken;

  if (!token) {
    return res
      .status(401)
      .json({ status: "error", message: "No token, authorization denied" });
  }

  if (!process.env.JWT_SECRET) {
    return res
      .status(500)
      .json({ status: "error", message: "Server JWT configuration missing" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = String(decoded.id);

    const user = await User.findById(userId)
      .select("passwordChangedAt")
      .lean();
    if (!user) {
      return res
        .status(401)
        .json({ status: "error", message: "Token is not valid" });
    }

    if (user.passwordChangedAt && decoded.iat) {
      const changedAtSeconds = Math.floor(
        new Date(user.passwordChangedAt).getTime() / 1000
      );
      if (decoded.iat < changedAtSeconds) {
        return res.status(401).json({
          status: "error",
          message: "Session expired after password reset. Please log in again.",
        });
      }
    }

    req.userId = userId;
    return next();
  } catch {
    return res
      .status(401)
      .json({ status: "error", message: "Token is not valid" });
  }
};
