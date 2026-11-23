const salesService = require('./sales.service');

class SalesController {
  async generateInvoice(req, res) {
    try {
      const invoice = await salesService.generateInvoice(req.body);
      res.status(201).json({ success: true, message: 'Bill generated successfully', data: invoice });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async getInvoices(req, res) {
    try {
      const data = await salesService.getAllInvoices();
      res.json({ success: true, count: data.length, data });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getProfitLoss(req, res) {
    try {
      const report = await salesService.getProfitLossReport();
      res.json({ success: true, data: report });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new SalesController();