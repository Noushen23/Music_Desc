'use client';

import { useState, useEffect } from 'react';

interface MusicSearchResult {
  videoId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  channelTitle: string;
  publishedAt: string;
}

interface SongItem {
  artist: string;
  song: string;
  status: 'pending' | 'searching' | 'downloading' | 'completed' | 'error';
  result?: MusicSearchResult;
  error?: string;
}

export default function MusicSearchForm() {
  const [artist, setArtist] = useState('');
  const [song, setSong] = useState('');
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState<MusicSearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ytDlpAvailable, setYtDlpAvailable] = useState<boolean | null>(null);
  
  // Estados para lista de descargas
  const [songList, setSongList] = useState<string>('');
  const [processingList, setProcessingList] = useState(false);
  const [songs, setSongs] = useState<SongItem[]>([]);
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');

  // Verificar si yt-dlp está disponible al cargar el componente
  // Usar un pequeño delay para no bloquear el renderizado inicial
  useEffect(() => {
    // Delay pequeño para permitir que la página se renderice primero
    const timer = setTimeout(() => {
      checkYtDlpAvailability();
    }, 100);
    
    return () => clearTimeout(timer);
  }, []);

  const checkYtDlpAvailability = async () => {
    try {
      // Agregar timeout para evitar que se quede colgado
      // Aumentado a 15 segundos para dar tiempo suficiente a la verificación
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 segundos timeout
      
      const response = await fetch('/api/download/check', {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error('Error al verificar yt-dlp');
      }
      const data = await response.json();
      setYtDlpAvailable(data.available);
    } catch (err) {
      // No mostrar error si fue un aborto intencional (timeout)
      if (err instanceof Error && err.name === 'AbortError') {
        console.log('Verificación de yt-dlp cancelada por timeout');
      } else {
        console.error('Error al verificar yt-dlp:', err);
      }
      // En caso de error, asumir que no está disponible para no bloquear la UI
      setYtDlpAvailable(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // Enviar petición al endpoint de API
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ artist, song }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al realizar la búsqueda');
      }

      if (data.result) {
        setResult(data.result);
      } else {
        setError('No se encontraron resultados para tu búsqueda');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!result) return;

    setDownloading(true);
    setError(null);

    try {
      // Invocar el endpoint de descarga con el video_id obtenido
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          videoId: result.videoId,
          fileName: `${result.title}` 
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al descargar el audio');
      }

      // Obtener el archivo como blob
      const blob = await response.blob();
      
      // Crear un enlace temporal para descargar el archivo
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${result.title}.mp3`;
      document.body.appendChild(a);
      a.click();
      
      // Limpiar
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al descargar el audio');
    } finally {
      setDownloading(false);
    }
  };

  // Parser para la lista de canciones
  const parseSongList = (text: string): SongItem[] => {
    const lines = text.split('\n');
    const songs: SongItem[] = [];
    let currentArtist = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Saltar líneas vacías
      if (line.length === 0) {
        continue;
      }

      // Detectar si es un artista:
      // 1. Si la línea anterior estaba vacía (nuevo bloque de artista)
      // 2. Si la línea está completamente en mayúsculas (excepto si contiene palabras comunes)
      // 3. Si es la primera línea del texto
      const prevLine = i > 0 ? lines[i - 1].trim() : '';
      const isPrevEmpty = prevLine.length === 0;
      const isAllCaps = line === line.toUpperCase() && line !== line.toLowerCase();
      const isFirstLine = i === 0 || (i > 0 && lines.slice(0, i).every(l => l.trim().length === 0));
      
      // Palabras comunes que no deberían ser artistas si están en mayúsculas
      const commonWords = ['que', 'de', 'la', 'el', 'los', 'las', 'del', 'por', 'para', 'con', 'sin'];
      const hasCommonWords = commonWords.some(word => 
        line.toLowerCase().includes(word) && line.length > 10
      );
      
      // Es artista si:
      // - Es la primera línea no vacía
      // - La línea anterior estaba vacía Y ya tenemos un artista previo (nuevo bloque)
      // - Está en mayúsculas Y no tiene palabras comunes Y tiene más de 2 caracteres
      const isLikelyArtist = isFirstLine || 
                            (isPrevEmpty && currentArtist !== '') ||
                            (isAllCaps && !hasCommonWords && line.length > 2 && line.length < 50);

      if (isLikelyArtist) {
        currentArtist = line;
      } else {
        // Es una canción
        if (currentArtist) {
          songs.push({
            artist: currentArtist,
            song: line,
            status: 'pending'
          });
        } else {
          // Si no hay artista aún, usar la primera línea como artista
          currentArtist = line;
        }
      }
    }

    return songs;
  };

  // Procesar lista de canciones
  const handleProcessList = async () => {
    if (!songList.trim()) {
      setError('Por favor, ingresa una lista de canciones');
      return;
    }

    const parsedSongs = parseSongList(songList);
    
    if (parsedSongs.length === 0) {
      setError('No se pudieron parsear canciones de la lista. Verifica el formato.');
      return;
    }

    setSongs(parsedSongs);
    setProcessingList(true);
    setError(null);

    // Procesar cada canción con un pequeño delay para no sobrecargar la API
    for (let i = 0; i < parsedSongs.length; i++) {
      const song = parsedSongs[i];
      
      // Actualizar estado a "buscando"
      setSongs(prev => {
        const updated = [...prev];
        updated[i].status = 'searching';
        return updated;
      });

      try {
        // Validar que artist y song no estén vacíos
        if (!song.artist || !song.song || !song.artist.trim() || !song.song.trim()) {
          throw new Error('Artista o canción vacíos');
        }

        // Buscar la canción
        const searchResponse = await fetch('/api/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            artist: song.artist.trim(), 
            song: song.song.trim() 
          }),
        });

        if (!searchResponse.ok) {
          const errorData = await searchResponse.json().catch(() => ({ error: 'Error desconocido' }));
          throw new Error(errorData.error || `Error ${searchResponse.status}`);
        }

        const searchData = await searchResponse.json();

        if (!searchData.result) {
          throw new Error(searchData.error || 'No se encontró la canción');
        }

        // Actualizar con el resultado
        setSongs(prev => {
          const updated = [...prev];
          updated[i].result = searchData.result;
          updated[i].status = 'downloading';
          return updated;
        });

        // Descargar la canción
        const downloadResponse = await fetch('/api/download', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            videoId: searchData.result.videoId,
            fileName: `${searchData.result.title}`
          }),
        });

        if (!downloadResponse.ok) {
          const errorData = await downloadResponse.json();
          throw new Error(errorData.error || 'Error al descargar');
        }

        // Obtener el archivo y descargarlo
        const blob = await downloadResponse.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${searchData.result.title}.mp3`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        // Marcar como completado
        setSongs(prev => {
          const updated = [...prev];
          updated[i].status = 'completed';
          return updated;
        });

        // Delay entre descargas para no sobrecargar la API
        // Aumentado a 3 segundos para evitar rate limiting
        await new Promise(resolve => setTimeout(resolve, 3000));

      } catch (err) {
        setSongs(prev => {
          const updated = [...prev];
          updated[i].status = 'error';
          updated[i].error = err instanceof Error ? err.message : 'Error desconocido';
          return updated;
        });
      }
    }

    setProcessingList(false);
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-6 text-center">
        Búsqueda de Música
      </h1>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b">
        <button
          onClick={() => setActiveTab('single')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'single'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Búsqueda Individual
        </button>
        <button
          onClick={() => setActiveTab('batch')}
          className={`px-4 py-2 font-medium ${
            activeTab === 'batch'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          Lista de Descargas
        </button>
      </div>

      {/* Búsqueda Individual */}
      {activeTab === 'single' && (
        <>
      <form onSubmit={handleSearch} className="space-y-4 mb-8">
        <div>
          <label htmlFor="artist" className="block text-sm font-medium mb-2">
            Artista
          </label>
          <input
            id="artist"
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Ej: Vicente Fernández"
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required
          />
        </div>

        <div>
          <label htmlFor="song" className="block text-sm font-medium mb-2">
            Canción
          </label>
          <input
            id="song"
            type="text"
            value={song}
            onChange={(e) => setSong(e.target.value)}
            placeholder="Ej: Mujeres divinas"
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? 'Buscando...' : 'Buscar Canción'}
        </button>
      </form>

      {ytDlpAvailable === false && (
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-4">
          <strong>⚠️ yt-dlp no está instalado:</strong> La funcionalidad de descarga requiere yt-dlp. 
          Por favor, instálalo siguiendo las instrucciones en el README.
        </div>
      )}

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {result && (
        <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-6">
          <h2 className="text-2xl font-bold mb-4">Resultado Encontrado</h2>
          
          <div className="flex gap-4">
            <img
              src={result.thumbnailUrl}
              alt={result.title}
              className="w-48 h-36 object-cover rounded"
            />
            
            <div className="flex-1">
              <h3 className="text-xl font-semibold mb-2">{result.title}</h3>
              <p className="text-gray-600 mb-2">
                <strong>Canal:</strong> {result.channelTitle}
              </p>
              <p className="text-sm text-gray-500 mb-4">
                Publicado: {new Date(result.publishedAt).toLocaleDateString()}
              </p>
              <p className="text-sm text-gray-700 mb-4 line-clamp-3">
                {result.description}
              </p>
              <div className="flex gap-2">
                <a
                  href={`https://www.youtube.com/watch?v=${result.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition-colors"
                >
                  Ver en YouTube
                </a>
                
                <button
                  onClick={handleDownload}
                  disabled={downloading || !ytDlpAvailable}
                  className="inline-block bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                >
                  {downloading ? 'Descargando...' : 'Descargar MP3'}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 bg-gray-50 rounded">
            <p className="text-sm text-gray-600">
              <strong>Video ID:</strong> <code className="bg-gray-200 px-2 py-1 rounded">{result.videoId}</code>
            </p>
          </div>
        </div>
      )}
        </>
      )}

      {/* Lista de Descargas */}
      {activeTab === 'batch' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="songList" className="block text-sm font-medium mb-2">
              Lista de Canciones
            </label>
            <p className="text-xs text-gray-500 mb-2">
              Pega tu lista con el formato: Artista en una línea, seguido de las canciones (una por línea).
              Ejemplo:
            </p>
            <pre className="text-xs bg-gray-100 p-2 rounded mb-2 overflow-x-auto">
{`Vicente Fernández
Los casauates
Ayer me digeron viejo
El hombre que más te amo

Alejandro Fernández
Mátalas
Cascos ligeros`}
            </pre>
            <textarea
              id="songList"
              value={songList}
              onChange={(e) => setSongList(e.target.value)}
              placeholder="Pega tu lista de canciones aquí..."
              rows={15}
              className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
            />
          </div>

          <button
            onClick={handleProcessList}
            disabled={processingList || !ytDlpAvailable || !songList.trim()}
            className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {processingList ? 'Procesando...' : 'Buscar y Descargar Todas'}
          </button>

          {songs.length > 0 && (
            <div className="mt-6">
              <h2 className="text-xl font-bold mb-4">
                Progreso ({songs.filter(s => s.status === 'completed').length}/{songs.length})
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {songs.map((song, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded border ${
                      song.status === 'completed'
                        ? 'bg-green-50 border-green-200'
                        : song.status === 'error'
                        ? 'bg-red-50 border-red-200'
                        : song.status === 'downloading'
                        ? 'bg-blue-50 border-blue-200'
                        : song.status === 'searching'
                        ? 'bg-yellow-50 border-yellow-200'
                        : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="font-medium text-sm">
                          {song.artist} - {song.song}
                        </p>
                        {song.error && (
                          <p className="text-xs text-red-600 mt-1">{song.error}</p>
                        )}
                      </div>
                      <div className="ml-4">
                        {song.status === 'pending' && (
                          <span className="text-xs text-gray-500">Pendiente</span>
                        )}
                        {song.status === 'searching' && (
                          <span className="text-xs text-yellow-600">Buscando...</span>
                        )}
                        {song.status === 'downloading' && (
                          <span className="text-xs text-blue-600">Descargando...</span>
                        )}
                        {song.status === 'completed' && (
                          <span className="text-xs text-green-600">✓ Completado</span>
                        )}
                        {song.status === 'error' && (
                          <span className="text-xs text-red-600">✗ Error</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

