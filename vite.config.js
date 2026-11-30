import { defineConfig } from "vite";
import scanHandler from "./api/scan.js";
import marketHandler from "./api/market.js";

function apiMiddleware(path, handler) {
  return (req, res, next) => {
    if (!req.url?.startsWith("/")) return next();
    req.query = Object.fromEntries(new URL(req.url, "http://localhost").searchParams);
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (data) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(data)); };
    Promise.resolve(handler(req, res)).catch(next);
  };
}
export default defineConfig({
  server: {
    host: "0.0.0.0",
    configureServer(server) {
      server.middlewares.use("/api/scan", apiMiddleware("/api/scan", scanHandler));
      server.middlewares.use("/api/market", apiMiddleware("/api/market", marketHandler));
    }
  }
});