import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

/** Token carries only the user id (`sub`). Role and active status are always read from the DB. */
export function signToken(userId: string) {
  const token = jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, expiresAt: new Date(exp * 1000) };
}

/** Returns the user id, or throws if the token is invalid, tampered with or expired. */
export function verifyToken(token: string): string {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  if (typeof payload === 'string' || !payload.sub) {
    throw new Error('Invalid token payload');
  }
  return payload.sub;
}