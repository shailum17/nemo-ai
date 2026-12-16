import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rate from "@fastify/rate-limit";
import { z } from "zod";
import {
  stateSchema,
  monthSchema,
  monthNow,
} from "../../../packages/shared/src/index.js";
import { fail, openStore } from "./store.js";
import { statement } from "./services/statement.js";
import { finance } from "./services/finance.js";
import { reply } from "./services/chat.js";
const creds = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  password: z.string().min(8).max(128),
});
export function buildApp(path = process.env.DB_PATH || "nemo.sqlite") {
  const app = Fastify({ bodyLimit: 8 * 1024 * 1024 });
  const store = openStore(path);
  app.addHook("onClose", async () => store.close());
  app.register(cors, {
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE"],
    origin:
      process.env.WEB_ORIGIN || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  });
  app.register(rate, { max: 240, timeWindow: 60000 });
  app.register(multipart, { limits: { files: 1, fileSize: 8 * 1024 * 1024 } });
  app.setErrorHandler((err: Error & { statusCode?: number }, _, res) => {
    if (err instanceof z.ZodError)
      return res
        .code(400)
        .send({
          message: "Check " + err.issues[0].path.join(" ") + " and try again.",
        });
    const status = err.statusCode ?? 500;
    res
      .code(status)
      .send({
        message:
          status >= 500
            ? "Something went wrong. Please retry."
            : status === 413
              ? "File is too large. Choose a PDF under 8 MB."
              : err.message,
      });
  });
  app.get("/health", async () => ({
    ok: true,
    cloud: store.cloud,
    ai: !!process.env.AI_API_KEY,
  }));
  const auth = { config: { rateLimit: { max: 15, timeWindow: 60000 } } };
  app.post("/signup", auth, async (req) => {
    const { name, email, password } = creds
      .extend({ name: z.string().trim().min(1).max(80) })
      .parse(req.body);
    return store.signup(email, password, name);
  });
  app.post("/login", auth, async (req) => {
    const { email, password } = creds.parse(req.body);
    return store.login(email, password);
  });
  app.post("/demo", auth, async () => store.demo());
  app.register(async (api) => {
    const owners = new WeakMap<object, string>();
    api.addHook("onRequest", async (req) => {
      const header = req.headers.authorization;
      if (!header?.startsWith("Bearer ")) fail(401, "Please sign in.");
      owners.set(req, await store.verify(header.slice(7)));
    });
    const id = (req: object) => owners.get(req)!;
    api.get("/workspace", (req) => store.read(id(req)));
    api.put("/workspace", (req) =>
      store.write(
        id(req),
        z
          .object({
            version: z.number().int().nonnegative(),
            data: stateSchema,
          })
          .parse(req.body),
      ),
    );
    api.get("/dashboard", async (req) =>
      finance(
        (await store.read(id(req))).data,
        z.object({ month: monthSchema.default(monthNow()) }).parse(req.query)
          .month,
      ),
    );
    api.post("/statements/process", async (req) => {
      const pdf = await req.file();
      if (!pdf) fail(400, "Choose a PDF first.");
      return statement(await pdf.toBuffer());
    });
    api.post("/chat/:id", async (req) => {
      const chatId = z.object({ id: z.string() }).parse(req.params).id;
      const { question, month } = z
        .object({
          question: z.string().trim().min(1).max(500),
          month: monthSchema.default(monthNow()),
        })
        .parse(req.body);
      const { data } = await store.read(id(req));
      const history =
        data.chats.find((c) => c.id === chatId)?.messages.slice(-20) ?? [];
      return reply(data, question, history, month);
    });
    api.post("/password", auth, async (req) => {
      const { current, password } = z
        .object({
          current: z.string().max(128),
          password: creds.shape.password,
        })
        .parse(req.body);
      return store.password(id(req), current, password);
    });
    api.post("/logout", async (req) => {
      await store.logout(req.headers.authorization!.slice(7), id(req));
      return { ok: true };
    });
    api.delete("/account", async (req) => {
      await store.remove(id(req));
      return { ok: true };
    });
  });
  return app;
}
