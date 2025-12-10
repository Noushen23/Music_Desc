# Guía de Instalación Paso a Paso para Windows

Esta guía te ayudará a instalar todas las dependencias necesarias para la aplicación de búsqueda y descarga de música.

## Paso 1: Instalar Python

1. **Descargar Python:**
   - Abre tu navegador y ve a: https://www.python.org/downloads/
   - Haz clic en el botón grande "Download Python 3.x.x" (la versión más reciente)
   - El archivo se descargará automáticamente (alrededor de 25-30 MB)

2. **Ejecutar el instalador:**
   - Ve a tu carpeta de Descargas
   - Haz doble clic en el archivo `python-3.x.x-amd64.exe` descargado

3. **Configurar la instalación:**
   - ✅ **MUY IMPORTANTE**: Marca la casilla **"Add Python to PATH"** en la parte inferior
   - Haz clic en **"Install Now"**
   - Espera a que termine la instalación (puede tardar unos minutos)

4. **Verificar la instalación:**
   - Abre PowerShell (presiona `Win + X` y selecciona "Windows PowerShell" o "Terminal")
   - Ejecuta estos comandos:
   ```powershell
   python --version
   pip --version
   ```
   - Deberías ver las versiones de Python y pip. Si ves un error, reinicia PowerShell y vuelve a intentar.

## Paso 2: Instalar yt-dlp

Ahora que tienes Python instalado, puedes instalar yt-dlp:

```powershell
pip install yt-dlp
```

**Verificar instalación:**
```powershell
yt-dlp --version
```

Si ves un número de versión, ¡yt-dlp está instalado correctamente!

## Paso 3: Instalar FFmpeg

FFmpeg es necesario para convertir el audio a formato MP3.

### Opción A: Usando winget (Recomendado - Windows 10/11)

```powershell
winget install ffmpeg
```

### Opción B: Descarga manual

1. Ve a: https://www.gyan.dev/ffmpeg/builds/
2. Descarga "ffmpeg-release-essentials.zip"
3. Extrae el archivo ZIP
4. Copia la carpeta `ffmpeg-x.x.x-essentials_build` a `C:\ffmpeg`
5. Agrega `C:\ffmpeg\bin` al PATH:
   ```powershell
   [Environment]::SetEnvironmentVariable("Path", $env:Path + ";C:\ffmpeg\bin", "User")
   ```
6. Cierra y reabre PowerShell

**Verificar instalación:**
```powershell
ffmpeg -version
```

## Paso 4: Configurar API Key de YouTube

1. Ve a: https://console.cloud.google.com/
2. Inicia sesión con tu cuenta de Google
3. Crea un nuevo proyecto o selecciona uno existente
4. En el menú lateral, ve a "APIs y servicios" > "Biblioteca"
5. Busca "YouTube Data API v3" y haz clic en "Habilitar"
6. Ve a "APIs y servicios" > "Credenciales"
7. Haz clic en "Crear credenciales" > "Clave de API"
8. Copia la clave generada
9. En tu proyecto, crea un archivo `.env.local` (copia `env.example` y renómbralo)
10. Pega tu clave:
   ```
   YOUTUBE_API_KEY=tu_clave_aqui
   ```

## Paso 5: Instalar dependencias del proyecto

En la carpeta del proyecto, ejecuta:

```powershell
npm install
```

## Paso 6: Ejecutar la aplicación

```powershell
npm run dev
```

Abre tu navegador en: http://localhost:3000

## Solución de Problemas

### "pip no se reconoce"
- Asegúrate de haber marcado "Add Python to PATH" durante la instalación
- Reinicia PowerShell
- Si sigue sin funcionar, reinstala Python y marca la casilla

### "yt-dlp no se reconoce"
- Verifica que yt-dlp esté instalado: `pip list | Select-String yt-dlp`
- Si está instalado pero no funciona, prueba: `python -m yt_dlp --version`

### "ffmpeg no se reconoce"
- Verifica que FFmpeg esté en el PATH
- Reinicia PowerShell después de agregar al PATH

## ¿Necesitas ayuda?

Si tienes problemas, verifica que:
- ✅ Python está instalado y en el PATH
- ✅ pip funciona correctamente
- ✅ yt-dlp está instalado
- ✅ FFmpeg está instalado y en el PATH
- ✅ La API Key de YouTube está configurada en `.env.local`




