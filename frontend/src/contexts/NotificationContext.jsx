import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import socketService from '../services/socketService';
import api from '../services/api';

const NotificationContext = createContext();

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

// Normalise une notification du backend vers la forme attendue par l'UI
const normalize = (n) => ({
  id: n.id ?? n.id_notification,
  type: n.type,
  title: n.titre,
  message: n.message,
  icon: n.icone || '🔔',
  read: !!n.lu,
  lien: n.lien,
  timestamp: new Date(n.date_creation || Date.now()),
  data: n,
});

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [preferences, setPreferences] = useState({
    email: true,
    push: true,
    sms: false,
    rapports: true,
    demandes: true,
    activite: false,
  });

  // Récupère les notifications depuis le backend (si connecté)
  const fetchNotifications = useCallback(async () => {
    if (!localStorage.getItem('token')) {
      setNotifications([]);
      return;
    }
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.map(normalize));
    } catch (e) {
      console.error('Erreur chargement notifications:', e);
    }
  }, []);

  // Chargement initial des préférences (UI uniquement, restent en localStorage)
  useEffect(() => {
    const savedPrefs = localStorage.getItem('notificationPreferences');
    if (savedPrefs) {
      try {
        setPreferences(JSON.parse(savedPrefs));
      } catch (e) {
        console.error('Erreur chargement préférences:', e);
      }
    }
  }, []);

  // Connexion Socket.IO + écoute des notifications + chargement initial
  useEffect(() => {
    socketService.connect();
    fetchNotifications();

    const handleNotification = (data) => {
      console.log('🔔 Notification reçue:', data);
      setNotifications((prev) => {
        const notif = normalize(data);
        // Éviter les doublons (ex: notif déjà présente via fetch)
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev];
      });

      if (preferences.push) {
        try {
          const audio = new Audio('/notification.mp3');
          audio.play().catch(() => {});
        } catch {}
      }
    };

    // Rechargement quand l'utilisateur se connecte (déclenché par Login)
    const handleAuthChanged = () => {
      socketService.disconnect();
      socketService.connect();
      fetchNotifications();
    };

    socketService.on('notification', handleNotification);
    window.addEventListener('auth-changed', handleAuthChanged);

    return () => {
      socketService.off('notification', handleNotification);
      window.removeEventListener('auth-changed', handleAuthChanged);
    };
  }, [preferences.push, fetchNotifications]);

  // Sauvegarde des préférences
  useEffect(() => {
    localStorage.setItem('notificationPreferences', JSON.stringify(preferences));
  }, [preferences]);

  const addNotification = (notification) => {
    const newNotif = {
      id: Date.now(),
      timestamp: new Date(),
      read: false,
      ...notification,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const markAsRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      await api.put(`/notifications/${id}/lu`);
    } catch (e) {
      console.error('Erreur markAsRead:', e);
    }
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.put('/notifications/lu-tout');
    } catch (e) {
      console.error('Erreur markAllAsRead:', e);
    }
  };

  const deleteNotification = async (id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await api.delete(`/notifications/${id}`);
    } catch (e) {
      console.error('Erreur deleteNotification:', e);
    }
  };

  const clearAllNotifications = async () => {
    const ids = notifications.map((n) => n.id);
    setNotifications([]);
    try {
      await Promise.all(ids.map((id) => api.delete(`/notifications/${id}`)));
    } catch (e) {
      console.error('Erreur clearAllNotifications:', e);
    }
  };

  const togglePreference = (key) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const value = {
    notifications,
    preferences,
    unreadCount,
    fetchNotifications,
    addNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    togglePreference,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};
