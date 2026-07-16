
/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: [
      "react-icons",
      "lucide-react",
      "recharts",
      "axios",
      "dayjs",
      "react-toastify",
      "jspdf",
      "html2pdf.js",
      "html-to-image"
    ],
  },
  compress: true,
  transpilePackages: ["lucide-react", "recharts"],
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
