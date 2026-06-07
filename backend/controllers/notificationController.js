const { Op } = require("sequelize");
const Notification = require("../models/Notification");

// Rôles admin acceptés (le token peut contenir l'une ou l'autre valeur)
const ADMIN_ROLES = ["ADMIN", "ADMIN_MESRS"];

// Construit la clause WHERE ciblant les notifications visibles par req.user :
// celles adressées à son numero_utilisateur OU à son rôle.
function buildAudienceWhere(user) {
  const roles = ADMIN_ROLES.includes(user.role) ? ADMIN_ROLES : [user.role];
  return {
    [Op.or]: [
      { destinataire_user: user.numero_utilisateur },
      { destinataire_role: { [Op.in]: roles } },
    ],
  };
}

// GET /api/notifications — notifications de l'utilisateur connecté
exports.getMyNotifications = async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      where: buildAudienceWhere(req.user),
      order: [["date_creation", "DESC"]],
      limit: 50,
    });

    const result = notifications.map((n) => ({
      ...n.toJSON(),
      id: n.id_notification, // alias compat frontend
    }));

    res.json(result);
  } catch (error) {
    console.error("Erreur récupération notifications:", error);
    res.status(500).json({
      message: "Erreur lors de la récupération des notifications",
      error: error.message,
    });
  }
};

// PUT /api/notifications/:id/lu — marquer une notification comme lue
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const [count] = await Notification.update(
      { lu: true },
      { where: { id_notification: id, ...buildAudienceWhere(req.user) } },
    );

    if (count === 0) {
      return res.status(404).json({ message: "Notification non trouvée" });
    }
    res.json({ message: "Notification marquée comme lue" });
  } catch (error) {
    console.error("Erreur markAsRead:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
};

// PUT /api/notifications/lu-tout — tout marquer comme lu
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.update(
      { lu: true },
      { where: { lu: false, ...buildAudienceWhere(req.user) } },
    );
    res.json({ message: "Toutes les notifications marquées comme lues" });
  } catch (error) {
    console.error("Erreur markAllAsRead:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
};

// DELETE /api/notifications/:id — supprimer une notification
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const count = await Notification.destroy({
      where: { id_notification: id, ...buildAudienceWhere(req.user) },
    });

    if (count === 0) {
      return res.status(404).json({ message: "Notification non trouvée" });
    }
    res.json({ message: "Notification supprimée" });
  } catch (error) {
    console.error("Erreur deleteNotification:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
};
