import jwt from 'jsonwebtoken';
import { signToken, verifyToken } from '../../src/utils/jwt';

describe('jwt utils', () => {
  it('round-trips the user id and exposes an expiry', () => {
    const { token, expiresAt } = signToken('user-123');
    expect(verifyToken(token)).toBe('user-123');
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rejects a token signed with a different secret', () => {
    const forged = jwt.sign({}, 'another-secret-another-secret', { subject: 'user-1' });
    expect(() => verifyToken(forged)).toThrow();
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign({}, process.env.JWT_SECRET as string, {
      subject: 'user-1',
      expiresIn: -10,
    });
    expect(() => verifyToken(expired)).toThrow();
  });

  it('rejects garbage input', () => {
    expect(() => verifyToken('not-a-jwt')).toThrow();
  });
});