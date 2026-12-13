const salesService = require('./sales.service');
const { streamMonthlyReceiptPdf } = require('./monthlyPdf.service');

class SalesController {
  async create(req, res) {
    try {
      const sale = await salesService.createSale(req.body);
      res.status(201).json({
        success: true,
        message: 'Sale entry recorded successfully',
        data: sale,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async update(req, res) {
    try {
      const updated = await salesService.updateSale(req.params.id, req.body);
      res.json({
        success: true,
        message: 'Sale entry updated successfully',
        data: updated,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async updatePrice(req, res) {
    try {
      const updated = await salesService.updatePrice(req.params.id, req.body);
      res.json({
        success: true,
        message: 'Auction rate updated successfully',
        data: updated,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async getAll(req, res) {
    try {
      const { filter, buyerId, isPriced, isOwner, startDate, endDate } = req.query;
      const sales = await salesService.getSales({
        filter,
        buyerId,
        isPriced,
        isOwner,
        startDate,
        endDate,
      });
      res.json({
        success: true,
        count: sales.length,
        data: sales,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async delete(req, res) {
    try {
      const result = await salesService.deleteSale(req.params.id);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async downloadMonthlyPdf(req, res) {
    try {
      const month = parseInt(req.query.month, 10);
      const year = parseInt(req.query.year, 10);
      const { buyerId } = req.query;
      const isOwnerOnly = req.query.isOwner === 'true';

      if (!month || month < 1 || month > 12 || !year || year < 2020) {
        return res.status(400).json({
          success: false,
          message: 'Valid month (1-12) and year are required.',
        });
      }

      const mmPad = String(month).padStart(2, '0');
      const lastDay = new Date(year, month, 0).getDate();
      const startDate = `${year}-${mmPad}-01`;
      const endDate = `${year}-${mmPad}-${String(lastDay).padStart(2, '0')}`;

      const entries = await salesService.getSales({
        buyerId: buyerId && buyerId !== 'all' ? buyerId : undefined,
        isOwner: isOwnerOnly ? true : undefined,
        startDate,
        endDate,
      });

      if (!entries || entries.length === 0) {
        return res.status(404).json({
          success: false,
          message: isOwnerOnly
            ? 'No Land Owner entries found for the selected month and buyer.'
            : 'No entries found for the selected month and buyer.',
        });
      }

      const buyerLabel =
        buyerId && buyerId !== 'all'
          ? entries[0]?.buyer?.name || 'Selected Buyer'
          : 'All Buyers';

      const adminName = req.admin?.name || req.user?.name || 'Kanhnu Polai';

      return streamMonthlyReceiptPdf(res, {
        entries,
        month,
        year,
        buyerLabel,
        adminName,
        isOwnerOnly,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new SalesController();