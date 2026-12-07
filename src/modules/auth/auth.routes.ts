import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  forgotPasswordHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  revokeOthersHandler,
  revokeSessionHandler,
  sessionsHandler,
  verifyEmailHandler,
  login,
  logout,
  me,
  refresh,
  register,
} from "./auth.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    error: {
      code: "TOO_MANY_AUTHENTICATION_ATTEMPTS",
      message:
        "Too many authentication attempts. Try again later.",
    },
  },
});

const refreshLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

authRouter.post("/register", authLimiter, register);
authRouter.post("/login", authLimiter, login);
authRouter.post("/refresh", refreshLimiter, refresh);
authRouter.post("/logout", logout);
authRouter.get("/me", authenticate, me);
authRouter.post("/verify-email", authLimiter, verifyEmailHandler);
authRouter.post("/resend-verification", authenticate, resendVerificationHandler);
authRouter.post("/forgot-password", authLimiter, forgotPasswordHandler);
authRouter.post("/reset-password", authLimiter, resetPasswordHandler);
authRouter.get("/sessions", authenticate, sessionsHandler);
authRouter.delete("/sessions/:id", authenticate, revokeSessionHandler);
authRouter.post("/sessions/revoke-others", authenticate, revokeOthersHandler);
