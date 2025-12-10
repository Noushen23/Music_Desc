import { NextRequest, NextResponse } from 'next/server';
import { AudioDownloadService } from '@/services/audioDownloadService';

/**
 * Endpoint de API para verificar si yt-dlp está disponible
 * 
 * GET /api/download/check
 */
export async function GET(request: NextRequest) {
  try {
    const downloadService = new AudioDownloadService();
    const isAvailable = await downloadService.isYtDlpAvailable();
    
    return NextResponse.json(
      { available: isAvailable },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error verificando yt-dlp:', error);
    return NextResponse.json(
      { available: false, error: error instanceof Error ? error.message : 'Error desconocido' },
      { status: 500 }
    );
  }
}
