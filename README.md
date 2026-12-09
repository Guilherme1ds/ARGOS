<p align="center">
  <img src="docs/assets/senai-logo.png" alt="SENAI" width="320">
</p>

<br>

<p align="center">
  <img src="frontend/public/icons/icon-192.png" alt="Ícone do ARGOS" width="96">
</p>

<h1 align="center">ARGOS</h1>

<p align="center">
  <strong>Sistema de achados e perdidos: site e aplicativo</strong><br>
  Publique, encontre e devolva objetos com reivindicação protegida.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-22%20%7C%2024-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22 ou 24">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Express-000000?style=flat-square&logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Flutter-02569B?style=flat-square&logo=flutter&logoColor=white" alt="Flutter">
  <img src="https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker">
</p>

<p align="center">
  <a href="#sobre">Sobre</a> •
  <a href="#funcionalidades">Funcionalidades</a> •
  <a href="#tecnologias">Tecnologias</a> •
  <a href="#como-rodar">Como rodar</a> •
  <a href="#testes">Testes</a> •
  <a href="#documentação">Documentação</a> •
  <a href="#autores">Autores</a>
</p>

---

## Sobre

O **ARGOS** é um Trabalho de Conclusão de Curso (TCC) desenvolvido no **SENAI** (Limeira – SP, 2026). Ele cobre todo o caminho de um objeto perdido ou encontrado: cadastro, busca, reivindicação, conversa entre as partes, devolução e administração. O projeto também cuida de privacidade (LGPD), segurança e acessibilidade.

O repositório é um monorepo com três partes:

| Parte | Pasta | O que é |
|---|---|---|
| **API** | [`backend/`](backend) | Express + TypeScript, SQLite e contrato OpenAPI |
| **Site** | [`frontend/`](frontend) | React + Vite, instalável pelo navegador e em 3 idiomas |
| **App** | [`apps/flutter/`](apps/flutter) | Aplicativo Flutter que usa a mesma API |

## Funcionalidades

### Para quem perdeu ou encontrou algo

- **Publicação** de itens perdidos ou encontrados, com foto, local no mapa e sugestão de título, categoria e descrição por IA a partir da foto.
- **Busca pública** com filtros (texto, tipo, categoria, local, status, datas, presença de foto), ordenação, ranking de relevância, facetas e dicionário de sinônimos editável.
- **Correspondências automáticas** entre perdidos e encontrados, recalculadas a cada edição, sem avisos duplicados.
- **Reivindicação e devolução**: o dono recusa, quem enviou cancela (web e app); sem reivindicação aberta, o caso volta a "perdido"/"encontrado".
- **Chat privado por caso** (web e app), com moderação automática.
- **Notificações** com contador de não lidas no menu (abrir uma notificação a marca como lida), e-mail imediato ou resumo diário conforme as preferências, e push no navegador.
- **Compartilhamento** com prévia do link (título, local e foto) no WhatsApp e nas redes sociais.
- **Três idiomas** (português, inglês e espanhol) e site instalável como app.

### Para instituições

- **Organizações e espaços** (biblioteca, portaria...) com convites de gestor por e-mail.
- **Papéis (RBAC)**: globais `citizen`, `moderator`, `support` e `admin`; de escopo `org_admin` (organização) e `space_manager` (espaço), concedidos só por convite aceito e válidos apenas no próprio escopo (sem vínculo, o acesso é negado).
- **Cadeia de custódia** somente-inserção e encadeada por hash (recebido, guardado, transferido, entregue, destinação), com painel para gestores.
- **Acesso institucional** pedido sem senha; a administração aprova uma única vez.

### Moderação e administração

- **Fila de denúncias** paginada (aberta, em análise, resolvida, descartada), com responsável, nota de resolução, controle de concorrência e auditoria.
- **Regras do chat**: ofensas, links e documentos bloqueados; pedido de pagamento vai para revisão; aviso ao trocar contato; pausa automática por reincidência e fila de mensagens sinalizadas.
- **Restrição anti-spam manual**, bloqueio e desbloqueio de contas e exportação CSV protegida contra fórmulas.
- **Observabilidade**: painel "Saúde do sistema", `/metrics` no formato Prometheus e alertas automáticos.

