import axios from 'axios';

/**
 * Interfaz para representar un resultado de búsqueda de música
 */
export interface MusicSearchResult {
  videoId: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  channelTitle: string;
  publishedAt: string;
}

/**
 * Interfaz para la respuesta de la API de YouTube
 */
interface YouTubeApiResponse {
  items: Array<{
    id: {
      videoId: string;
    };
    snippet: {
      title: string;
      description: string;
      thumbnails: {
        default: { url: string };
        medium: { url: string };
        high: { url: string };
      };
      channelTitle: string;
      publishedAt: string;
    };
  }>;
}

/**
 * Servicio para buscar música usando la API de YouTube
 * 
 * Este servicio implementa el flujo completo de búsqueda:
 * 1. Autenticación con API key
 * 2. Construcción de la petición HTTP
 * 3. Envío de la petición
 * 4. Procesamiento de la respuesta JSON
 * 5. Selección del resultado más relevante
 */
export class MusicSearchService {
  private apiKey: string;
  private baseUrl = 'https://www.googleapis.com/youtube/v3/search';

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error('API Key es requerida para realizar búsquedas');
    }
    this.apiKey = apiKey;
  }

  /**
   * Busca una canción por artista y título
   * 
   * @param artist - Nombre del artista (ej: "Vicente Fernández")
   * @param song - Nombre de la canción (ej: "Mujeres divinas")
   * @returns Promise con el resultado más relevante o null si no se encuentra
   */
  async searchSong(artist: string, song: string): Promise<MusicSearchResult | null> {
    try {
      // Construcción de la petición: formatear artista y canción en query de búsqueda
      const query = `${artist} ${song}`;
      
      // Construir la URL con los parámetros necesarios según la documentación de la API
      const searchUrl = this.buildSearchUrl(query);

      // Envío de la petición: solicitud GET HTTP
      const response = await axios.get<YouTubeApiResponse>(searchUrl);

      // Procesamiento de la respuesta: analizar el JSON recibido
      const results = this.processApiResponse(response.data);

      // Selección del resultado más relevante (usualmente el primero)
      return results.length > 0 ? results[0] : null;
    } catch (error: any) {
      console.error('Error al buscar la canción:', error);
      
      // Manejar errores específicos de la API de YouTube
      if (error.response) {
        const status = error.response.status;
        const errorData = error.response.data?.error;
        
        if (status === 403) {
          // Error 403: Forbidden - Problema con la API key
          const reason = errorData?.errors?.[0]?.reason || errorData?.message || 'desconocido';
          
          if (reason === 'quotaExceeded' || reason.includes('quota')) {
            throw new Error('Se ha excedido la cuota diaria de la API de YouTube. Intenta mañana o crea una nueva API key.');
          } else if (reason === 'ipRefererBlocked' || reason.includes('referer')) {
            throw new Error('La API key está restringida a ciertos dominios. Verifica las restricciones en Google Cloud Console.');
          } else if (reason === 'keyInvalid' || reason.includes('key')) {
            throw new Error('La API key no es válida o ha sido revocada. Verifica tu API key en Google Cloud Console.');
          } else if (reason === 'youtubeApiNotEnabled') {
            throw new Error('La API de YouTube Data API v3 no está habilitada. Habilítala en Google Cloud Console.');
          } else {
            throw new Error(`Error de autenticación con la API de YouTube (403). Razón: ${reason}. Verifica tu API key y configuración en Google Cloud Console.`);
          }
        } else if (status === 400) {
          throw new Error('Petición inválida a la API de YouTube. Verifica los parámetros de búsqueda.');
        } else if (status === 429) {
          throw new Error('Demasiadas peticiones a la API de YouTube. Espera un momento e intenta de nuevo.');
        } else if (status >= 500) {
          throw new Error('Error del servidor de YouTube. Intenta de nuevo más tarde.');
        }
      } else if (error.request) {
        // Error de red
        throw new Error('No se pudo conectar con la API de YouTube. Verifica tu conexión a internet.');
      }
      
      // Error genérico
      throw new Error('No se pudo realizar la búsqueda. Verifica tu API key y conexión a internet.');
    }
  }

  /**
   * Construye la URL de búsqueda con los parámetros requeridos por la API
   * 
   * @param query - Términos de búsqueda (artista + canción)
   * @returns URL completa con parámetros
   */
  private buildSearchUrl(query: string): string {
    const params = new URLSearchParams({
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: '10',
      key: this.apiKey, // Incluir la clave de API en la petición
    });

    return `${this.baseUrl}?${params.toString()}`;
  }

  /**
   * Procesa la respuesta JSON de la API y la convierte en un formato más manejable
   * 
   * @param apiResponse - Respuesta cruda de la API de YouTube
   * @returns Array de resultados procesados
   */
  private processApiResponse(apiResponse: YouTubeApiResponse): MusicSearchResult[] {
    if (!apiResponse.items || apiResponse.items.length === 0) {
      return [];
    }

    return apiResponse.items.map((item) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnailUrl: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default.url,
      channelTitle: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
    }));
  }

  /**
   * Busca múltiples canciones de una lista
   * 
   * @param songs - Array de objetos con artista y canción
   * @returns Promise con array de resultados
   */
  async searchMultipleSongs(
    songs: Array<{ artist: string; song: string }>
  ): Promise<Array<{ artist: string; song: string; result: MusicSearchResult | null }>> {
    const results = await Promise.all(
      songs.map(async ({ artist, song }) => ({
        artist,
        song,
        result: await this.searchSong(artist, song),
      }))
    );

    return results;
  }
}

