/**
 * Crée une notification de bienvenue pour TOUS les comptes actifs existants
 * qui n'en ont pas encore (idempotent — relançable sans créer de doublons).
 *
 * Utile pour les comptes acceptés AVANT l'ajout du système de notifications.
 *
 * Lancer : node scripts/seedWelcomeNotifications.js
 */
require("dotenv").config();
const { Op } = require("sequelize");
const { sequelize, User, Notification } = require("../models");

// Message de bienvenue adapté au type d'utilisateur
const MESSAGE_PAR_ROLE = {
  ADMIN_MESRS: "Bienvenue sur SIAPET. Votre espace d'administration est prêt.",
  RECTEUR: "Bienvenue sur SIAPET. Votre espace recteur est prêt.",
  DIRECTEUR: "Bienvenue sur SIAPET. Votre espace directeur est prêt.",
  ENSEIGNANT: "Bienvenue sur SIAPET. Votre espace enseignant est prêt.",
  ETUDIANT: "Bienvenue sur SIAPET. Votre espace étudiant est prêt.",
};

async function run() {
  await sequelize.authenticate();

  // Comptes pouvant se connecter
  const users = await User.findAll({
    where: { statut: "ACTIF" },
    attributes: [
      "numero_utilisateur",
      "prenom",
      "nom",
      "type_utilisateur",
      "date_creation",
    ],
  });

  // Utilisateurs ayant déjà une notif de bienvenue/acceptation
  const dejaNotifies = await Notification.findAll({
    where: { type: { [Op.in]: ["bienvenue", "demande-acceptee"] } },
    attributes: ["destinataire_user"],
  });
  const setNotifies = new Set(
    dejaNotifies.map((n) => n.destinataire_user).filter(Boolean),
  );

  const aCreer = users
    .filter((u) => !setNotifies.has(u.numero_utilisateur))
    .map((u) => ({
      destinataire_user: u.numero_utilisateur,
      type: "bienvenue",
      titre: `Bienvenue sur SIAPET, ${u.prenom} 🎉`,
      message:
        MESSAGE_PAR_ROLE[u.type_utilisateur] ||
        "Bienvenue sur SIAPET. Votre compte est actif.",
      lien: "/dashboard",
      icone: "🎉",
      // Datée à la création du compte (et non au moment du backfill)
      date_creation: u.date_creation || undefined,
    }));

  if (aCreer.length === 0) {
    console.log("✓ Tous les comptes actifs ont déjà une notification de bienvenue");
  } else {
    await Notification.bulkCreate(aCreer);
    console.log(`✓ ${aCreer.length} notification(s) de bienvenue créée(s)`);
  }

  process.exit(0);
}

run().catch((e) => {
  console.error("Erreur:", e.message);
  process.exit(1);
});
