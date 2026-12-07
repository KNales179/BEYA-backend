import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";

import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { notFound } from "./middlewares/notFound.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

app.disable("x-powered-by");

if (env.NODE_ENV === "production") {
  // The frontend reaches the API through its own domain (a Vercel rewrite), then Render's proxy.
  app.set("trust proxy", env.TRUST_PROXY_HOPS);
}

app.use(helmet());

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
  }),
);

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "TOO_MANY_REQUESTS",
        message: "Too many requests. Please try again later.",
      },
    },
  }),
);

// Small bodies everywhere, except the workspace, which carries a teacher's whole school year.
const smallJson = express.json({ limit: "100kb" });
const workspaceJson = express.json({ limit: "10mb" });
app.use((request, response, next) =>
  request.path.startsWith("/api/v1/workspace")
    ? workspaceJson(request, response, next)
    : smallJson(request, response, next),
);
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(cookieParser());

app.get("/", (_request, response) => {
  response.status(200).json({
    success: true,
    message: "BEYA API is running.",
  });
});

app.use("/api/v1", apiRouter);

app.use(notFound);
app.use(errorHandler);