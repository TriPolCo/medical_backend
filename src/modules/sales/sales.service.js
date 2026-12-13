const prisma = require('../../config/prisma');

class SalesService {
  // 1. Create a SINGLE sale entry (Flat object, auto active batch, buyer commission & isOwner)
  async createSale(data) {
    return prisma.$transaction(async (tx) => {
      const crop = await tx.crop.findUnique({ where: { id: data.cropId } });
      if (!crop) throw new Error('Crop not found');

      let activeBatch = await tx.cropBatch.findFirst({
        where: { cropId: data.cropId, isActive: true },
      });

      if (!activeBatch) {
        activeBatch = await tx.cropBatch.create({
          data: {
            cropId: data.cropId,
            batchName: `${crop.name} - General Batch`,
            isActive: true,
          },
        });
      }

      let commissionRate = 10.0;
      if (data.buyerId) {
        const buyer = await tx.buyer.findUnique({ where: { id: data.buyerId } });
        if (buyer && buyer.commissionRate !== null) {
          commissionRate = Number(buyer.commissionRate);
        }
      }

      const packWeight = data.bagWeightKg ?? Number(crop.standardBagKg);
      const netWeight =
        data.bags * packWeight + (data.looseKg || 0) - (data.extraWeightKg || 0);

      if (netWeight <= 0) {
        throw new Error(`Net weight for ${crop.name} must be greater than 0 kg`);
      }

      const isPriced = data.ratePerKg !== undefined && data.ratePerKg !== null;
      let subtotal = null;
      let commissionAmount = null;
      let netPayable = null;
      let itemTotal = null;

      if (isPriced) {
        itemTotal = netWeight * data.ratePerKg;
        subtotal = itemTotal;
        commissionAmount = (subtotal * commissionRate) / 100;
        netPayable = subtotal - commissionAmount;
      }

      const count = await tx.saleEntry.count();
      const year = new Date().getFullYear();
      const entryNumber = `SALE-${year}-${String(count + 1).padStart(4, '0')}`;

      return tx.saleEntry.create({
        data: {
          entryNumber,
          date: data.date ? new Date(data.date) : new Date(),
          buyerId: data.buyerId || null,
          isOwner: Boolean(data.isOwner),
          commissionRate,
          subtotal,
          commissionAmount,
          netPayable,
          isPriced,
          items: {
            create: [
              {
                cropId: data.cropId,
                batchId: activeBatch.id,
                bags: data.bags,
                looseKg: data.looseKg || 0,
                extraWeightKg: data.extraWeightKg || 0,
                netWeightKg: netWeight,
                ratePerKg: data.ratePerKg || null,
                itemTotal,
              },
            ],
          },
        },
        include: {
          buyer: true,
          items: {
            include: {
              crop: true,
              batch: true,
            },
          },
        },
      });
    });
  }

  // 2. Full Update Sale Entry (including isOwner)
  async updateSale(saleId, data) {
    return prisma.$transaction(async (tx) => {
      const sale = await tx.saleEntry.findUnique({
        where: { id: saleId },
        include: { items: true },
      });
      if (!sale) throw new Error('Sale entry not found');

      const lineItem = sale.items[0];
      if (!lineItem) throw new Error('Sale item not found');

      const cropId = data.cropId ?? lineItem.cropId;
      const crop = await tx.crop.findUnique({ where: { id: cropId } });
      if (!crop) throw new Error('Crop not found');

      let batchId = lineItem.batchId;
      if (data.cropId && data.cropId !== lineItem.cropId) {
        let activeBatch = await tx.cropBatch.findFirst({
          where: { cropId, isActive: true },
        });
        if (!activeBatch) {
          activeBatch = await tx.cropBatch.create({
            data: {
              cropId,
              batchName: `${crop.name} - General Batch`,
              isActive: true,
            },
          });
        }
        batchId = activeBatch.id;
      }

      let buyerId = sale.buyerId;
      let commissionRate = Number(sale.commissionRate) || 10.0;

      if (data.buyerId !== undefined) {
        buyerId = data.buyerId;
        if (buyerId) {
          const buyer = await tx.buyer.findUnique({ where: { id: buyerId } });
          commissionRate =
            buyer && buyer.commissionRate !== null ? Number(buyer.commissionRate) : 10.0;
        } else {
          commissionRate = 10.0;
        }
      }

      const bags = data.bags ?? lineItem.bags;
      const looseKg = data.looseKg ?? Number(lineItem.looseKg);
      const extraWeightKg = data.extraWeightKg ?? Number(lineItem.extraWeightKg);

      const previousBagWeight =
        lineItem.bags > 0
          ? (Number(lineItem.netWeightKg) -
              Number(lineItem.looseKg) +
              Number(lineItem.extraWeightKg)) /
            lineItem.bags
          : Number(crop.standardBagKg);

      const packWeight =
        data.bagWeightKg !== undefined
          ? data.bagWeightKg
          : data.cropId && data.cropId !== lineItem.cropId
          ? Number(crop.standardBagKg)
          : previousBagWeight;

      const netWeightKg = bags * packWeight + looseKg - extraWeightKg;
      if (netWeightKg <= 0) {
        throw new Error(`Net weight for ${crop.name} must be greater than 0 kg`);
      }

      const ratePerKg =
        data.ratePerKg !== undefined
          ? data.ratePerKg
          : lineItem.ratePerKg !== null
          ? Number(lineItem.ratePerKg)
          : null;

      const isPriced = ratePerKg !== null && ratePerKg > 0;
      let itemTotal = null;
      let subtotal = null;
      let commissionAmount = null;
      let netPayable = null;

      if (isPriced) {
        itemTotal = netWeightKg * ratePerKg;
        subtotal = itemTotal;
        commissionAmount = (subtotal * commissionRate) / 100;
        netPayable = subtotal - commissionAmount;
      }

      await tx.saleItem.update({
        where: { id: lineItem.id },
        data: {
          cropId,
          batchId,
          bags,
          looseKg,
          extraWeightKg,
          netWeightKg,
          ratePerKg,
          itemTotal,
        },
      });

      return tx.saleEntry.update({
        where: { id: saleId },
        data: {
          date: data.date ? new Date(data.date) : sale.date,
          buyerId,
          isOwner: data.isOwner !== undefined ? Boolean(data.isOwner) : sale.isOwner,
          commissionRate,
          subtotal,
          commissionAmount,
          netPayable,
          isPriced,
        },
        include: {
          buyer: true,
          items: { include: { crop: true, batch: true } },
        },
      });
    });
  }

