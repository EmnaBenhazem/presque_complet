import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Chip,
  Button,
  Avatar,
  IconButton,
  CircularProgress,
  LinearProgress,
  Tooltip,
} from '@mui/material';
import {
  ArrowBack,
  ChevronLeft,
  ChevronRight,
  WarningAmberRounded,
  EventBusy,
  TrendingDown,
  MenuBook,
  Lightbulb,
  CheckCircleOutline,
} from '@mui/icons-material';
import { keyframes } from '@mui/system';
import api from '../services/api';

// ── PALETTE ─────────────────────────────────────────────────────────────
const C = {
  navy: '#1A3A6B',
  blue: '#4D9FFF',
  blueL: '#EAF4FF',
  red: '#EF4444',
  redBg: '#FEE2E2',
  redText: '#991B1B',
  orange: '#F59E0B',
  orangeBg: '#FFF3E0',
  orangeText: '#E65100',
  green: '#06D6A0',
};

const GRAVITE_STYLE = {
  haute: { dot: '#EF4444', bg: '#FEF2F2', border: '#FECACA', label: '#991B1B' },
  moyenne: { dot: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A', label: '#92400E' },
  faible: { dot: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE', label: '#1E40AF' },
};

// ── KEYFRAMES (slide carrousel) ─────────────────────────────────────────
const slideInRight = keyframes`from{opacity:0;transform:translateX(60px);}to{opacity:1;transform:translateX(0);}`;
const slideInLeft = keyframes`from{opacity:0;transform:translateX(-60px);}to{opacity:1;transform:translateX(0);}`;

// ── RECOMMANDATIONS PAR TYPE DE RISQUE ──────────────────────────────────
const getRecommandations = (raison) => {
  if (raison.type === 'note') {
    if (raison.gravite === 'haute') {
      return [
        'Organiser une séance de soutien individualisée dès cette semaine.',
        'Établir un plan de rattrapage ciblé sur les matières les plus faibles.',
        'Convoquer l\'étudiant pour un entretien pédagogique de motivation.',
        'Proposer un tutorat entre pairs avec un étudiant performant.',
      ];
    }
    return [
      'Mettre en place un suivi rapproché des prochains contrôles.',
      'Fournir des exercices supplémentaires sur les notions fragiles.',
      'Encourager un travail régulier plutôt qu\'un bachotage de dernière minute.',
    ];
  }
  if (raison.type === 'matiere') {
    if (raison.gravite === 'haute') {
      return [
        'Revoir les notions fondamentales de cette matière avec l\'étudiant.',
        'Proposer des exercices ciblés et corrigés sur cette matière.',
        'Organiser une séance de remédiation dédiée à cette matière.',
        'Vérifier la compréhension via un mini-test de rattrapage.',
      ];
    }
    return [
      'Renforcer les points faibles de cette matière par des exercices.',
      'Encourager la participation et les questions en cours.',
      'Suivre la progression au prochain contrôle de cette matière.',
    ];
  }
  // type === 'absence'
  if (raison.gravite === 'haute') {
    return [
      'Contacter rapidement l\'étudiant (ou le responsable pédagogique).',
      'Mettre en place un suivi d\'assiduité séance par séance.',
      'Rappeler le règlement sur les absences injustifiées et leurs conséquences.',
      'Identifier d\'éventuelles difficultés personnelles ou matérielles.',
    ];
  }
  return [
    'Surveiller l\'assiduité lors des prochaines séances.',
    'Échanger avec l\'étudiant pour comprendre les causes des absences.',
    'Encourager le rattrapage des cours manqués.',
  ];
};

// ── BLOC RAISON + RECOMMANDATIONS ───────────────────────────────────────
const RaisonBlock = ({ raison }) => {
  const st = GRAVITE_STYLE[raison.gravite] || GRAVITE_STYLE.faible;
  const Icon = raison.type === 'absence' ? EventBusy : raison.type === 'matiere' ? MenuBook : TrendingDown;
  const recos = getRecommandations(raison);

  return (
    <Box sx={{ borderRadius: '16px', border: `1.5px solid ${st.border}`, overflow: 'hidden', background: '#fff' }}>
      {/* En-tête de la raison */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.4, px: 2, py: 1.5, background: st.bg }}>
        <Box sx={{
          width: 38, height: 38, borderRadius: '11px', background: '#fff',
          border: `1.5px solid ${st.border}`, display: 'flex', alignItems: 'center',
          justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon sx={{ fontSize: 20, color: st.dot }} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 800, fontSize: '0.9rem', color: st.label }}>{raison.label}</Typography>
          <Typography sx={{ fontSize: '0.76rem', color: '#6B7280' }}>{raison.detail}</Typography>
        </Box>
        <Chip
          label={raison.gravite}
          size="small"
          sx={{ background: '#fff', color: st.label, fontWeight: 700, fontSize: '0.66rem', height: 22, border: `1px solid ${st.border}`, textTransform: 'capitalize' }}
        />
      </Box>

      {/* Recommandations */}
      <Box sx={{ px: 2, py: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, mb: 1 }}>
          <Lightbulb sx={{ fontSize: 16, color: C.orange }} />
          <Typography sx={{ fontWeight: 800, fontSize: '0.78rem', color: C.navy }}>
            Recommandations
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
          {recos.map((r, i) => (
            <Box key={i} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <CheckCircleOutline sx={{ fontSize: 16, color: C.green, mt: 0.2, flexShrink: 0 }} />
              <Typography sx={{ fontSize: '0.82rem', color: '#374151', lineHeight: 1.5 }}>{r}</Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

// ── CARTE ÉTUDIANT (slide) ──────────────────────────────────────────────
const EtudiantSlide = ({ etu, direction }) => {
  const isCritique = etu.statut === 'critique';
  const initials = (etu.nom || '').split(' ').map((n) => n[0]).slice(0, 2).join('');

  return (
    <Box
      key={etu.id_etudiant}
      sx={{
        animation: `${direction === 'left' ? slideInLeft : slideInRight} 0.35s ease both`,
        borderRadius: '22px',
        border: `1.5px solid ${isCritique ? '#FECACA' : '#FFE0B2'}`,
        background: '#fff',
        boxShadow: '0 12px 40px rgba(26,58,107,0.10)',
        overflow: 'hidden',
      }}
    >
      {/* En-tête étudiant */}
      <Box sx={{
        px: 3, py: 2.5,
        background: isCritique
          ? 'linear-gradient(135deg, #FEE2E2 0%, #FFF5F5 100%)'
          : 'linear-gradient(135deg, #FFF3E0 0%, #FFFBF5 100%)',
        borderBottom: `1.5px solid ${isCritique ? '#FECACA' : '#FFE0B2'}`,
        display: 'flex', alignItems: 'center', gap: 2,
      }}>
        <Avatar sx={{
          width: 56, height: 56, fontSize: '1.2rem', fontWeight: 800,
          background: '#fff', color: isCritique ? C.redText : C.orangeText,
          border: `2px solid ${isCritique ? '#FECACA' : '#FFE0B2'}`,
        }}>
          {initials}
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 900, color: C.navy, fontSize: '1.25rem', letterSpacing: '-0.3px' }}>
            {etu.nom}
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.7, mt: 0.8 }}>
            {etu.groupe && (
              <Chip label={`Groupe ${etu.groupe}`} size="small"
                sx={{ background: '#EDE9FE', color: '#6D28D9', fontWeight: 700, fontSize: '0.68rem', height: 22 }} />
            )}
            <Chip label={etu.specialite} size="small"
              sx={{ background: C.blueL, color: C.navy, fontWeight: 700, fontSize: '0.68rem', height: 22 }} />
            {etu.matieres?.map((m) => (
              <Chip key={m} label={m} size="small" variant="outlined"
                sx={{ borderColor: '#C7D9F5', color: '#4D6B95', fontWeight: 600, fontSize: '0.66rem', height: 22 }} />
            ))}
          </Box>
        </Box>
        <Chip
          label={isCritique ? 'CRITIQUE' : 'ATTENTION'}
          sx={{
            background: '#fff', color: isCritique ? C.redText : C.orangeText,
            fontWeight: 900, fontSize: '0.72rem', height: 28,
            border: `1.5px solid ${isCritique ? '#FECACA' : '#FFE0B2'}`,
          }}
        />
      </Box>

      {/* Indicateurs clés */}
      <Box sx={{ display: 'flex', gap: 2, px: 3, py: 2, borderBottom: '1px solid #EEF2FF' }}>
        {[
          { label: 'Moyenne', value: `${etu.moyenne}/20`, color: etu.moyenne < 8 ? C.red : C.orange },
          { label: 'Absences', value: etu.nb_absences, color: C.navy },
          { label: 'Injustifiées', value: etu.nb_absences_injustifiees, color: etu.nb_absences_injustifiees >= 5 ? C.red : C.navy },
        ].map((kpi) => (
          <Box key={kpi.label} sx={{ flex: 1, textAlign: 'center' }}>
            <Typography sx={{ fontWeight: 900, fontSize: '1.5rem', color: kpi.color, lineHeight: 1 }}>
              {kpi.value}
            </Typography>
            <Typography sx={{ fontSize: '0.72rem', color: '#8A9BB0', mt: 0.4 }}>{kpi.label}</Typography>
          </Box>
        ))}
      </Box>

      {/* Raisons + recommandations */}
      <Box sx={{ px: 3, py: 2.5 }}>
        <Typography sx={{ fontWeight: 800, fontSize: '0.95rem', color: C.navy, mb: 1.5 }}>
          🔍 Pourquoi cet étudiant est en risque ?
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {etu.raisons?.length > 0 ? (
            etu.raisons.map((r, i) => <RaisonBlock key={i} raison={r} />)
          ) : (
            <Typography sx={{ color: '#6B7280', fontSize: '0.85rem' }}>Aucune raison détaillée disponible.</Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
};

// ── PAGE PRINCIPALE ─────────────────────────────────────────────────────
const EnseignantEtudiantsARisque = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [etudiants, setEtudiants] = useState([]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState('right');

  useEffect(() => {
    const fetchAlertes = async () => {
      try {
        const r = await api.get('/enseignant/dashboard/alertes-critiques');
        setEtudiants(r.data.data || []);
      } catch (e) {
        console.error('Erreur chargement alertes critiques:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchAlertes();
  }, []);

  const total = etudiants.length;
  const nbCritiques = useMemo(() => etudiants.filter((e) => e.statut === 'critique').length, [etudiants]);
  const current = etudiants[index];

  const goNext = () => { setDirection('right'); setIndex((i) => (i + 1) % total); };
  const goPrev = () => { setDirection('left'); setIndex((i) => (i - 1 + total) % total); };

  // Navigation clavier ←/→
  useEffect(() => {
    const onKey = (e) => {
      if (total <= 1) return;
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4, maxWidth: 920, mx: 'auto' }}>
      {/* ── EN-TÊTE ─────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <IconButton
          onClick={() => navigate('/dashboard/enseignant')}
          sx={{
            width: 44, height: 44, borderRadius: '14px', background: '#fff',
            border: `1.5px solid ${C.blueL}`, color: C.navy,
            '&:hover': { background: C.blueL, transform: 'translateX(-2px)' },
            transition: 'all 0.2s',
          }}
        >
          <ArrowBack />
        </IconButton>
        <Box sx={{
          width: 52, height: 52, borderRadius: '14px',
          background: 'linear-gradient(135deg, #EF4444, #DC2626)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          boxShadow: '0 4px 14px rgba(239,68,68,0.3)',
        }}>
          <WarningAmberRounded sx={{ color: '#fff', fontSize: 28 }} />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" sx={{ fontWeight: 900, color: C.navy, letterSpacing: '-0.5px' }}>
            Étudiants à risque
          </Typography>
          <Typography variant="body2" sx={{ color: '#6B7280' }}>
            {total} étudiant{total > 1 ? 's' : ''} signalé{total > 1 ? 's' : ''} · {nbCritiques} critique{nbCritiques > 1 ? 's' : ''}
          </Typography>
        </Box>
      </Box>

      {total === 0 ? (
        <Box sx={{
          textAlign: 'center', py: 8, borderRadius: '22px', background: '#fff',
          border: `1.5px solid ${C.blueL}`,
        }}>
          <Box sx={{ fontSize: '3rem', mb: 1 }}>🎉</Box>
          <Typography sx={{ fontWeight: 800, color: C.navy, fontSize: '1.1rem' }}>
            Aucun étudiant en situation critique
          </Typography>
          <Typography sx={{ color: '#6B7280', fontSize: '0.88rem', mt: 0.5 }}>
            Toutes vos classes sont au vert pour le moment.
          </Typography>
        </Box>
      ) : (
        <>
          {/* ── BARRE DE PROGRESSION / COMPTEUR ──────────────────── */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1.5 }}>
            <Typography sx={{ fontWeight: 800, color: C.navy, fontSize: '0.9rem', flexShrink: 0 }}>
              Étudiant {index + 1} / {total}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={((index + 1) / total) * 100}
              sx={{
                flex: 1, height: 7, borderRadius: 4, background: C.blueL,
                '& .MuiLinearProgress-bar': { background: `linear-gradient(90deg, ${C.blue}, ${C.navy})`, borderRadius: 4 },
              }}
            />
          </Box>

          {/* ── CARROUSEL : flèches + slide ──────────────────────── */}
          <Box sx={{ display: 'flex', alignItems: 'stretch', gap: 1.5 }}>
            <Tooltip title="Précédent (←)">
              <span style={{ display: 'flex' }}>
                <IconButton
                  onClick={goPrev}
                  disabled={total <= 1}
                  sx={{
                    alignSelf: 'center', width: 48, height: 48, borderRadius: '14px',
                    background: '#fff', border: `1.5px solid ${C.blueL}`, color: C.navy, flexShrink: 0,
                    '&:hover': { background: C.blue, color: '#fff', transform: 'translateX(-3px)' },
                    '&.Mui-disabled': { opacity: 0.4 },
                    transition: 'all 0.2s',
                  }}
                >
                  <ChevronLeft />
                </IconButton>
              </span>
            </Tooltip>

            <Box sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
              <EtudiantSlide etu={current} direction={direction} />
            </Box>

            <Tooltip title="Suivant (→)">
              <span style={{ display: 'flex' }}>
                <IconButton
                  onClick={goNext}
                  disabled={total <= 1}
                  sx={{
                    alignSelf: 'center', width: 48, height: 48, borderRadius: '14px',
                    background: '#fff', border: `1.5px solid ${C.blueL}`, color: C.navy, flexShrink: 0,
                    '&:hover': { background: C.blue, color: '#fff', transform: 'translateX(3px)' },
                    '&.Mui-disabled': { opacity: 0.4 },
                    transition: 'all 0.2s',
                  }}
                >
                  <ChevronRight />
                </IconButton>
              </span>
            </Tooltip>
          </Box>

          {/* ── POINTS DE NAVIGATION ─────────────────────────────── */}
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.8, mt: 2.5, flexWrap: 'wrap' }}>
            {etudiants.map((e, i) => (
              <Box
                key={e.id_etudiant}
                onClick={() => { setDirection(i > index ? 'right' : 'left'); setIndex(i); }}
                sx={{
                  width: i === index ? 26 : 10, height: 10, borderRadius: 5, cursor: 'pointer',
                  background: i === index
                    ? (e.statut === 'critique' ? C.red : C.orange)
                    : (e.statut === 'critique' ? '#FECACA' : '#FFE0B2'),
                  transition: 'all 0.25s ease',
                }}
              />
            ))}
          </Box>

          {/* ── ACTIONS ──────────────────────────────────────────── */}
          <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, mt: 3 }}>
            <Button
              variant="outlined"
              onClick={() => navigate('/dashboard/enseignant/absences')}
              sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 700, borderColor: C.blueL, color: C.navy }}
            >
              📋 Gérer les absences
            </Button>
            <Button
              variant="contained"
              onClick={() => navigate('/dashboard/enseignant/etudiants')}
              sx={{
                borderRadius: '12px', textTransform: 'none', fontWeight: 700, px: 3,
                background: `linear-gradient(135deg, ${C.navy}, ${C.blue})`,
                '&:hover': { transform: 'translateY(-1px)' }, transition: 'all 0.2s',
              }}
            >
              👥 Voir tous mes étudiants
            </Button>
          </Box>
        </>
      )}
    </Box>
  );
};

export default EnseignantEtudiantsARisque;
