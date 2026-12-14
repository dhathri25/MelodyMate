import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 1337;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      console.warn("Warning: JWT_SECRET is not set. Authentication routes will fail.");
    }
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
