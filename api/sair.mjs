import { cookies, irPara } from "../servidor/sessao.mjs";

export default {
  fetch() {
    return irPara("/entrar", cookies(null));
  },
};
