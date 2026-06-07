const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Une notification est destinée soit à un rôle (ex: ADMIN_MESRS — partagée
// entre tous les admins), soit à un utilisateur précis (numero_utilisateur).
const Notification = sequelize.define(
  "Notification",
  {
    id_notification: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    // Destinataire par rôle (ex: "ADMIN_MESRS"). Null si ciblée sur un user.
    destinataire_role: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    // Destinataire par utilisateur (numero_utilisateur). Null si ciblée par rôle.
    destinataire_user: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    type: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    titre: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    // Route frontend vers laquelle rediriger au clic
    lien: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    icone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    lu: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    date_creation: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "notifications",
    timestamps: false,
  },
);

module.exports = Notification;
