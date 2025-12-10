# Búsqueda y Descarga de Música - Integración con API

Aplicación web que demuestra cómo buscar y descargar música interactuando con APIs externas (YouTube Data API v3 y yt-dlp).

## 🎯 Funcionalidades

### Búsqueda de Música
- **Autenticación con API Key**: Usa una clave de API para identificarse con el servicio
- **Construcción de Peticiones**: Formatea búsquedas en URLs según la documentación de la API
- **Envío de Peticiones HTTP**: Realiza solicitudes GET a la API
- **Procesamiento de Respuestas JSON**: Analiza y estructura los datos recibidos
- **Selección de Resultados**: Elige automáticamente el resultado más relevante

### Descarga de Audio
- **Invocación de yt-dlp**: Usa el video_id obtenido para invocar la librería yt-dlp
- **Configuración de Opciones**: Configura para extraer solo audio en formato MP3 con la mejor calidad
- **Proceso Interno**: La librería maneja la comunicación con servidores, descarga y conversión automática

## 🚀 Instalación

1. Instala las dependencias:
```bash
npm install
```

2. Configura tu API Key de YouTube:
   - Copia `.env.local.example` a `.env.local`
   - Obtén tu API Key en [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   - Reemplaza `tu_clave_api_aqui` con tu clave real

3. Instala yt-dlp y FFmpeg (requeridos para descargar audio):
   - Ver instrucciones de instalación más abajo

4. Ejecuta el servidor de desarrollo:
```bash
npm run dev
```

5. Abre [http://localhost:3125](http://localhost:3125) en tu navegador

## 📋 Cómo Obtener una API Key de YouTube

1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Crea un nuevo proyecto o selecciona uno existente
3. Habilita la **YouTube Data API v3**
4. Ve a "Credenciales" y crea una "Clave de API"
5. Copia la clave y pégala en `.env.local`

### yt-dlp (Requerido para descargar audio)

**Windows (Método Recomendado - Con pip):**

Después de instalar Python (ver sección anterior):

```powershell
# Instalar yt-dlp usando pip
pip install yt-dlp

# Verificar instalación
yt-dlp --version
```

**Windows (Alternativa - Sin pip, descargar ejecutable):**

Si prefieres no usar pip:

1. **Descargar yt-dlp.exe:**
   - Ve a https://github.com/yt-dlp/yt-dlp/releases/latest
   - Descarga el archivo `yt-dlp.exe` (no el .zip, solo el .exe)

2. **Agregar al PATH:**
   ```powershell
   # Crear carpeta para herramientas (si no existe)
   New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\Tools"
   
   # Mover yt-dlp.exe a esa carpeta
   # (Después de descargarlo, muévelo manualmente o usa este comando)
   Move-Item -Path "$env:USERPROFILE\Downloads\yt-dlp.exe" -Destination "$env:USERPROFILE\Tools\yt-dlp.exe"
   
   # Agregar al PATH del usuario
   [Environment]::SetEnvironmentVariable("Path", $env:Path + ";$env:USERPROFILE\Tools", "User")
   
   # Cerrar y reabrir PowerShell para que los cambios surtan efecto
   ```

**Windows (Alternativa - Con winget):**
```powershell
winget install yt-dlp
```

**macOS:**
```bash
# Usando Homebrew
brew install yt-dlp

# O usando pip
pip3 install yt-dlp
```

**Linux:**
```bash
# Usando pip
pip install yt-dlp

# O desde el repositorio
sudo wget https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -O /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp
```

### FFmpeg (Requerido para conversión a MP3)

**Windows:**
```powershell
# Usando Chocolatey
choco install ffmpeg

# O descarga desde https://ffmpeg.org/download.html
# Extrae y agrega la carpeta bin al PATH
```

**macOS:**
```bash
# Usando Homebrew
brew install ffmpeg
```

**Linux:**
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install ffmpeg

# Fedora
sudo dnf install ffmpeg
```

### Verificar Instalación

Después de instalar, verifica que ambos estén disponibles:

```bash
yt-dlp --version
ffmpeg -version
```

## 🏗️ Arquitectura

### Servicio de Búsqueda (`src/services/musicSearchService.ts`)

Implementa toda la lógica de interacción con la API:
- Construcción de URLs de búsqueda
- Envío de peticiones HTTP
- Procesamiento de respuestas JSON
- Selección de resultados

### API Route (`src/app/api/search/route.ts`)

Endpoint del servidor que:
- Recibe peticiones del cliente
- Valida parámetros
- Usa el servicio de búsqueda
- Retorna resultados formateados

### Servicio de Descarga (`src/services/audioDownloadService.ts`)

Implementa la lógica de descarga de audio:
- Invocación de yt-dlp con video_id
- Configuración de opciones (solo audio, MP3, mejor calidad)
- Manejo de errores y verificación de dependencias

### API Route de Descarga (`src/app/api/download/route.ts`)

Endpoint del servidor que:
- Recibe peticiones de descarga con video_id
- Verifica disponibilidad de yt-dlp
- Ejecuta la descarga y retorna el archivo MP3

### Componente de Búsqueda (`src/components/MusicSearchForm.tsx`)

Interfaz de usuario que:
- Permite ingresar artista y canción
- Envía peticiones al endpoint de búsqueda
- Muestra resultados con opción de descarga
- Maneja la descarga de audio

## 🔄 Flujo Completo

### Búsqueda de Música

1. Usuario ingresa artista y canción
2. Cliente envía POST a `/api/search`
3. Servidor construye URL con parámetros y API key
4. Servidor envía GET a YouTube API
5. YouTube responde con JSON
6. Servidor procesa y selecciona resultado más relevante
7. Cliente muestra el resultado al usuario con el `video_id`

### Descarga de Audio

1. Usuario hace clic en "Descargar MP3" con el `video_id` obtenido
2. Cliente envía POST a `/api/download` con el `video_id`
3. Servidor invoca yt-dlp con el video_id
4. yt-dlp se comunica con los servidores de YouTube
5. yt-dlp encuentra y descarga el flujo de solo audio
6. Si el formato no es MP3, FFmpeg convierte automáticamente
7. Servidor retorna el archivo MP3 al cliente
8. Cliente descarga el archivo automáticamente

## 📝 Ejemplos de Uso

### Búsqueda de Música

```typescript
const searchService = new MusicSearchService(apiKey);
const result = await searchService.searchSong('Vicente Fernández', 'Mujeres divinas');
// result contiene: videoId, title, description, thumbnailUrl, etc.
```

### Descarga de Audio

```typescript
const downloadService = new AudioDownloadService();
const downloadResult = await downloadService.downloadAudio(videoId, 'nombre_archivo');
// downloadResult contiene: success, filePath, fileName
```

### Opciones Configuradas en yt-dlp

- `-x`: Extraer solo audio (ignora el video)
- `--audio-format mp3`: Formato de salida MP3
- `--audio-quality 0`: Mejor calidad de audio disponible
- `--embed-thumbnail`: Incluir thumbnail en el archivo
- `--add-metadata`: Agregar metadatos del video

## 🛠️ Tecnologías

- **Next.js 14**: Framework React con App Router
- **TypeScript**: Tipado estático
- **Axios**: Cliente HTTP para peticiones
- **Tailwind CSS**: Estilos

## 📚 Documentación de la API

- [YouTube Data API v3](https://developers.google.com/youtube/v3/docs/search/list)

