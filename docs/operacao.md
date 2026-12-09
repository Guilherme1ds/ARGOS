# ARGOS — Operação de instância única

Este guia descreve como implantar e manter o ARGOS numa **única instância** (uma API Node.js + SQLite +
uploads em disco). Ele não cobre várias réplicas: para isso seria preciso banco compartilhado, object
storage e limites de requisição compartilhados, e essa mudança só deve ser feita com requisito de escala
confirmado (ver `docs/decisoes-de-produto.md`).

## 1. Topologia recomendada

```
navegador ──https──> proxy reverso (TLS, mesmo domínio)
                        ├── /            → arquivos estáticos do frontend (frontend/dist)
                        ├── /api, /uploads → API ARGOS (Node.js, porta interna 3333)
app Flutter ──https──> mesmo domínio /api/v1
```

- Web e API **no mesmo site** mantêm o cookie de renovação `SameSite=Lax` funcionando. Se for obrigatório usar
  domínios diferentes, configure `COOKIE_SAMESITE=none` (só com HTTPS) e liste a origem web em `CORS_ORIGINS`;
  valide login, recarga, refresh e logout num navegador real nos domínios de homologação antes de liberar.
- `TRUST_PROXY`: número de saltos até a API (normalmente `1`) ou os IPs/CIDRs do proxy. Com `1`, a API usa o
  endereço que o proxy anexou por último ao `X-Forwarded-For` e ignora o que o cliente enviou antes dele. A API
  **não pode** ficar acessível diretamente pela internet (sem o proxy, um cliente forjaria o cabeçalho).
- Disco persistente para `DATABASE_URL` (arquivo `.sqlite` + `-wal` + `-shm`) e `UPLOAD_DIR`. Contêiner sem volume
  persistente perde banco, imagens, sessões e a fila de e-mails a cada reinício.
- Não rode duas instâncias apontando para o mesmo arquivo SQLite.
- O passo a passo de instalação (build, variáveis, proxy, serviço, primeiro acesso e atualização) está na seção 8;
  o checklist de homologação no domínio real, na seção 7.
- **Caminho recomendado (12/11/2026): imagem Docker.** Com `WEB_DIST_DIR`, a própria API serve a web (um serviço
  só): fallback da SPA com 404 real para rotas e arquivos inexistentes, cache de um ano e compressão brotli/gzip dos
  arquivos com hash, CSP e demais cabeçalhos da página, `robots.txt`, `sitemap.xml` e prévias de link (Open Graph)
  dos casos públicos. O proxy fica só com o TLS. `Dockerfile` + `deploy/` (Caddy com HTTPS automático, backup diário)
  e o guia [`docs/publicar-no-ar.md`](publicar-no-ar.md) cobrem a instalação num VPS com domínio próprio. As seções
  8.1 a 8.4 abaixo continuam válidas para quem instalar sem Docker.

## 2. Configuração obrigatória em produção

O processo **não inicia** se faltar algo abaixo (a mensagem cita a variável, nunca o valor):

| Variável | Regra |
|---|---|
| `NODE_ENV` | `production` (ou `staging` para homologação) |
| `JWT_SECRET` | 32+ caracteres aleatórios (`openssl rand -base64 48`), fora do repositório |
| `ADMIN_PASSWORD` | só para criar o administrador inicial; 12+ caracteres, 3 tipos, sem "admin/argos/senha/password". Pode ser removida depois do primeiro boot |
| `JWT_EXPIRES_IN` / `REFRESH_TOKEN_EXPIRES_IN` | `<n><s|m|h|d>`; access de 1m a 24h, refresh de 1h a 90d |
| `FRONTEND_URL`, `API_PUBLIC_URL`, `CORS_ORIGINS` | https e domínio real; `CORS_ORIGINS` só com origens exatas |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | obrigatórios; conexão exige TLS (STARTTLS ou porta 465) |
| `TRUST_PROXY` | saltos ou IPs/CIDRs (`true` é recusado) |

