import MusicSearchForm from '@/components/MusicSearchForm';

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12">
      <div className="container mx-auto">
        <MusicSearchForm />
        
        <div className="max-w-2xl mx-auto mt-12 space-y-6">
          <div className="p-6 bg-white rounded-lg shadow-lg">
            <h2 className="text-2xl font-bold mb-4">Búsqueda de Música</h2>
            <ol className="list-decimal list-inside space-y-3 text-gray-700">
              <li>
                <strong>Autenticación:</strong> El programa usa una clave de API para identificarse 
                y obtener permiso para solicitar datos de la plataforma.
              </li>
              <li>
                <strong>Construcción de la Petición:</strong> El código toma el nombre del artista 
                y la canción, los formatea en una URL de búsqueda especial según la documentación 
                de la API, incluyendo la clave de API.
              </li>
              <li>
                <strong>Envío de la Petición:</strong> El programa envía una petición web (solicitud 
                GET HTTP) a la URL construida.
              </li>
              <li>
                <strong>Procesamiento de la Respuesta:</strong> El servidor responde con datos 
                estructurados en formato JSON, que contiene una lista de resultados con título, 
                descripción e identificador único de video (video_id).
              </li>
              <li>
                <strong>Selección del Resultado:</strong> El código analiza la respuesta para elegir 
                el resultado más relevante, usualmente el primero de la lista.
              </li>
            </ol>
          </div>

          <div className="p-6 bg-white rounded-lg shadow-lg">
            <h2 className="text-2xl font-bold mb-4">Descarga de Audio</h2>
            <ol className="list-decimal list-inside space-y-3 text-gray-700">
              <li>
                <strong>Invocación de la Librería:</strong> El programa usa el video_id obtenido 
                en el paso anterior para invocar yt-dlp, una librería de código abierto especializada 
                en descargar contenido de plataformas de streaming.
              </li>
              <li>
                <strong>Configuración de Opciones:</strong> Se configuran opciones específicas:
                <ul className="list-disc list-inside ml-6 mt-2 space-y-1">
                  <li>"Quiero solo el audio, ignora el video" (-x)</li>
                  <li>"El formato de audio que deseo es MP3" (--audio-format mp3)</li>
                  <li>"Utiliza la mejor calidad de audio disponible" (--audio-quality 0)</li>
                </ul>
              </li>
              <li>
                <strong>Proceso Interno de la Librería:</strong> yt-dlp se encarga de toda la complejidad:
                <ul className="list-disc list-inside ml-6 mt-2 space-y-1">
                  <li>Se comunica con los servidores de YouTube</li>
                  <li>Encuentra el flujo de solo audio</li>
                  <li>Descarga el audio</li>
                  <li>Si el formato original no es MP3 (suele ser M4A o WEBM), utiliza FFmpeg 
                      para convertirlo automáticamente al formato MP3 solicitado</li>
                </ul>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </main>
  );
}

