import { hashPassword, verifyPassword } from '../../src/utils/password';

describe('password utils', () => {
  it('never stores the plain password and verifies the correct one', async () => {
    const hash = await hashPassword('Secret123');
    expect(hash).not.toContain('Secret123');
    expect(await verifyPassword('Secret123', hash)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await hashPassword('Secret123');
    expect(await verifyPassword('Wrong123', hash)).toBe(false);
  });

  it('uses a unique salt for each hash', async () => {
    const [a, b] = await Promise.all([hashPassword('Secret123'), hashPassword('Secret123')]);
    expect(a).not.toBe(b);
  });
});