Segredos ficam no cofre do provedor (variáveis de ambiente injetadas), nunca em arquivo versionado, log ou print.

### Segredo exposto (versionado, em log, print ou mensagem)

O repositório é público: o que entra num commit deve ser tratado como publicado, inclusive em branches e commits
antigos. Foi o caso da `DEEPL_API_KEY` no `backend/.env.example` (commit `5ea4299`, 29/09/2026).

1. **Revogue no provedor na hora** e gere outro valor (DeepL: painel da conta, chaves de API; Anthropic, SMTP,
   Turnstile e Google: painel de cada serviço). É a revogação que protege: apagar o arquivo ou reescrever o histórico
   não alcança clones, forks e cópias já feitas.
2. Coloque o valor novo só no `deploy/.env` (ou no cofre) e reinicie a API (`sudo bash deploy/atualizar.sh`).
3. Confira no painel do provedor o uso no período em que o segredo ficou exposto (consumo ou cobrança estranhos).
4. Reescrever o histórico (`git filter-repo`) é opcional e só cosmético depois da revogação: exige `push --force` e
   que todas as pessoas clonem o repositório de novo.

Prevenção: `backend/test/env-example.test.ts` (no CI) falha se algum `.env.example` vier com valor numa variável
secreta. Nas configurações do repositório no GitHub, ative também *Secret scanning* e *Push protection* (seção de
segurança do código), que barram o push de chaves em formatos conhecidos.

## 3. Migrações de banco

- As migrações são numeradas em `backend/src/db/migrations.ts` e registradas na tabela `schema_migrations`.
  Cada uma roda uma única vez, dentro de transação; uma falha desfaz só aquela migração e o processo não sobe.
- Antes de aplicar migrações num banco existente, a API grava uma cópia consistente
  (`VACUUM INTO`) em `MIGRATION_BACKUP_DIR` (padrão: `backups/` ao lado do banco), por exemplo
  `argos-pre-migration-v4-to-v8-<data>.sqlite`.
- Código mais antigo que o banco **não inicia** ("versão de esquema mais nova"): isso impede rodar uma versão
  anterior por engano sobre um banco já migrado.
- `GET /health/ready` informa `schemaVersion`.

### Primeira atualização para esta versão (v0 → v4)

1. Faça um backup completo (seção 4) e confirme `verify` com `ok: true`.
2. Pare a API (uma instância só).
3. Publique o novo código e inicie. O log mostra a cópia prévia e as migrações 1 a 4.
4. Confira `GET /health/ready` (`schemaVersion: 4`) e faça login com uma conta de teste.

O que muda nos dados existentes:

- Corpos de e-mails já enviados são apagados; links de redefinição pendentes há mais de 1 hora viram `expired`.
- E-mails digitados em logins falhos e pedidos de acesso na auditoria viram pseudônimos (`email:<hash>`).
- Denúncias antigas (eventos `item.reported`) entram na nova fila como abertas.
- Pares de correspondência existentes são marcados como já notificados.

### Atualização das Sprints 5 a 8 (v4 → v8)

1. Backup completo e `verify` com `ok: true` (seção 4). Pare a API.
2. Publique e inicie. O log mostra a cópia prévia e as migrações 5 a 8:
   - **5** organizações, espaços, vínculos de gestão (`organization_members`) e convites (`manager_invites`);
     coluna `items.space_id`;
   - **6** conversas (`conversations`, `chat_messages`), registro das decisões automáticas (`moderation_events`) e
     `users.chat_muted_until`;
   - **7** cadeia de custódia (`custody_events`, com gatilhos que recusam UPDATE/DELETE) e dicionário de sinônimos
     (`search_synonym_groups`, com 21 grupos iniciais);
   - **8** histórico da retenção (`retention_runs`), alertas (`system_alerts`) e `claims.proof_redacted_at`.
3. Confira `GET /health/ready` (`schemaVersion: 8`).

