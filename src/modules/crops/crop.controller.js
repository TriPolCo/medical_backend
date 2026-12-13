const cropService = require('./crop.service');

class CropController {
  async create(req, res) {
    try {
      const result = await cropService.createCrop(req.body);
      res.status(201).json({
        success: true,
        message: 'Crop created successfully',
        data: result,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async getAll(req, res) {
    try {
      const { search } = req.query;
      const crops = await cropService.getAllCrops({ search });
      res.json({
        success: true,
        count: crops.length,
        data: crops,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const crop = await cropService.getCropById(req.params.id);
      res.json({ success: true, data: crop });
    } catch (err) {
      res.status(404).json({ success: false, message: err.message });
    }
  }

  async update(req, res) {
    try {
      const updated = await cropService.updateCrop(req.params.id, req.body);
      res.json({
        success: true,
        message: 'Crop updated successfully',
        data: updated,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async delete(req, res) {
    try {
      const result = await cropService.deleteCrop(req.params.id);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  // Batch endpoints
  async addBatch(req, res) {
    try {
      const batch = await cropService.addBatch(req.params.id, req.body);
      res.status(201).json({
        success: true,
        message: 'New planting batch created and set as active',
        data: batch,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async updateBatch(req, res) {
    try {
      const updated = await cropService.updateBatch(req.params.batchId, req.body);
      res.json({
        success: true,
        message: 'Batch updated successfully',
        data: updated,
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
}

module.exports = new CropController();