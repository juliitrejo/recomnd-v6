const API_KEY = import.meta.env.VITE_OMDB_API_KEY;
const BASE_URL = 'https://www.omdbapi.com/';
const OPEN_LIBRARY_SEARCH_URL = 'https://openlibrary.org/search.json';

export const searchMediaInApi = async (queryText, category) => {
  const cleanQuery = (queryText || '').trim();
  if (cleanQuery.length < 3) return [];

  // Búsqueda de libros en Open Library (no requiere API key)
  if (category === 'Libro') {
    const bookUrl = `${OPEN_LIBRARY_SEARCH_URL}?title=${encodeURIComponent(
      cleanQuery
    )}&fields=key,title,author_name,first_publish_year,cover_i&limit=5`;

    try {
      const response = await fetch(bookUrl);
      if (!response.ok) return [];
      const data = await response.json();
      const docs = Array.isArray(data?.docs) ? data.docs : [];

      return docs.map((book, index) => {
        const author =
          Array.isArray(book.author_name) && book.author_name.length > 0
            ? book.author_name[0]
            : '';
        const poster = book.cover_i
          ? `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`
          : '';

        return {
          imdbID: book.key || `book-${index}`,
          title: book.title || cleanQuery,
          year: book.first_publish_year ? String(book.first_publish_year) : '',
          genre: author ? `Autor: ${author}` : 'Libro',
          director: author,
          plot: author ? `Escrito por ${author}.` : '',
          poster,
          isBook: true,
        };
      });
    } catch (error) {
      console.error('Error buscando en Open Library API:', error);
      return [];
    }
  }

  // Búsqueda de películas y series en OMDb
  if (category !== 'Película' && category !== 'Serie') return [];
  if (!API_KEY) return [];

  const typeParam = category === 'Película' ? 'movie' : 'series';
  const url = `${BASE_URL}?apikey=${encodeURIComponent(API_KEY)}&s=${encodeURIComponent(cleanQuery)}&type=${typeParam}`;

  try {
    const response = await fetch(url);
    if (!response.ok) return [];
    const data = await response.json();

    if (data.Response === 'True' && Array.isArray(data.Search)) {
      return data.Search.slice(0, 5).map((item) => ({
        imdbID: item.imdbID,
        title: item.Title,
        year: item.Year && item.Year !== 'N/A' ? item.Year : '',
        poster: item.Poster && item.Poster !== 'N/A' ? item.Poster : '',
      }));
    }
    return [];
  } catch (error) {
    console.error('Error buscando en OMDb API:', error);
    return [];
  }
};

export const fetchMediaDetailsByImdbId = async (imdbID) => {
  if (!imdbID) return null;

  // Si es un libro de Open Library, sus datos ya vienen completos desde la búsqueda
  if (String(imdbID).startsWith('/works/') || String(imdbID).startsWith('book-')) {
    return null;
  }

  if (!API_KEY) return null;
  const url = `${BASE_URL}?apikey=${encodeURIComponent(API_KEY)}&i=${encodeURIComponent(imdbID)}&plot=short`;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();

    if (data.Response === 'True') {
      return {
        imdbID: data.imdbID,
        title: data.Title,
        year: data.Year && data.Year !== 'N/A' ? data.Year : '',
        genre: data.Genre && data.Genre !== 'N/A' ? data.Genre : '',
        director: data.Director && data.Director !== 'N/A' ? data.Director : '',
        plot: data.Plot && data.Plot !== 'N/A' ? data.Plot : '',
        poster: data.Poster && data.Poster !== 'N/A' ? data.Poster : '',
      };
    }
    return null;
  } catch (error) {
    console.error('Error obteniendo detalles en OMDb API:', error);
    return null;
  }
};