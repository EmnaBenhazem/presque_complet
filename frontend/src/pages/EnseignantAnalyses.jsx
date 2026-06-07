import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Grid, IconButton, Tooltip, CircularProgress,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend, ResponsiveContainer,
} from 'recharts';
import api from '../services/api';

const C = {
  primary:   '#1A3A6B',
  secondary: '#4D9FFF',
  accent:    '#85BFFF',
  success:   '#06D6A0',
  warning:   '#FF6B35',
  danger:    '#EF4444',
  purple:    '#7B2CBF',
};

const STATUT_COLORS = {
  'En échec':  C.danger,
  'À risque':  C.warning,
  'Passable':  '#06B6D4',
  'Bien':      C.secondary,
  'Excellent': C.success,
};

const trancheColor = (t) =>
  t === '<8' || t === '8-10' ? C.danger
  : t === '10-12' ? C.warning
  : t === '12-14' || t === '14-16' ? C.success
  : C.secondary;

// KPI card avec barre colorée en haut
function StatCard({ icon, value, label, color, sub }) {
  return (
    <Card sx={{
      borderRadius: '20px', border: '1.5px solid #EAF4FF',
      position: 'relative', overflow: 'hidden', transition: 'all 0.25s',
      '&::before': { content: '""', position: 'absolute', top: 0, left: 0, right: 0, height: 5, background: color, borderRadius: '20px 20px 0 0' },
      '&:hover': { transform: 'translateY(-4px)', boxShadow: `0 8px 28px ${color}20` },
    }}>
      <CardContent sx={{ p: 2.5, pt: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
          <Typography sx={{ color: '#8A9BB0', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', maxWidth: '65%', lineHeight: 1.4 }}>
            {label}
          </Typography>
          <Box sx={{ width: 44, height: 44, borderRadius: '12px', background: `${color}12`, border: `1.5px solid ${color}25`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem' }}>
            {icon}
          </Box>
        </Box>
        <Typography sx={{ fontWeight: 900, fontSize: '2rem', color: C.primary, letterSpacing: '-1px', lineHeight: 1 }}>
          {value}
        </Typography>
        {sub && <Typography sx={{ fontSize: '0.72rem', color: '#9CA3AF', mt: 0.5, fontWeight: 500 }}>{sub}</Typography>}
      </CardContent>
    </Card>
  );
}

function SectionCard({ title, emoji, children, height = 300 }) {
  return (
    <Card sx={{ borderRadius: 3, border: '1.5px solid #EAF4FF', height: '100%' }}>
      <CardContent sx={{ p: 3 }}>
        <Typography sx={{ fontWeight: 800, color: C.primary, mb: 2, fontSize: '0.95rem' }}>
          {emoji} {title}
        </Typography>
        <ResponsiveContainer width="100%" height={height}>
          {children}
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export default function EnseignantAnalyses() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);
  const [parSpec, setParSpec] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/enseignant/dashboard/stats'),
      api.get('/enseignant/dashboard/charts'),
      api.get('/enseignant/dashboard/stats-par-matiere'),
    ])
      .then(([s, c, p]) => {
        setStats(s.data.data || null);
        setCharts(c.data.data || null);
        setParSpec((p.data.data || []).filter(x => x.total_etudiants > 0));
      })
      .catch(err => console.error('Erreur chargement analyses:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const distribution = charts?.distributionNotes || [];
  const statuts = charts?.repartitionStatuts || [];
  const evolution = charts?.evolutionData || [];
  const competences = charts?.competencesData || [];

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4, p: 3, borderRadius: 3, background: '#fff', border: '1px solid #E5E7EB',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2, background: `${C.secondary}15`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
            📈
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#1F2937', mb: 0.3 }}>Analyses</Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Vue d'ensemble des performances de vos classes
            </Typography>
          </Box>
        </Box>
        <Tooltip title="Retour au tableau de bord">
          <IconButton onClick={() => navigate('/dashboard/enseignant')}
            sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: C.secondary,
              transition: 'all 0.3s ease', '&:hover': { background: '#3B82F620', transform: 'translateY(-2px)' } }}>
            <ArrowBack sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
      </Box>

      {/* KPI */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={6} md={3}>
          <StatCard icon="👥" value={stats?.total_etudiants ?? 0} label="Étudiants suivis" color={C.secondary}
            sub={`${stats?.nb_specialites ?? 0} classe(s) · ${stats?.nb_matieres ?? 0} matière(s)`} />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard icon="📊" value={`${stats?.moyenne_classe ?? 0}/20`} label="Moyenne générale" color={C.primary}
            sub="Toutes classes confondues" />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard icon="✅" value={`${stats?.taux_reussite ?? 0}%`} label="Taux de réussite" color={C.success}
            sub="Étudiants ≥ 10/20" />
        </Grid>
        <Grid item xs={6} md={3}>
          <StatCard icon="⚠️" value={stats?.nb_a_risque ?? 0} label="Étudiants à risque" color={C.danger}
            sub="Moyenne < 10/20" />
        </Grid>
      </Grid>

      {/* Charts row 1 : distribution + statuts */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={7}>
          <SectionCard title="Distribution des moyennes" emoji="📊">
            <BarChart data={distribution} barSize={36}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="tranche" tick={{ fontSize: 12 }} stroke="#6B7280" />
              <YAxis tick={{ fontSize: 12 }} stroke="#6B7280" allowDecimals={false} />
              <RTooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }} formatter={v => [`${v} étudiant(s)`]} />
              <Bar dataKey="nombre" name="Étudiants" radius={[6, 6, 0, 0]}>
                {distribution.map((e, i) => <Cell key={i} fill={trancheColor(e.tranche)} />)}
              </Bar>
            </BarChart>
          </SectionCard>
        </Grid>
        <Grid item xs={12} md={5}>
          <SectionCard title="Répartition des statuts" emoji="🥧">
            <PieChart>
              <Pie data={statuts} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, value }) => `${name} (${value})`} labelLine={false}>
                {statuts.map((e, i) => <Cell key={i} fill={STATUT_COLORS[e.name] || C.secondary} />)}
              </Pie>
              <RTooltip formatter={(v, n) => [`${v} étudiant(s)`, n]} />
            </PieChart>
          </SectionCard>
        </Grid>
      </Grid>

      {/* Charts row 2 : réussite par spécialité + compétences */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={7}>
          <SectionCard title="Taux de réussite par classe" emoji="🏫">
            <BarChart data={parSpec} layout="vertical" margin={{ left: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} stroke="#6B7280" />
              <YAxis type="category" dataKey="nom_specialite" width={150} tick={{ fontSize: 11 }} stroke="#6B7280" />
              <RTooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }} formatter={(v) => [`${v}%`, 'Réussite']} />
              <Bar dataKey="taux_reussite" name="Taux de réussite" radius={[0, 6, 6, 0]} barSize={20}>
                {parSpec.map((e, i) => (
                  <Cell key={i} fill={e.taux_reussite >= 70 ? C.success : e.taux_reussite >= 50 ? C.warning : C.danger} />
                ))}
              </Bar>
            </BarChart>
          </SectionCard>
        </Grid>
        <Grid item xs={12} md={5}>
          {competences.length >= 3 ? (
            <SectionCard title="Maîtrise par matière" emoji="🎯">
              <RadarChart data={competences} outerRadius={95}>
                <PolarGrid stroke="#E5E7EB" />
                <PolarAngleAxis dataKey="competence" tick={{ fontSize: 10, fill: '#6B7280' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} stroke="#9CA3AF" />
                <Radar name="Maîtrise %" dataKey="A" stroke={C.secondary} fill={C.secondary} fillOpacity={0.35} />
                <RTooltip formatter={(v) => [`${v}%`, 'Maîtrise']} />
              </RadarChart>
            </SectionCard>
          ) : (
            <SectionCard title="Maîtrise par matière" emoji="🎯">
              <BarChart data={competences} barSize={30}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="competence" tick={{ fontSize: 10 }} stroke="#6B7280" />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} stroke="#6B7280" />
                <RTooltip formatter={(v) => [`${v}%`, 'Maîtrise']} />
                <Bar dataKey="A" name="Maîtrise" radius={[6, 6, 0, 0]} fill={C.secondary} />
              </BarChart>
            </SectionCard>
          )}
        </Grid>
      </Grid>

      {/* Évolution */}
      {evolution.length >= 2 && (
        <Card sx={{ borderRadius: 3, border: '1.5px solid #EAF4FF' }}>
          <CardContent sx={{ p: 3 }}>
            <Typography sx={{ fontWeight: 800, color: C.primary, mb: 2, fontSize: '0.95rem' }}>
              📈 Évolution de la moyenne
            </Typography>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={evolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="periode" tick={{ fontSize: 12 }} stroke="#6B7280" />
                <YAxis domain={[0, 20]} tick={{ fontSize: 12 }} stroke="#6B7280" />
                <RTooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }} />
                <Legend />
                <Line type="monotone" dataKey="moyenne" name="Moyenne /20" stroke={C.secondary} strokeWidth={3} dot={{ r: 4, fill: C.secondary }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {distribution.length === 0 && parSpec.length === 0 && (
        <Box sx={{ py: 8, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '3rem', mb: 1 }}>📭</Typography>
          <Typography sx={{ fontWeight: 700, color: C.primary, mb: 1 }}>Aucune donnée à analyser</Typography>
          <Typography sx={{ color: '#6B7280' }}>Les analyses apparaîtront dès que vos classes auront des notes.</Typography>
        </Box>
      )}
    </Box>
  );
}
