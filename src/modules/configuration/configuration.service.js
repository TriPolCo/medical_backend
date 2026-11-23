const prisma = require('../../config/prisma');

class ConfigurationService {
  async getAllBrands() {
    return await prisma.brand.findMany({
      include: { _count: { select: { medicines: true } } },
      orderBy: { name: 'asc' }
    });
  }

  async createBrand(data) {
    return await prisma.brand.create({ data });
  }

  async updateBrand(id, data) {
    return await prisma.brand.update({ where: { id }, data });
  }

  async deleteBrand(id) {
    return await prisma.brand.delete({ where: { id } });
  }
}

module.exports = new ConfigurationService();