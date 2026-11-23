const userService = require('./user.service');

class UserController {
  async getCustomerByPhone(req, res) {
    try {
      const customer = await userService.getCustomerByPhone(req.params.phone);
      if (!customer) {
        return res.json({ success: true, found: false });
      }
      res.json({ success: true, found: true, data: customer });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getAllCustomers(req, res) {
    try {
      const customers = await userService.getAllCustomers();
      res.json({ success: true, count: customers.length, data: customers });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new UserController();