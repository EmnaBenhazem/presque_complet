import React, { useState, useRef, useEffect } from 'react';
import { Box, Typography, IconButton, TextField, keyframes } from '@mui/material';

// ── PALETTE (alignée sur Landing.jsx) ─────────────
const C = {
  navy:  '#1A3A6B',
  navyD: '#0F2549',
  blue:  '#4D9FFF',
  blueL: '#EAF4FF',
  blueD: '#1A6FD4',
  coral: '#FF6B35',
  green: '#06D6A0',
};

// ── KEYFRAMES ─────────────────────────────────────
const popIn = keyframes`
  from { opacity:0; transform:scale(0.6) translateY(20px); }
  to   { opacity:1; transform:scale(1) translateY(0); }
`;
const slideUp = keyframes`
  from { opacity:0; transform:translateY(12px); }
  to   { opacity:1; transform:translateY(0); }
`;
const bounceDot = keyframes`
  0%,80%,100% { transform:translateY(0); opacity:0.4; }
  40%          { transform:translateY(-5px); opacity:1; }
`;
// Léger flottement de la mascotte
const floatBubble = keyframes`
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-6px); }
`;
// Clignement des yeux du robot
const blink = keyframes`
  0%, 92%, 100% { transform: scaleY(1); }
  96%           { transform: scaleY(0.1); }
`;
// Oscillation de l'antenne
const antennaSway = keyframes`
  0%, 100% { transform: rotate(-6deg); }
  50%      { transform: rotate(6deg); }
`;

/* ═══════════════════════════════════════════════════════════
   AVATAR MASCOTTE — robot "assistant IA" dessiné en SVG.
   Style inspiré des assistants type emi-ai : tête arrondie,
   grands yeux brillants, antenne, petit sourire. Couleurs SIAPET.
   ═══════════════════════════════════════════════════════════ */
function BotAvatar({ size = 40, animated = true }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 64 64"
      sx={{ width: size, height: size, display: 'block' }}
    >
      <defs>
        <linearGradient id="botHead" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.blue} />
          <stop offset="100%" stopColor={C.blueD} />
        </linearGradient>
        <radialGradient id="botEye" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D6ECFF" />
        </radialGradient>
      </defs>

      {/* Antenne */}
      <Box
        component="g"
        sx={{
          transformOrigin: '32px 14px',
          animation: animated ? `${antennaSway} 3s ease-in-out infinite` : 'none',
        }}
      >
        <rect x="30.5" y="7" width="3" height="9" rx="1.5" fill={C.navy} />
        <circle cx="32" cy="6" r="3.4" fill={C.coral} />
      </Box>

      {/* Oreilles / écouteurs */}
      <rect x="6" y="28" width="6" height="14" rx="3" fill={C.navy} />
      <rect x="52" y="28" width="6" height="14" rx="3" fill={C.navy} />

      {/* Tête */}
      <rect x="12" y="16" width="40" height="36" rx="14" fill="url(#botHead)" />
      {/* Visage (écran) */}
      <rect x="17" y="22" width="30" height="24" rx="10" fill={C.navyD} opacity="0.92" />

      {/* Yeux (avec clignement) */}
      <Box
        component="g"
        sx={{
          transformOrigin: '32px 32px',
          animation: animated ? `${blink} 4.5s ease-in-out infinite` : 'none',
        }}
      >
        <circle cx="25.5" cy="31" r="4.2" fill="url(#botEye)" />
        <circle cx="38.5" cy="31" r="4.2" fill="url(#botEye)" />
        <circle cx="26.6" cy="29.8" r="1.3" fill={C.blueD} />
        <circle cx="39.6" cy="29.8" r="1.3" fill={C.blueD} />
      </Box>

      {/* Sourire */}
      <path
        d="M27 39 Q32 43 37 39"
        stroke={C.green}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />
    </Box>
  );
}

/* ═══════════════════════════════════════════════════════════
   BASE DE CONNAISSANCES
   Le chatbot ne connaît QUE le contenu ci-dessous. Toute
   question hors de ce périmètre déclenche la réponse de repli.
   ═══════════════════════════════════════════════════════════ */
