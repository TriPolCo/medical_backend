const authService = require('./auth.service');

class AuthController {
  async register(req, res) {
    try {
      const admin = await authService.register(req.body);
      res.status(201).json({
        success: true,
        message: 'Admin registered successfully',
        data: admin,
      });
    } catch (err) {
      res.status(400).json({ success: false, message: err.message });
    }
  }

  async login(req, res) {
    try {
      const data = await authService.login(req.body);
      res.json({
        success: true,
        message: 'Login successful',
        ...data,
      });
    } catch (err) {
      res.status(401).json({ success: false, message: err.message });
    }
  }

  async getMe(req, res) {
    try {
      res.json({
        success: true,
        data: req.admin,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }

  async getAdmins(req, res) {
    try {
      const admins = await authService.getAllAdmins();
      res.json({
        success: true,
        count: admins.length,
        data: admins,
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
}

module.exports = new AuthController();