import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Container, Typography, Button, Card, Chip,
  IconButton, Tooltip, Tabs, Tab, Divider,
} from '@mui/material';
import {
  ArrowBack, Delete as DeleteIcon, DoneAll, DeleteSweep,
} from '@mui/icons-material';
import { keyframes } from '@mui/material';
import { useNotifications } from '../contexts/NotificationContext';

// ── Palette SIAPET ────────────────────────────────────────
const C = {
  navy: '#1A3A6B',
  blue: '#4D9FFF',
  blueL: '#EAF4FF',
  orange: '#F59E0B',
  green: '#06D6A0',
  red: '#EF4444',
  muted: '#8A9BB0',
  bg: '#F7FBFF',
};

const fadeUp = keyframes`
  from { opacity:0; transform:translateY(16px); }
  to   { opacity:1; transform:translateY(0); }
`;

const Notifications = () => {
  const navigate = useNavigate();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
  } = useNotifications();
  const [tab, setTab] = useState(0); // 0 = toutes, 1 = non lues

  const filtered = notifications.filter((n) =>
    tab === 1 ? !n.read : true,
  );

  const handleClick = (notif) => {
    if (!notif.read) markAsRead(notif.id);
    if (notif.lien) navigate(notif.lien);
  };

  const formatDate = (date) =>
    new Date(date).toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <Box sx={{ minHeight: '100vh', background: C.bg, pt: 1, pb: 4 }}>
      <Container maxWidth="md">
        {/* ── Header ── */}
        <Box sx={{ mb: 3, p: 3, borderRadius: 3, background: '#fff', border: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ width: 56, height: 56, borderRadius: 2, background: C.blueL, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
              🔔
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, color: C.navy, mb: 0.5 }}>
                Notifications
              </Typography>
              <Typography variant="body2" sx={{ color: C.muted }}>
                {notifications.length > 0
                  ? `${notifications.length} notification${notifications.length > 1 ? 's' : ''} — ${unreadCount} non lue${unreadCount > 1 ? 's' : ''}`
                  : 'Vous serez notifié ici des événements importants'}
              </Typography>
            </Box>
          </Box>
          <Tooltip title="Retour">
            <IconButton onClick={() => navigate(-1)}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: '#3B82F6',
                '&:hover': { background: '#3B82F620', transform: 'translateY(-2px)' } }}>
              <ArrowBack sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>

        {/* ── Barre d'actions ── */}
        <Card sx={{ mb: 3, borderRadius: '18px', border: `1.5px solid ${C.blueL}`, boxShadow: `0 4px 20px ${C.blue}10`, overflow: 'hidden' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, px: 2 }}>
            <Tabs value={tab} onChange={(e, v) => setTab(v)}
              sx={{ '& .MuiTab-root': { fontWeight: 700, textTransform: 'none', minHeight: 52 }, '& .Mui-selected': { color: C.navy } }}>
              <Tab label="Toutes" />
              <Tab label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  Non lues
                  <Chip label={unreadCount} size="small" sx={{ background: `${C.orange}15`, color: C.orange, fontWeight: 800, height: 22, minWidth: 28 }} />
                </Box>
              } />
            </Tabs>
            <Box sx={{ display: 'flex', gap: 1, py: 1 }}>
              <Button
                size="small"
                startIcon={<DoneAll />}
                onClick={markAllAsRead}
                disabled={unreadCount === 0}
                sx={{ textTransform: 'none', fontWeight: 700, color: C.blue, '&:hover': { background: `${C.blue}10` } }}
              >
                Tout marquer lu
              </Button>
              <Button
                size="small"
                startIcon={<DeleteSweep />}
                onClick={clearAllNotifications}
                disabled={notifications.length === 0}
                sx={{ textTransform: 'none', fontWeight: 700, color: C.red, '&:hover': { background: `${C.red}10` } }}
              >
                Tout effacer
              </Button>
            </Box>
          </Box>
        </Card>

        {/* ── Liste ── */}
        {filtered.length === 0 ? (
          <Card sx={{ borderRadius: '20px', p: 6, textAlign: 'center', boxShadow: `0 4px 20px ${C.blue}10`, animation: `${fadeUp} 0.4s ease-out` }}>
            <Box sx={{ width: 80, height: 80, borderRadius: '50%', background: C.blueL, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.5rem', mx: 'auto', mb: 2 }}>
              🔕
            </Box>
            <Typography sx={{ fontWeight: 800, color: C.navy, fontSize: '1.2rem', mb: 1 }}>
              {tab === 1 ? 'Aucune notification non lue' : 'Aucune notification'}
            </Typography>
            <Typography sx={{ color: C.muted, fontSize: '0.9rem' }}>
              Les nouvelles notifications apparaîtront ici
            </Typography>
          </Card>
        ) : (
          <Card sx={{ borderRadius: '18px', border: `1.5px solid ${C.blueL}`, boxShadow: `0 4px 20px ${C.blue}10`, overflow: 'hidden' }}>
            {filtered.map((notif, idx) => (
              <Box key={notif.id}>
                {idx > 0 && <Divider />}
                <Box
                  onClick={() => handleClick(notif)}
                  sx={{
                    display: 'flex', alignItems: 'flex-start', gap: 2, p: 2.5,
                    cursor: 'pointer',
                    background: notif.read ? 'transparent' : `${C.blue}08`,
                    borderLeft: notif.read ? '3px solid transparent' : `3px solid ${C.blue}`,
                    transition: 'background 0.2s',
                    animation: `${fadeUp} 0.3s ease-out ${idx * 0.03}s both`,
                    '&:hover': { background: `${C.blue}12` },
                  }}
                >
                  <Box sx={{ width: 46, height: 46, borderRadius: '12px', flexShrink: 0, background: notif.read ? '#F1F5F9' : `${C.blue}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                    {notif.icon}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.4 }}>
                      <Typography sx={{ fontWeight: notif.read ? 600 : 800, color: C.navy, fontSize: '0.95rem', flex: 1 }}>
                        {notif.title}
                      </Typography>
                      {!notif.read && (
                        <Box sx={{ width: 9, height: 9, borderRadius: '50%', background: C.blue, flexShrink: 0 }} />
                      )}
                    </Box>
                    {notif.message && (
                      <Typography sx={{ fontSize: '0.85rem', color: '#64748B', mb: 0.6, lineHeight: 1.4 }}>
                        {notif.message}
                      </Typography>
                    )}
                    <Typography sx={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                      {formatDate(notif.timestamp)}
                    </Typography>
                  </Box>
                  <Tooltip title="Supprimer">
                    <IconButton
                      size="small"
                      onClick={(e) => { e.stopPropagation(); deleteNotification(notif.id); }}
                      sx={{ color: '#94A3B8', '&:hover': { color: C.red, background: `${C.red}10` } }}
                    >
                      <DeleteIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>
            ))}
          </Card>
        )}
      </Container>
    </Box>
  );
};

export default Notifications;
