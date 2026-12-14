import jwt from "jsonwebtoken";

export const userJwtMiddleware = (req, res, next) => {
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
    req.userId = String(decoded.id);
    return next();
  } catch {
    return res
      .status(401)
      .json({ status: "error", message: "Token is not valid" });
  }
};
