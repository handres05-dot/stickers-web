/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sin esto, Turbopack busca la raíz del proyecto hacia arriba y se topa
  // con un package-lock.json ajeno en la carpeta de usuario.
  turbopack: { root: import.meta.dirname },
  /**
   * Para el contenedor: Next copia en `.next/standalone` el servidor y solo
   * las dependencias que de verdad se usan, en vez de los cientos de megas
   * de `node_modules`. La imagen baja de tamaño y arranca antes, que en
   * Cloud Run es lo que el cliente nota mientras espera la primera página.
   */
  output: "standalone",
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  experimental: {
    serverActions: {
      // FR-001 admite imágenes de hasta 20 MB, y la imagen viaja al
      // servidor dentro de una Server Action. Next corta el cuerpo de esas
      // peticiones en 1 MB si no se dice otra cosa, así que cualquier foto
      // de móvil fallaba con un error que el cliente no podía entender.
      // El margen de más es para lo que acompaña al archivo.
      bodySizeLimit: "24mb",
    },
  },
};

export default nextConfig;
