import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

/**
 * Interfaz para el resultado de la descarga
 */
export interface DownloadResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  error?: string;
}

/**
 * Servicio para descargar audio usando yt-dlp
 * 
 * Este servicio implementa el flujo completo de descarga:
 * 1. Invocación de la librería yt-dlp con el video_id
 * 2. Configuración de opciones (solo audio, MP3, mejor calidad)
 * 3. Proceso interno de la librería (comunicación con servidores, descarga, conversión)
 */
export class AudioDownloadService {
  private downloadDir: string;
  private ytDlpCommand: string;

  constructor(downloadDir?: string) {
    // Directorio temporal para descargas
    this.downloadDir = downloadDir || path.join(os.tmpdir(), 'music-downloads');
    
    // Detectar el comando yt-dlp
    // Primero intenta buscar en carpeta local 'tools', luego en PATH del sistema
    this.ytDlpCommand = this.findYtDlpCommand();
  }

  /**
   * Busca yt-dlp en diferentes ubicaciones
   * 1. Carpeta local 'tools' del proyecto
   * 2. PATH del sistema
   */
  private findYtDlpCommand(): string {
    const isWindows = process.platform === 'win32';
    const commandName = isWindows ? 'yt-dlp.exe' : 'yt-dlp';
    
    // Intentar encontrar en carpeta local 'tools' (relativa al directorio de trabajo)
    const localToolsPath = path.join(process.cwd(), 'tools', commandName);
    
    // Por ahora, retornamos el comando y verificaremos disponibilidad después
    // El método isYtDlpAvailable() verificará si realmente está disponible
    return commandName;
  }

  /**
   * Obtiene la ruta completa del comando yt-dlp si está en carpeta local
   */
  private async getYtDlpPath(): Promise<string> {
    const isWindows = process.platform === 'win32';
    const commandName = isWindows ? 'yt-dlp.exe' : 'yt-dlp';
    
    // Verificar en paralelo para ser más rápido, con timeout más largo
    const rootPath = path.join(process.cwd(), commandName);
    const localToolsPath = path.join(process.cwd(), 'tools', commandName);
    
    const checkFileExists = async (filePath: string): Promise<string | null> => {
      try {
        await fs.access(filePath);
        // Verificar que es un archivo y no un directorio
        const stats = await fs.stat(filePath);
        if (stats.isFile()) {
          return filePath;
        }
        return null;
      } catch {
        return null;
      }
    };
    
    // Verificar ambos paths en paralelo
    const [rootResult, toolsResult] = await Promise.all([
      checkFileExists(rootPath),
      checkFileExists(localToolsPath)
    ]);
    
    if (rootResult) {
      console.log(`yt-dlp encontrado en: ${rootResult}`);
      return rootResult;
    }
    if (toolsResult) {
      console.log(`yt-dlp encontrado en: ${toolsResult}`);
      return toolsResult;
    }
    
    // Si no está en carpetas locales, usar el comando del PATH
    console.log(`yt-dlp no encontrado localmente, usando PATH: ${commandName}`);
    return commandName;
  }

