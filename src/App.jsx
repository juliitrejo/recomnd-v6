import { useEffect, useMemo, useState } from 'react';
import { ensureAnonymousUser } from './firebase/config';
import {
  fetchUserRecommendations,
  createRecommendation,
  toggleRecommendationStatus,
  removeRecommendation,
} from './services/recommendationsService';
import { searchMediaInApi, fetchMediaDetailsByImdbId } from './services/mediaApi';
import './index.css';

const MOOD_THEMES = {
  'Para reflexionar': {
    pillBg: '#EAE4F8',
    pillText: '#3B2D5E',
    stripe: '#C4B5FD',
    icon: '☕',
  },
  'Para maratonear': {
    pillBg: '#ffe8e8',
    pillText: '#951d1d',
    stripe: '#feb4b4',
    icon: '⚡',
  },
  'Para reírse': {
    pillBg: '#FEF3C7',
    pillText: '#78350F',
    stripe: '#FDE68A',
    icon: '☺️',
  },
  'Para inspirarse': {
    pillBg: '#cefec3',
    pillText: '#257112',
    stripe: '#6bfd47',
    icon: '✨',
  },
  'Para Desconectar': {
    pillBg: '#ffe0f8',
    pillText: '#812e68',
    stripe: '#fca5d0',
    icon: '🌙',
  },
  'Para asustarse': {
    pillBg: '#e9ecef',
    pillText: '#0F172A',
    stripe: '#abafb5',
    icon: '👻',
  },
  'Para emocionarse': {
    pillBg: '#E0E7FF',
    pillText: '#312E81',
    stripe: '#A5B4FC',
    icon: '🥲',
  },
  'Para enamorarse': {
    pillBg: '#FFE4EC',
    pillText: '#9D174D',
    stripe: '#F9A8D4',
    icon: '💖',
  },
};

const CATEGORY_ICONS = {
  Película: '🎬',
  Serie: '📺',
  Libro: '📖',
};

const API_CATEGORIES = ['Película', 'Serie', 'Libro'];

function isApiCategory(cat) {
  return API_CATEGORIES.includes(cat);
}

function getValidPosterUrl(item) {
  const candidate = item?.mediaData?.poster || item?.poster || '';
  if (!candidate || candidate === 'N/A') return '';
  return candidate.startsWith('http://') || candidate.startsWith('https://')
    ? candidate
    : '';
}

function normalizeMood(value) {
  return (value || '').trim().toLowerCase();
}