### Privacidade e segurança (LGPD)

- **Contato sempre pelo ARGOS**: nenhum e-mail é exibido, e o item público não traz e-mail, histórico interno nem dados de reivindicação.
- **Direitos do titular**: exportação dos próprios dados em JSON, exclusão de conta com anonimização e retenção automática com histórico no painel.
- **Aviso de privacidade versionado** no servidor, com aceite de nova versão e registro de revogação.
- **Auditoria** de login, refresh, logout, uploads, criação de item, reivindicações, status admin e exportação CSV.

<details>
<summary><strong>Detalhes técnicos das funcionalidades</strong></summary>

<br>

**Sessão e contas**
- Access token curto em memória e refresh token em cookie httpOnly (SameSite=Lax, rotativo), com verificação de `Origin` nas rotas que usam o cookie. O logout revoga o refresh token no servidor.
- Cadastro por senha **sem confirmação de e-mail**: a conta já entra ao ser criada. Se alguém entrar depois pelo Google com o mesmo e-mail, a senha cadastrada sem comprovar o endereço deixa de valer (proteção contra quem cadastra o e-mail de outra pessoa).
- Troca de senha encerra as outras sessões. A recuperação por e-mail usa um link de uso único, válido por 1 hora.
- Na solicitação de acesso institucional, a senha temporária aparece uma única vez na aprovação.

**Uploads**
- Upload autenticado com validação de MIME e magic bytes para JPEG, PNG e WebP.
- A foto é guardada com no máximo 1600 px no lado maior, com uma miniatura WebP de 640 px ao lado (`x.jpg` → `x.thumb.webp`), usada em cartões, listas e avatares (web e app). Fotos enviadas antes disso ganham a miniatura no primeiro acesso, e a exclusão apaga as duas.

**Privacidade**
- Versão do aviso de privacidade definida em `backend/src/config/privacy-notice.ts`, com os prazos de retenção aplicados.
- Retenção automática e sob demanda: provas de reivindicações encerradas, notificações lidas e conversas antigas.
- Os antigos seletores de "preferência de contato", que não tinham efeito, saíram das telas. A API ainda aceita o campo, só como informativo.

**Moderação**
- O autor ou um moderador remove pistas públicas.
- A restrição de publicação (pontuação ≥ 5) é aplicada e removida pela administração; não há detecção automática.
- O CSV administrativo neutraliza fórmulas (`=`, `+`, `-`, `@`, tabulação, CR/LF e variantes Unicode).

**Limites e erros**
- Limites de requisição por conta quando autenticado (por IP só para visitantes), para não penalizar redes com NAT. Login: 10 tentativas/min por conta e IP, com teto de 60/min por IP.
- As mensagens de erro são escritas para pessoas: validação em português claro (traduzida na web), sessão expirada, falta de conexão e falha do servidor (com código para o suporte), sem endereços técnicos.
- A publicação na web guarda um rascunho de texto na aba (sem foto) que sobrevive à sessão perdida; o logout apaga o rascunho.

**Observabilidade**
- Logs JSON com `traceId`, rastreamento W3C (exportação OTLP opcional) e `/metrics` protegido por token. Detalhes na [seção 6 de docs/operacao.md](docs/operacao.md).

**Site público**
- Página "Como funciona" (`/help`) e rodapé com ajuda, privacidade e contato (`SUPPORT_EMAIL`, opcional). Cada página define o título da aba.
- O botão "Compartilhar" usa o compartilhamento do sistema no celular e copia o link no computador. O site tem manifesto e ícones para ser instalado como app.
- Com `WEB_DIST_DIR`, a API serve o site no mesmo domínio, com prévia de link dos casos públicos, `robots.txt`, `sitemap.xml`, CSP e compressão. Os casos ficam fora dos buscadores (`noindex`), e a prévia continua funcionando.

