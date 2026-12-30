# Backup: como funciona e o que fazer quando falha

Seus dados ficam no navegador. O aplicativo tem **três camadas de proteção**; use pelo menos duas.

| Camada | Funciona em | Precisa de | Onde ficam os arquivos |
| --- | --- | --- | --- |
| **1. Pasta de backup (automático)** | Chrome, Edge, Opera | Escolher uma pasta uma vez | Na pasta que você escolher (pode ser uma pasta sincronizada pelo OneDrive/Drive) |
| **2. Pontos de restauração internos** | Qualquer navegador | Nada | Dentro do navegador (IndexedDB), não em arquivo |
| **3. Exportar / copiar backup** | Qualquer navegador | Nada | Download `.json`, ou texto copiado |

Quem usa o [servidor de casa](SERVIDOR-DE-CASA.md) tem ainda uma cópia cifrada por dia, feita no servidor, que pode ir para o Google Drive.

Nada disso exige administrador, `.exe` ou `.bat`.

## 1. Pasta de backup

**Configuração → Backup automático em pastas**

1. **+ Adicionar pasta** e escolha uma pasta.
2. Se quiser guardar numa subpasta (por exemplo `Equipe/PO/Backups`), digite-a no campo **Subpasta**. **O aplicativo cria as subpastas que não existirem** (separadas por `/`).
3. Clique em **Testar**. O aplicativo grava um arquivo de teste, confere o tamanho e o apaga. Se falhar, mostra o motivo.
4. Marque **Ativar**, escolha o **horário** (padrão 16:40) e quantos arquivos **manter** (0 = todos).

Como funciona:

- Grava `backup-produtividade-AAAA-MM-DD.json` (um por dia; regravar no mesmo dia substitui).
- **Só roda com a página aberta** (pode ficar em segundo plano). Se a página estiver fechada no horário, o backup acontece ao abrir depois dele.
- A retenção só apaga arquivos com esse padrão de nome na própria pasta; nunca outros arquivos.
- Cada pasta mostra o último resultado (sucesso/erro). Depois de uma falha que não seja de permissão, o aplicativo tenta de novo em 30 minutos.
- **Ctrl+S** faz um backup imediato em todas as pastas configuradas (se não houver nenhuma, baixa o arquivo `.json`).
- Depois de **fechar e abrir o navegador**, o Chrome/Edge pedem de novo a liberação da pasta (é regra de segurança deles): clique em **Liberar e salvar agora**.
- **Restaurar** (em cada pasta) lista os arquivos de backup da pasta; antes de restaurar, é criado um ponto de restauração e **Ctrl+Z** desfaz.

## 2. Pontos de restauração internos

Um ponto por dia (automático, se houve mudança; mantém os últimos 21) e pontos antes de operações perigosas (importar, restaurar, carregar demonstração; mantém os últimos 15). Ficam em **Configuração → Pontos de restauração**. Se o navegador bloquear o armazenamento interno (modo anônimo, por exemplo), a lista informa que está indisponível.

Eles protegem de **erros de edição**, não de perda do navegador: se alguém limpar os dados do site, os pontos também somem. Por isso existe a camada 1 ou 3.

## 3. Exportar / copiar

- **Exportar backup (JSON)** baixa o arquivo; **Importar backup** lê.
- **Copiar backup (texto)** / **Importar texto colado** servem quando o download está bloqueado (cole num bloco de notas ou e-mail).
- Se quiser escolher a pasta de cada download: no Chrome, *Configurações → Downloads → "Perguntar onde salvar cada arquivo"*. O diálogo do Windows aceita **qualquer** pasta, inclusive aninhada, e não depende da API de pastas.

## "O backup não funciona quando o destino está dentro de outras pastas"

Foi o problema relatado. O código original escondia a causa (mostrava só "falhou"). Agora o aplicativo mostra a **mensagem em português + o nome técnico do erro**. Causas possíveis e o que fazer:

| Erro mostrado | Causa provável | O que fazer |
| --- | --- | --- |
| `SecurityError` | O Chrome/Edge recusam pastas sensíveis (raiz de Documentos, Downloads, Área de Trabalho, raiz do disco, pastas de sistema/programas; a lista varia por versão), ou faltou um clique de liberação | Escolha uma **subpasta comum** (ex.: `Documentos\Backups`) ou escolha a pasta "de cima" permitida e use o campo **Subpasta** |
| `NotAllowedError` | Permissão negada ou expirada | **Testar / liberar** e permitir quando o navegador perguntar |
| `NotFoundError` | Pasta movida, renomeada, apagada ou offline (unidade de rede, OneDrive sem sincronizar) | Remover a pasta na lista e adicionar de novo |
| `NoModificationAllowedError` | Arquivo em uso (antivírus, OneDrive/Drive sincronizando, outro programa) | Tentar de novo; pausar a sincronização; trocar de pasta |
| `InvalidStateError` | A pasta mudou depois de liberada | Remover e adicionar a pasta de novo |
| `TypeError` | Nome de subpasta inválido | Evitar `< > : " \| ? *` e nomes terminados em ponto ou espaço |
| `TypeMismatchError` | Existe um arquivo com o nome de uma subpasta (ou o contrário) | Renomear o arquivo |
| `QuotaExceededError` | Sem espaço | Liberar espaço |
| `VerifyError` | Gravou, mas o tamanho conferido não bate | Tentar outra pasta; se repetir, use a camada 3 |

Outras causas frequentes no Windows (não geram um erro específico):

- **Caminho muito longo** (cerca de 250 caracteres ou mais): prefira algo curto, como `C:\Backups\PO`.
- **OneDrive "Arquivos Sob Demanda"**: pode recusar a gravação temporária; marque a pasta como "Sempre manter neste dispositivo".

> **Limite desta verificação.** O seletor de pastas real do Chrome não pode ser automatizado no ambiente de testes. Os testes automatizados usam uma pasta **aninhada simulada** (`Trabalho/Equipe/PO`) para validar criação de subpastas, gravação, conferência de tamanho, retenção, restauração e exibição de erros reais. Se na sua máquina ainda falhar, o **nome do erro entre colchetes** na mensagem identifica a causa na tabela acima.

## Compatibilidade

A API de pastas (`showDirectoryPicker`) existe em Chrome/Edge 86+ e Opera 72+; Firefox e Safari não a implementam ([caniuse](https://caniuse.com/mdn-api_window_showdirectorypicker)). Nesses navegadores use a camada 3.
