// Roda na Vercel antes de entregar o aplicativo. A regra fica em servidor/porta.mjs, que os testes também usam.
import porta from "./servidor/porta.mjs";

export const config = { matcher: ["/", "/index.html"], runtime: "nodejs" };

export default porta;
