import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/http/response.js';
import { AppError } from '../../shared/errors/AppError.js';
import { emailEnabled } from '../../shared/email/mailer.js';
import { authService } from './auth.service.js';
import { serializeUser, type DeviceContext } from './auth.types.js';
import type {
  RegisterInput,
  LoginInput,
  RefreshInput,
  LogoutInput,
  ChangePasswordInput,
  ChangePasswordCodeInput,
  VerifyEmailInput,
  ResendVerificationInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from './auth.schemas.js';

/** Extracts device metadata from the request for session/device management. */
function deviceContext(req: Request): DeviceContext {
  const header = req.headers['x-device-name'];
  const deviceName = Array.isArray(header) ? header[0] : header;
  return { userAgent: req.headers['user-agent'], deviceName };
}

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const session = await authService.register(req.body as RegisterInput, deviceContext(req));
    sendSuccess(res, session, { status: 201, message: 'Account created successfully' });
  },

  async login(req: Request, res: Response): Promise<void> {
    const session = await authService.login(req.body as LoginInput, deviceContext(req));
    sendSuccess(res, session, { message: 'Logged in successfully' });
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const { refreshToken } = req.body as RefreshInput;
    const session = await authService.refresh(refreshToken, deviceContext(req));
    sendSuccess(res, session, { message: 'Session refreshed' });
  },

  async logout(req: Request, res: Response): Promise<void> {
    const { refreshToken } = req.body as LogoutInput;
    await authService.logout(refreshToken);
    sendSuccess(res, null, { message: 'Logged out successfully' });
  },

  async logoutAll(req: Request, res: Response): Promise<void> {
    if (!req.user) throw AppError.unauthorized();
    const count = await authService.logoutAll(req.user.id);
    sendSuccess(res, { revokedSessions: count }, { message: 'Logged out from all devices' });
  },

  async me(req: Request, res: Response): Promise<void> {
    if (!req.user) throw AppError.unauthorized();
    const user = await authService.getMe(req.user.id);
    sendSuccess(res, { user: serializeUser(user) });
  },

  features(_req: Request, res: Response): void {
    sendSuccess(res, { email: emailEnabled });
  },

  async verifyEmail(req: Request, res: Response): Promise<void> {
    const { email, code } = req.body as VerifyEmailInput;
    await authService.verifyEmail(email, code);
    sendSuccess(res, { verified: true }, { message: 'Email verified' });
  },

  // These two answer the same way whether or not the account exists.
  async resendVerification(req: Request, res: Response): Promise<void> {
    await authService.resendVerification((req.body as ResendVerificationInput).email);
    sendSuccess(res, null, { message: 'If that account needs verifying, a code is on its way' });
  },

  async forgotPassword(req: Request, res: Response): Promise<void> {
    await authService.forgotPassword((req.body as ForgotPasswordInput).email);
    sendSuccess(res, null, { message: 'If that account exists, a code is on its way' });
  },

  async resetPassword(req: Request, res: Response): Promise<void> {
    await authService.resetPassword(req.body as ResetPasswordInput);
    sendSuccess(res, null, { message: 'Password changed. Log in with your new password.' });
  },

  async changePasswordCode(req: Request, res: Response): Promise<void> {
    if (!req.user) throw AppError.unauthorized();
    await authService.sendChangePasswordCode(req.user.id, (req.body as ChangePasswordCodeInput).currentPassword);
    sendSuccess(res, null, { message: 'We emailed you a code' });
  },

  async changePassword(req: Request, res: Response): Promise<void> {
    if (!req.user) throw AppError.unauthorized();
    await authService.changePassword(req.user.id, req.body as ChangePasswordInput);
    sendSuccess(res, null, { message: 'Password changed successfully' });
  },

  async sessions(req: Request, res: Response): Promise<void> {
    if (!req.user) throw AppError.unauthorized();
    const sessions = await authService.getSessions(req.user.id);
    sendSuccess(res, { sessions });
  },
};
