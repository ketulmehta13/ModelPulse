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
  serverExternalPackages: ["mongoose"],
};

export default config;
