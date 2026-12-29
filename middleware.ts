// Roda na Vercel antes de entregar o aplicativo. As regras ficam em servidor/, que os testes também usam.
import ponte from "./servidor/ponte.mjs";
import porta from "./servidor/porta.mjs";

export const config = {
  matcher: ["/", "/index.html", "/api/:path*", "/sair", "/primeiro-acesso", "/conta", "/codigo"],
  runtime: "nodejs",
};

export default function middleware(request: Request) {
  if (process.env.CASA_URL) return ponte(request);
  const { pathname } = new URL(request.url);
  if (pathname === "/" || pathname === "/index.html") return porta(request);
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}
