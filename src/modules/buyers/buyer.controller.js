const buyerService = require('./buyer.service');

class BuyerController {
  async create(req, res) {
    try {
      const buyer = await buyerService.createBuyer(req.body);
      res.status(201).json({
        success: true,
        message: 'Buyer created successfully',
        data: buyer,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async getAll(req, res) {
    try {
      const { search, status } = req.query;
      const buyers = await buyerService.getAllBuyers({ search, status });
      res.json({
        success: true,
        count: buyers.length,
        data: buyers,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const buyer = await buyerService.getBuyerById(req.params.id);
      res.json({ success: true, data: buyer });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async update(req, res) {
    try {
      const updated = await buyerService.updateBuyer(req.params.id, req.body);
      res.json({
        success: true,
        message: 'Buyer updated successfully',
        data: updated,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async toggleStatus(req, res) {
    try {
      const { isActive } = req.body;
      const updated = await buyerService.toggleStatus(req.params.id, isActive);
      res.json({
        success: true,
        message: `Buyer ${isActive ? 'activated' : 'deactivated'} successfully`,
        data: updated,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async delete(req, res) {
    try {
      const result = await buyerService.deleteBuyer(req.params.id);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }
}

module.exports = new BuyerController();