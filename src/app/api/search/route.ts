import { NextRequest, NextResponse } from 'next/server';
import { MusicSearchService } from '@/services/musicSearchService';

/**
 * Endpoint de API para buscar música
 * 
 * POST /api/search
 * Body: { artist: string, song: string }
 */
export async function POST(request: NextRequest) {
  try {
    // Verificar que el body no esté vacío antes de parsear
    let body;
    try {
      const text = await request.text();
      if (!text || text.trim().length === 0) {
        return NextResponse.json(
          { error: 'El body de la petición está vacío' },
          { status: 400 }
        );
      }
      body = JSON.parse(text);
    } catch (parseError) {
      console.error('Error parseando JSON:', parseError);
      return NextResponse.json(
        { error: 'El body de la petición no es un JSON válido' },
        { status: 400 }
      );
    }

    const { artist, song } = body;

    // Validar que se proporcionen los parámetros requeridos
    if (!artist || !song) {
      return NextResponse.json(
        { error: 'Se requieren los parámetros "artist" y "song"' },
        { status: 400 }
      );
    }

    // Obtener la API key de las variables de entorno
    const apiKey = process.env.YOUTUBE_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'API Key no configurada. Configura YOUTUBE_API_KEY en .env.local' },
        { status: 500 }
      );
    }

    // Crear instancia del servicio de búsqueda
    const searchService = new MusicSearchService(apiKey);

    // Realizar la búsqueda
    const result = await searchService.searchSong(artist, song);

    if (!result) {
      return NextResponse.json(
        { message: 'No se encontraron resultados para la búsqueda', result: null },
        { status: 200 }
      );
    }

    return NextResponse.json({ result }, { status: 200 });
  } catch (error) {
    console.error('Error en el endpoint de búsqueda:', error);
    
    // Determinar el código de estado apropiado
    let statusCode = 500;
    const errorMessage = error instanceof Error ? error.message : 'Error interno del servidor';
    
    // Si el error es relacionado con la API key (403), usar código 403
    if (errorMessage.includes('API key') || errorMessage.includes('403') || errorMessage.includes('autenticación')) {
      statusCode = 403;
    } else if (errorMessage.includes('cuota') || errorMessage.includes('quota')) {
      statusCode = 429; // Too Many Requests
    } else if (errorMessage.includes('conexión') || errorMessage.includes('conectar')) {
      statusCode = 503; // Service Unavailable
    }
    
    return NextResponse.json(
      { error: errorMessage },
      { status: statusCode }
    );
  }
}

