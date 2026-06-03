import {
  Dialog,
  DialogContent,
  Box,
  Typography,
  Chip,
  Button,
  IconButton,
  Divider,
  LinearProgress,
} from '@mui/material';
import { Close, WarningAmberRounded, TrendingDown } from '@mui/icons-material';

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

// note < 10 → risque élevé (échec) · 10 ≤ note < 12 → à surveiller
const niveauDe = (note) => (note < 10 ? 'critique' : 'attention');

const MatiereRow = ({ m }) => {
  const niveau = niveauDe(m.note);
  const isCritique = niveau === 'critique';
  const accent = isCritique ? C.red : C.orange;
  const bg = isCritique ? C.redBg : C.orangeBg;
  const text = isCritique ? C.redText : C.orangeText;

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: '14px',
        border: `1.5px solid ${bg}`,
        background: '#fff',
        boxShadow: '0 2px 10px rgba(26,58,107,0.05)',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: '10px',
            background: bg,
            color: accent,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <TrendingDown sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, color: C.navy, fontSize: '0.92rem', lineHeight: 1.2 }}>
            {m.nom}
          </Typography>
          <Typography sx={{ fontSize: '0.72rem', color: '#8A9BB0' }}>
            Votre note&nbsp;
            <Box component="span" sx={{ fontWeight: 800, color: accent }}>
              {m.note}/20
            </Box>
            {m.moyenneClasse > 0 && (
              <> &nbsp;·&nbsp; moyenne classe <Box component="span" sx={{ fontWeight: 700 }}>{m.moyenneClasse}/20</Box></>
            )}
          </Typography>
        </Box>
        <Chip
          label={isCritique ? 'RISQUE ÉLEVÉ' : 'À SURVEILLER'}
          size="small"
          sx={{ background: bg, color: text, fontWeight: 800, fontSize: '0.62rem', height: 22 }}
        />
      </Box>
      <LinearProgress
        variant="determinate"
        value={Math.min(100, (m.note / 20) * 100)}
        sx={{
          height: 6,
          borderRadius: 4,
          backgroundColor: `${accent}1f`,
          '& .MuiLinearProgress-bar': { backgroundColor: accent, borderRadius: 4 },
        }}
      />
    </Box>
  );
};

const AlerteRisqueDialog = ({ open, onClose, matieres, onVoirNotes }) => {
  const list = matieres || [];
  const nbCritiques = list.filter((m) => m.note < 10).length;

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
            Vous êtes en risque dans {list.length} matière{list.length > 1 ? 's' : ''}
          </Typography>
          <Typography sx={{ fontSize: '0.76rem', color: '#B91C1C' }}>
            {nbCritiques > 0
              ? `${nbCritiques} en risque d'échec · pensez à renforcer vos révisions`
              : 'Notes en dessous de la moyenne · à surveiller'}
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

      {/* Body : liste des matières à risque */}
      <DialogContent sx={{ p: 2.5, background: '#FAFBFF', maxHeight: '60vh' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {list.length === 0 ? (
            <Typography sx={{ textAlign: 'center', color: '#6B7280', py: 4, fontSize: '0.88rem' }}>
              Aucune matière à risque. Continuez ainsi ! 🎉
            </Typography>
          ) : (
            list.map((m, i) => <MatiereRow key={m.code || m.nom || i} m={m} />)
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
          J'ai compris
        </Button>
        {onVoirNotes && (
          <Button
            onClick={onVoirNotes}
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
            Voir mes notes →
          </Button>
        )}
      </Box>
    </Dialog>
  );
};

export default AlerteRisqueDialog;