  /**
   * Descarga el audio de un video de YouTube usando el video_id
   * 
   * @param videoId - Identificador único del video obtenido de la búsqueda
   * @param outputFileName - Nombre opcional para el archivo (sin extensión)
   * @returns Promise con el resultado de la descarga
   */
  async downloadAudio(videoId: string, outputFileName?: string): Promise<DownloadResult> {
    try {
      // Asegurar que el directorio de descargas existe
      await this.ensureDownloadDir();

      // Construir la URL del video
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;

      // Configuración de opciones para yt-dlp:
      // -x: Extraer solo audio (ignora el video)
      // --audio-format mp3: Formato de salida MP3
      // --audio-quality 0: Mejor calidad de audio disponible
      // -o: Especificar el nombre del archivo de salida
      const outputTemplate = outputFileName 
        ? path.join(this.downloadDir, `${this.sanitizeFileName(outputFileName)}.%(ext)s`)
        : path.join(this.downloadDir, '%(title)s.%(ext)s');

      const options = [
        '-x', // Extraer solo audio
        '--audio-format', 'mp3', // Formato MP3
        '--audio-quality', '0', // Mejor calidad disponible
        '--no-playlist', // No descargar playlists
        '--embed-thumbnail', // Incluir thumbnail en el archivo
        '--add-metadata', // Agregar metadatos del video
        '--no-warnings', // Reducir output innecesario
        '--quiet', // Modo silencioso (solo errores)
        '--progress', // Mostrar progreso
        '--socket-timeout', '30', // Timeout de socket de 30 segundos
        '--retries', '3', // Reintentar 3 veces en caso de error
        '--fragment-retries', '3', // Reintentar fragmentos 3 veces
        '--extractor-retries', '3', // Reintentar extracción 3 veces
        '-o', outputTemplate, // Plantilla de nombre de archivo
        videoUrl, // URL del video
      ];

      // Obtener la ruta completa de yt-dlp (local o del PATH)
      const ytDlpPath = await this.getYtDlpPath();
      
      // Invocación de la librería: ejecutar yt-dlp con las opciones configuradas
      const command = `"${ytDlpPath}" ${options.join(' ')}`;
      
      console.log(`Ejecutando: ${command}`);
      
      // Intentar descargar con reintentos
      let lastError: Error | null = null;
      const maxRetries = 2; // Intentar hasta 2 veces más (3 intentos totales)
      
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          if (attempt > 0) {
            console.log(`Reintento ${attempt} de ${maxRetries} para ${videoId}`);
            // Esperar un poco antes de reintentar
            await new Promise(resolve => setTimeout(resolve, 2000 * attempt));
          }
          
          const { stdout, stderr } = await execAsync(command, {
            maxBuffer: 10 * 1024 * 1024, // 10MB buffer
            timeout: 600000, // 10 minutos timeout (aumentado de 5)
          });
          
          // Si llegamos aquí, la descarga fue exitosa
          break;
        } catch (error: any) {
          lastError = error;
          const errorCode = (error as any)?.code;
          const errorSignal = (error as any)?.signal;
          const errorMessage = error?.message || '';
          
          // Si es un error de timeout, intentar de nuevo
          if (errorCode === 'ETIMEDOUT' || errorSignal === 'SIGTERM') {
            if (attempt < maxRetries) {
              console.log(`Timeout en intento ${attempt + 1}, reintentando...`);
              continue;
            }
          }
          
          // Si es un error de conexión, intentar de nuevo
          if (errorMessage && (
            errorMessage.includes('network') || 
            errorMessage.includes('connection') ||
            errorMessage.includes('socket')
          )) {
            if (attempt < maxRetries) {
              console.log(`Error de conexión en intento ${attempt + 1}, reintentando...`);
              continue;
            }
          }
          
          // Si no es un error recuperable o ya intentamos todas las veces, lanzar el error
          if (attempt === maxRetries) {
            throw error;
          }
        }
      }
      
      // Verificar que no hubo error en el último intento
      if (lastError) {
        const errorCode = (lastError as any)?.code;
        if (errorCode === 'ETIMEDOUT') {
          throw new Error('La descarga tardó demasiado tiempo. Intenta de nuevo más tarde.');
        }
        throw lastError;
      }

      // La librería maneja internamente:
      // - Comunicación con los servidores de YouTube
      // - Encontrar el flujo de solo audio
      // - Descargar el audio
      // - Convertir a MP3 usando FFmpeg (si es necesario)

      // Esperar un momento para asegurar que el archivo se haya escrito completamente
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Buscar el archivo descargado con reintentos
      let mp3File: string | undefined;
      const maxFileChecks = 5;
      
