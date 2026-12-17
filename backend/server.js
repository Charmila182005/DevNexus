require("dotenv").config();

const connectDB = require("./src/config/db");

const DEFAULT_PORT = 5000;

function getPort() {
  const configuredPort = process.env.PORT;
  const port = configuredPort ? Number(configuredPort) : DEFAULT_PORT;

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  return port;
}

async function startServer() {
  const port = getPort();
  const app = require("./src/app");

  await connectDB();
  console.log("MongoDB connected successfully.");

  const server = app.listen(port);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("listening", resolve);
  });

  console.log(`DevNexus API listening on port ${port}.`);
}

startServer().catch((error) => {
  const message = error && error.message;

  if (
    typeof message === "string" &&
    (message.startsWith("Missing required environment variable:") ||
      message.startsWith("PORT ") ||
      message.startsWith("CLIENT_URL "))
  ) {
    console.error(message);
  } else {
    console.error(
      `Server startup failed (${error && error.name ? error.name : "Error"}). Check MongoDB availability and backend configuration.`
    );
  }

  process.exit(1);
});