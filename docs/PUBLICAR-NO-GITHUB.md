# Publicar no GitHub (sem instalar nada e sem administrador)

Tudo abaixo é feito **no navegador**, em github.com. Não precisa de Git, terminal, `.exe` ou `.bat`.

## 0. Antes de começar

- Crie uma conta em github.com, se não tiver.
- **Não suba seus dados pessoais.** Este repositório não os contém; seus ajustes pessoais (link dos itens do Azure DevOps, links de reunião) ficam **no navegador** e você os leva num arquivo `ajustes-pessoais.json` que **não deve ir para o GitHub**.
- Backups (`backup-produtividade-*.json`) também não: o `.gitignore` já os ignora, mas o envio pelo navegador não usa o `.gitignore`. Confira o que está arrastando.

## 1. Criar o repositório

1. Em github.com: **+** (canto superior direito) → **New repository**.
2. Nome sugerido: `controle-produtividade-po`.
3. Escolha **Public** ou **Private** (veja "Visibilidade e GitHub Pages" abaixo).
4. **Não** marque "Add a README" (já existe um).
5. **Create repository**.

## 2. Enviar os arquivos pelo navegador

1. Na página do repositório vazio, clique em **uploading an existing file**.
2. Descompacte o ZIP do projeto no seu computador e **arraste o conteúdo da pasta** (não a pasta em si) para a página: `index.html`, `README.md`, `docs/`, `tests/`, `.github/`, `icons/`, etc.
   - Pastas ocultas (começam com ponto, como `.github`) aparecem no Windows em *Exibir → Itens ocultos*. Sem elas funciona do mesmo jeito, mas você perde CI e modelos.
   - Pelo navegador, o GitHub aceita até 100 arquivos por envio e 25 MiB por arquivo ([documentação](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)); este projeto cabe folgado, mas se passar de 100 envie em duas levas.
3. Em *Commit changes*, escreva uma mensagem (ex.: "Primeira versão") e **Commit directly to the main branch**.

## 3. Publicar como página web (opcional)

Útil para abrir por um endereço fixo, instalar como aplicativo (PWA) e usar offline.

1. Repositório → **Settings** → **Pages**.
2. Em *Build and deployment*: **Source = Deploy from a branch**, **Branch = main**, **/ (root)** → **Save**.
3. Em cerca de um minuto o endereço aparece no topo (`https://SEU-USUARIO.github.io/controle-produtividade-po/`).

> **Seus dados não vão junto.** Eles continuam no navegador de quem abre, e **são específicos por endereço**: abrir o arquivo local e abrir a página publicada mostram conjuntos de dados diferentes. Para mover dados: **Exportar backup (JSON)** num lado e **Importar backup** no outro.

### Visibilidade e GitHub Pages

- Em conta pessoal **gratuita**, o GitHub Pages funciona para repositórios **públicos**; Pages em repositório **privado** exige plano pago (Pro, Team ou Enterprise) e, para restringir o acesso à página só a quem tem acesso ao repositório, GitHub Enterprise Cloud ([documentação](https://docs.github.com/en/get-started/learning-about-github/githubs-plans)). Os recursos mudam; confira a documentação atual.
- Como o aplicativo é um arquivo único, **você não precisa do Pages**: pode manter o repositório privado e só baixar o `index.html`.
- Se usar o aplicativo no trabalho, verifique a política da sua empresa para publicar código em repositórios públicos.

## 4. Atualizar depois

- Para trocar o aplicativo: repositório → arquivo `index.html` → ícone de lápis (ou **Add file → Upload files** com o mesmo nome) → *Commit*.
- Para editar a documentação: abra o arquivo → lápis.
- Os testes (CI) rodam sozinhos a cada alteração; o resultado aparece na aba **Actions** e no selo do README.

## 5. Se a sua rede bloquear github.com

- Peça o ZIP por outro meio: o aplicativo funciona **só com o `index.html`**.
- Abra o `index.html` direto do disco (dois cliques). Não depende de internet.

## 6. Solução de problemas

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| A página do Pages mostra 404 | Pages ainda não terminou, ou o arquivo não se chama `index.html` na raiz | Aguardar 1–2 min; conferir o nome e a pasta |
| Selo do CI vermelho | Teste falhou | Abrir **Actions** → execução com falha → ver o teste; ou ignorar se só publica o `index.html` |
| Meus dados "sumiram" na versão publicada | Outro endereço = outro armazenamento do navegador | Importar o backup nesse endereço |
| O botão de pasta de backup não funciona no Firefox/Safari | Esses navegadores não oferecem a API | Use **Exportar backup (JSON)** |