Nada existente é alterado: casos ficam sem espaço até alguém ligá-los. O aviso de privacidade passou para a
versão `2026-11-16` (conversas e custódia); quem aceitou a anterior vê o pedido de novo aceite, sem bloqueio.
Contas com papel `org_admin`/`space_manager` gravado em `users.role` continuam com permissões de cidadão: o alcance de
gestão vem só de convite aceito (vínculo). Depois do deploy, a primeira execução da retenção aplica os prazos novos
(ex.: notificações lidas há mais de 180 dias são eliminadas).

### Cadastro sem confirmação de e-mail

Não há migração de banco: o esquema continua na versão 8.

- O cadastro por senha já abre a sessão e nenhum e-mail de confirmação é enviado. As rotas
  `POST /auth/verify-email` e `POST /auth/resend-verification` e a página `/verify-email` deixaram de existir;
  links de confirmação já enviados param de funcionar, e as contas que esperavam confirmação entram normalmente.
- `email_verified_at` só registra que o endereço foi comprovado (login pelo Google ou redefinição de senha pelo
  link enviado a ele). Se alguém entrar pelo Google com o e-mail de uma conta ainda não comprovada, a senha dessa
  conta e as sessões abertas com ela deixam de valer: quem cadastrou o e-mail de outra pessoa perde o acesso.
- `EMAIL_VERIFICATION_TTL_HOURS` e `UNVERIFIED_ACCOUNT_RETENTION_DAYS` não são mais lidas e podem sair do `.env`.
  A retenção deixou de eliminar contas sem e-mail comprovado.

### Rollback

- **Antes de qualquer gravação nova relevante:** pare a API, restaure a cópia `argos-pre-migration-*.sqlite`
  (ou o backup da seção 4) e volte ao código anterior.
- **Depois de uso real:** prefira corrigir para frente (nova migração). Restaurar a cópia prévia descarta os dados
  gravados depois dela.

## 4. Backup, verificação e restauração

Ferramenta: `backend/src/ops/backup-cli.ts` (compilada em `dist/ops/backup-cli.js`). Usa a API de backup online do
SQLite (cópia consistente com a API rodando, compatível com WAL), copia `UPLOAD_DIR` e grava `manifest.json` com hash
SHA-256, versão de esquema e contagens.

```bash
# backend/ com DATABASE_URL e UPLOAD_DIR do ambiente
node dist/ops/backup-cli.js backup --out /var/backups/argos --keep 14
node dist/ops/backup-cli.js verify /var/backups/argos/argos-backup-<data>
# restauração: API PARADA
node dist/ops/backup-cli.js restore /var/backups/argos/argos-backup-<data> --force
```

- `verify` confere o hash do banco, `PRAGMA integrity_check`, chaves estrangeiras, versão de esquema e se cada imagem
  referenciada por itens/perfis está no backup.
- `restore` só aceita backup válido. Sem `--force`, não sobrescreve nada; com `--force`, renomeia o estado atual para
  `*.before-restore-<data>` (dá para desfazer).
- Em desenvolvimento: `npm run backup -- --out ../backups`, `npm run backup:verify -- <dir>`, `npm run restore -- <dir>`.
- O teste automatizado (`backend/test/migrations.test.ts`) cria um banco WAL com imagens, faz backup com a base em uso,
  restaura em outro local e detecta adulteração e imagem ausente.

### Política sugerida (aprovar com a infraestrutura)

| Item | Proposta |
|---|---|
| Frequência | backup a cada 24 h + antes de cada deploy |
| Retenção | 14 diários (`--keep 14`) + 1 mensal por 12 meses |
| RPO / RTO | até 24 h de perda / restauração em até 2 h |
| Armazenamento | cópia fora do servidor, criptografada em repouso (ex.: bucket com SSE ou `age`/`gpg` antes do envio) |
| Teste de restore | mensal, em ambiente isolado, com `verify` + login + abertura de um item com foto |

Os backups contêm dados pessoais: aplique o mesmo controle de acesso do banco de produção.

## 5. Retenção e expurgo automáticos

