import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  images: {
    // The maintainer's photo on /about. GitHub redirects it to its avatar host.
    remotePatterns: [
      { protocol: "https", hostname: "github.com", pathname: "/ketulmehta13.png" },
      { protocol: "https", hostname: "avatars.githubusercontent.com", pathname: "/u/**" },
    ],
  },
  // For anyone who shortens the address of a language page.
  redirects: async () => [{ source: "/languages", destination: "/frameworks", permanent: false }],
  serverExternalPackages: ["mongoose"],
};

export default config;
