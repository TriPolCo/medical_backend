const prisma = require('../../config/prisma');

class BuyerService {
  // 1. Create Buyer
  async createBuyer(data) {
    return prisma.buyer.create({
      data: {
        name: data.name,
        phone: data.phone || null,
        place: data.place || null,
        commissionRate: data.commissionRate ?? 10.0,
        isActive: data.isActive ?? true,
      },
    });
  }

  // 2. Get All Buyers (with search by name/place & filter by active status)
  async getAllBuyers({ search, status }) {
    const where = {};

    // Filter by active/inactive
    if (status === 'active') where.isActive = true;
    if (status === 'inactive') where.isActive = false;

    // Search by name, phone, or mandi place
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { place: { contains: search, mode: 'insensitive' } },
      ];
    }

    return prisma.buyer.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { sales: true }, // Shows total sales made to this buyer
        },
      },
    });
  }

  // 3. Get Single Buyer by ID (includes recent sales history)
  async getBuyerById(id) {
    const buyer = await prisma.buyer.findUnique({
      where: { id },
      include: {
        sales: {
          take: 10,
          orderBy: { date: 'desc' },
          include: {
            items: {
              include: { crop: true },
            },
          },
        },
        _count: {
          select: { sales: true },
        },
      },
    });

    if (!buyer) throw new Error('Buyer not found');
    return buyer;
  }

  // 4. Update Buyer Info & Commission Rate
  async updateBuyer(id, data) {
    const existing = await prisma.buyer.findUnique({ where: { id } });
    if (!existing) throw new Error('Buyer not found');

    return prisma.buyer.update({
      where: { id },
      data,
    });
  }

  // 5. Activate / Deactivate Buyer
  async toggleStatus(id, isActive) {
    const existing = await prisma.buyer.findUnique({ where: { id } });
    if (!existing) throw new Error('Buyer not found');

    return prisma.buyer.update({
      where: { id },
      data: { isActive },
    });
  }

  // 6. Delete Buyer (Safe Delete: Deactivates if sales exist, hard-deletes if fresh)
  async deleteBuyer(id) {
    const buyer = await prisma.buyer.findUnique({
      where: { id },
      include: { _count: { select: { sales: true } } },
    });

    if (!buyer) throw new Error('Buyer not found');

    // If buyer has past mandi sales, deactivate instead of deleting to keep history intact!
    if (buyer._count.sales > 0) {
      await prisma.buyer.update({
        where: { id },
        data: { isActive: false },
      });
      return {
        message: 'Buyer has past sales records. Buyer has been deactivated instead of deleted.',
        deactivated: true,
      };
    }

    // If no sales, safe to delete completely
    await prisma.buyer.delete({ where: { id } });
    return { message: 'Buyer deleted successfully', deleted: true };
  }
}

module.exports = new BuyerService();