Rodam a cada hora junto da limpeza de uploads (`backend/src/utils/retention.ts`) e podem ser executados na hora em
**Administração > Retenção de dados > Executar agora**. Cada execução que elimina algo (e toda execução manual) fica
em `retention_runs`, visível no mesmo painel com a contagem por categoria. Valores padrão provisórios, configuráveis
e a serem aprovados pelo responsável pela privacidade:

| Dado | Regra padrão | Variável |
|---|---|---|
| Corpo de e-mails com links (senha e convites) | apagado ao enviar, falhar definitivamente ou expirar | — |
| Registro de e-mails processados (destinatário, assunto, status) | 30 dias | `MAIL_OUTBOX_RETENTION_DAYS` |
| Links de senha e convites usados ou vencidos | 30 dias | `AUTH_TOKEN_RETENTION_DAYS` |
| Solicitações de acesso já avaliadas | 180 dias | `ACCESS_REQUEST_RETENTION_DAYS` |
| Texto de provas e mensagens de reivindicações encerradas (recusadas, canceladas ou de casos devolvidos) | 180 dias após encerrar | `CLAIM_PROOF_RETENTION_DAYS` |
| Notificações já lidas | 180 dias após a leitura | `NOTIFICATION_RETENTION_DAYS` |
| Conversas encerradas ou de casos devolvidos, sem movimento | 180 dias | `CHAT_RETENTION_DAYS` |
| Decisões automáticas de moderação (bloqueios, sinalizações) | 90 dias | `MODERATION_EVENT_RETENTION_DAYS` |
| Convites de gestor usados, cancelados ou vencidos | mesmo prazo dos links (30 dias) | `AUTH_TOKEN_RETENTION_DAYS` |
| Cadeia de custódia | mantida (registro institucional, somente-inserção) | — |
| Auditoria | mantida (0) até haver prazo aprovado | `AUDIT_LOG_RETENTION_DAYS` |
| Refresh tokens vencidos | 1 dia após expirar | — |
| Uploads sem vínculo | 8 dias | — |
| Aceites e revogações do aviso de privacidade | mantidos como prova | — |

Na **exclusão de conta**: itens abertos, pistas, acompanhamentos, buscas salvas, notificações, inscrições push,
tokens, solicitações de acesso e e-mails do endereço são apagados; fotos sem uso são removidas do disco; mensagens e
provas das reivindicações em casos de terceiros são substituídas por "[removido: conta excluída]"; casos devolvidos,
trilha de auditoria (com e-mail pseudonimizado) e aceite/revogação permanecem sem identificação direta.

## 6. Observabilidade e alertas

- **Saúde**: liveness `GET /health/live`; readiness `GET /health/ready` (banco + versão de esquema).
- **Logs centralizados**: uma linha JSON por evento em stdout (`LOG_FORMAT=json`, padrão em produção/homologação),
  com `traceId`, `spanId`, `requestId`, rota (padrão, sem ids), status, duração e id da conta. Sem corpo de
  requisição nem query string. Com Docker, `docker compose logs argos`; para centralizar, aponte o driver de log ou
  um coletor (Loki/Promtail, Vector, CloudWatch) para a saída padrão do contêiner.
- **Rastreamento distribuído**: padrão W3C Trace Context. A API aceita `traceparent` de quem chama, devolve o próprio
  e o propaga às integrações (CAPTCHA, tradução). Com `OTEL_EXPORTER_OTLP_ENDPOINT`, os spans vão por OTLP/HTTP a um
  coletor OpenTelemetry (Jaeger, Tempo); coletor fora do ar não afeta a API (o lote é descartado e contado).
- **Métricas**: `GET /metrics` (Prometheus) com `Authorization: Bearer $METRICS_TOKEN` — requisições por rota e
  status, histograma de duração, memória, atraso do laço de eventos, casos por status, fila de e-mail, denúncias e
  mensagens em revisão, alertas ativos. Sem token configurado, a rota responde 404.
- **Painel**: Administração > **Saúde do sistema** (`/admin/observability`): requisições, erros 5xx e latência p95
  por minuto (última hora), rotas mais usadas, dependências, alertas e avisos recentes do servidor.