      for (let i = 0; i < maxFileChecks; i++) {
        const files = await fs.readdir(this.downloadDir);
        mp3File = files.find(file => file.endsWith('.mp3') && !file.includes('.part'));
        
        if (mp3File) {
          // Verificar que el archivo no esté siendo escrito (tamaño estable)
          const filePath = path.join(this.downloadDir, mp3File);
          const stats1 = await fs.stat(filePath);
          await new Promise(resolve => setTimeout(resolve, 500));
          const stats2 = await fs.stat(filePath);
          
          if (stats1.size === stats2.size && stats1.size > 0) {
            break; // Archivo completo
          }
        }
        
        if (i < maxFileChecks - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      if (!mp3File) {
        throw new Error('No se pudo encontrar el archivo descargado. La descarga puede haber fallado.');
      }

      const filePath = path.join(this.downloadDir, mp3File);

      return {
        success: true,
        filePath,
        fileName: mp3File,
      };
    } catch (error: any) {
      console.error('Error al descargar audio:', error);
      
      let errorMessage = 'Error desconocido al descargar el audio';
      
      if (error instanceof Error) {
        const errorCode = (error as any)?.code;
        const errorSignal = (error as any)?.signal;
        const errorMsg = error.message || '';
        
        // Verificar si yt-dlp no está instalado
        if (errorMsg.includes('yt-dlp') || errorMsg.includes('not found') || errorCode === 'ENOENT') {
          errorMessage = 'yt-dlp no está instalado. Por favor, instálalo siguiendo las instrucciones en el README.';
        } else if (errorMsg.includes('FFmpeg') || errorMsg.includes('ffmpeg')) {
          errorMessage = 'FFmpeg no está instalado. Es necesario para convertir el audio a MP3.';
        } else if (errorCode === 'ETIMEDOUT' || errorSignal === 'SIGTERM') {
          errorMessage = 'La descarga tardó demasiado tiempo. El video puede ser muy largo o hay problemas de conexión. Intenta de nuevo.';
        } else if (errorMsg.includes('network') || errorMsg.includes('connection') || errorMsg.includes('socket')) {
          errorMessage = 'Error de conexión durante la descarga. Verifica tu conexión a internet e intenta de nuevo.';
        } else if (errorMsg.includes('Private video') || errorMsg.includes('unavailable')) {
          errorMessage = 'El video no está disponible o es privado.';
        } else if (errorMsg.includes('age-restricted') || errorMsg.includes('sign in')) {
          errorMessage = 'El video tiene restricciones de edad o requiere inicio de sesión.';
        } else {
          errorMessage = errorMsg || 'Error al descargar el audio. Intenta de nuevo.';
        }
      }

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Verifica si yt-dlp está instalado y disponible
   * 
   * @returns Promise<boolean> - true si yt-dlp está disponible
   */
  async isYtDlpAvailable(): Promise<boolean> {
    try {
      const ytDlpPath = await this.getYtDlpPath();
      const isWindows = process.platform === 'win32';
      const isAbsolutePath = path.isAbsolute(ytDlpPath);
      
      // Si es una ruta absoluta, verificar que el archivo existe primero
      if (isAbsolutePath) {
        try {
          await fs.access(ytDlpPath);
        } catch {
          console.log(`yt-dlp no encontrado en: ${ytDlpPath}`);
          return false;
        }
      }
      
      // En Windows, usar exec con shell para evitar problemas con spawn
      // En otros sistemas, también usar exec para consistencia
      const command = isWindows && isAbsolutePath
        ? `"${ytDlpPath}" --version`
        : `${ytDlpPath} --version`;
      
      try {
        const { stdout, stderr } = await execAsync(command, {
          timeout: 5000, // 5 segundos timeout (suficiente para --version)
          maxBuffer: 1024 * 1024, // 1MB buffer
        });
        
        const output = (stdout || stderr || '').trim();
        const success = output.length > 0;
        
        if (success) {
          console.log(`yt-dlp disponible: ${output}`);
        } else {
          console.log(`yt-dlp no disponible. Sin salida.`);
        }
        
        return success;
      } catch (error: any) {
        // Si hay salida en stderr, podría ser que yt-dlp está disponible pero hubo un error menor
        // A veces yt-dlp envía la versión a stderr
        if (error.stderr && error.stderr.trim().length > 0) {
          const stderrOutput = error.stderr.trim();
          // Verificar si es un número de versión (formato: YYYY.MM.DD o similar)
          if (stderrOutput.match(/^\d+\.\d+\.\d+/) || stderrOutput.match(/^yt-dlp/)) {
            console.log(`yt-dlp disponible (versión en stderr): ${stderrOutput}`);
            return true;
          }
        }
        
        // Si el error es de timeout o el proceso fue terminado
        if (error.code === 'ETIMEDOUT' || error.signal === 'SIGTERM') {
          console.log('Timeout o proceso terminado al verificar yt-dlp');
          return false;
        }
        
        // Si el comando no se encuentra
        if (error.code === 'ENOENT' || error.message.includes('not found')) {
          console.log('yt-dlp no encontrado en el sistema');
          return false;
        }
        
        // Si hay stdout a pesar del error, podría ser válido
        if (error.stdout && error.stdout.trim().length > 0) {
          console.log(`yt-dlp disponible (versión en stdout): ${error.stdout.trim()}`);
          return true;
        }
        
        // Otros errores
        console.error('Error verificando yt-dlp:', error.message);
        return false;
      }
    } catch (error) {
      console.error('Error verificando yt-dlp:', error);
      return false;
    }
  }

  /**
   * Asegura que el directorio de descargas existe
   */
  private async ensureDownloadDir(): Promise<void> {
    try {
      await fs.access(this.downloadDir);
    } catch {
      await fs.mkdir(this.downloadDir, { recursive: true });
    }
  }

  /**
   * Sanitiza un nombre de archivo para que sea válido en el sistema de archivos
   * 
   * @param fileName - Nombre de archivo a sanitizar
   * @returns Nombre de archivo sanitizado
   */
  private sanitizeFileName(fileName: string): string {
    return fileName
      .replace(/[<>:"/\\|?*]/g, '_') // Reemplazar caracteres inválidos
      .replace(/\s+/g, '_') // Reemplazar espacios
      .substring(0, 200); // Limitar longitud
  }

  /**
   * Limpia archivos antiguos del directorio de descargas
   * 
   * @param maxAge - Edad máxima en milisegundos (default: 1 hora)
   */
  async cleanupOldFiles(maxAge: number = 3600000): Promise<void> {
    try {
      const files = await fs.readdir(this.downloadDir);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(this.downloadDir, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtimeMs > maxAge) {
          await fs.unlink(filePath);
          console.log(`Archivo eliminado: ${file}`);
        }
      }
    } catch (error) {
      console.error('Error al limpiar archivos antiguos:', error);
    }
  }
}

