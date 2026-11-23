const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');

class AuthService {
  async register({ name, email, password, role }) {
    const existing = await prisma.staffUser.findUnique({ where: { email } });
    if (existing) throw new Error('Email is already registered');

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.staffUser.create({
      data: { name, email, password: hashedPassword, role: role || 'ADMIN' },
      select: { id: true, name: true, email: true, role: true, createdAt: true }
    });
    return user;
  }

  async login({ email, password }) {
    const user = await prisma.staffUser.findUnique({ where: { email } });
    if (!user) throw new Error('Invalid email or password');

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new Error('Invalid email or password');

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'medicyan_jwt_secret',
      { expiresIn: '7d' }
    );

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    };
  }
}

module.exports = new AuthService();