- **Alertas automáticos** (avaliados a cada minuto, `backend/src/observability/alerts.ts`): taxa de 5xx acima de
  `ALERT_ERROR_RATE_PERCENT` (mín. 20 requisições em 5 min), p95 acima de `ALERT_LATENCY_P95_MS`, laço de eventos
  travado (> 1 s), `ALERT_MAIL_FAILURES` e-mails com falha em 24 h e fila de e-mail parada há 30 min. Um alerta novo
  avisa os administradores (no app e por e-mail); a mesma regra não repete o aviso enquanto continua disparando e é
  marcada como resolvida quando normaliza. Banco indisponível vai para o log e para um e-mail direto ao
  `ADMIN_EMAIL` (no máximo um por hora).
- **Limite**: se o processo inteiro cair, ele não consegue alertar. Mantenha uma verificação externa de
  `GET /health/ready` (UptimeRobot, Better Stack, cron em outra máquina) e o alerta de disco do volume > 80%.
- Erros de envio de e-mail são registrados sem token nem endereço.
- Erros 500 respondem com `requestId`; a web mostra os 12 primeiros caracteres ("informe o código …") para a pessoa
  repassar ao suporte, que localiza a falha nos logs pelo mesmo identificador (`x-request-id`).

### Capacidade medida (indicativa)

Medido em 12/11/2026 num notebook de desenvolvimento (Windows 11, 20 núcleos lógicos), uma instância Node.js,
SQLite local e 218 casos; cada requisição vinha de um IP diferente (inclui o registro de limites no banco). Serve
de referência de ordem de grandeza, não de garantia para o servidor real:

| Cenário | Vazão | Latência p95 |
|---|---|---|
| Busca pública, 10 / 50 / 100 clientes simultâneos | ~1.240 req/s | 12 / 54 / 99 ms |
| Busca pública, 400 clientes simultâneos (estresse) | ~1.300 req/s | 333 ms (p99 703 ms); 0,16% de erros de conexão do cliente numa execução, 0 na repetição |
| Detalhe do caso / mapa, 20 simultâneos | ~3.400 / ~2.400 req/s | 8 / 23 ms |
| Login (bcrypt custo 12), 8 simultâneos | ~17,5 logins/s | 476 ms |
| Busca durante uma rajada de logins | ~1.140 req/s | 15 ms |

Gargalos conhecidos: o login é limitado pela CPU (custo do bcrypt) e a escrita do SQLite é serial. Para medir no
servidor real, use a mesma metodologia contra a homologação, nunca contra a produção com dados reais.

## 7. Checklist de homologação (não executado neste repositório)

Executar no domínio real, com a mesma configuração da produção e dados fictícios. Cada item tem o comando ou o
gesto que comprova o resultado; registre data, versão e quem executou.

- [ ] **HTTPS e cabeçalhos**: `curl -sSI https://<dominio>/` responde 200 com certificado válido;
      `curl -sS https://<dominio>/health/ready` mostra `"status":"ready"` e `schemaVersion` atual.
- [ ] **Sessão no navegador real** (Chrome e um segundo navegador): cadastro (a conta já entra, sem e-mail de confirmação) → logout → login →
      recarregar a página (continua logado) → esperar 16 min ou forçar `JWT_EXPIRES_IN=1m` em homologação (a sessão
      renova sozinha) → logout. Nas ferramentas do navegador, o cookie `argos_refresh` aparece com `HttpOnly`,
      `Secure`, `SameSite=Lax`, `Path=/api`, e nada de token em `localStorage`.
- [ ] **CSRF/Origin**: `curl -sS -X POST https://<dominio>/api/v1/auth/refresh -H 'Origin: https://site-falso.example'`
      responde 403; sem `Origin` (app nativo) responde 401 sem cookie.
- [ ] **Links diretos (SPA)**: abrir `https://<dominio>/items/1` e um link de redefinição de senha recebido; ambos
      carregam a página (o proxy devolve `index.html` para rotas do frontend).