  // 3. Settle auction rate for this single entry
  async updatePrice(saleId, { ratePerKg }) {
    return prisma.$transaction(async (tx) => {
      const sale = await tx.saleEntry.findUnique({
        where: { id: saleId },
        include: { items: true },
      });
      if (!sale) throw new Error('Sale entry not found');

      const lineItem = sale.items[0];
      if (!lineItem) throw new Error('No crop item found in this entry');

      const netWeight = Number(lineItem.netWeightKg);
      const itemTotal = netWeight * ratePerKg;

      await tx.saleItem.update({
        where: { id: lineItem.id },
        data: {
          ratePerKg,
          itemTotal,
        },
      });

      const commissionRate = Number(sale.commissionRate) || 10.0;
      const commissionAmount = (itemTotal * commissionRate) / 100;
      const netPayable = itemTotal - commissionAmount;

      return tx.saleEntry.update({
        where: { id: saleId },
        data: {
          subtotal: itemTotal,
          commissionAmount,
          netPayable,
          isPriced: true,
        },
        include: {
          buyer: true,
          items: { include: { crop: true } },
        },
      });
    });
  }

  // 4. Get Sales List (Supports today, yesterday, last7days, buyerId, isPriced, isOwner, startDate/endDate)
  async getSales({ filter, buyerId, isPriced, isOwner, startDate, endDate }) {
    const where = {};
    if (buyerId) where.buyerId = buyerId;
    if (isPriced !== undefined) where.isPriced = isPriced === true || isPriced === 'true';
    if (isOwner !== undefined) where.isOwner = isOwner === true || isOwner === 'true';

    const now = new Date();
    if (filter === 'today') {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      where.date = { gte: start, lte: end };
    } else if (filter === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const start = new Date(y);
      start.setHours(0, 0, 0, 0);
      const end = new Date(y);
      end.setHours(23, 59, 59, 999);
      where.date = { gte: start, lte: end };
    } else if (filter === 'last7days') {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      where.date = { gte: start };
    } else if (startDate && endDate) {
      const start =
        startDate.length === 10 ? new Date(`${startDate}T00:00:00.000Z`) : new Date(startDate);
      const end =
        endDate.length === 10 ? new Date(`${endDate}T23:59:59.999Z`) : new Date(endDate);
      where.date = { gte: start, lte: end };
    }

    const sales = await prisma.saleEntry.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        buyer: true,
        items: {
          include: { crop: true },
        },
      },
    });

    return sales.map((s) => {
      const item = s.items[0] || {};
      const bags = item.bags || 0;
      const looseKg = Number(item.looseKg || 0);
      const extraWeightKg = Number(item.extraWeightKg || 0);
      const netWeightKg = Number(item.netWeightKg || 0);
      const bagWeightKg =
        bags > 0
          ? Number(((netWeightKg - looseKg + extraWeightKg) / bags).toFixed(2))
          : Number(item.crop?.standardBagKg || 0);

      return {
        id: s.id,
        entryNumber: s.entryNumber,
        date: s.date,
        buyer: s.buyer ? { id: s.buyer.id, name: s.buyer.name, place: s.buyer.place } : null,
        crop: item.crop ? { id: item.crop.id, name: item.crop.name, emoji: item.crop.emoji } : null,
        bags,
        bagWeightKg,
        looseKg,
        extraWeightKg,
        netWeightKg,
        ratePerKg: item.ratePerKg ? Number(item.ratePerKg) : null,
        isPriced: s.isPriced,
        isOwner: Boolean(s.isOwner),
        commissionRate: Number(s.commissionRate),
        subtotal: s.subtotal ? Number(s.subtotal) : null,
        commissionAmount: s.commissionAmount ? Number(s.commissionAmount) : null,
        netPayable: s.netPayable ? Number(s.netPayable) : null,
      };
    });
  }

  // 5. Delete Sale Entry
  async deleteSale(id) {
    const existing = await prisma.saleEntry.findUnique({ where: { id } });
    if (!existing) throw new Error('Sale entry not found');

    await prisma.saleEntry.delete({ where: { id } });
    return { message: `Sale ${existing.entryNumber} deleted successfully` };
  }
}

module.exports = new SalesService();