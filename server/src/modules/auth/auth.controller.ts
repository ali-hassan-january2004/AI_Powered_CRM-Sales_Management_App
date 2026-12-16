import { CookieOptions, Request, Response } from 'express';
import { AUTH_COOKIE_NAME } from '../../config/constants';
import { env } from '../../config/env';
import { getAuthUser } from '../../middleware/authenticate';
import { asyncHandler } from '../../utils/asyncHandler';
import { LoginInput } from './auth.schemas';
import * as authService from './auth.service';

const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
};

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body as LoginInput;
  const { token, expiresAt, user } = await authService.login(email, password);

  res.cookie(AUTH_COOKIE_NAME, token, { ...baseCookieOptions, expires: expiresAt });
  res.json({ success: true, data: { user } });
});

export const logout = (_req: Request, res: Response) => {
  res.clearCookie(AUTH_COOKIE_NAME, baseCookieOptions);
  res.json({ success: true, data: { message: 'Logged out' } });
};

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: getAuthUser(req) } });
});