- [ ] **Proxy e IP real**: `TRUST_PROXY` com o número de saltos correto; nos logs aparece o IP do cliente, não o do
      proxy. A API (porta 3333) **não** responde de fora do servidor (`curl http://<ip-publico>:3333/health/live` falha).
      Duas pessoas atrás do mesmo NAT conseguem entrar ao mesmo tempo (limite de login é por conta + IP).
- [ ] **Upload pelo proxy**: publicar um item com foto de ~4,5 MB (o proxy aceita corpos de até 6 MB; sem 413 do
      proxy) e conferir a imagem em `/uploads/...` com `Cache-Control` e `Content-Security-Policy` da API.
- [ ] **E-mail real**: "Testar e-mail" no painel admin; redefinição de senha e um aviso de
      reivindicação chegam na caixa de entrada (não no spam). Conferir SPF, DKIM e DMARC do domínio remetente.
- [ ] **Persistência**: reiniciar o serviço/contêiner; banco, fotos, sessões e e-mails pendentes continuam.
- [ ] **Backup e restauração** (seção 4): `backup` + `verify` ok; restaurar em outra máquina/pasta, subir a API
      apontando para a cópia, entrar e abrir um item com foto.
- [ ] **Administração**: aprovar uma solicitação de acesso (senha temporária aparece uma vez), bloquear e
      desbloquear uma conta de teste, tratar uma denúncia e baixar o CSV.
- [ ] **Android**: build assinado de release (`flutter build apk --release --dart-define-from-file=...`) apontando
      para o domínio https; em aparelho real: login, sessão restaurada após fechar o app, publicar com câmera e
      galeria, negar a permissão de câmera (mensagem clara), reivindicar, cancelar a solicitação, TalkBack.
- [ ] **Responsável pela privacidade**: aprovar o texto de `backend/src/config/privacy-notice.ts`, os prazos de
      retenção (seção 5) e a ativação de IA/tradução (enviam conteúdo a terceiros) antes de ligar as chaves.

## 8. Instalação de uma instância (passo a passo)

Exemplo para um servidor Linux com Node.js 22 ou 24, um disco persistente montado em `/srv/argos` e um proxy
reverso com TLS no mesmo host. Ajuste caminhos e domínio; os exemplos de proxy e de serviço **não foram
validados em infraestrutura real** neste repositório.

### 8.1 Build

```bash
git clone <repositório> /opt/argos && cd /opt/argos
npm ci --prefix backend && npm run build --prefix backend        # gera backend/dist
npm ci --prefix frontend
# Web e API no mesmo domínio: a web chama /api e carrega /uploads do próprio domínio.
VITE_API_URL=/api npm run build --prefix frontend                # gera frontend/dist (estático)
```

### 8.2 Variáveis de ambiente

Guarde-as no cofre do provedor ou num arquivo legível só pelo usuário do serviço (ex.: `/etc/argos/argos.env`,
`chmod 600`). Nunca no repositório.

```env
NODE_ENV=production
PORT=3333
DATABASE_URL=/srv/argos/data/argos.sqlite
UPLOAD_DIR=/srv/argos/uploads
MIGRATION_BACKUP_DIR=/srv/argos/backups/pre-migration
JWT_SECRET=<openssl rand -base64 48>
ADMIN_EMAIL=<e-mail institucional do administrador>
ADMIN_PASSWORD=<12+ caracteres; só no primeiro boot>
FRONTEND_URL=https://argos.exemplo.edu.br
API_PUBLIC_URL=https://argos.exemplo.edu.br
CORS_ORIGINS=https://argos.exemplo.edu.br
TRUST_PROXY=1
SMTP_HOST=<servidor SMTP>
SMTP_PORT=587
SMTP_USER=<usuário>
SMTP_PASS=<senha ou chave do provedor>
MAIL_FROM=ARGOS <no-reply@exemplo.edu.br>
MAP_CENTER_LAT=<latitude do campus>
MAP_CENTER_LNG=<longitude do campus>
```

