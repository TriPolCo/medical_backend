const inventoryService = require('./inventory.service');

class InventoryController {
  // 1. GET /api/inventory/medicines (List all with search, filters & stock)
  async getMedicines(req, res) {
    try {
      const data = await inventoryService.getMedicines(req.query);
      res.json({ success: true, count: data.length, data });
    } catch (err) {
      console.error('Error getting medicines:', err);
      res.status(500).json({ success: false, message: err.message });
    }
  }

  // 2. GET /api/inventory/medicines/:id (Single medicine details)
  async getMedicineById(req, res) {
    try {
      const data = await inventoryService.getMedicineById(req.params.id);
      if (!data) {
        return res.status(404).json({ success: false, message: 'Medicine not found' });
      }
      res.json({ success: true, data });
    } catch (err) {
      console.error('Error getting medicine by id:', err);
      res.status(500).json({ success: false, message: err.message });
    }
  }

  // 3. POST /api/inventory/medicines (Add new medicine with minStockThreshold)
  async createMedicine(req, res) {
    try {
      const data = await inventoryService.createMedicine(req.body);
      res.status(201).json({ success: true, message: 'Medicine added to catalog', data });
    } catch (err) {
      console.error('Error creating medicine:', err);
      res.status(400).json({ success: false, message: err.message });
    }
  }

  // 4. PUT /api/inventory/medicines/:id (Update medicine details & threshold)
  async updateMedicine(req, res) {
    try {
      const data = await inventoryService.updateMedicine(req.params.id, req.body);
      res.json({ success: true, message: 'Medicine updated successfully', data });
    } catch (err) {
      console.error('Error updating medicine:', err);
      res.status(400).json({ success: false, message: err.message });
    }
  }

  // 5. DELETE /api/inventory/medicines/:id (Fixes Route.delete undefined crash!)
  async deleteMedicine(req, res) {
    try {
      await inventoryService.deleteMedicine(req.params.id);
      res.json({ success: true, message: 'Medicine deleted successfully' });
    } catch (err) {
      console.error('Error deleting medicine:', err);
      res.status(400).json({ success: false, message: err.message });
    }
  }

  // 6. POST /api/inventory/restock (Restock batch inventory)
  async restockBatch(req, res) {
    try {
      const data = await inventoryService.restockBatch(req.body);
      res.status(201).json({ 
        success: true, 
        message: `Batch ${data.batchNumber} restocked successfully`, 
        data 
      });
    } catch (err) {
      console.error('Error restocking batch:', err);
      res.status(400).json({ success: false, message: err.message });
    }
  }

  // 7. GET /api/inventory/low-stock (Audit against per-medicine threshold)
  async getLowStock(req, res) {
    try {
      const data = await inventoryService.getLowStockMedicines();
      res.json({ success: true, count: data.length, data });
    } catch (err) {
      console.error('Error getting low stock alerts:', err);
      res.status(500).json({ success: false, message: err.message });
    }
  }

  // 8. GET /api/inventory/export-pdf (Generate & download stock audit PDF)
  async exportPdf(req, res) {
    try {
      await inventoryService.exportStockPdf(res);
    } catch (err) {
      console.error('Error exporting PDF:', err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Failed to generate PDF: ' + err.message });
      }
    }
  }
}

module.exports = new InventoryController();