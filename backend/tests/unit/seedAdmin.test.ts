import bcrypt from 'bcryptjs';
import { seedAdmin } from '../../src/seeds/seedAdmin';
import { FakeUserModel } from '../helpers/FakeUserModel';

describe('seedAdmin', () => {
  const adminInput = {
    name: 'Platform Admin',
    email: 'ADMIN@Example.com',
    password: 'super-secret-admin-password',
    bcryptSaltRounds: 4,
  };

  it('creates an admin user when one does not exist', async () => {
    const userModel = new FakeUserModel();

    const result = await seedAdmin(userModel, adminInput);

    expect(result.created).toBe(true);
    expect(result.user).toEqual({
      id: expect.any(String),
      name: 'Platform Admin',
      email: 'admin@example.com',
      phone: null,
      role: 'admin',
    });

    const stored = await userModel.findByEmail('admin@example.com');
    expect(stored).not.toBeNull();
    expect(stored!.role).toBe('admin');
    expect(await bcrypt.compare(adminInput.password, stored!.passwordHash)).toBe(true);
  });

  it('is idempotent and does not duplicate or throw when run twice', async () => {
    const userModel = new FakeUserModel();

    const first = await seedAdmin(userModel, adminInput);
    const second = await seedAdmin(userModel, adminInput);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.user.id).toBe(first.user.id);
  });
});
