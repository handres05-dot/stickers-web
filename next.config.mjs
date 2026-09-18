/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sin esto, Turbopack busca la raíz del proyecto hacia arriba y se topa
  // con un package-lock.json ajeno en la carpeta de usuario.
  turbopack: { root: import.meta.dirname },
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
