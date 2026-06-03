import {
  Dialog,
  DialogContent,
  Box,
  Typography,
  Chip,
  Button,
  Avatar,
  IconButton,
  Divider,
} from '@mui/material';
import { Close, WarningAmberRounded, EventBusy, TrendingDown } from '@mui/icons-material';

// ── PALETTE ─────────────────────────────────────────────────────────────
const C = {
  navy: '#1A3A6B',
  red: '#EF4444',
  redBg: '#FEE2E2',
  redText: '#991B1B',
  orange: '#F59E0B',
  orangeBg: '#FFF3E0',
  orangeText: '#E65100',
};

const GRAVITE_STYLE = {
  haute: { dot: '#EF4444', bg: '#FEF2F2', border: '#FECACA', label: '#991B1B' },
  moyenne: { dot: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A', label: '#92400E' },
  faible: { dot: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE', label: '#1E40AF' },
};

const RaisonRow = ({ raison }) => {
  const st = GRAVITE_STYLE[raison.gravite] || GRAVITE_STYLE.faible;
  const Icon = raison.type === 'absence' ? EventBusy : TrendingDown;
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.2,
        p: 1.2,
        borderRadius: '10px',
        background: st.bg,
        border: `1px solid ${st.border}`,
      }}
    >
      <Icon sx={{ fontSize: 18, color: st.dot, mt: 0.2, flexShrink: 0 }} />
      <Box>
        <Typography sx={{ fontWeight: 700, fontSize: '0.8rem', color: st.label, lineHeight: 1.3 }}>
          {raison.label}
        </Typography>
        <Typography sx={{ fontSize: '0.74rem', color: '#6B7280', mt: 0.1 }}>
          {raison.detail}
        </Typography>
      </Box>
    </Box>
  );
};

const StudentCard = ({ etu }) => {
  const isCritique = etu.statut === 'critique';
  const initials = (etu.nom || '')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('');

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: '14px',
        border: `1.5px solid ${isCritique ? C.redBg : C.orangeBg}`,
        background: '#fff',
        boxShadow: '0 2px 10px rgba(26,58,107,0.05)',
      }}
    >
      {/* Header : avatar + nom + moyenne + statut */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.2 }}>
        <Avatar
          sx={{
            width: 38,
            height: 38,
            fontSize: '0.85rem',
            fontWeight: 700,
            background: isCritique ? C.redBg : C.orangeBg,
            color: isCritique ? C.redText : C.orangeText,
          }}
        >
          {initials}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, color: C.navy, fontSize: '0.92rem', lineHeight: 1.2 }}>
            {etu.nom}
          </Typography>
          <Typography sx={{ fontSize: '0.72rem', color: '#8A9BB0' }}>
            Moyenne&nbsp;
            <Box component="span" sx={{ fontWeight: 800, color: etu.moyenne < 8 ? C.red : C.orange }}>
              {etu.moyenne}/20
            </Box>
          </Typography>
        </Box>
        <Chip
          label={isCritique ? 'CRITIQUE' : 'ATTENTION'}
          size="small"
          sx={{
            background: isCritique ? C.redBg : C.orangeBg,
            color: isCritique ? C.redText : C.orangeText,
            fontWeight: 800,
            fontSize: '0.66rem',
            height: 22,
          }}
        />
      </Box>

      {/* Contexte : groupe / spécialité / matières */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.7, mb: 1.2 }}>
        {etu.groupe && (
          <Chip label={`Groupe ${etu.groupe}`} size="small"
            sx={{ background: '#EDE9FE', color: '#6D28D9', fontWeight: 700, fontSize: '0.68rem', height: 22 }} />
        )}
        <Chip label={etu.specialite} size="small"
          sx={{ background: '#EAF4FF', color: C.navy, fontWeight: 700, fontSize: '0.68rem', height: 22, maxWidth: 220 }} />
        {etu.matieres?.map((m) => (
          <Chip key={m} label={m} size="small" variant="outlined"
            sx={{ borderColor: '#C7D9F5', color: '#4D6B95', fontWeight: 600, fontSize: '0.66rem', height: 22 }} />
        ))}
      </Box>

      {/* Raisons */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.7 }}>
        {etu.raisons?.map((r, i) => <RaisonRow key={i} raison={r} />)}
      </Box>
    </Box>
  );
};

const AlertesCritiquesDialog = ({ open, onClose, alertes, onVoirDetail }) => {
  const list = alertes || [];
  const nbCritiques = list.filter((e) => e.statut === 'critique').length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '22px',
          overflow: 'hidden',
          border: '1.5px solid #FECACA',
          boxShadow: '0 24px 60px rgba(239,68,68,0.22)',
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 3,
          py: 2.5,
          background: 'linear-gradient(135deg, #FEE2E2 0%, #FFF5F5 100%)',
          borderBottom: '1.5px solid #FECACA',
          display: 'flex',
          alignItems: 'center',
          gap: 1.8,
        }}
      >
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: '14px',
            background: '#fff',
            border: '1.5px solid #FECACA',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 4px 14px rgba(239,68,68,0.18)',
          }}
        >
          <WarningAmberRounded sx={{ color: C.red, fontSize: 28 }} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 900, color: C.redText, fontSize: '1.08rem', letterSpacing: '-0.3px' }}>
            {list.length} étudiant{list.length > 1 ? 's' : ''} en situation critique
          </Typography>
          <Typography sx={{ fontSize: '0.76rem', color: '#B91C1C' }}>
            {nbCritiques} critique{nbCritiques > 1 ? 's' : ''} · action recommandée avant le prochain cours
          </Typography>
        </Box>
        <IconButton
          onClick={onClose}
          sx={{
            color: C.redText,
            opacity: 0.6,
            borderRadius: '10px',
            '&:hover': { background: '#FECACA', opacity: 1, transform: 'rotate(90deg)' },
            transition: 'all 0.2s',
          }}
        >
          <Close fontSize="small" />
        </IconButton>
      </Box>

      {/* Body : liste des étudiants */}
      <DialogContent sx={{ p: 2.5, background: '#FAFBFF', maxHeight: '60vh' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {list.length === 0 ? (
            <Typography sx={{ textAlign: 'center', color: '#6B7280', py: 4, fontSize: '0.88rem' }}>
              Aucun étudiant en situation critique. 🎉
            </Typography>
          ) : (
            list.map((etu) => <StudentCard key={etu.id_etudiant} etu={etu} />)
          )}
        </Box>
      </DialogContent>

      {/* Footer */}
      <Divider sx={{ borderColor: '#FECACA' }} />
      <Box sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'flex-end', gap: 1.5, background: '#fff' }}>
        <Button
          onClick={onClose}
          sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 700, color: '#6B7280' }}
        >
          Plus tard
        </Button>
        {onVoirDetail && (
          <Button
            onClick={onVoirDetail}
            variant="contained"
            sx={{
              borderRadius: '12px',
              textTransform: 'none',
              fontWeight: 700,
              px: 3,
              background: `linear-gradient(135deg, ${C.red} 0%, #DC2626 100%)`,
              boxShadow: '0 4px 16px rgba(239,68,68,0.3)',
              '&:hover': { boxShadow: '0 6px 20px rgba(239,68,68,0.45)', transform: 'translateY(-1px)' },
              transition: 'all 0.2s',
            }}
          >
            Voir le détail →
          </Button>
        )}
      </Box>
    </Dialog>
  );
};

export default AlertesCritiquesDialog;