const KNOWLEDGE_BASE = [
  {
    id: 'definition',
    keywords: ['c\'est quoi', 'cest quoi', 'qu\'est', 'quest', 'definition', 'définition', 'siapet', 'plateforme', 'site', 'cette plateforme', 'ce site', 'presente', 'présente', 'explique'],
    answer:
      "SIAPET (Système Intelligent d'Analyse Prédictive des Performances Éducatives) est une plateforme tunisienne qui analyse les performances éducatives grâce à l'intelligence artificielle. 🎓\n\nElle réunit administrateurs, recteurs, directeurs, enseignants et étudiants autour de données claires et de prédictions fiables.",
  },
  {
    id: 'pourquoi',
    keywords: ['pourquoi', 'but', 'objectif', 'utilité', 'utilite', 'sert', 'a quoi', 'à quoi', 'avantage', 'interet', 'intérêt', 'raison', 'besoin'],
    answer:
      "SIAPET existe pour transformer les données éducatives en décisions concrètes. 📊\n\n• Détecter tôt les étudiants à risque\n• Améliorer les taux de réussite\n• Donner une vue claire à chaque acteur (national, établissement, classe)\n• Remplacer l'intuition par des prédictions fondées sur l'IA",
  },
  {
    id: 'comment',
    keywords: ['comment', 'aide', 'aider', 'fonctionne', 'fonctionnement', 'marche', 'utiliser', 'utilise', 'comment ça', 'comment ca'],
    answer:
      "SIAPET vous aide à plusieurs niveaux : 🤖\n\n1. Collecte des données (notes, absences, objectifs)\n2. Analyse par des modèles d'IA entraînés\n3. Prédictions : risque d'échec, performance, taux de réussite\n4. Tableaux de bord et recommandations personnalisées par rôle\n\nChaque utilisateur retrouve les informations utiles à son rôle dès la connexion.",
  },
  {
    id: 'fonctionnalites',
    keywords: ['fonctionnalité', 'fonctionnalités', 'fonctionnalite', 'fonctionnalites', 'fonctions', 'features', 'que fait', 'que peut', 'capacités', 'outils'],
    answer:
      "Les principales fonctionnalités de SIAPET : ✨\n\n• Tableaux de bord en temps réel\n• Prédiction du risque d'échec étudiant\n• Prédiction de la performance et du taux de réussite\n• Identification des établissements/étudiants à risque\n• Statistiques par classe et par filière\n• Recommandations pédagogiques par IA\n• Visualisations et exports personnalisables",
  },
  {
    id: 'roles',
    keywords: ['role', 'rôle', 'roles', 'rôles', 'qui peut', 'utilisateur', 'utilisateurs', 'acteur', 'acteurs', 'pour qui', 'profil'],
    answer:
      "SIAPET s'adresse à 5 types d'utilisateurs : 👥\n\n• 👨‍💼 Administrateurs — vue nationale et KPIs\n• 🎓 Recteurs — gestion universitaire et rapports stratégiques\n• 🏛️ Directeurs — pilotage par filière et alertes\n• 👨‍🏫 Enseignants — suivi des classes et étudiants à risque\n• 👨‍🎓 Étudiants — progression personnelle et recommandations",
  },
  {
    id: 'ia',
    keywords: ['ia', 'intelligence artificielle', 'machine learning', 'ml', 'prediction', 'prédiction', 'predire', 'prédire', 'modele', 'modèle', 'algorithme'],
    answer:
      "SIAPET utilise des modèles d'intelligence artificielle entraînés pour : 🧠\n\n• Prédire le taux de réussite d'un établissement\n• Évaluer le risque d'échec d'un étudiant\n• Estimer la performance (note finale) attendue\n\nCes prédictions alimentent directement les tableaux de bord et les recommandations.",
  },
  {
    id: 'etudiant',
    keywords: ['etudiant', 'étudiant', 'eleve', 'élève', 'apprenant', 'mes notes', 'mes cours', 'progression', 'objectif'],
    answer:
      "Côté étudiant, SIAPET offre : 👨‍🎓\n\n• Le suivi personnalisé de votre progression\n• Vos notes, cours et absences\n• Un radar de compétences\n• Des objectifs à atteindre\n• Des recommandations d'apprentissage sur mesure",
  },
  {
    id: 'enseignant',
    keywords: ['enseignant', 'prof', 'professeur', 'classe', 'classes', 'eleves a risque', 'élèves à risque'],
    answer:
      "Côté enseignant, SIAPET propose : 👨‍🏫\n\n• Des statistiques détaillées par classe\n• L'identification automatique des étudiants à risque\n• Le suivi des notes et absences\n• Des recommandations pédagogiques propulsées par l'IA",
  },
  {
    id: 'connexion',
    keywords: ['connexion', 'connecter', 'compte', 'inscription', 'inscrire', 'login', 'mot de passe', 'acces', 'accès', 's\'inscrire', 'demande'],
    answer:
      "Pour utiliser SIAPET, cliquez sur « Se connecter » ou « Commencer » en haut de la page. 🚀\n\nSi vous n'avez pas encore de compte, vous pouvez faire une demande d'accès depuis la page de connexion.",
  },
  {
    id: 'contact',
    keywords: ['contact', 'contacter', 'email', 'mail', 'support', 'aide technique', 'joindre'],
    answer:
      "Vous pouvez contacter l'équipe SIAPET par email : 📧\n\nsiapet2026@gmail.com\n\nNous sommes là pour répondre à vos questions sur la plateforme.",
  },
  {
    id: 'salutation',
    keywords: ['bonjour', 'salut', 'bonsoir', 'hello', 'coucou', 'hey', 'ça va', 'ca va', 'cv'],
    answer:
      "Bonjour ! 👋 Je suis l'assistant SIAPET. Je peux vous expliquer ce qu'est la plateforme, à quoi elle sert et comment elle peut vous aider. Posez-moi votre question !",
  },
  {
    id: 'remerciement',
    keywords: ['merci', 'thanks', 'thank you', 'gentil', 'parfait', 'super', 'genial', 'génial'],
    answer:
      "Avec plaisir ! 😊 Si vous avez d'autres questions sur SIAPET, je reste disponible.",
  },
];

