const mongoose = require("mongoose");

async function connectDB() {
  const mongoUri = process.env.MONGODB_URI;

  if (typeof mongoUri !== "string" || !mongoUri.trim()) {
    throw new Error("Missing required environment variable: MONGODB_URI");
  }

  await mongoose.connect(mongoUri.trim());
  return mongoose.connection;
}

module.exports = connectDB;
