import { useEffect, useState } from 'react';
import { searchMediaInApi, fetchMediaDetailsByImdbId } from '../services/mediaApi';

export default function RecommendationForm({ onAdd, isSubmitting }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Película');
  const [recommendedBy, setRecommendedBy] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const [suggestions, setSuggestions] = useState([]);
  const [isSearchingApi, setIsSearchingApi] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState(null);

  useEffect(() => {
    const canSearchApi = category === 'Película' || category === 'Serie';
    const trimmedTitle = title.trim();

    if (!canSearchApi || trimmedTitle.length < 3) {
      setSuggestions([]);
      setIsSearchingApi(false);
      return;
    }

    if (selectedMedia && selectedMedia.title === trimmedTitle) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingApi(true);
      const results = await searchMediaInApi(trimmedTitle, category);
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

  const handleSelectSuggestion = async (item) => {
    setSuggestions([]);
    setTitle(item.title);
    const details = await fetchMediaDetailsByImdbId(item.imdbID);
    setSelectedMedia(details || item);
  };

  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
    setSuggestions([]);
    setSelectedMedia(null);
  };

  const handleTitleChange = (e) => {
    setTitle(e.target.value);
    setSelectedMedia(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !recommendedBy.trim()) {
      setFormError('El título y quién te lo recomendó son obligatorios.');
      return;
    }

    let mediaData = selectedMedia;
    if (!mediaData && (category === 'Película' || category === 'Serie') && title.trim().length >= 3) {
      const matches = await searchMediaInApi(title.trim(), category);
      if (matches.length > 0) {
        mediaData = (await fetchMediaDetailsByImdbId(matches[0].imdbID)) || matches[0];
      }
    }

    setFormError('');
    const success = await onAdd({
      title,
      category,
      recommendedBy,
      reason,
      mediaData: mediaData || null,
    });

    if (success) {
      setTitle('');
      setCategory('Película');
      setRecommendedBy('');
      setReason('');
      setSuggestions([]);
      setSelectedMedia(null);
    }
  };

  return (
    <form className="card form-card" onSubmit={handleSubmit}>
      <h2>Nueva recomendación</h2>
      {formError && <p className="alert error">{formError}</p>}

      <div className="field">
        <label htmlFor="title">Título *</label>
        <input
          id="title"
          type="text"
          placeholder="Ej: Severance, Duna, El Eternauta..."
          value={title}
          onChange={handleTitleChange}
          disabled={isSubmitting}
        />

        {(category === 'Película' || category === 'Serie') &&
          (isSearchingApi || suggestions.length > 0) && (
            <ul className="api-suggestions">
              {isSearchingApi && (
                <li className="api-suggestion-status">Buscando en la API...</li>
              )}
              {!isSearchingApi &&
                suggestions.map((item) => (
                  <li key={item.imdbID}>
                    <button
                      type="button"
                      className="api-suggestion-item"
                      onClick={() => handleSelectSuggestion(item)}
                    >
                      <span>{item.title}</span>
                      {item.year && <small> ({item.year})</small>}
                    </button>
                  </li>
                ))}
            </ul>
          )}

        {selectedMedia && (category === 'Película' || category === 'Serie') && (
          <small className="api-selected-info">
            Datos de API listos
            {selectedMedia.year ? ` · ${selectedMedia.year}` : ''}
            {selectedMedia.genre ? ` · ${selectedMedia.genre}` : ''}
          </small>
        )}
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="category">Categoría</label>
          <select
            id="category"
            value={category}
            onChange={handleCategoryChange}
            disabled={isSubmitting}
          >
            <option value="Película">Película</option>
            <option value="Serie">Serie</option>
            <option value="Libro">Libro</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="recommendedBy">¿Quién te lo recomendó? *</label>
          <input
            id="recommendedBy"
            type="text"
            placeholder="Ej: Fran, Profe de diseño, TikTok..."
            value={recommendedBy}
            onChange={(e) => setRecommendedBy(e.target.value)}
            disabled={isSubmitting}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="reason">¿Por qué te dijo que lo veas/leas?</label>
        <textarea
          id="reason"
          rows="2"
          placeholder="Ej: Me dijo que el giro del final es increíble..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <button type="submit" className="btn-primary" disabled={isSubmitting}>
        {isSubmitting ? 'Guardando...' : 'Guardar recomendación'}
      </button>
    </form>
  );
}