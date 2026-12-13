const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');

class AuthService {
  async register({ name, phone, password, role }) {
    const existing = await prisma.admin.findUnique({ where: { phone } });
    if (existing) throw new Error('Phone number is already registered');

    const hashedPassword = await bcrypt.hash(password, 10);
    return prisma.admin.create({
      data: {
        name,
        phone,
        password: hashedPassword,
        role: role || 'ADMIN',
      },
      select: { id: true, name: true, phone: true, role: true, createdAt: true },
    });
  }

  async getAllAdmins() {
    return prisma.admin.findMany({
      select: { id: true, name: true, phone: true, role: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async login({ phone, password }) {
    let admin = await prisma.admin.findUnique({ where: { phone } });

    if (!admin && phone === '9876543210') {
      console.log('🌱 Initializing Super Admin (Kanhnu Polai) on first login...');
      const hashedPassword = await bcrypt.hash('Polai79@79', 10);
      admin = await prisma.admin.create({
        data: {
          name: 'Kanhnu Polai',
          phone: '9876543210',
          password: hashedPassword,
          role: 'SUPER_ADMIN',
        },
      });
    }

    if (!admin) {
      throw new Error('Invalid phone number or password');
    }

    let isMatch = false;
    if (admin.password.startsWith('$2a$') || admin.password.startsWith('$2b$')) {
      isMatch = await bcrypt.compare(password, admin.password);
    } else {
      isMatch = password === admin.password;
      if (isMatch) {
        const hashed = await bcrypt.hash(password, 10);
        await prisma.admin.update({ where: { id: admin.id }, data: { password: hashed } });
      }
    }

    if (!isMatch) {
      throw new Error('Invalid phone number or password');
    }

    const token = jwt.sign(
      { id: admin.id, phone: admin.phone, role: admin.role },
      process.env.JWT_SECRET || 'trioharvest_jwt_secret_2026',
      { expiresIn: '30d' }
    );

    return {
      token,
      admin: {
        id: admin.id,
        name: admin.name,
        phone: admin.phone,
        role: admin.role,
      },
    };
  }
}

module.exports = new AuthService();