// Réponse de repli : tout ce qui sort du périmètre SIAPET.
const FALLBACK =
  "Désolé, je suis l'assistant SIAPET et je réponds uniquement aux questions concernant la plateforme. 🙂\n\nDemandez-moi par exemple : « C'est quoi SIAPET ? », « À quoi ça sert ? » ou « Comment ça peut m'aider ? »";

const WELCOME =
  "Bonjour ! 👋 Je suis l'assistant SIAPET. Je connais tout sur cette plateforme : ce qu'elle est, pourquoi elle existe et comment elle peut vous aider. Comment puis-je vous renseigner ?";

const SUGGESTIONS = [
  "C'est quoi SIAPET ?",
  "Pourquoi l'utiliser ?",
  "Comment ça m'aide ?",
  "Pour qui ?",
];

// ── Normalisation : minuscules, sans accents, sans ponctuation
const normalize = (str) =>
  str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w\s']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// ── Moteur de réponse : score par mots-clés
function findAnswer(userText) {
  const text = normalize(userText);
  if (!text) return FALLBACK;

  let best = null;
  let bestScore = 0;

  for (const entry of KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (text.includes(normalize(kw))) {
        // Mots-clés plus longs = plus spécifiques = plus de poids
        score += normalize(kw).split(' ').length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  return best ? best.answer : FALLBACK;
}

// ── Heure courte (HH:MM) pour l'horodatage
const now = () =>
  new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

// ── COMPOSANT ─────────────────────────────────────
export default function ChatbotSIAPET() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([{ from: 'bot', text: WELCOME, time: now() }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const scrollRef = useRef(null);

  const resetChat = () => {
    setMessages([{ from: 'bot', text: WELCOME, time: now() }]);
    setShowSuggestions(true);
    setInput('');
    setTyping(false);
  };

  // Auto-scroll vers le bas à chaque nouveau message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typing, open]);

  const send = (rawText) => {
    const text = (rawText ?? input).trim();
    if (!text) return;

    setMessages((m) => [...m, { from: 'user', text, time: now() }]);
    setInput('');
    setShowSuggestions(false);
    setTyping(true);

    // Petit délai pour simuler une "réflexion" et afficher l'indicateur
    setTimeout(() => {
      const answer = findAnswer(text);
      setMessages((m) => [...m, { from: 'bot', text: answer, time: now() }]);
      setTyping(false);
    }, 550);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <>
      {/* ══ FENÊTRE DE CHAT ══════════════════════ */}
      {open && (
        <Box
          sx={{
            position: 'fixed',
            bottom: { xs: 18, md: 26 },
            right: { xs: 16, md: 26 },
            zIndex: 1300,
            width: { xs: 'calc(100vw - 32px)', sm: 340 },
            maxWidth: 340,
            height: 460,
            maxHeight: 'calc(100vh - 70px)',
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '22px',
            overflow: 'hidden',
            background: '#fff',
            border: `1.5px solid ${C.blueL}`,
            boxShadow: '0 24px 70px rgba(26,58,107,0.30)',
            transformOrigin: 'bottom right',
            animation: `${popIn} 0.32s cubic-bezier(0.4,0,0.2,1)`,
          }}
        >
          {/* En-tête */}
          <Box
            sx={{
              position: 'relative',
              overflow: 'hidden',
              background: `linear-gradient(135deg, #FFFFFF, ${C.blueL})`,
              borderBottom: `1.5px solid ${C.blueL}`,
              px: 2,
              py: 1.2,
              display: 'flex',
              alignItems: 'center',
              gap: 1.2,
              // Motif pointillé décoratif (cohérent avec la landing)
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage: `radial-gradient(rgba(77,159,255,0.14) 1px, transparent 1px)`,
                backgroundSize: '18px 18px',
              },
            }}
          >
            <Box sx={{ position: 'relative' }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: `linear-gradient(135deg, ${C.blue}, ${C.blueD})`,
                  border: '2px solid #fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: `0 4px 14px ${C.blue}40`,
                }}
              >
                <BotAvatar size={30} />
              </Box>
              {/* Pastille "en ligne" sur l'avatar */}
              <Box
                sx={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: C.green,
                  border: '2px solid #fff',
                }}
              />
            </Box>
            <Box sx={{ flex: 1, position: 'relative' }}>
              <Typography sx={{ color: C.navy, fontWeight: 800, fontSize: '1.02rem', lineHeight: 1.2 }}>
                Assistant SIAPET
              </Typography>
              <Typography sx={{ color: '#6B7C93', fontSize: '0.72rem', fontWeight: 600, mt: 0.3 }}>
                Réponse instantanée · En ligne
              </Typography>
            </Box>
            {/* Réinitialiser la conversation */}
            <IconButton
              onClick={resetChat}
              size="small"
              sx={{ color: C.blueD, position: 'relative', '&:hover': { color: C.navy, background: 'rgba(77,159,255,0.12)' } }}
              aria-label="Réinitialiser la conversation"
              title="Nouvelle conversation"
            >
              <Box component="span" sx={{ fontSize: '1.05rem', lineHeight: 1 }}>↺</Box>
            </IconButton>
            <IconButton
              onClick={() => setOpen(false)}
              size="small"
              sx={{ color: C.blueD, position: 'relative', '&:hover': { color: C.navy, background: 'rgba(77,159,255,0.12)' } }}
              aria-label="Fermer le chat"
            >
              <Box component="span" sx={{ fontSize: '1.2rem', lineHeight: 1 }}>×</Box>
            </IconButton>
          </Box>

          {/* Corps des messages */}
          <Box
            ref={scrollRef}
            sx={{
              flex: 1,
              overflowY: 'auto',
              px: 2,
              py: 2,
              background: '#F4F8FF',
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              '&::-webkit-scrollbar': { width: '6px' },
              '&::-webkit-scrollbar-thumb': { background: C.blueL, borderRadius: '3px' },
            }}
          >
            {messages.map((m, i) => (
              <Box
                key={i}
                sx={{
                  alignSelf: m.from === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 0.8,
                  animation: `${slideUp} 0.25s ease-out`,
                }}
              >
                {/* Mini-avatar du bot */}
                {m.from === 'bot' && (
                  <Box sx={{ flexShrink: 0, mb: 0.3 }}>
                    <BotAvatar size={28} animated={false} />
                  </Box>
                )}
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: m.from === 'user' ? 'flex-end' : 'flex-start' }}>
                  <Box
                    sx={{
                      px: 1.8,
                      py: 1.3,
                      borderRadius: m.from === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background: m.from === 'user' ? `linear-gradient(135deg, ${C.blue}, ${C.blueD})` : '#fff',
                      color: m.from === 'user' ? '#fff' : C.navy,
                      border: m.from === 'user' ? 'none' : `1px solid ${C.blueL}`,
                      boxShadow: m.from === 'user' ? `0 4px 14px ${C.blue}30` : '0 2px 10px rgba(0,0,0,0.04)',
                      fontSize: '0.9rem',
                      lineHeight: 1.6,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {m.text}
                  </Box>
                  {m.time && (
                    <Typography sx={{ fontSize: '0.65rem', color: '#9BAAB8', mt: 0.4, px: 0.5 }}>
                      {m.time}
                    </Typography>
                  )}
                </Box>
              </Box>
            ))}

            {/* Indicateur "en train d'écrire" */}
            {typing && (
              <Box sx={{ alignSelf: 'flex-start', maxWidth: '85%', display: 'flex', alignItems: 'flex-end', gap: 0.8 }}>
                <Box sx={{ flexShrink: 0, mb: 0.3 }}>
                  <BotAvatar size={28} animated={false} />
                </Box>
                <Box
                  sx={{
                    px: 2,
                    py: 1.5,
                    borderRadius: '16px 16px 16px 4px',
                    background: '#fff',
                    border: `1px solid ${C.blueL}`,
                    display: 'flex',
                    gap: 0.6,
                  }}
                >
                  {[0, 1, 2].map((d) => (
                    <Box
                      key={d}
                      sx={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: C.blue,
                        animation: `${bounceDot} 1.2s ease-in-out ${d * 0.16}s infinite`,
                      }}
                    />
                  ))}
                </Box>
              </Box>
            )}

            {/* Suggestions rapides */}
            {showSuggestions && !typing && (
              <Box sx={{ mt: 0.5 }}>
                <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#9BAAB8', textTransform: 'uppercase', letterSpacing: '1px', mb: 1, ml: 0.5 }}>
                  Suggestions
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {SUGGESTIONS.map((s) => (
                  <Box
                    key={s}
                    onClick={() => send(s)}
                    sx={{
                      px: 1.6,
                      py: 0.8,
                      borderRadius: '50px',
                      background: '#fff',
                      border: `1.5px solid ${C.blue}40`,
                      color: C.blueD,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      '&:hover': { background: C.blueL, borderColor: C.blue, transform: 'translateY(-1px)' },
                    }}
                  >
                    {s}
                  </Box>
                ))}
                </Box>
              </Box>
            )}
          </Box>

          {/* Zone de saisie */}
          <Box
            sx={{
              px: 1.5,
              pt: 1.5,
              pb: 1,
              borderTop: `1px solid ${C.blueL}`,
              background: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <TextField
              fullWidth
              size="small"
              placeholder="Posez votre question..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              multiline
              maxRows={3}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: '14px',
                  background: '#F4F8FF',
                  fontSize: '0.9rem',
                  '& fieldset': { borderColor: C.blueL },
                  '&:hover fieldset': { borderColor: C.blue },
                  '&.Mui-focused fieldset': { borderColor: C.blue },
                },
              }}
            />
            <IconButton
              onClick={() => send()}
              disabled={!input.trim()}
              sx={{
                width: 42,
                height: 42,
                flexShrink: 0,
                color: '#fff',
                background: `linear-gradient(135deg, ${C.blue}, ${C.blueD})`,
                '&:hover': { background: `linear-gradient(135deg, ${C.blueD}, ${C.navy})` },
                '&.Mui-disabled': { background: '#CBD9EA', color: '#fff' },
              }}
              aria-label="Envoyer"
            >
              <Box component="span" sx={{ fontSize: '1.1rem', lineHeight: 1, transform: 'translateX(1px)' }}>➤</Box>
            </IconButton>
          </Box>

          {/* Pied de page de réassurance */}
          <Typography
            sx={{
              background: '#fff',
              textAlign: 'center',
              fontSize: '0.65rem',
              color: '#9BAAB8',
              pb: 1,
              px: 1.5,
            }}
          >
            🔒 Répond uniquement sur la plateforme SIAPET
          </Typography>
        </Box>
      )}

      {/* ══ MASCOTTE FLOTTANTE (visible uniquement quand fermé) ══ */}
      {!open && (
        <Box
          sx={{
            position: 'fixed',
            bottom: { xs: 18, md: 26 },
            right: { xs: 16, md: 26 },
            zIndex: 1300,
            display: 'flex',
            alignItems: 'center',
            gap: 1.2,
            // Le libellé n'apparaît qu'au survol de l'ensemble
            '&:hover .chat-label': { opacity: 1, transform: 'translateX(0)' },
          }}
        >
          {/* Libellé d'invite */}
          <Box
            className="chat-label"
            onClick={() => setOpen(true)}
            sx={{
              opacity: 0,
              transform: 'translateX(8px)',
              transition: 'all 0.28s ease',
              background: '#fff',
              color: C.navy,
              fontWeight: 700,
              fontSize: '0.82rem',
              px: 1.8,
              py: 0.9,
              borderRadius: '50px',
              border: `1.5px solid ${C.blueL}`,
              boxShadow: '0 6px 20px rgba(26,58,107,0.14)',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
              display: { xs: 'none', md: 'block' },
            }}
          >
            Besoin d'aide ? 👋
          </Box>

          {/* Mascotte seule, sans fond */}
          <Box
            onClick={() => setOpen(true)}
            sx={{
              position: 'relative',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              filter: 'drop-shadow(0 6px 12px rgba(26,58,107,0.30))',
              animation: `${floatBubble} 3.2s ease-in-out infinite`,
              transition: 'transform 0.25s ease',
              '&:hover': { transform: 'scale(1.12)' },
              '&:active': { transform: 'scale(0.95)' },
            }}
            aria-label="Ouvrir le chat"
          >
            <BotAvatar size={58} />

            {/* Badge de notification */}
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: C.coral,
                border: '2px solid #fff',
                color: '#fff',
                fontSize: '0.6rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              1
            </Box>
          </Box>
        </Box>
      )}
    </>
  );
}
