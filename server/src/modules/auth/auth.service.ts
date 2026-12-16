import { AppError } from '../../utils/AppError';
import { signToken } from '../../utils/jwt';
import { hashPassword, verifyPassword } from '../../utils/password';
import { usersRepository } from '../users/users.repository';
import { toPublicUser } from '../users/users.types';

let dummyHash: string | undefined;
async function getDummyHash() {
  dummyHash ??= await hashPassword('not-a-real-password');
  return dummyHash;
}

export async function login(email: string, password: string) {
  const user = await usersRepository.findByEmail(email);

  // Always run one bcrypt comparison so response time does not reveal whether the email exists.
  const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));

  if (!user || !valid) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw new AppError(
      403,
      'Your account has been deactivated. Contact an administrator.',
      'ACCOUNT_DEACTIVATED',
    );
  }

  const { token, expiresAt } = signToken(user.id);
  return { token, expiresAt, user: toPublicUser(user) };
}