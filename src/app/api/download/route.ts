import { NextRequest, NextResponse } from 'next/server';
import { AudioDownloadService } from '@/services/audioDownloadService';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * Endpoint de API para descargar audio
 * 
 * POST /api/download
 * Body: { videoId: string, fileName?: string }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { videoId, fileName } = body;

    // Validar que se proporcione el videoId
    if (!videoId) {
      return NextResponse.json(
        { error: 'Se requiere el parámetro "videoId"' },
        { status: 400 }
      );
    }

    // Crear instancia del servicio de descarga
    const downloadService = new AudioDownloadService();

    // Verificar si yt-dlp está disponible
    const isAvailable = await downloadService.isYtDlpAvailable();
    if (!isAvailable) {
      return NextResponse.json(
        { 
          error: 'yt-dlp no está instalado. Por favor, instálalo siguiendo las instrucciones en el README.',
          requiresInstallation: true
        },
        { status: 500 }
      );
    }

    // Realizar la descarga
    const result = await downloadService.downloadAudio(videoId, fileName);

    if (!result.success || !result.filePath) {
      return NextResponse.json(
        { error: result.error || 'Error al descargar el audio' },
        { status: 500 }
      );
    }

    // Leer el archivo descargado
    const fileBuffer = await fs.readFile(result.filePath);
    
    // Eliminar el archivo temporal después de leerlo
    await fs.unlink(result.filePath).catch(console.error);

    // Sanitizar el nombre del archivo para el header Content-Disposition
    // Los headers HTTP solo aceptan caracteres ASCII (0-255), así que necesitamos sanitizar
    const sanitizeFileName = (fileName: string): string => {
      if (!fileName) return 'audio.mp3';
      
      // Normalizar y remover caracteres no ASCII
      return fileName
        .normalize('NFD') // Descomponer caracteres acentuados
        .replace(/[\u0300-\u036f]/g, '') // Remover diacríticos
        .replace(/[^\x00-\x7F]/g, '') // Remover cualquier otro carácter no ASCII
        .replace(/[<>:"/\\|?*]/g, '_') // Reemplazar caracteres inválidos para nombres de archivo
        .replace(/\s+/g, '_') // Reemplazar espacios
        .replace(/_{2,}/g, '_') // Reemplazar múltiples guiones bajos
        .replace(/^_+|_+$/g, '') // Remover guiones bajos al inicio y final
        .substring(0, 200) // Limitar longitud
        || 'audio'; // Fallback si queda vacío
    };

    const safeFileName = sanitizeFileName(result.fileName || 'audio.mp3');
    const finalFileName = safeFileName.endsWith('.mp3') ? safeFileName : `${safeFileName}.mp3`;
    
    // Construir el header Content-Disposition con nombre ASCII seguro
    const contentDisposition = `attachment; filename="${finalFileName}"`;

    // Retornar el archivo como respuesta
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Disposition': contentDisposition,
        'Content-Length': fileBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Error en el endpoint de descarga:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno del servidor' },
      { status: 500 }
    );
  }
}




