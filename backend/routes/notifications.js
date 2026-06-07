const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notificationController");
const { authenticateToken } = require("../middleware/auth");

// Toutes les routes nécessitent une authentification
router.get("/", authenticateToken, notificationController.getMyNotifications);
router.put("/lu-tout", authenticateToken, notificationController.markAllAsRead);
router.put("/:id/lu", authenticateToken, notificationController.markAsRead);
router.delete("/:id", authenticateToken, notificationController.deleteNotification);

module.exports = router;
