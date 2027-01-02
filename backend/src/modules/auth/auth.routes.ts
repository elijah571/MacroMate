import { Router } from 'express';
import { asyncHandler } from '../../shared/http/asyncHandler.js';
import { validateBody } from '../../shared/middleware/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authRateLimiter } from '../../shared/middleware/authRateLimit.js';
import { authController } from './auth.controller.js';
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
  changePasswordSchema,
  changePasswordCodeSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.schemas.js';

/**
 * Auth routes, mounted at /api/v1/auth. The stricter `authRateLimiter` guards
 * the endpoints that can be used to guess credentials or send email. Session
 * upkeep (/refresh, /me, /logout) runs on every app launch, and many phones share
 * one carrier IP, so those use only the global limiter. Public endpoints validate their body; protected endpoints
 * additionally require a valid access token via `authenticate`.
 */
export const authRouter = Router();

// --- Public ---
authRouter.post('/register', authRateLimiter, validateBody(registerSchema), asyncHandler(authController.register));
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), asyncHandler(authController.login));
authRouter.post('/refresh', validateBody(refreshSchema), asyncHandler(authController.refresh));
authRouter.post('/logout', validateBody(logoutSchema), asyncHandler(authController.logout));

// Codes sent by email. /features tells the apps whether email is set up.
authRouter.get('/features', authController.features);
authRouter.post('/verify-email', authRateLimiter, validateBody(verifyEmailSchema), asyncHandler(authController.verifyEmail));
authRouter.post('/resend-verification', authRateLimiter, validateBody(resendVerificationSchema), asyncHandler(authController.resendVerification));
authRouter.post('/forgot-password', authRateLimiter, validateBody(forgotPasswordSchema), asyncHandler(authController.forgotPassword));
authRouter.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), asyncHandler(authController.resetPassword));

// --- Protected ---
authRouter.get('/me', authenticate, asyncHandler(authController.me));
authRouter.get('/sessions', authenticate, asyncHandler(authController.sessions));
authRouter.post('/logout-all', authenticate, asyncHandler(authController.logoutAll));
authRouter.post(
  '/change-password/code',
  authRateLimiter,
  authenticate,
  validateBody(changePasswordCodeSchema),
  asyncHandler(authController.changePasswordCode),
);
authRouter.post(
  '/change-password',
  authRateLimiter,
  authenticate,
  validateBody(changePasswordSchema),
  asyncHandler(authController.changePassword),
);
