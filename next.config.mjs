/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sin esto, Turbopack busca la raíz del proyecto hacia arriba y se topa
  // con un package-lock.json ajeno en la carpeta de usuario.
  turbopack: { root: import.meta.dirname },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
