import createNextIntlPlugin from "next-intl/plugin";

export default createNextIntlPlugin()({
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/", destination: "/team", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
});