Integrações opcionais (IA, tradução, Google, Turnstile) ficam vazias até a aprovação do responsável pela
privacidade; sem chave, a opção some da tela. Lista completa e comentada em `backend/.env.example`.

### 8.3 Proxy reverso

Requisitos: TLS; `/api/*`, `/uploads/*` e `/health/*` para a API em `127.0.0.1:3333`; demais caminhos servem
`frontend/dist` com fallback para `index.html`; corpo de requisição de até 6 MB (foto de 5 MB + formulário);
`X-Forwarded-For` anexado pelo proxy. Exemplo com nginx:

```nginx
server {
  listen 443 ssl http2;
  server_name argos.exemplo.edu.br;
  # ssl_certificate / ssl_certificate_key do certificado do domínio
  client_max_body_size 6m;

  location ~ ^/(api|uploads|health)/ {
    proxy_pass http://127.0.0.1:3333;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location / {
    root /opt/argos/frontend/dist;
    try_files $uri /index.html;
    # A API já envia cabeçalhos de segurança (Helmet); as páginas estáticas dependem do proxy.
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(self)" always;
    add_header Content-Security-Policy "default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline' https://accounts.google.com; script-src 'self' https://accounts.google.com https://challenges.cloudflare.com; frame-src https://accounts.google.com https://challenges.cloudflare.com; connect-src 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
  }
}
```

A `Content-Security-Policy` acima cobre os recursos que a web usa (mapa do OpenStreetMap, Google e Turnstile
quando ligados). Teste-a na homologação: abra o console do navegador e confira que nada é bloqueado no mural, no
mapa, na publicação com foto e no login.

Com Caddy, o equivalente é `reverse_proxy` para os três prefixos e `try_files {path} /index.html` + `file_server`
para o restante (o Caddy já cuida do certificado). Em ambos, `TRUST_PROXY=1` (um salto).

### 8.4 Serviço

Exemplo de unidade systemd (`/etc/systemd/system/argos.service`):

```ini
[Unit]
Description=ARGOS API
After=network-online.target

[Service]
User=argos
WorkingDirectory=/opt/argos/backend
EnvironmentFile=/etc/argos/argos.env
ExecStart=/usr/bin/node dist/server.js
Restart=on-failure
# A API encerra requisições e fecha o SQLite ao receber SIGTERM (até 10 s).
TimeoutStopSec=15

[Install]
WantedBy=multi-user.target
```

`systemctl daemon-reload && systemctl enable --now argos`. Uma única instância por banco.

### 8.5 Primeiro boot

1. O log mostra as migrações aplicadas (`[db] Migração N ... aplicada.`) e `ARGOS API on ...`. Se a configuração for
   inválida, o processo para e a mensagem cita a variável (nunca o valor).
2. `curl -sS https://argos.exemplo.edu.br/health/ready` → `status: ready` e `schemaVersion: 4`.
3. Entre na web com `ADMIN_EMAIL`/`ADMIN_PASSWORD`, troque a senha em Configurações > Segurança e **remova
   `ADMIN_PASSWORD` do ambiente** (ela só cria o administrador inicial).
4. Administração > "Testar e-mail" deve entregar a mensagem na caixa do administrador.
5. Agende o backup (seção 4), por exemplo no crontab do usuário `argos`:
   `0 3 * * * cd /opt/argos/backend && node dist/ops/backup-cli.js backup --out /srv/argos/backups/daily --keep 14`
   e copie a pasta, criptografada, para fora do servidor.
6. Execute o checklist da seção 7 antes de abrir para usuários reais.

### 8.6 Atualização

1. Backup completo + `verify` (seção 4).
2. `git pull` (ou nova versão), `npm ci` e builds da seção 8.1.
3. `systemctl restart argos`; o log mostra a cópia prévia e as migrações novas, se houver.
4. Conferir `/health/ready`, entrar com uma conta de teste e abrir um item com foto.
5. Problema depois da atualização: seção 3 ("Rollback").