function isItemDone(item) {
  return item.status === 'Finalizado' || item.status === 'Vista';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('recomnd-dark-mode') === 'true';
  });

  // Recorrido y vistas: bienvenida, modal y pestañas
  const [showIntro, setShowIntro] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'pending' | 'done'

  // Filtros y orden
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMood, setSelectedMood] = useState(null);
  const [sortBy, setSortBy] = useState('recent');

  // Formulario
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Película');
  const [mood, setMood] = useState('Para reflexionar');
  const [recommendedBy, setRecommendedBy] = useState('');
  const [reason, setReason] = useState('');

  // Sugerencias API (OMDb para Película/Serie, Open Library para Libro)
  const [suggestions, setSuggestions] = useState([]);
  const [isSearchingApi, setIsSearchingApi] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState(null);

  useEffect(() => {
    localStorage.setItem('recomnd-dark-mode', String(darkMode));
  }, [darkMode]);

  // Cerrar modal con tecla Escape y bloquear scroll de fondo
  useEffect(() => {
    if (!isFormOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setIsFormOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFormOpen, isSubmitting]);

  const showMessage = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: '', message: '' }), 4000);
  };

  const loadData = async (uid) => {
    try {
      setLoading(true);
      const data = await fetchUserRecommendations(uid);
      setItems(data);
    } catch (error) {
      console.error(error);
      showMessage(
        'error',
        `No se pudieron cargar las recomendaciones: ${error.code || error.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const loggedUser = await ensureAnonymousUser();
        setUser(loggedUser);
        await loadData(loggedUser.uid);
      } catch (error) {
        console.error(error);
        showMessage(
          'error',
          `Error de autenticación en Firebase: ${error.code || error.message}`
        );
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    const trimmed = title.trim();

    if (!isApiCategory(category) || trimmed.length < 3) {
      setSuggestions([]);
      setIsSearchingApi(false);
      return;
    }

    if (selectedMedia && selectedMedia.title === trimmed) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingApi(true);
      const results = await searchMediaInApi(trimmed, category);
      if (!cancelled) {
        setSuggestions(results);
        setIsSearchingApi(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [title, category, selectedMedia]);

  const openFormModal = () => {
    if (selectedMood) {
      setMood(selectedMood);
    }
    setIsFormOpen(true);
  };

  const handleEnterFromIntro = (chosenMood = null, openModal = false) => {
    setSelectedMood(chosenMood);
    setActiveTab('all');
    setShowIntro(false);
    if (openModal) {
      if (chosenMood) setMood(chosenMood);
      setIsFormOpen(true);
    }
  };

  const handleSelectSuggestion = async (option) => {
    setSuggestions([]);
    setTitle(option.title);
    const details = await fetchMediaDetailsByImdbId(option.imdbID);
    setSelectedMedia(details || option);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim() || !recommendedBy.trim()) {
      showMessage('error', 'Completá el título y quién te lo recomendó.');
      return;
    }

    try {
      setIsSubmitting(true);
      const activeUser = user || (await ensureAnonymousUser());
      if (!user) setUser(activeUser);

      let mediaData = selectedMedia;
      if (!mediaData && isApiCategory(category) && title.trim().length >= 3) {
        const matches = await searchMediaInApi(title.trim(), category);
        if (matches.length > 0) {
          mediaData =
            (await fetchMediaDetailsByImdbId(matches[0].imdbID)) || matches[0];
        }
      }

      const cleanMood = mood.trim() || 'Para reflexionar';

      await createRecommendation(activeUser.uid, {
        title: title.trim(),
        category,
        mood: cleanMood,
        recommendedBy: recommendedBy.trim(),
        reason: reason.trim(),
        mediaData: mediaData || null,
      });

      await loadData(activeUser.uid);
      setTitle('');
      setRecommendedBy('');
      setReason('');
      setSuggestions([]);
      setSelectedMedia(null);
      setIsFormOpen(false);
      if (activeTab === 'done') {
        setActiveTab('all');
      }
      showMessage('success', 'Recomendación guardada.');
    } catch (error) {
      console.error(error);
      showMessage('error', `Error al guardar: ${error.code || error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      const nextStatus = await toggleRecommendationStatus(id, currentStatus);
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: nextStatus } : item
        )
      );
    } catch (error) {
      console.error(error);
      showMessage(
        'error',
        `No se pudo actualizar el estado: ${error.code || error.message}`
      );
    }
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm('¿Estás segura de eliminar esta recomendación?');
    if (!confirmed) return;
    try {
      await removeRecommendation(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.error(error);
      showMessage('error', `No se pudo eliminar: ${error.code || error.message}`);
    }
  };

  // Cantidad de ítems por mood para mostrar en la pantalla de bienvenida
  const moodCounts = useMemo(() => {
    const counts = {};
    items.forEach((item) => {
      const key = normalizeMood(item.mood);
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [items]);

  // Filtro base (por mood + búsqueda)
  const baseFilteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeMood = normalizeMood(selectedMood);

    return items.filter((item) => {
      const itemMood = normalizeMood(item.mood);
      const moodOk = !activeMood || itemMood === activeMood;
      const searchOk =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.recommendedBy || '').toLowerCase().includes(q);
      return moodOk && searchOk;
    });
  }, [items, searchQuery, selectedMood]);

  // Contadores de pestañas
  const tabCounts = useMemo(() => {
    let pending = 0;
    let done = 0;
    baseFilteredItems.forEach((item) => {
      if (isItemDone(item)) done += 1;
      else pending += 1;
    });
    return {
      all: baseFilteredItems.length,
      pending,
      done,
    };
  }, [baseFilteredItems]);

  // Lista final filtrada por pestaña + orden
  const visibleItems = useMemo(() => {
    const byTab = baseFilteredItems.filter((item) => {
      if (activeTab === 'pending') return !isItemDone(item);
      if (activeTab === 'done') return isItemDone(item);
      return true;
    });

    if (sortBy === 'az') {
      return [...byTab].sort((a, b) =>
        (a.title || '').localeCompare(b.title || '', 'es')
      );
    }
    return byTab;
  }, [baseFilteredItems, activeTab, sortBy]);

  const inputBaseStyle = {
    width: '100%',
    padding: '0.7rem 0.9rem',
    borderRadius: '0.75rem',
    border: '1px solid #E5DFD9',
    fontSize: '0.9rem',
    backgroundColor: '#FFFFFF',
    color: '#261C38',
    outline: 'none',
    boxSizing: 'border-box',
  };

  const selectBaseStyle = {
    ...inputBaseStyle,
    paddingRight: '2.4rem',
    appearance: 'none',
    backgroundImage: darkMode
      ? `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23F4EFFA' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`
      : `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23261C38' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 0.85rem center',
    backgroundSize: '0.95rem',
  };

  const labelStyle = {
    display: 'block',
    fontSize: '0.82rem',
    fontWeight: '700',
    marginBottom: '0.35rem',
    color: darkMode ? '#F4EFFA' : '#261C38',
  };

  const pageShellStyle = {
    minHeight: '100vh',
    backgroundColor: darkMode ? '#140F1D' : '#F7F2EA',
    backgroundImage: darkMode
      ? `
        radial-gradient(circle at 10% 14%, rgba(124, 58, 237, 0.14) 0%, transparent 38%),
        radial-gradient(circle at 90% 82%, rgba(167, 139, 250, 0.1) 0%, transparent 40%)
      `
      : `
        radial-gradient(circle at 8% 12%, rgba(234, 228, 248, 0.7) 0%, transparent 34%),
        radial-gradient(circle at 92% 22%, rgba(254, 243, 199, 0.55) 0%, transparent 32%),
        radial-gradient(circle at 85% 88%, rgba(234, 228, 248, 0.6) 0%, transparent 38%)
      `,
    color: darkMode ? '#F4EFFA' : '#261C38',
    padding: 'clamp(1.25rem, 3vw, 2.25rem) clamp(1rem, 3vw, 2rem) 4rem',
    position: 'relative',
    overflowX: 'hidden',
    transition: 'background-color 0.25s ease, color 0.25s ease',
  };

  const decorativeStrokes = (
    <>
      <svg
        width="220"
        height="130"
        viewBox="0 0 220 130"
        fill="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          pointerEvents: 'none',
          opacity: darkMode ? 0.45 : 0.75,
        }}
      >
        <path
          d="M15 -10 C 5 45, 70 75, 135 45 C 165 30, 175 10, 195 15"
          stroke="#9F7AEA"
          strokeWidth="1.75"
          fill="none"
        />
        <path
          d="M68 -14 C 58 28, 104 52, 162 24 C 186 12, 202 2, 225 6"
          stroke="#C4B5FD"
          strokeWidth="1.25"
          fill="none"
        />
      </svg>

      <svg
        width="190"
        height="150"
        viewBox="0 0 190 150"
        fill="none"
        style={{
          position: 'absolute',
          top: '16rem',
          left: '-1.5rem',
          pointerEvents: 'none',
          opacity: darkMode ? 0.32 : 0.55,
        }}
      >
        <path
          d="M-10 20 C 35 12, 58 52, 34 92 C 18 118, 48 135, 82 125"
          stroke="#B794F4"
          strokeWidth="1.4"
          fill="none"
        />
        <path
          d="M-5 55 C 24 48, 38 74, 22 98"
          stroke="#D6BCFA"
          strokeWidth="1.15"
          fill="none"
        />
      </svg>

      <svg
        width="210"
        height="160"
        viewBox="0 0 210 160"
        fill="none"
        style={{
          position: 'absolute',
          bottom: '1rem',
          right: '-1rem',
          pointerEvents: 'none',
          opacity: darkMode ? 0.35 : 0.6,
        }}
      >
        <path
          d="M35 165 C 55 110, 115 95, 165 125 C 188 138, 205 118, 220 95"
          stroke="#9F7AEA"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M78 168 C 94 128, 138 118, 175 140"
          stroke="#C4B5FD"
          strokeWidth="1.15"
          fill="none"
        />
      </svg>
    </>
  );

  // ====== PANTALLA 1: BIENVENIDA POR MOOD ======
  if (showIntro) {
    return (
      <div className={darkMode ? 'dark-theme' : ''} style={pageShellStyle}>
        {decorativeStrokes}

        <div
          style={{
            maxWidth: '900px',
            margin: '0 auto',
            width: '100%',
            minHeight: 'calc(100vh - 5rem)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            zIndex: 1,
          }}
        >
          {/* Barra superior */}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="mood-pill-btn dark-surface"
              style={{
                padding: '0.5rem 0.95rem',
                borderRadius: '2rem',
                border: '1px solid #E5DFD9',
                backgroundColor: '#FFFFFF',
                color: darkMode ? '#F4EFFA' : '#261C38',
                fontSize: '0.82rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span>{darkMode ? '☀️' : '🌙'}</span>
              <span>{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
            </button>
          </div>

          {/* Contenido central */}
          <main
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              padding: '2rem 0 2.5rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.75rem',
                marginBottom: '0.55rem',
              }}
            >
              <h1
                className="serif-title dark-text-main"
                style={{
                  fontSize: 'clamp(2.8rem, 7vw, 4.2rem)',
                  fontWeight: '800',
                  margin: 0,
                  letterSpacing: '-0.03em',
                  color: '#261C38',
                  lineHeight: 1.05,
                }}
              >
                Recomnd
              </h1>
              <img
                src="/logo-recomnd.png"
                alt="Logo Recomnd"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                style={{
                  height: 'clamp(2.5rem, 6vw, 3.3rem)',
                  width: 'auto',
                  objectFit: 'contain',
                }}
              />
            </div>

            <p
              className="serif-title dark-text-muted"
              style={{
                color: '#4A3F5C',
                margin: '0 0 2.25rem 0',
                fontSize: 'clamp(1rem, 2vw, 1.18rem)',
                maxWidth: '520px',
              }}
            >
              Tu bitácora cultural de películas, series y libros organizada por mood.
            </p>

            {/* Tarjeta protagonista de selección de mood */}
            <div
              className="dark-surface"
              style={{
                width: '100%',
                backgroundColor: '#FFFFFF',
                borderRadius: '1.5rem',
                border: '1px solid #EBE5DF',
                boxShadow: '0 14px 36px -12px rgba(38, 28, 56, 0.08)',
                padding: 'clamp(1.4rem, 3.5vw, 2.25rem)',
                marginBottom: '1.75rem',
              }}
            >
              <h2
                className="serif-title dark-text-main"
                style={{
                  margin: '0 0 0.35rem 0',
                  fontSize: 'clamp(1.45rem, 3vw, 1.9rem)',
                  fontWeight: '800',
                  color: '#261C38',
                }}
              >
                ¿Cómo te sentís hoy?
              </h2>
              <p
                className="dark-text-muted"
                style={{
                  margin: '0 0 1.5rem 0',
                  fontSize: '0.9rem',
                  color: '#6E657E',
                }}
              >
                Elegí un mood para ver tus recomendaciones filtradas al instante.
              </p>

              <div className="intro-mood-grid">
                {Object.entries(MOOD_THEMES).map(([moodName, theme]) => {
                  const count = moodCounts[normalizeMood(moodName)] || 0;
                  return (
                    <button
                      key={moodName}
                      type="button"
                      className="intro-mood-card"
                      onClick={() => handleEnterFromIntro(moodName, false)}
                      style={{
                        backgroundColor: theme.pillBg,
                        color: theme.pillText,
                        border: `1.5px solid ${theme.stripe}`,
                        borderRadius: '1.1rem',
                        padding: '1.05rem 1.1rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.6rem',
                        textAlign: 'left',
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>{theme.icon}</span>
                        <span style={{ fontWeight: '700', fontSize: '0.92rem', whiteSpace: 'nowrap' }}>{moodName}</span>
                      </div>

                      {!loading && count > 0 && (
                        <span
                          style={{
                            backgroundColor: 'rgba(255, 255, 255, 0.72)',
                            color: theme.pillText,
                            fontSize: '0.74rem',
                            fontWeight: '800',
                            padding: '0.18rem 0.55rem',
                            borderRadius: '999px',
                            flexShrink: 0,
                          }}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Acciones principales */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.85rem',
              }}
            >
              <button
                type="button"
                onClick={() => handleEnterFromIntro(null, false)}
                className="btn-plum-primary"
                style={{
                  backgroundColor: '#4f3584',
                  color: '#FFFFFF',
                  padding: '0.85rem 1.5rem',
                  borderRadius: '2rem',
                  border: 'none',
                  fontWeight: '700',
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <span>Ir a mi bitácora completa</span>
                <span>→</span>
              </button>

              <button
                type="button"
                onClick={() => handleEnterFromIntro(null, true)}
                className="mood-pill-btn dark-surface"
                style={{
                  backgroundColor: '#FFFFFF',
                  color: darkMode ? '#F4EFFA' : '#261C38',
                  padding: '0.85rem 1.35rem',
                  borderRadius: '2rem',
                  border: '1px solid #E5DFD9',
                  fontWeight: '700',
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                }}
              >
                <span>+</span>
                <span>Nueva recomendación</span>
              </button>
            </div>
          </main>

          <div style={{ height: '1rem' }} />
        </div>
      </div>
    );
  }

  // ====== PANTALLA 2: BITÁCORA PRINCIPAL ======
  return (
    <div className={darkMode ? 'dark-theme' : ''} style={pageShellStyle}>
      {decorativeStrokes}

      <div
        style={{
          maxWidth: '1120px',
          margin: '0 auto',
          width: '100%',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* Header Editorial + Botones de Acción */}
        <header
          style={{
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              title="Volver a la pantalla de bienvenida"
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                marginBottom: '0.25rem',
                textAlign: 'left',
              }}
            >
              <h1
                className="serif-title dark-text-main"
                style={{
                  fontSize: 'clamp(2.2rem, 5vw, 3.1rem)',
                  fontWeight: '800',
                  margin: 0,
                  letterSpacing: '-0.03em',
                  color: '#261C38',
                  lineHeight: 1.05,
                }}
              >
                Recomnd
              </h1>
              <img
                src="/logo-recomnd.png"
                alt="Logo Recomnd"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                style={{
                  height: 'clamp(2rem, 4.5vw, 2.4rem)',
                  width: 'auto',
                  objectFit: 'contain',
                }}
              />
            </button>
            <p
              className="serif-title dark-text-muted"
              style={{
                color: '#4A3F5C',
                margin: 0,
                fontSize: 'clamp(0.92rem, 1.6vw, 1.05rem)',
              }}
            >
              Tu bitácora cultural de películas, series y libros organizada por mood.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              className="mood-pill-btn dark-surface"
              style={{
                padding: '0.52rem 0.9rem',
                borderRadius: '2rem',
                border: '1px solid #E5DFD9',
                backgroundColor: '#FFFFFF',
                color: darkMode ? '#F4EFFA' : '#261C38',
                fontSize: '0.82rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
              }}
            >
              <span>←</span>
              <span>Inicio</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="mood-pill-btn dark-surface"
              style={{
                padding: '0.52rem 0.95rem',
                borderRadius: '2rem',
                border: '1px solid #E5DFD9',
                backgroundColor: '#FFFFFF',
                color: darkMode ? '#F4EFFA' : '#261C38',
                fontSize: '0.82rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span>{darkMode ? '☀️' : '🌙'}</span>
              <span>{darkMode ? 'Modo claro' : 'Modo oscuro'}</span>
            </button>

            <button
              type="button"
              onClick={openFormModal}
              className="btn-plum-primary"
              style={{
                padding: '0.56rem 1.15rem',
                borderRadius: '2rem',
                border: 'none',
                backgroundColor: '#4f3584',
                color: '#FFFFFF',
                fontSize: '0.85rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span style={{ fontSize: '1rem', lineHeight: 1 }}>+</span>
              <span>Nueva recomendación</span>
            </button>
          </div>
        </header>

        {/* Barra de Búsqueda Ancha */}
        <div style={{ position: 'relative', marginBottom: '1.25rem', width: '100%' }}>
          <span
            style={{
              position: 'absolute',
              left: '1.15rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: darkMode ? '#C4B5FD' : '#4A3F5C',
              fontSize: '1rem',
              pointerEvents: 'none',
              zIndex: 2,
            }}
          >
            🔍
          </span>
          <input
            type="text"
            placeholder="Buscar título o quien recomendó..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.85rem 3.2rem 0.85rem 2.85rem',
              borderRadius: '2rem',
              border: '1px solid #EBE5DF',
              backgroundColor: '#FFFFFF',
              color: '#261C38',
              fontSize: '0.92rem',
              boxShadow: '0 2px 10px rgba(38, 28, 56, 0.03)',
              outline: 'none',
            }}
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              title="Limpiar búsqueda"
              style={{
                position: 'absolute',
                right: '0.55rem',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '2.1rem',
                height: '2.1rem',
                borderRadius: '50%',
                border: 'none',
                backgroundColor: '#DDD6FE',
                color: '#261C38',
                cursor: 'pointer',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2,
              }}
            >
              ✕
            </button>
          ) : (
            <div
              style={{
                position: 'absolute',
                right: '0.55rem',
                top: '50%',
                transform: 'translateY(-50%)',
                width: '2.1rem',
                height: '2.1rem',
                borderRadius: '50%',
                backgroundColor: '#DDD6FE',
                color: '#261C38',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.95rem',
                fontWeight: 'bold',
                pointerEvents: 'none',
                zIndex: 2,
              }}
            >
              →
            </div>
          )}
        </div>

        {/* Barra Horizontal de Filtros por Mood */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '1.75rem',
            width: '100%',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexShrink: 0 }}>
            <span
              className="dark-text-main"
              style={{
                fontWeight: '700',
                fontSize: '0.9rem',
                color: '#261C38',
                whiteSpace: 'nowrap',
              }}
            >
              ¿Cómo te sentís?
            </span>
            <span
              className="dark-divider"
              style={{ width: '1px', height: '1.35rem', backgroundColor: '#E2DBD5' }}
            />
          </div>

          <div
            className="mood-bar-scroll"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              overflowX: 'auto',
              paddingBottom: '0.35rem',
              paddingTop: '0.15rem',
              WebkitOverflowScrolling: 'touch',
              flex: 1,
              minWidth: 0,
            }}
          >
            {Object.entries(MOOD_THEMES).map(([moodName, theme]) => {
              const isSelected = normalizeMood(selectedMood) === normalizeMood(moodName);
              return (
                <button
                  key={moodName}
                  type="button"
                  className="mood-pill-btn"
                  onClick={() => setSelectedMood(isSelected ? null : moodName)}
                  style={{
                    padding: '0.48rem 1rem',
                    borderRadius: '2rem',
                    border: isSelected
                      ? `1.5px solid ${darkMode ? '#F4EFFA' : '#261C38'}`
                      : '1px solid transparent',
                    backgroundColor: theme.pillBg,
                    color: theme.pillText,
                    fontSize: '0.84rem',
                    fontWeight: isSelected ? '700' : '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: isSelected ? '0 3px 10px rgba(38, 28, 56, 0.12)' : 'none',
                  }}
                >
                  <span>{theme.icon}</span>
                  <span>{moodName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mensajes de feedback */}
        {feedback.message && (
          <div
            style={{
              marginBottom: '1.25rem',
              padding: '0.75rem 1rem',
              borderRadius: '0.9rem',
              fontSize: '0.85rem',
              fontWeight: '600',
              backgroundColor: feedback.type === 'error' ? '#FEE2E2' : '#DCFCE7',
              color: feedback.type === 'error' ? '#7F1D1D' : '#14532D',
            }}
          >
            {feedback.message}
          </div>
        )}

        {/* Encabezado de Sección + Pestañas + Ordenamiento */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1.25rem',
            gap: '0.9rem',
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              flexWrap: 'wrap',
            }}
          >
            <h2
              className="serif-title dark-text-main"
              style={{
                fontSize: 'clamp(1.35rem, 2.5vw, 1.65rem)',
                fontWeight: '800',
                margin: 0,
                color: '#261C38',
              }}
            >
              Mis Recomendaciones
            </h2>

            {/* Pestañas Todas / Pendientes / Vistas */}
            <div className="tabs-container" role="tablist" aria-label="Filtrar por estado">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'all'}
                className={`tab-btn ${activeTab === 'all' ? 'tab-btn-active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                <span>Todas</span>
                <span className="tab-count-badge">{tabCounts.all}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pending'}
                className={`tab-btn ${activeTab === 'pending' ? 'tab-btn-active' : ''}`}
                onClick={() => setActiveTab('pending')}
              >
                <span>⏳ Pendientes</span>
                <span className="tab-count-badge">{tabCounts.pending}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'done'}
                className={`tab-btn ${activeTab === 'done' ? 'tab-btn-active' : ''}`}
                onClick={() => setActiveTab('done')}
              >
                <span>✅ Vistas / Leídos</span>
                <span className="tab-count-badge">{tabCounts.done}</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {(selectedMood || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMood(null);
                  setSearchQuery('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: darkMode ? '#C4B5FD' : '#6B46C1',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                Limpiar filtros
              </button>
            )}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                padding: '0.45rem 2.1rem 0.45rem 0.9rem',
                borderRadius: '2rem',
                border: '1px solid #E5DFD9',
                backgroundColor: '#FFFFFF',
                color: '#261C38',
                fontSize: '0.82rem',
                fontWeight: '600',
                cursor: 'pointer',
                appearance: 'none',
                backgroundImage: darkMode
                  ? `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23F4EFFA' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`
                  : `url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23261C38' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 0.65rem center',
                backgroundSize: '0.85rem',
              }}
            >
              <option value="recent">Ordenar por: Recientes</option>
              <option value="az">Ordenar por: A - Z</option>
            </select>
          </div>
        </div>

        {/* Estado de carga */}
        {loading && (
          <div
            className="dark-surface dark-text-muted"
            style={{
              backgroundColor: '#FFFFFF',
              padding: '2.5rem',
              borderRadius: '1.1rem',
              textAlign: 'center',
              border: '1px solid #EBE5DF',
              color: '#6E657E',
            }}
          >
            Cargando tu bitácora...
          </div>
        )}

        {/* Estado vacío */}
        {!loading && visibleItems.length === 0 && (
          <div
            className="dark-empty-box"
            style={{
              backgroundColor: '#FFFFFF',
              padding: '3rem 1.5rem',
              borderRadius: '1.2rem',
              textAlign: 'center',
              border: '1.5px dashed #DDD6FE',
            }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>
              {activeTab === 'done' ? '✨' : '🍿'}
            </div>
            <p
              className="dark-text-main"
              style={{
                margin: '0 0 0.3rem 0',
                fontWeight: '700',
                fontSize: '1rem',
                color: '#261C38',
              }}
            >
              {activeTab === 'done'
                ? 'Todavía no marcaste nada como visto o leído'
                : 'No hay recomendaciones para mostrar acá'}
            </p>
            <p
              className="dark-text-muted"
              style={{ margin: '0 0 1.25rem 0', fontSize: '0.86rem', color: '#6E657E' }}
            >
              {selectedMood || searchQuery
                ? 'Probá cambiando de pestaña, limpiando los filtros o agregando una nueva.'
                : 'Sumá tu primera película, serie o libro recomendado para empezar.'}
            </p>
            <button
              type="button"
              onClick={openFormModal}
              className="btn-plum-primary"
              style={{
                backgroundColor: '#4f3584',
                color: '#FFFFFF',
                padding: '0.68rem 1.25rem',
                borderRadius: '2rem',
                border: 'none',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <span>+</span>
              <span>Agregar recomendación</span>
            </button>
          </div>
        )}

        {/* Grilla de Tarjetas (ancho completo, 2 columnas en desktop) */}
        {!loading && visibleItems.length > 0 && (
          <div className="recs-grid">
            {visibleItems.map((item) => {
              const matchedTheme = Object.entries(MOOD_THEMES).find(
                ([key]) => normalizeMood(key) === normalizeMood(item.mood)
              );
              const theme = matchedTheme
                ? matchedTheme[1]
                : MOOD_THEMES['Para reflexionar'];
              const catIcon = CATEGORY_ICONS[item.category] || '🎬';
              const initial = (item.recommendedBy || '?').trim().charAt(0).toUpperCase();
              const isDone = isItemDone(item);
              const posterUrl = getValidPosterUrl(item);

              return (
                <div
                  key={item.id}
                  className="rec-card dark-surface"
                  style={{
                    backgroundColor: '#FFFFFF',
                    padding: 'clamp(1rem, 2.5vw, 1.35rem) clamp(1rem, 2.5vw, 1.45rem)',
                    borderRadius: '1.1rem',
                    border: '1px solid #EBE5DF',
                    borderLeft: `6px solid ${theme.stripe}`,
                    boxShadow: '0 4px 14px rgba(38, 28, 56, 0.03)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.85rem',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.9rem',
                      overflowWrap: 'break-word',
                      wordBreak: 'break-word',
                    }}
                  >
                    {posterUrl && (
                      <img
                        src={posterUrl}
                        alt={`Póster de ${item.title}`}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        style={{
                          width: '56px',
                          height: '82px',
                          objectFit: 'cover',
                          borderRadius: '0.55rem',
                          flexShrink: 0,
                          border: '1px solid #EBE5DF',
                        }}
                      />
                    )}

                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* Etiquetas superiores */}
                      <div
                        style={{
                          display: 'flex',
                          gap: '0.45rem',
                          marginBottom: '0.6rem',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                        }}
                      >
                        <span
                          className="dark-badge-lavender"
                          style={{
                            fontSize: '0.73rem',
                            backgroundColor: '#EAE4F8',
                            color: '#3B2D5E',
                            padding: '0.24rem 0.68rem',
                            borderRadius: '2rem',
                            fontWeight: '600',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                          }}
                        >
                          <span>{catIcon}</span>
                          <span>{item.category}</span>
                        </span>

                        <span
                          style={{
                            fontSize: '0.73rem',
                            backgroundColor: theme.pillBg,
                            color: theme.pillText,
                            padding: '0.24rem 0.72rem',
                            borderRadius: '2rem',
                            fontWeight: '600',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                          }}
                        >
                          <span>{theme.icon}</span>
                          <span>{item.mood}</span>
                        </span>
                      </div>

                      {/* Título */}
                      <h4
                        className="serif-title dark-text-main"
                        style={{
                          margin: '0 0 0.5rem 0',
                          fontSize: 'clamp(1.12rem, 2.2vw, 1.26rem)',
                          fontWeight: '800',
                          color: '#261C38',
                          letterSpacing: '-0.01em',
                        }}
                      >
                        {item.title}
                        {item.mediaData?.year ? ` (${item.mediaData.year})` : ''}
                      </h4>

                      {/* Recomendador */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          marginBottom: item.reason ? '0.65rem' : 0,
                        }}
                      >
                        <span
                          className="dark-avatar-badge"
                          style={{
                            width: '1.45rem',
                            height: '1.45rem',
                            borderRadius: '50%',
                            backgroundColor: '#FCE7F3',
                            color: '#9D174D',
                            fontSize: '0.72rem',
                            fontWeight: '800',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {initial}
                        </span>
                        <span
                          className="dark-text-muted"
                          style={{
                            color: '#6E657E',
                            fontSize: 'clamp(0.8rem, 1.8vw, 0.85rem)',
                          }}
                        >
                          Recomendado por{' '}
                          <strong
                            className="dark-text-main"
                            style={{ color: '#261C38', fontWeight: '700' }}
                          >
                            {item.recommendedBy}
                          </strong>
                        </span>
                      </div>

                      {/* Cita / Motivo */}
                      {item.reason && (
                        <p
                          className="dark-text-muted"
                          style={{
                            fontFamily: 'inherit',
                            margin: 0,
                            fontStyle: 'italic',
                            color: '#4A3F5C',
                            fontSize: 'clamp(0.83rem, 1.8vw, 0.89rem)',
                            paddingLeft: '0.65rem',
                            borderLeft: `2.5px solid ${theme.stripe}`,
                            lineHeight: 1.45,
                          }}
                        >
                          “{item.reason}”
                        </p>
                      )}

                      {/* Metadatos de API (género/autor y sinopsis) */}
                      {(item.mediaData?.genre || item.mediaData?.plot) && (
                        <>
                          <div
                            className="dark-divider"
                            style={{
                              height: '1px',
                              backgroundColor: '#EBE5DF',
                              margin: '0.6rem 0 0.45rem',
                            }}
                          />
                          <p
                            className="dark-text-muted"
                            style={{
                              margin: 0,
                              fontSize: '0.78rem',
                              color: '#6E657E',
                              lineHeight: 1.4,
                            }}
                          >
                            {item.mediaData.genre ? `${item.mediaData.genre} — ` : ''}
                            {item.mediaData.plot || ''}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Botones de Acción: Estado + Borrar */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.45rem',
                      flexShrink: 0,
                      position: 'relative',
                      zIndex: 1,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item.id, item.status)}
                      className="mood-pill-btn"
                      title="Cambiar estado"
                      style={{
                        backgroundColor: isDone
                          ? darkMode
                            ? '#1B3B2B'
                            : '#DCFCE7'
                          : darkMode
                          ? '#2E2244'
                          : '#F3F0FA',
                        color: isDone
                          ? darkMode
                            ? '#86EFAC'
                            : '#166534'
                          : darkMode
                          ? '#DDD6FE'
                          : '#4C1D95',
                        border: 'none',
                        padding: '0.4rem 0.75rem',
                        borderRadius: '2rem',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <span>{isDone ? '✅' : '⏳'}</span>
                      <span>
                        {isDone
                          ? item.category === 'Libro'
                            ? 'Leído'
                            : 'Vista'
                          : 'Pendiente'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="btn-delete-pill"
                      title="Eliminar recomendación"
                      style={{
                        backgroundColor: '#FEE2E2',
                        color: '#991B1B',
                        border: 'none',
                        padding: '0.4rem 0.75rem',
                        borderRadius: '2rem',
                        cursor: 'pointer',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <span>🗑️</span>
                      <span>Borrar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ====== MODAL DE NUEVA RECOMENDACIÓN ====== */}
      {isFormOpen && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isSubmitting) setIsFormOpen(false);
          }}
        >
          <form
            onSubmit={handleAdd}
            className="modal-card dark-surface"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera Lavanda del Modal */}
            <div
              className="dark-form-header"
              style={{
                background: 'linear-gradient(135deg, #EAE4F8 0%, #DFD6F6 100%)',
                padding: '1.25rem 1.4rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: '1rem',
              }}
            >
              <div>
                <h3
                  className="serif-title dark-text-main"
                  style={{
                    fontSize: '1.3rem',
                    fontWeight: '800',
                    margin: '0 0 0.2rem 0',
                    color: '#261C38',
                  }}
                >
                  Nueva recomendación
                </h3>
                <p
                  className="serif-title dark-text-muted"
                  style={{
                    margin: 0,
                    fontSize: '0.82rem',
                    color: '#4A3F5C',
                  }}
                >
                  Anotá antes de que te olvides quién te la pasó.
                </p>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setIsFormOpen(false)}
                title="Cerrar"
                style={{
                  width: '2rem',
                  height: '2rem',
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(38,28,56,0.08)',
                  color: darkMode ? '#F4EFFA' : '#261C38',
                  fontWeight: '700',
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            {/* Cuerpo del Formulario */}
            <div style={{ padding: '1.35rem 1.4rem 1.5rem' }}>
              <div style={{ marginBottom: '0.95rem' }}>
                <label style={labelStyle}>Título *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setSelectedMedia(null);
                  }}
                  placeholder="Ej: Crepúsculo, Duna..."
                  disabled={isSubmitting}
                  autoFocus
                  style={inputBaseStyle}
                />

                {isApiCategory(category) &&
                  (isSearchingApi || suggestions.length > 0) && (
                    <div
                      className="dark-surface"
                      style={{
                        marginTop: '0.4rem',
                        borderRadius: '0.75rem',
                        border: '1px solid #E5DFD9',
                        backgroundColor: '#FFFFFF',
                        overflow: 'hidden',
                      }}
                    >
                      {isSearchingApi && (
                        <div style={{ padding: '0.55rem 0.8rem', fontSize: '0.78rem', opacity: 0.75 }}>
                          Buscando coincidencias...
                        </div>
                      )}
                      {!isSearchingApi &&
                        suggestions.map((sug) => (
                          <button
                            key={sug.imdbID}
                            type="button"
                            onClick={() => handleSelectSuggestion(sug)}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '0.55rem 0.8rem',
                              border: 'none',
                              borderBottom: '1px solid rgba(0,0,0,0.06)',
                              background: 'transparent',
                              color: 'inherit',
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                            }}
                          >
                            <strong>{sug.title}</strong>
                            {sug.year ? ` (${sug.year})` : ''}
                            {sug.director ? ` · ${sug.director}` : ''}
                          </button>
                        ))}
                    </div>
                  )}

                {selectedMedia && isApiCategory(category) && (
                  <div
                    className="dark-badge-lavender"
                    style={{
                      marginTop: '0.4rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '0.55rem',
                      fontSize: '0.75rem',
                      backgroundColor: '#EAE4F8',
                      color: '#261C38',
                    }}
                  >
                    ✓ {selectedMedia.title}
                    {selectedMedia.year ? ` (${selectedMedia.year})` : ''}
                    {selectedMedia.genre ? ` · ${selectedMedia.genre}` : ''}
                  </div>
                )}
              </div>

              <div style={{ marginBottom: '0.95rem' }}>
                <label style={labelStyle}>Categoría</label>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setSuggestions([]);
                    setSelectedMedia(null);
                  }}
                  disabled={isSubmitting}
                  style={selectBaseStyle}
                >
                  <option value="Película">🎬 Película</option>
                  <option value="Serie">📺 Serie</option>
                  <option value="Libro">📖 Libro</option>
                </select>
              </div>

              <div style={{ marginBottom: '0.95rem' }}>
                <label style={labelStyle}>Mood / Ocasión</label>
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  disabled={isSubmitting}
                  style={selectBaseStyle}
                >
                  {Object.keys(MOOD_THEMES).map((mKey) => (
                    <option key={mKey} value={mKey}>
                      {MOOD_THEMES[mKey].icon} {mKey}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '0.95rem' }}>
                <label style={labelStyle}>¿Quién te lo recomendó? *</label>
                <input
                  type="text"
                  value={recommendedBy}
                  onChange={(e) => setRecommendedBy(e.target.value)}
                  placeholder="Ej: Jazmín, TikTok..."
                  disabled={isSubmitting}
                  style={inputBaseStyle}
                />
              </div>

              <div style={{ marginBottom: '1.35rem' }}>
                <label style={labelStyle}>¿Por qué vale la pena?</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ej: El giro del final es increíble..."
                  rows="2"
                  disabled={isSubmitting}
                  style={{ ...inputBaseStyle, resize: 'vertical', lineHeight: 1.4 }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsFormOpen(false)}
                  className="mood-pill-btn dark-surface"
                  style={{
                    flex: '0 0 auto',
                    backgroundColor: '#FFFFFF',
                    color: darkMode ? '#F4EFFA' : '#261C38',
                    padding: '0.82rem 1.1rem',
                    borderRadius: '0.75rem',
                    border: '1px solid #E5DFD9',
                    fontWeight: '600',
                    cursor: 'pointer',
                    fontSize: '0.88rem',
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-plum-primary"
                  style={{
                    flex: 1,
                    backgroundColor: '#4f3584',
                    color: '#FFFFFF',
                    padding: '0.82rem 1rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    fontWeight: '600',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <span>+</span>
                  <span>{isSubmitting ? 'Guardando...' : 'Guardar recomendación'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}