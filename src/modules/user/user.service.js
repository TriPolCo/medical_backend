const prisma = require('../../config/prisma');

class UserService {
  async getCustomerByPhone(phone) {
    return await prisma.customer.findUnique({
      where: { phone: phone.trim() },
      include: {
        invoices: {
          include: { items: { include: { medicine: true, batch: true } } },
          orderBy: { createdAt: 'desc' }
        }
      }
    });
  }

  async getAllCustomers() {
    return await prisma.customer.findMany({
      include: { _count: { select: { invoices: true } } },
      orderBy: { createdAt: 'desc' }
    });
  }
}

module.exports = new UserService();