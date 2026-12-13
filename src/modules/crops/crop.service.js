const prisma = require('../../config/prisma');

class CropService {
  // 1. Create a Crop and automatically create its first active planting batch
  async createCrop(data) {
    const existing = await prisma.crop.findUnique({ where: { name: data.name } });
    if (existing) throw new Error(`Crop '${data.name}' already exists`);

    return prisma.$transaction(async (tx) => {
      // Create Crop
      const crop = await tx.crop.create({
        data: {
          name: data.name,
          emoji: data.emoji || '🌱',
          standardBagKg: data.standardBagKg ?? 25.0,
        },
      });

      // Automatically create the initial Active Planting Batch
      const batchName = data.batchName || `${data.name} - ${new Date().toLocaleString('default', { month: 'short' })} ${new Date().getFullYear()} Planting`;
      const batch = await tx.cropBatch.create({
        data: {
          cropId: crop.id,
          batchName,
          growingCost: data.initialGrowingCost ?? 0.0,
          isActive: true,
        },
      });

      return { ...crop, activeBatch: batch };
    });
  }

  // 2. Get All Crops with their current Active Batch
  async getAllCrops({ search }) {
    const where = {};
    if (search) {
      where.name = { contains: search, mode: 'insensitive' };
    }

    const crops = await prisma.crop.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        batches: {
          where: { isActive: true },
          take: 1, // Current active batch
        },
        _count: {
          select: { batches: true, saleItems: true },
        },
      },
    });

    // Format output with current active batch details
    return crops.map((c) => ({
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      standardBagKg: Number(c.standardBagKg),
      activeBatch: c.batches[0] || null,
      totalBatches: c._count.batches,
      totalSalesCount: c._count.saleItems,
      createdAt: c.createdAt,
    }));
  }

  // 3. Get Single Crop by ID (includes all past & current planting batches)
  async getCropById(id) {
    const crop = await prisma.crop.findUnique({
      where: { id },
      include: {
        batches: {
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: { saleItems: true },
        },
      },
    });

    if (!crop) throw new Error('Crop not found');
    return crop;
  }

  // 4. Update Crop details (name, emoji, bag weight)
  async updateCrop(id, data) {
    const existing = await prisma.crop.findUnique({ where: { id } });
    if (!existing) throw new Error('Crop not found');

    return prisma.crop.update({
      where: { id },
      data,
    });
  }

  // 5. Delete Crop (Safe check: prevent delete if sales history exists)
  async deleteCrop(id) {
    const crop = await prisma.crop.findUnique({
      where: { id },
      include: { _count: { select: { saleItems: true } } },
    });

    if (!crop) throw new Error('Crop not found');

    if (crop._count.saleItems > 0) {
      throw new Error(`Cannot delete '${crop.name}'. There are ${crop._count.saleItems} recorded sales linked to it.`);
    }

    await prisma.crop.delete({ where: { id } });
    return { message: `Crop '${crop.name}' deleted successfully`, deleted: true };
  }

  // 6. Start a New Planting Batch for an existing Crop (e.g. Brinjal planted again in Oct)
  async addBatch(cropId, data) {
    const crop = await prisma.crop.findUnique({ where: { id: cropId } });
    if (!crop) throw new Error('Crop not found');

    return prisma.$transaction(async (tx) => {
      // Deactivate all previous batches for this crop
      await tx.cropBatch.updateMany({
        where: { cropId, isActive: true },
        data: { isActive: false, harvestEnd: new Date() },
      });

      // Create new batch as the active one
      return tx.cropBatch.create({
        data: {
          cropId,
          batchName: data.batchName,
          growingCost: data.growingCost ?? 0.0,
          isActive: true,
          plantingDate: data.plantingDate ? new Date(data.plantingDate) : new Date(),
          notes: data.notes || null,
        },
      });
    });
  }

  // 7. Update an existing Batch (e.g. add fertilizer/labor expense to growingCost)
  async updateBatch(batchId, data) {
    const existing = await prisma.cropBatch.findUnique({ where: { id: batchId } });
    if (!existing) throw new Error('Batch not found');

    return prisma.cropBatch.update({
      where: { id: batchId },
      data,
    });
  }
}

module.exports = new CropService();