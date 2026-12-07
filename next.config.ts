import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Só afeta `next dev`: libera o acesso pelo IP da rede local (ex.: testar no
  // celular em http://192.168.x.x:3000). Sem isso o Next bloqueia os scripts e
  // a página fica sem interatividade.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // Homologação fora dos buscadores em toda resposta (páginas, imagens, API),
  // mesmo nas páginas que definem o próprio `robots` nos metadados.
  async headers() {
    if (process.env.NEXT_PUBLIC_AMBIENTE !== "homologacao") return [];
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
