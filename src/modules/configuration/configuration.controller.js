const configService = require('./configuration.service');

class ConfigurationController {
  async getBrands(req, res) {
    try {
      const brands = await configService.getAllBrands();
      res.json({ success: true, count: brands.length, data: brands });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async createBrand(req, res) {
    try {
      const brand = await configService.createBrand(req.body);
      res.status(201).json({ success: true, message: 'Brand created', data: brand });
    } catch (err) {
      res.status(400).json({ success: false, message: 'Brand already exists or invalid data' });
    }
  }

  async updateBrand(req, res) {
    try {
      const brand = await configService.updateBrand(req.params.id, req.body);
      res.json({ success: true, message: 'Brand updated', data: brand });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async deleteBrand(req, res) {
    try {
      await configService.deleteBrand(req.params.id);
      res.json({ success: true, message: 'Brand deleted successfully' });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }
}

module.exports = new ConfigurationController();