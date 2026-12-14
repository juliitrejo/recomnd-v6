const API_KEY = import.meta.env.VITE_OMDB_API_KEY;
const BASE_URL = 'https://www.omdbapi.com/';
const OPEN_LIBRARY_SEARCH_URL = 'https://openlibrary.org/search.json';
const TRANSLATE_URL = 'https://translate.googleapis.com/translate_a/single';

async function translateText(text, sourceLang, targetLang) {
  const clean = (text || '').trim();
  if (!clean) return '';

  try {
    const url = `${TRANSLATE_URL}?client=gtx&sl=${encodeURIComponent(
      sourceLang
    )}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(clean)}`;

    const response = await fetch(url);
    if (!response.ok) return clean;
    const data = await response.json();

    if (Array.isArray(data?.[0])) {
      return data[0]
        .map((chunk) => (Array.isArray(chunk) ? chunk[0] : ''))
        .join('')
        .trim();
    }
    return clean;
  } catch (error) {
    console.warn('No se pudo traducir el texto, se conserva el original:', error);
    return clean;
  }
}

function formatDualTitle(originalTitle, translatedTitle) {
  const orig = (originalTitle || '').trim();
  const trans = (translatedTitle || '').trim();
  if (!orig) return trans;
  if (!trans || trans.toLowerCase() === orig.toLowerCase()) return orig;
  return `${trans} (${orig})`;
}

async function queryOmdbList(query, typeParam) {
  const url = `${BASE_URL}?apikey=${encodeURIComponent(API_KEY)}&s=${encodeURIComponent(
    query
  )}&type=${typeParam}`;

  const response = await fetch(url);
  if (!response.ok) return [];
  const data = await response.json();

  if (data.Response === 'True' && Array.isArray(data.Search)) {
    const sliced = data.Search.slice(0, 5);
    return Promise.all(
      sliced.map(async (item) => {
        const translatedEs = await translateText(item.Title, 'en', 'es');
        return {
          imdbID: item.imdbID,
          title: formatDualTitle(item.Title, translatedEs),
          originalTitle: item.Title,
          year: item.Year && item.Year !== 'N/A' ? item.Year : '',
          poster: item.Poster && item.Poster !== 'N/A' ? item.Poster : '',
        };
      })
    );
  }
  return [];
}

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

      return Promise.all(
        docs.map(async (book, index) => {
          const author =
            Array.isArray(book.author_name) && book.author_name.length > 0
              ? book.author_name[0]
              : '';
          const poster = book.cover_i
            ? `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`
            : '';
          const rawTitle = book.title || cleanQuery;
          const translatedEs = await translateText(rawTitle, 'en', 'es');

          return {
            imdbID: book.key || `book-${index}`,
            title: formatDualTitle(rawTitle, translatedEs),
            originalTitle: rawTitle,
            year: book.first_publish_year ? String(book.first_publish_year) : '',
            genre: author ? `Autor: ${author}` : 'Libro',
            director: author,
            plot: author ? `Escrito por ${author}.` : '',
            poster,
            isBook: true,
          };
        })
      );
    } catch (error) {
      console.error('Error buscando en Open Library API:', error);
      return [];
    }
  }

  // Búsqueda de películas y series en OMDb (acepta español o inglés)
  if (category !== 'Película' && category !== 'Serie') return [];
  if (!API_KEY) return [];

  const typeParam = category === 'Película' ? 'movie' : 'series';

  try {
    const directResults = await queryOmdbList(cleanQuery, typeParam);
    if (directResults.length > 0) return directResults;

    const englishQuery = await translateText(cleanQuery, 'es', 'en');
    if (
      englishQuery &&
      englishQuery.toLowerCase() !== cleanQuery.toLowerCase()
    ) {
      return await queryOmdbList(englishQuery, typeParam);
    }

    return [];
  } catch (error) {
    console.error('Error buscando en OMDb API:', error);
    return [];
  }
};

export const fetchMediaDetailsByImdbId = async (imdbID) => {
  if (!imdbID) return null;

  if (String(imdbID).startsWith('/works/') || String(imdbID).startsWith('book-')) {
    return null;
  }

  if (!API_KEY) return null;
  const url = `${BASE_URL}?apikey=${encodeURIComponent(API_KEY)}&i=${encodeURIComponent(
    imdbID
  )}&plot=short`;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();

    if (data.Response === 'True') {
      const rawGenre = data.Genre && data.Genre !== 'N/A' ? data.Genre : '';
      const rawPlot = data.Plot && data.Plot !== 'N/A' ? data.Plot : '';

      const [translatedTitle, translatedGenre, translatedPlot] =
        await Promise.all([
          data.Title ? translateText(data.Title, 'en', 'es') : Promise.resolve(''),
          rawGenre ? translateText(rawGenre, 'en', 'es') : Promise.resolve(''),
          rawPlot ? translateText(rawPlot, 'en', 'es') : Promise.resolve(''),
        ]);

      return {
        imdbID: data.imdbID,
        title: formatDualTitle(data.Title, translatedTitle),
        originalTitle: data.Title,
        year: data.Year && data.Year !== 'N/A' ? data.Year : '',
        genre: translatedGenre || rawGenre,
        director: data.Director && data.Director !== 'N/A' ? data.Director : '',
        plot: translatedPlot || rawPlot,
        poster: data.Poster && data.Poster !== 'N/A' ? data.Poster : '',
      };
    }
    return null;
  } catch (error) {
    console.error('Error obteniendo detalles en OMDb API:', error);
    return null;
  }
};