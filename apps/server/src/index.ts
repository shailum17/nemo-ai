import "dotenv/config";
import { buildApp } from "./app.js";
const app = buildApp();
const url = await app.listen({
  port: Number(process.env.PORT || 8080),
  host:
    process.env.RENDER === "true" ? "0.0.0.0" : process.env.HOST || "127.0.0.1",
});
// Fastify can return a loopback URL even when the socket binds to all interfaces.
const address = app.server.address();
if (address && typeof address !== "string") {
  const host =
    address.family === "IPv6" ? `[${address.address}]` : address.address;
  console.log(`Nemo API listening at http://${host}:${address.port}`);
} else {
  console.log("Nemo API listening at", url);
}
