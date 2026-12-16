import "dotenv/config";
import { buildApp } from "./app.js";
const app = buildApp();
const url = await app.listen({
  port: Number(process.env.PORT || 8080),
  host: process.env.HOST || "127.0.0.1",
});
console.log("Nemo API listening at", url);
