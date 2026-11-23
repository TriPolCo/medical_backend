const prisma = require('../../config/prisma');

class SalesService {
  async generateInvoice(payload) {
    const { customerPhone, customerName, doctorName, paymentMethod, items, discountPercent } = payload;

    return await prisma.$transaction(async (tx) => {
      // 1. Auto-create or find Customer by phone
      const customer = await tx.customer.upsert({
        where: { phone: customerPhone.trim() },
        update: { name: customerName?.trim() || 'Walk-in Customer' },
        create: {
          phone: customerPhone.trim(),
          name: customerName?.trim() || 'Walk-in Customer'
        }
      });

      let subtotal = 0;
      let totalProfit = 0;
      const invoiceItemsData = [];

      // 2. Validate and deduct stock for each specific batch
      for (const item of items) {
        const batch = await tx.batch.findUnique({
          where: { id: item.batchId },
          include: { medicine: true }
        });

        if (!batch) throw new Error(`Batch ID ${item.batchId} not found`);
        if (batch.currentStock < item.quantity) {
          throw new Error(
            `Insufficient stock in ${batch.batchNumber} for ${batch.medicine.name}. Only ${batch.currentStock} units available.`
          );
        }

        // Deduct from this batch
        await tx.batch.update({
          where: { id: batch.id },
          data: { currentStock: { decrement: item.quantity } }
        });

        const buyPrice = Number(batch.purchasePrice);
        const sellPrice = Number(batch.sellingPrice);
        const lineTotal = sellPrice * item.quantity;
        const lineProfit = (sellPrice - buyPrice) * item.quantity;

        subtotal += lineTotal;
        totalProfit += lineProfit;

        invoiceItemsData.push({
          medicineId: batch.medicineId,
          batchId: batch.id,
          quantity: item.quantity,
          unitPurchasePrice: buyPrice,
          unitSellingPrice: sellPrice,
          itemProfit: lineProfit,
          totalPrice: lineTotal
        });
      }

      const discPct = Number(discountPercent) || 0;
      const discount = (subtotal * discPct) / 100;
      const taxable = Math.max(0, subtotal - discount);
      const tax = taxable * 0.05; // 5% GST
      const grandTotal = taxable + tax;
      const finalProfit = Math.max(0, totalProfit - discount);

      const now = new Date();
      const invoiceNumber = `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(10000 + Math.random() * 90000)}`;

      return await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: customer.id,
          doctorName: doctorName || 'Self',
          paymentMethod: paymentMethod || 'Cash',
          subtotal,
          discount,
          tax,
          grandTotal,
          totalProfit: finalProfit,
          items: { create: invoiceItemsData }
        },
        include: {
          customer: true,
          items: { include: { medicine: true, batch: true } }
        }
      });
    });
  }

  async getAllInvoices() {
    return await prisma.invoice.findMany({
      include: {
        customer: true,
        items: { include: { medicine: true, batch: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async getProfitLossReport() {
    const invoices = await prisma.invoice.findMany({
      include: { items: true }
    });

    let totalRevenue = 0;
    let totalProfit = 0;
    let totalCostOfGoodsSold = 0;

    invoices.forEach(inv => {
      totalRevenue += Number(inv.grandTotal);
      totalProfit += Number(inv.totalProfit);
      inv.items.forEach(i => {
        totalCostOfGoodsSold += Number(i.unitPurchasePrice) * i.quantity;
      });
    });

    return {
      totalBills: invoices.length,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalCostOfGoodsSold: Number(totalCostOfGoodsSold.toFixed(2)),
      netProfit: Number(totalProfit.toFixed(2)),
      profitMargin: totalRevenue > 0 ? `${((totalProfit / totalRevenue) * 100).toFixed(2)}%` : '0%'
    };
  }
}

module.exports = new SalesService();