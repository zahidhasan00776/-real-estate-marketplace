import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User, USER_ROLES } from '../models/index.js';

const validateAdminEnv = () => {
  const { name, email, password } = env.adminSeed;

  if (!email || email.includes('yourdomain.com')) {
    throw new Error('ADMIN_EMAIL must be configured in backend/.env');
  }
  if (!password || password.startsWith('replace_with_') || password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be configured in backend/.env and be at least 8 characters');
  }

  return {
    name: name || 'Platform Administrator',
    email: email.toLowerCase().trim(),
    password,
  };
};

const seedAdmin = async () => {
  const adminConfig = validateAdminEnv();
  const dbResult = await connectDatabase();

  if (!dbResult.connected) {
    throw new Error(`Cannot seed admin without an active MongoDB connection (${dbResult.reason})`);
  }

  try {
    const existing = await User.findOne({ email: adminConfig.email });

    if (existing) {
      if (existing.role === USER_ROLES.ADMIN) {
        console.log('[Seed] Admin account already exists. Skipping.');
        return;
      }
      throw new Error(
        `A non-admin account (${existing.role}) already uses ${adminConfig.email}. Aborting seed.`
      );
    }

    const admin = await User.create({
      name: adminConfig.name,
      email: adminConfig.email,
      password: adminConfig.password,
      role: USER_ROLES.ADMIN,
      isActive: true,
      isVerified: true,
    });

    console.log('[Seed] Created initial administrator account.');
  } finally {
    await disconnectDatabase();
  }
};

seedAdmin()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('[Seed] Admin seed failed', { name: error.name, code: error.code || 'SEED_FAILED' });
    process.exit(1);
  });
