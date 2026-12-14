import mongoose from "mongoose";

const DEFAULT_DB_NAME = "music_streaming";

const hasDatabaseInUri = (uri) => {
  try {
    const withoutQuery = uri.split("?")[0];
    const schemeEnd = withoutQuery.indexOf("://");
    if (schemeEnd === -1) return false;
    const afterHosts = withoutQuery.indexOf("/", schemeEnd + 3);
    return afterHosts !== -1 && afterHosts < withoutQuery.length - 1;
  } catch {
    return false;
  }
};

const cached = globalThis.__melodymateMongoose || {
  conn: null,
  promise: null,
};
globalThis.__melodymateMongoose = cached;

export const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is not defined in environment variables");
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const options = {
      bufferCommands: false,
    };
    if (process.env.MONGO_DB_NAME) {
      options.dbName = process.env.MONGO_DB_NAME;
    } else if (!hasDatabaseInUri(mongoUri)) {
      options.dbName = DEFAULT_DB_NAME;
    }

    mongoose.set("strictQuery", false);
    cached.promise = mongoose.connect(mongoUri, options).then((connection) => {
      console.log(`MongoDB connected: ${connection.connection.name}`);
      return connection;
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
};

export const getGridFSBucket = () => {
  if (!mongoose.connection?.db) {
    throw new Error("Database connection is not initialized");
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "uploads",
  });
};