**Idiomas**
- Visitantes usam o idioma do navegador (ou o escolhido no menu lateral); com login, a escolha fica salva na conta. As datas seguem o idioma, e as mensagens conhecidas do servidor também são traduzidas.
- Os dicionários ficam em `frontend/src/i18n/` (a chave é o texto em português). `npm run i18n:check --prefix frontend` aponta os textos sem tradução.

</details>

### Integrações opcionais

Cada integração liga sozinha quando a chave está em `backend/.env`; sem a chave, a opção some da tela. Detalhes em [`backend/.env.example`](backend/.env.example).

| Integração | Configuração | O que faz |
|---|---|---|
| **Mapa** (Leaflet + OpenStreetMap) | sem chave | Marca o local ao publicar e mostra o mapa do caso e a página `/map` |
| **IA com visão** (Claude API) | `ANTHROPIC_API_KEY` | Sugere título, categoria e descrição a partir da foto |
| **Tradução automática** | `DEEPL_API_KEY` ou `LIBRETRANSLATE_URL` | Traduz as publicações, com cache por idioma |
| **E-mail real** (SMTP) | Gmail, Brevo ou Resend | Envia os e-mails; botão "Testar e-mail" no painel admin |
| **Login com Google** | `GOOGLE_CLIENT_ID` | Vincula contas pelo e-mail verificado |
| **CAPTCHA** (Cloudflare Turnstile) | `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Protege o cadastro e a recuperação de senha |
| **Push no navegador** (Web Push) | chaves VAPID geradas automaticamente | Envia notificações; exige https ou localhost |

## Tecnologias

| Camada | Tecnologias |
|---|---|
| **Backend** | Node.js, TypeScript, Express, `better-sqlite3`, JWT, Zod, Helmet, Multer, Sharp e Nodemailer |
| **Frontend** | React, TypeScript, Vite, React Router, Axios, Leaflet e CSS próprio |
| **Mobile** | Flutter, Riverpod, go_router e Dio |
| **Banco** | SQLite com migrações versionadas ([`backend/src/db/migrations.ts`](backend/src/db/migrations.ts)), adequado a **uma única instância** com disco persistente e backup |
| **Contrato** | [`docs/openapi/argos.v1.yaml`](docs/openapi/argos.v1.yaml), validado automaticamente contra as rotas Express e os clientes (`backend/test/contract.test.ts`) |
| **Testes** | Vitest, Supertest, Playwright, axe-core e flutter_test |
| **Infra** | Docker, Caddy (HTTPS automático) e GitHub Actions |

### Estrutura

```txt
ARGOS/
├── backend/               API Express + TypeScript
│   ├── src/               config, db, integrations, middleware, modules,
│   │                      observability, ops, shared/policies, utils, web
│   └── test/              Vitest: unidade, integração, contrato e migrações
├── frontend/              site React + Vite
│   ├── src/               components, contexts, i18n, pages, services, types, utils
│   └── e2e/               Playwright + axe-core
├── apps/flutter/          aplicativo mobile
├── deploy/                Docker Compose, Caddyfile e scripts de instalação
├── docs/                  decisões, operação, OpenAPI, diagramas e banco de dados
├── AUDITORIA_ARGOS/       relatórios de auditoria, implementação e testes
└── .github/workflows/     CI
```

## Como rodar

### Requisitos

- **Node.js 22 LTS ou 24** e **npm 10+**
- **Flutter SDK** compatível com `apps/flutter/pubspec.yaml` (validado com Flutter 3.47.4), só para o app

O backend cria o banco SQLite e a pasta de uploads na primeira execução.

> [!NOTE]
> O backend usa `better-sqlite3` 12.x, que publica binários pré-compilados para essas versões do Node (validado com Node.js 24.21 no Windows). Se `node_modules/better-sqlite3/build/Release/better_sqlite3.node` não existir após a instalação, rode `npm rebuild better-sqlite3 --prefix backend`. Sem binário para a sua plataforma, é preciso o toolchain C++ (no Windows, o workload *Desktop development with C++*).

> [!NOTE]
> No Windows, `flutter pub get` pede o **Developer Mode** para criar symlinks de plugins. Sem ele, as dependências são resolvidas e `analyze`/`test` funcionam, mas os builds desktop para Windows não.

### Site e API

Crie o `backend/.env` a partir do [`backend/.env.example`](backend/.env.example) e depois rode:

```bash
npm run install:all                 # instala backend e frontend
npm run dev                         # sobe API e site juntos
npm run seed:dev --prefix backend   # opcional, só em desenvolvimento: contas, organização, espaços e casos de teste
```

### App mobile

Com o backend rodando:

```bash
cd apps/flutter
flutter pub get
flutter run --dart-define-from-file=config/development.example.json
```

Emulador, aparelho físico e variáveis de compilação estão explicados em [`apps/flutter/README.md`](apps/flutter/README.md).

### Contas de teste

Criadas pelo `seed:dev`, todas com a senha `Argos@Teste2026`:

| E-mail | Papel |
|---|---|
| `cidadao@argos.local` | cidadão |
| `cidadao2@argos.local` | cidadão |
| `moderador@argos.local` | moderador |
| `suporte@argos.local` | suporte |
| `gestor.org@argos.local` | administra a organização "Campus Demonstração" |
| `gestor.espaco@argos.local` | gere o espaço "Biblioteca" |

O administrador é o `ADMIN_EMAIL`/`ADMIN_PASSWORD` do `backend/.env`.

### Endereços locais

| Serviço | URL |
|---|---|
| Site | http://localhost:5173 |
| API (versionada) | http://localhost:3333/api/v1 |
| API (legado) | http://localhost:3333/api |
| Health | http://localhost:3333/api/health |

### Variáveis de ambiente

<details>
<summary><strong>Backend</strong> (<code>backend/.env</code>)</summary>

<br>

```env
PORT=3333
DATABASE_URL=./argos.sqlite
JWT_SECRET=change-me-in-production
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=30d
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173
API_PUBLIC_URL=http://localhost:3333
TRUST_PROXY=false
MAX_BODY_MB=1
UPLOAD_DIR=uploads
MAX_UPLOAD_MB=5
ADMIN_EMAIL=admin@argos.local
ADMIN_PASSWORD=<defina-uma-senha-forte>
# Opcional, somente NODE_ENV=development: cria/atualiza uma conta citizen de teste.
DEV_TEST_USER_EMAIL=usuario.teste@argos.local
DEV_TEST_USER_PASSWORD=
```

- `TRUST_PROXY` aceita `false`, um número de saltos (1–10), `loopback`/`linklocal`/`uniquelocal` ou uma lista de IPs/CIDRs.
- A conta de teste de desenvolvimento só é criada quando `DEV_TEST_USER_PASSWORD` é definida; nenhuma senha padrão é exibida na interface.
- A lista completa (cookie, retenção, migrações, e-mail) está em `backend/.env.example`.

</details>

<details>
<summary><strong>Frontend</strong> (<code>frontend/.env</code>)</summary>

<br>

```env
# Padrão: mesmo domínio (o Vite e o proxy de produção repassam /api e /uploads).
VITE_API_URL=/api
```

</details>

> [!IMPORTANT]
> Em produção e homologação, o backend **não inicia** se houver: `JWT_SECRET` ausente, padrão ou de baixa entropia; `ADMIN_PASSWORD` fraca; TTLs fora do formato ou dos limites; URLs/origens que não sejam https reais; `TRUST_PROXY=true`; ou falta de SMTP. As mensagens citam a variável, nunca o valor.

> [!TIP]
> Sem SMTP configurado (só em desenvolvimento), o terminal mostra o destinatário mascarado e o assunto; links com token (redefinição de senha, convites) nunca são impressos. Para recebê-los localmente, use um capturador SMTP como o Mailpit (veja `backend/.env.example`).

## Testes

```bash
npm run typecheck --prefix backend
npm test --prefix backend            # unidade, integração, migrações, backup e contrato OpenAPI (SQLite temporário)
npm run build --prefix backend
npm audit --prefix backend --audit-level=moderate
npm audit --omit=dev --prefix backend --audit-level=moderate
npm run build --prefix frontend      # inclui tsc -b
npm run i18n:check --prefix frontend
npm audit --prefix frontend --audit-level=moderate
npm run test:e2e --prefix frontend   # Playwright: sobe API descartável + build de produção (portas 3401/4173)
cd apps/flutter && flutter pub get && flutter analyze && flutter test
node tool/run_live_api_test.mjs      # em apps/flutter: teste HTTP do app contra uma API descartável
```

O CI roda essas verificações a cada push e pull request, além de um teste da imagem Docker de produção ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

> [!WARNING]
> No Windows, rode o Vitest a partir de um caminho com a **letra do disco maiúscula** (`C:\...`, como no PowerShell). Com `c:\...` minúsculo (caso do Git Bash), o Vitest falhou com "failed to find the runner" em 12/11/2026.

O E2E web usa o Chromium do Playwright (rode `npx playwright install chromium` uma vez); com `PW_CHANNEL=chrome`, ele usa o navegador instalado. O E2E e o teste HTTP do Flutter sobem a API com banco e uploads em pasta temporária, `.env` local ignorado, integrações externas desligadas e uma caixa de e-mails de teste (`ENABLE_TEST_MAIL_SINK`, aceita só com `NODE_ENV=test`, conexões locais e destinatários `.test`).

<details>
<summary><strong>O que cada suíte cobre</strong></summary>

<br>

| Arquivo | Cobertura |
|---|---|
| `backend/test/integration.test.ts` | Erros HTTP (400, 401, 403, 404 JSON, 409, 413, 422, 429), autorização por recurso, concorrência (refresh, reivindicação e devolução simultâneos), exclusão de itens, uploads inválidos e bloqueio de usuários |
| `backend/test/sprint-features.test.ts` | Sprints 5 a 8: organizações e convites, escopo de gestores, moderador e suporte, chat e regras automáticas, custódia e integridade da trilha, ranking/facetas/sinônimos, retenção, rastreamento, `/metrics` e alertas |
| `auth-privacy`, `moderation-integrity`, `migrations`, `config` e `contract` (`.test.ts`) | Correções da auditoria de 05/11/2026 |
| `backend/test/user-journeys.test.ts` | Fechamento de 11/11/2026 |
| `frontend/e2e/institutional.spec.ts` | A mesma jornada institucional das Sprints 5 a 8, pela interface |
| `frontend/e2e/journeys.spec.ts` | Jornadas de fechamento (ver "Fluxos validados") |
| `frontend/e2e/a11y.spec.ts` | Acessibilidade com axe-core em 23 telas, tema claro e escuro |

Os relatórios das auditorias estão em [`AUDITORIA_ARGOS/`](AUDITORIA_ARGOS).

</details>

<details>
<summary><strong>Fluxos validados</strong></summary>

<br>

- **Sessão**: login (e-mail sem diferenciar maiúsculas/espaços), cadastro, refresh com rotação e logout com revogação da família de tokens. Um refresh concorrente (duas abas ou `StrictMode`) recebe 409 em vez de ser tratado como reuso, e o cliente repete uma vez. Falhas transitórias (rede, 429, 5xx) não encerram a sessão local.
- **Itens**: criar (com `Idempotency-Key`), editar (web e app), excluir (autor ou moderação; casos devolvidos só pela moderação), seguir, pistas públicas, reivindicar e registrar devolução.
- **Busca pública**: filtros, ordenação e paginação sem campos privados.
- **Uploads**: JPEG/PNG/WebP com verificação de magic bytes e recodificação. Tipo incompatível, arquivo corrompido, vários arquivos e excesso de tamanho são recusados.
- **Administração**: bloquear um usuário revoga as sessões dele; o administrador não pode remover o próprio acesso.
- **Web ponta a ponta** (Chrome headless): login com retorno ao destino, reivindicar/cancelar/recusar, acompanhar, pista e remoção, abas de Meus itens, notificações, troca e recuperação de senha, exportação, exclusão de conta, denúncias no admin, 404 e 390 px sem rolagem horizontal.
- **E2E de fechamento** (`e2e/journeys.spec.ts`): busca com Enter, falha de rede explicada com "Tentar novamente", foco preso e devolvido nos diálogos, estado real de "Acompanhar", aviso visível perto da ação, rascunho após sessão perdida, abas por teclado, solicitação de acesso sem senha, aprovação única, bloqueio explicado e desbloqueio.
- **Acessibilidade**: axe-core (WCAG 2.1 A/AA + boas práticas, falha em impacto moderado ou maior) em 23 telas (públicas, autenticadas, administração e formulário com erros na tela), tema claro e escuro. Sobre os painéis translúcidos o axe não mede contraste (fica "incompleto"), então o texto de erro tem uma checagem própria de ≥ 4,5:1. As cores de status vêm dos tokens `--tone-*` em `styles.css`, com variante escura, e quem pede menos movimento no sistema não vê animações.
- **Responsividade**: web revisada em 360, 390, 768 e 1366 px (overflow, rótulos, contraste, chamadas duplicadas).

</details>

## Publicação

O ARGOS pode ir ao ar com domínio próprio usando Docker, HTTPS automático (Caddy) e backup diário. O passo a passo está em [docs/publicar-no-ar.md](docs/publicar-no-ar.md), e os arquivos ficam em [`deploy/`](deploy).

## Documentação

| Documento | Conteúdo |
|---|---|
| [Decisões de produto](docs/decisoes-de-produto.md) | Escolhas de produto e seus motivos |
| [Operação](docs/operacao.md) | Deploy, backup/restore, retenção, migrações e observabilidade |
| [Publicar no ar](docs/publicar-no-ar.md) | Guia de publicação com domínio próprio |
| [OpenAPI](docs/openapi/argos.v1.yaml) | Contrato da API v1 |
| [Diagrama de Classe](docs/diagramas/Diagrama%20de%20Classe.png) · [Diagrama de Sequência](docs/diagramas/Diagrama%20de%20Sequ%C3%AAncia.png) | Diagramas UML |
| [Modelo Conceitual](docs/banco-de-dados/Modelo%20Conceitual.png) · [Modelo Lógico](docs/banco-de-dados/Modelo%20L%C3%B3gico.png) | Modelagem do banco de dados |
| [Documentação do ARGOS (.docx)](public/Documenta%C3%A7%C3%A3o%20-%20Argos.docx) | Documento completo do TCC |
| [App mobile](apps/flutter/README.md) | Execução, funcionalidades e testes do app Flutter |
| [Auditorias](AUDITORIA_ARGOS) | Relatórios de auditoria, implementação, fechamento e testes |

## Limitações conhecidas

- **SQLite e rate limit em banco local** servem para uma única instância. Várias réplicas exigem banco e armazenamento de limites compartilhados.
- **Proxy**: o limite do refresh é por sessão; os demais são por IP. Atrás de proxy, defina `TRUST_PROXY` com o número de saltos (ex.: `1`) ou os IPs/CIDRs do proxy; `true` não é aceito em produção.
- **App Flutter** não tem login Google nativo nem exportação/exclusão de conta. A recuperação de senha é pedida no app e concluída na página web do link; contas criadas com Google definem uma senha por esse caminho.
- **Visitantes anônimos** recebem `401` em `/auth/refresh` a cada carregamento: o cookie é httpOnly e o cliente não sabe de antemão se existe sessão.
- **Uploads órfãos** são removidos após 8 dias; a exclusão de um item não apaga a foto na hora.
- **Chat** funciona por consulta periódica (5 s com a conversa aberta; contador do menu a cada minuto), não em tempo real.
- **Métricas e alertas** de tráfego são do processo e zeram ao reiniciar; a queda do processo inteiro precisa de um monitor externo de `/health/ready`.
- **Senha do admin**: o seed não sobrescreve a senha de uma conta admin já existente. Para trocá-la, use um fluxo administrativo ou atualize a credencial de forma explícita no banco/serviço de usuários.

## Autores

Projeto desenvolvido em dupla como TCC no SENAI:

- **Guilherme Henrique Bernardi**
- **Gustavo Franco Pereira**

<br>

<p align="center">
  <sub>ARGOS · TCC · SENAI Limeira – SP · 2026</sub>
</p>
