import type { Request, Response } from 'express';
import { sendSuccess } from '../../shared/http/response.js';
import { AppError } from '../../shared/errors/AppError.js';
import { authService } from './auth.service.js';
import { serializeUser, type DeviceContext } from './auth.types.js';
import type {
  RegisterInput,
  LoginInput,
  RefreshInput,
  LogoutInput,
  ChangePasswordInput,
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
