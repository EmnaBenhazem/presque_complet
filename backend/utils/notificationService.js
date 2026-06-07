const { Op } = require("sequelize");
const Notification = require("../models/Notification");

// Message de bienvenue adapté au type d'utilisateur
const MESSAGE_BIENVENUE = {
  ADMIN_MESRS: "Bienvenue sur SIAPET. Votre espace d'administration est prêt.",
  RECTEUR: "Bienvenue sur SIAPET. Votre espace recteur est prêt.",
  DIRECTEUR: "Bienvenue sur SIAPET. Votre espace directeur est prêt.",
  ENSEIGNANT: "Bienvenue sur SIAPET. Votre espace enseignant est prêt.",
  ETUDIANT: "Bienvenue sur SIAPET. Votre espace étudiant est prêt.",
};

/**
 * Crée une notification en base puis la pousse en temps réel via Socket.IO.
 *
 * Cible soit un rôle (destinataire_role, ex: "ADMIN_MESRS" — reçue par tous
 * les utilisateurs de ce rôle), soit un utilisateur précis (destinataire_user).
 *
 * @returns {Promise<Notification>} la notification créée
 */
async function createNotification({
  destinataire_role = null,
  destinataire_user = null,
  type,
  titre,
  message = null,
  lien = null,
  icone = null,
  date_creation = null,
}) {
  const notification = await Notification.create({
    destinataire_role,
    destinataire_user,
    type,
    titre,
    message,
    lien,
    icone,
    // Si une date est fournie (ex: date de création du compte), on l'utilise ;
    // sinon Sequelize applique la valeur par défaut (NOW).
    ...(date_creation ? { date_creation } : {}),
  });

  // Émission temps réel
  if (global.io) {
    const payload = notification.toJSON();
    payload.id = payload.id_notification; // alias compat frontend

    if (destinataire_role) {
      global.io.to(destinataire_role).emit("notification", payload);
    }
    if (destinataire_user) {
      // Room par utilisateur (l'acteur la recevra à sa connexion si elle est
      // déjà ouverte ; sinon elle est récupérée via l'API au chargement).
      global.io.to(`user:${destinataire_user}`).emit("notification", payload);
    }
  }

  return notification;
}

/**
 * Crée une notification de bienvenue pour l'utilisateur si elle n'existe pas
 * encore (idempotent). Appelée à la connexion → la notif apparaît à la
 * première connexion et reste ensuite dans l'archive.
 *
 * @param {{numero_utilisateur: string, prenom?: string, type_utilisateur?: string}} user
 */
async function ensureWelcomeNotification(user) {
  if (!user || !user.numero_utilisateur) return;

  const existante = await Notification.findOne({
    where: {
      destinataire_user: user.numero_utilisateur,
      type: { [Op.in]: ["bienvenue", "demande-acceptee"] },
    },
  });
  if (existante) return; // déjà notifié, on ne recrée pas

  await createNotification({
    destinataire_user: user.numero_utilisateur,
    type: "bienvenue",
    titre: `Bienvenue sur SIAPET${user.prenom ? `, ${user.prenom}` : ""} 🎉`,
    message:
      MESSAGE_BIENVENUE[user.type_utilisateur] ||
      "Bienvenue sur SIAPET. Votre compte est actif.",
    lien: "/dashboard",
    icone: "🎉",
    // Daté à la création du compte (et non au moment de la 1ère connexion)
    date_creation: user.date_creation || null,
  });
}

module.exports = { createNotification, ensureWelcomeNotification };
