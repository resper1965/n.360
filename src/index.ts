import { Hono, type MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';

import { authMiddleware } from './middleware/auth';
import { projectAccessMiddleware } from './middleware/project-access';
import { log, requestId, metrica, resumoErro } from './observability';
import { queryCapMiddleware } from './middleware/query-cap';
import { bodyGuard } from './middleware/body-guard';
import { rateLimitMiddleware } from './middleware/rate-limit';
import { sessaoApp } from './routes/auth';
import { authApp } from './routes/auth';
import { usersApp } from './routes/users';
import { leadsApp } from './routes/leads';
import { funilApp } from './routes/funil';
import { proposalsApp } from './routes/proposals';
import { organizacaoApp } from './routes/organizacao';
import { fornecedorModelosApp } from './routes/fornecedor-modelos';
import { organizacoesApp } from './routes/organizacoes';
import { servicosApp } from './routes/servicos';
import { propostasApp, CSP_DOCUMENTO } from './routes/propostas';
import { assessmentsApp } from './routes/assessments';
import { projectsApp } from './routes/projects';
import { controlsApp } from './routes/controls';
import { legalApp } from './routes/legal';
import { evidenceApp, projectEvidenceApp } from './routes/evidence';
import { vendorsApp, projectVendorsApp } from './routes/vendors';
import { trainingApp, projectTrainingApp } from './routes/training';
import { ropaApp, projectRopaApp } from './routes/ropa';
import { ropaAbasApp, catalogosApp } from './routes/ropa-abas';
import { ripdQuestionarioApp } from './routes/ripd-questionario';
import { auditsApp, projectAuditsApp } from './routes/audits';
import { capaApp, projectCapaApp } from './routes/capa';
import { certificationsApp, projectCertificationsApp } from './routes/certifications';
import { publicApp } from './routes/public';
import { publicPropostasApp } from './routes/public-propostas';
import { publicPedidosApp } from './routes/public-pedidos';
import { publicAuditorApp } from './routes/public-auditor';
import { publicHomologacaoApp } from './routes/public-homologacao';
import { scimApp } from './routes/scim';
import { aiApp } from './routes/ai';
import { governanceApp } from './routes/governance';
import { nucleoApp } from './routes/nucleo';
import { documentosApp } from './routes/documentos';
import { politicasApp } from './routes/politicas';
import { documentosArquivoApp } from './routes/documentos-arquivo';
import { requisitosApp, projetoRequisitosApp, situacaoRequisitosApp } from './routes/requisitos';
import { terceirosApp } from './routes/terceiros';
import { homologacoesApp } from './routes/homologacoes';
import { importacaoApp } from './routes/importacao';
import { otApp } from './routes/ot';
import { otSaidasApp } from './routes/ot-saidas';
import { otDeparaApp } from './routes/ot-depara';
import { encarregadoApp } from './routes/encarregado';
import { pontoDePartidaApp } from './routes/ponto-de-partida';
import { painelApp, carteiraApp } from './routes/painel';
import { similaresApp } from './routes/similares';
import { empresaApp } from './routes/empresa';
import { parametrosLegaisApp, titularPedidosApp, titularPortalApp, titularCanalApp, incidentesApp, consentimentosApp } from './routes/titular';
import { publicTitularApp } from './routes/public-titular';
import { agentesApp } from './routes/agentes';
import { auditorApp } from './routes/auditor';
import { platformApp } from './routes/platform';
import { documentoOpenApi } from './openapi';
import { mfaApp } from './routes/mfa';
import { dataSubjectApp } from './routes/data-subject';
import { pedidosApp, projectPedidosApp } from './routes/pedidos';


import { readinessApp, prontidaoApp } from './routes/readiness';
import { phaseQuestionsApp, projectPhaseAnswersApp } from './routes/phase-questionnaire';
import { passosCatalogoApp, projectPassosApp, projectBancadaApp } from './routes/passos';
import { projectCopilotoApp } from './routes/passos-copiloto';
import { journeyDossierApp } from './routes/journey-dossier';
import { controlAdequacaoApp } from './routes/control-adequacao';
import risks from './routes/risks';
import policies from './routes/policies';
import integrations from './routes/integrations';
import { exportacaoApp } from './routes/exportacao';
import { manutencaoDiaria } from './manutencao';
import { avisosDePrazo, hojeEmSaoPaulo, CRON_AVISOS } from './services/avisos-prazo';
import { avisosDeHomologacao } from './services/homologacao';
import { sondaInterna, CRON_SONDA } from './services/sonda';
import { avisarSensores } from './services/ot-sensor';
import { encerrarObrasVencidas, reabrirVencidos } from './services/ot-desvio';
import { verificarSlo, CRON_SLO } from './services/slo';
import { oauthAutorizacao } from './routes/oauth-autorizacao';
import { OAuthProvider } from '@cloudflare/workers-oauth-provider';
import { handlerMcp } from './mcp/servidor';
import { handlerOtColeta } from './mcp/ot-coleta';
import { handlerOtSensor } from './routes/ot-sensor';
import { comercialAtivo } from './helpers';
import { appUrl, fica, HOST_DO_MODULO, HOSTS_LEGADOS, ORIGENS_EXTRAS, RECURSO_MCP, RECURSO_MCP_LEGADO, URL_NISO } from './config/url';

export type Bindings = {
  DB: D1Database;
  SESSIONS: KVNamespace;
  /** Grants, códigos e tokens do OAuth do MCP remoto (workers-oauth-provider). */
  OAUTH_KV: KVNamespace;
  /** Injetado pelo OAuthProvider nas rotas /oauth/*. */
  OAUTH_PROVIDER?: import('@cloudflare/workers-oauth-provider').OAuthHelpers;
  STORAGE: R2Bucket;
  AI: Ai;
  SETUP_KEY?: string;
  /** Segredo do desafio anti-abuso do login, conferido contra o siteverify do
      Turnstile. Sem ele o desafio não é exigido nem anunciado; o bloqueio
      temporário continua valendo.

      Só liga o desafio EM PAR com `TURNSTILE_SITE_KEY` — ver `desafioVerificavel`
      em routes/auth.ts. Meia configuração não exige desafio nenhum: exigir um
      que a tela não tem como montar trancaria para fora quem errasse a senha
      uma vez. */
  TURNSTILE_SECRET_KEY?: string;
  /** Site key do Turnstile. Pública (vai no HTML); declarada em wrangler.jsonc.
      O servidor a devolve junto do aviso de desafio, para a tela montar o widget
      sem precisar dela no build. */
  TURNSTILE_SITE_KEY?: string;
  /** Chave para cifrar segredos em repouso (`client_secret` do IdP,
   *  `repository_token`). Secret: `npx wrangler secret put TOKEN_ENC_KEY`.
   *
   *  Sem ela o caminho FALHA FECHADO: `PUT /projects/:projectId/sso` devolve 503
   *  em vez de gravar o segredo do IdP em claro (`routes/projects.ts`). O
   *  comentário anterior aqui dizia o contrário — "tokens são gravados em texto
   *  claro (fallback legado)" — e ficou desatualizado quando o fallback foi
   *  removido. Documentação que descreve um risco que já não existe é tão ruim
   *  quanto a que esconde um que existe: manda procurar no lugar errado. */
  TOKEN_ENC_KEY?: string;
  /** Cifra (AES-GCM, `ot1:<kid>:`) e HMAC do IP/MAC do inventário do n.ot (`services/ot-cifra.ts`, modelo de ameaças P0-8).
   *  Secrets: `npx wrangler secret put OT_INVENTARIO_KEY` e `npx wrangler secret put OT_INVENTARIO_HMAC_KEY`.
   *  Sem qualquer um, as rotas de ativos do n.ot respondem 503 (falha fechada). Trocar a chave de HMAC quebra o dedupe. */
  OT_INVENTARIO_KEY?: string;
  OT_INVENTARIO_HMAC_KEY?: string;
  ENVIRONMENT?: string;
  /** Endereço canônico deste ambiente (`src/config/url.ts`). Sem ele, o de produção. */
  APP_URL?: string;
  /** Interruptor da área comercial (`comercialAtivo`, src/helpers.ts): só "true" liga. */
  COMERCIAL_ATIVO?: string;
  ASSETS?: Fetcher;
  /** Conta/gateway do AI Gateway (opcionais: há default em agents/types.ts).
   *  Os agentes roteiam pelo binding (env.AI.run + gateway n-iso) — sem secret;
   *  GPT-4.1 usa Unified Billing. Só troque se a conta/gateway mudar. */
  CF_ACCOUNT_ID?: string;
  AI_GATEWAY_ID?: string;
  RESEND_API_KEY?: string;
  /** Token SÓ DE LEITURA de Analytics da conta (secret): a medição do SLO lê o dataset `niso_metrics` (src/services/slo.ts). Sem ele, só o log. */
  CF_ANALYTICS_TOKEN?: string;
  /** Destino dos alertas da sonda interna (src/services/sonda.ts). Var pública, opcional: sem ela, só o log. */
  ALERTA_EMAIL?: string;
  /** Analytics Engine. Opcional: sem o binding, a métrica é ignorada. */
  ANALYTICS?: AnalyticsEngineDataset;
  /** SHA do commit publicado. Injetada no deploy; ausente em dev e em teste. */
  VERSAO_SHA?: string;
  /** Chave PRIVADA (PKCS#8 base64) que assina o export de portabilidade. Secret. */
  EXPORT_SIGNING_KEY?: string;
  /** Chave PÚBLICA correspondente, em JWK. `var`, não secret — é para publicar. */
  EXPORT_PUBLIC_KEY?: string;
  /** Metadados da versão publicada (binding nativo do Workers). */
  CF_VERSION_METADATA?: { id?: string; tag?: string; timestamp?: string };
  /** Bucket da trilha de auditoria arquivada (src/trilha.ts). */
  TRILHA?: R2Bucket;
  /** Só em requisição interna do /mcp (src/mcp/servidor.ts). Ver src/middleware/agente.ts. */
  AGENTE?: import('./middleware/agente').PropsAgente;
};

export type Variables = {
  /** Token bruto da sessão, para que /auth/mfa/verify reescreva a própria sessão. */
  sessionId?: string;
  /** Correlaciona log de acesso e log de erro da mesma requisição. */
  requestId?: string;
  user: {
    id: string;
    email: string;
    name?: string;
    role: string;
    client_project_id?: string | null;
    /** Principal do agente MCP (middleware/agente.ts): paridade de consultor, preso ao projeto. */
    agente?: boolean;
    /** E-mail REAL da conta que concedeu o agente (o `email` do agente é um rótulo): regras de "quem registrou não decide". */
    agente_conta?: string;
    /** Papel do agente, relido da concessão a cada chamada: consultor implementa, auditor só lê e audita. */
    agente_papel?: import('./middleware/agente').PapelAgente;
    /** Decisão confirmada do agente consultor (src/middleware/decisoes-agente.ts): a rota a trata como da equipe. */
    agente_decisao?: { ferramenta: string; motivo: string };
    /** Sessão autenticada por senha mas ainda sem o segundo fator. */
    mfa_pending?: boolean;
    /** Último código do segundo fator confirmado nesta sessão (ms), por /auth/mfa/verify: step-up do n.ot (services/ot-stepup.ts). */
    totp_em?: number;
    /** Instante de emissão, usado para revogação. */
    iat?: number;
    /** Última atividade vista pelo middleware; relógio da expiração por inatividade. */
    seen?: number;
    /** `users.org_id`, gravado pelo login (migration 0040). Ausente em sessão anterior a ela. */
    org_id?: string;
    /** Definido pelo authMiddleware a cada requisição, lido do banco: a organização da equipe é do tipo `direta`. */
    org_direta?: boolean;
  };
  /** Organização da requisição, resolvida por `exigirOrg` (services/organizacao.ts). */
  orgId: string;
};


const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// 0. Cabecalhos de seguranca. Vem antes de tudo para valer inclusive nos erros.
// O middleware ja aplica por padrao nosniff, X-Frame-Options, Referrer-Policy e
// Cross-Origin-*; abaixo so o que diverge.
//
// NAO vale para ARQUIVO ESTATICO. O comentario aqui dizia que sim ("inclusive no
// catch-all estatico") e estava errado: sem `assets.run_worker_first`, o Workers
// Assets responde ao arquivo ANTES de o Worker rodar, e este middleware nunca ve
// a requisicao. O HTML — o documento que carrega e executa os scripts — saia sem
// CSP nenhum. Os mesmos cabecalhos vivem em `frontend/public/_headers`, e
// `test/cabecalhos-assets.test.ts` falha se os dois divergirem. Mudou aqui, muda
// la.
// O documento congelado da proposta sai com CSP próprio, mais estreito que o do app (sem script
// nenhum). Registrado ANTES do secureHeaders porque ele sobrescreve o cabeçalho na volta; este
// roda por fora e põe o do documento por último.
app.use('/api/v1/propostas/:id/documento', async (c, next) => {
  await next();
  if (c.res.ok) c.res.headers.set('Content-Security-Policy', CSP_DOCUMENTO);
});

app.use('*', secureHeaders({
  // 1 ano, o minimo exigido para elegibilidade a lista de preload do HSTS.
  // Nao emitimos a diretiva `preload`: entrar na lista e um caminho so de ida
  // (remocao leva meses) e e decisao de quem opera o dominio, nao do codigo.
  strictTransportSecurity: 'max-age=31536000; includeSubDomains',

  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    // S2: 'unsafe-inline' REMOVIDO de script-src. Todo handler inline (onclick,
    // onchange, onsubmit…) do frontend migrou para delegação de eventos
    // (frontend/src/delegation.js) e os scripts inline das páginas públicas
    // (landing/portal de políticas) foram externalizados como 'self'. Sem
    // 'unsafe-inline', o CSP agora BLOQUEIA execução de script injetado —
    // defesa real contra XSS refletido/armazenado. NÃO reintroduzir handlers
    // inline nem <script> inline: quebram sob este CSP e reabrem o buraco.
    // (style-src mantém 'unsafe-inline' — os atributos style="" são pervasivos
    // e de baixo risco; nonce não cobre atributo de estilo.)
    // `challenges.cloudflare.com` é o desafio anti-abuso do login: o Turnstile
    // carrega o próprio script de lá e monta um iframe no mesmo domínio (exigência
    // documentada). São as duas únicas origens de terceiro no CSP, e só existem
    // porque o widget não roda de outro jeito.
    scriptSrc: ["'self'", 'https://challenges.cloudflare.com'],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    imgSrc: ["'self'", 'data:', 'blob:'],
    connectSrc: ["'self'"],
    // `blob:` aqui é o preview de PDF de evidência: o arquivo é baixado pela
    // API, vira Object URL e é mostrado num iframe (frontend/src/globals.js).
    // Sem `frame-src`, a diretiva cai para `default-src 'self'`, e `blob:` não é
    // `'self'` — o navegador bloqueava com violação de `frame-src`, conferido no
    // ar antes e depois desta linha. O `srcdoc` do preview de proposta não passa
    // por aqui (herda a política do pai), e foi conferido do mesmo jeito.
    // Baixar não precisa de diretiva: `<a download href="blob:">` é navegação.
    frameSrc: ["'self'", 'blob:', 'https://challenges.cloudflare.com'],
    // Estas valem mesmo com 'unsafe-inline': fecham injecao de <base>, de
    // plugin, exfiltracao por <form action> e clickjacking por iframe.
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
  },
}));

// 0b. security.txt (RFC 9116). `Expires` e calculado, nao fixo: arquivo com data
// vencida e o modo de falha classico aqui, e ninguem lembra de renovar.
app.get('/.well-known/security.txt', (c) => {
  const expira = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return c.text(
    [
      'Contact: mailto:security@ness.lat',
      'Contact: https://github.com/resper1965/n.360/security/advisories/new',
      `Expires: ${expira}`,
      'Preferred-Languages: pt-BR, en',
      `Canonical: ${appUrl(c.env)}/.well-known/security.txt`,
      'Policy: https://github.com/resper1965/n.360/blob/main/SECURITY.md',
      '',
    ].join('\n'),
    200,
    { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
  );
});

// 1. CORS (S3 / OWASP A05). Era `origin: '*'` — o frontend é servido pelo próprio
// Worker (mesma origem), então CORS só afeta chamadas de NAVEGADOR cross-origin;
// clientes não-browser (MCP server, curl) ignoram CORS. Aceita a origem do `APP_URL` e os domínios dos
// módulos (`ORIGENS_EXTRAS`, src/config/url.ts), que servem as exceções no lugar; os hosts legados
// redirecionam antes de chegar aqui. A função ECOA a origem
// quando permitida (o Hono responde com essa origem exata, não com `*`), e devolve
// '' (sem header) quando não.
//
// Loopback (localhost / 127.0.0.1, qualquer porta) é SEMPRE permitido: o dev do
// repo roda o Worker com wrangler.jsonc, cujo ENVIRONMENT é sempre "production"
// (então um gate por ambiente nunca liberaria o dev — ponto do Codex no #114), e o
// frontend suporta tanto localhost quanto 127.0.0.1 (frontend/src/api.js). Liberar
// loopback não é risco: uma página em loopback não tem o token da origem de prod
// (fica no localStorage dela), então não há o que exfiltrar.
const CORS_LOOPBACK = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
app.use('*', cors({
  origin: (origin, c) => {
    if (!origin) return origin; // requisições same-origin/sem Origin (curl, server-to-server)
    if (origin === appUrl(c.env) || ORIGENS_EXTRAS.includes(origin) || CORS_LOOPBACK.test(origin)) return origin;
    return ''; // origem não permitida: sem Access-Control-Allow-Origin
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Session-ID'],
}));

// 1b. Log de acesso estruturado. Uma linha JSON por requisição, filtrável no
// `wrangler tail` — antes não havia nenhuma, e o erro só aparecia quando o
// cliente ligava. Nunca inclui corpo nem valor de campo (PII sob LGPD).
app.use('*', async (c, next) => {
  const inicio = Date.now();
  const rid = requestId(c);
  c.set('requestId', rid);
  await next();
  const duracao = Date.now() - inicio;
  const rota = new URL(c.req.url).pathname;
  const nivel = c.res.status >= 500 ? 'error' : c.res.status >= 400 ? 'warn' : 'info';
  log(nivel, {
    msg: 'request',
    request_id: rid,
    metodo: c.req.method,
    rota,
    status: c.res.status,
    duracao_ms: duracao,
    ator: c.get('user')?.email,
  });
  metrica(c.env, [String(c.res.status)], [c.req.method, rota], [duracao]);
});

/*
 * Health check (público), agora com VERSÃO (item 0.2 do enterprise-grade-plan.md).
 *
 * O `AGENTS.md` dizia, com razão, que `/health` não distinguia versão: ele
 * respondia `{"status":"ok"}` com código velho igual a código novo, e por isso a
 * sonda de "está em produção?" precisava de uma heurística — mandar um login
 * vazio e olhar o formato do erro. Isso funciona, mas é frágil: o dia em que o
 * envelope de validação mudar, a sonda passa a mentir.
 *
 * `VERSAO_SHA` é injetada no deploy (`wrangler deploy --var VERSAO_SHA:<sha>`),
 * não lida de arquivo: não há build step que a escreva, e um arquivo versionado
 * com o próprio SHA seria impossível de manter correto. Em `wrangler dev` e nos
 * testes a var não existe e o campo vem `"dev"` — o que é a verdade, não um
 * placeholder.
 *
 * `version_metadata` acrescenta o id da versão publicada, que distingue dois
 * deploys do MESMO commit (re-run do workflow, rollback e volta).
 */
app.get('/health', (c) => {
  const meta = (c.env as { CF_VERSION_METADATA?: { id?: string; timestamp?: string } }).CF_VERSION_METADATA;
  return c.json({
    status: 'ok',
    version: (c.env as { VERSAO_SHA?: string }).VERSAO_SHA ?? 'dev',
    deployment_id: meta?.id ?? null,
    deployed_at: meta?.timestamp ?? null,
    // O frontend num domínio antigo lê daqui para onde ir (frontend/src/produto.js `destinoLegado`): com o APP_URL
    // de volta no niso, ninguém redireciona, sem endereço repetido no bundle.
    app_url: appUrl(c.env),
  });
});

// 2c. Teto automático de linhas em SELECT sem LIMIT. Antes de tudo que consulta.
app.use('*', queryCapMiddleware);
// 2b. Guarda genérica de corpo: teto de 1 MB, recusa corpo que não é objeto e
// bloqueia poluição de protótipo. Vem antes do auth para valer também no login.
app.use('*', bodyGuard);

// 3. Auth sub-router (público)
app.route('/api/v1/auth', authApp);

// Área comercial desligada (`COMERCIAL_ATIVO`, decisão do dono de 15/10/2026): 404 como rota inexistente, para pessoa e
// chave de API. O agente MCP passa: o que ele alcança da área é a matriz de src/middleware/agente.ts. Nada é apagado.
const NAO_ENCONTRADO = { error: 'Não encontrado' } as const;
const comercialDesligado: MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> = async (c, next) =>
  (comercialAtivo(c.env) || c.get('user')?.agente === true ? next() : c.json(NAO_ENCONTRADO, 404));
app.use('/api/v1/public/propostas/*', comercialDesligado);

// 4. Public sub-router (público)
app.route('/api/v1/public', publicApp);
// Link da proposta para o cliente, sem sessão: limite de taxa próprio por IP e por token (rateLimitD1).
app.route('/api/v1/public/propostas', publicPropostasApp);
// Link pessoal de ciência (pedidos, fatia 3), sem sessão: mesmo desenho, limite por IP e por token.
app.route('/api/v1/public/pedidos', publicPedidosApp);
// Portal do auditor externo, sem sessão: token do link no corpo, só o hash no banco, limite por IP.
app.route('/api/v1/public/auditor', publicAuditorApp);
// Questionário de homologação para o fornecedor, sem sessão: token do link no corpo, só o hash no banco, limite por IP (F5).
app.route('/api/v1/public/homologacao', publicHomologacaoApp);
// Portal público de solicitações do titular, sem sessão: token do link no corpo, só o hash no banco, limite por IP e por projeto (0096).
app.route('/api/v1/public/titular-pedidos', publicTitularApp);

/*
 * SCIM 2.0 (item 4.2). Montado em `/scim/v2/*` — o caminho que a RFC 7644
 * padroniza e que os IdPs esperam — e ANTES do `authMiddleware` de propósito: o
 * autenticador ali é um token por tenant, não uma sessão de usuário. Misturar os
 * dois faria o caminho de sessão carregar um caso que não é dele.
 */
app.route('/scim/v2', scimApp);

// Tela de autorização do MCP remoto. Pública (o login é a própria tela) e fora
// de /api/v1: chega aqui só pelo OAuthProvider, que injeta `OAUTH_PROVIDER`.
app.route('/oauth', oauthAutorizacao);

// 5. Auth Middleware para demais rotas /api/v1
app.use('/api/v1/*', authMiddleware);

// 5b. Isolamento multi-tenant: reforça acesso ao projeto em rotas com escopo de projeto
app.use('/api/v1/projects/:projectId/*', projectAccessMiddleware);

// 5c. Rate limit das rotas caras (IA, upload, export). Depois do authMiddleware
// porque o limite é por usuário, não por IP.
app.use('/api/v1/*', rateLimitMiddleware);

// 5d. Área comercial desligada (acima). `/api/v1/org` fica: é também a identidade da organização (nome, CNPJ, logo).
for (const rota of ['leads', 'funil', 'proposals', 'servicos', 'propostas', 'assessments', 'pricing-config', 'client/proposal', 'client/assessment']) {
  app.use(`/api/v1/${rota}/*`, comercialDesligado);
}

// 6. Sub-rotas montadas
app.route('/api/v1/users', usersApp);
app.route('/api/v1/admin/users', usersApp);

// MFA fica DEPOIS do authMiddleware: exige sessão de senha já estabelecida.
app.route('/api/v1/auth/mfa', mfaApp);
app.route('/api/v1/auth/sessao', sessaoApp);

app.route('/api/v1/leads', leadsApp);
app.route('/api/v1/funil', funilApp);
app.route('/api/v1/proposals', proposalsApp);
app.route('/api/v1/org', organizacaoApp);
// Modelos de avaliação de fornecedor da consultoria (migration 0106): fora de projeto, pela organização.
app.route('/api/v1/fornecedor-modelos', fornecedorModelosApp);
// Organizações (consultorias): só platform_admin (fatia 5).
app.route('/api/v1/platform/orgs', organizacoesApp);
app.route('/api/v1/servicos', servicosApp);
app.route('/api/v1/propostas', propostasApp);
app.route('/api/v1/assessments', assessmentsApp);
app.route('/api/v1/projects', projectsApp);
app.route('/api/v1/projects/:projectId/readiness-check', readinessApp);
app.route('/api/v1/projects/:projectId/prontidao', prontidaoApp);
app.route('/api/v1/phase-questions', phaseQuestionsApp);
app.route('/api/v1/projects/:projectId/phase-answers', projectPhaseAnswersApp);
// Bancada da trilha (spec 2026-10-15). O copiloto vem antes: o caminho mais longo precisa casar primeiro.
app.route('/api/v1/passos', passosCatalogoApp);
app.route('/api/v1/projects/:projectId/passos/:itemId/copiloto', projectCopilotoApp);
app.route('/api/v1/projects/:projectId/passos', projectPassosApp);
app.route('/api/v1/projects/:projectId/bancada', projectBancadaApp);
app.route('/api/v1/projects/:projectId/journey-dossier', journeyDossierApp);
app.route('/api/v1/projects/:projectId/control-adequacao', controlAdequacaoApp);
app.route('/api/v1/controls', controlsApp);
// Documentos legais: a rota de pendencia/aceite precisa continuar alcancavel
// quando ha bloqueio material, senao o usuario barrado nao tem como sair dele
// (ver legal-policy.ts).
app.route('/api/v1/legal', legalApp);

app.route('/api/v1/evidence', evidenceApp);
app.route('/api/v1/projects/:projectId/evidence', projectEvidenceApp);

app.route('/api/v1/vendors', vendorsApp);
app.route('/api/v1/projects/:projectId/vendors', projectVendorsApp);

app.route('/api/v1/training', trainingApp);
app.route('/api/v1/projects/:projectId/training', projectTrainingApp);

app.route('/api/v1/ropa', ropaApp);
// Ficha em abas (spec 2026-10-16): antes do app antigo por clareza; os sufixos (ficha, escopo...) não existem nele.
app.route('/api/v1/projects/:projectId/ropa/:recordId', ropaAbasApp);
app.route('/api/v1/projects/:projectId/catalogos', catalogosApp);
// Questionário e logs do RIPD (spec 2026-10-26): o resto de /dpia segue no platformApp.
app.route('/api/v1/projects/:projectId/dpia/:dpiaId', ripdQuestionarioApp);
app.route('/api/v1/projects/:projectId/ropa', projectRopaApp);

app.route('/api/v1/audits', auditsApp);
app.route('/api/v1/projects/:projectId/audits', projectAuditsApp);

app.route('/api/v1/capa', capaApp);
app.route('/api/v1/projects/:projectId/capa', projectCapaApp);

app.route('/api/v1/projects/:projectId/data-subject', dataSubjectApp);

// Pedidos de aprovação/ciência (acesso de stakeholders): a consultoria pede no projeto; o
// destinatário decide em /pedidos (único caminho de dados do papel `stakeholder`).
app.route('/api/v1/projects/:projectId/pedidos', projectPedidosApp);
app.route('/api/v1/pedidos', pedidosApp);

app.route('/api/v1/certification', certificationsApp);
app.route('/api/v1/projects/:projectId/certification', projectCertificationsApp);
app.route('/api/v1/projects/:projectId', nucleoApp);
app.route('/api/v1/projects/:projectId', documentosApp);
app.route('/api/v1/projects/:projectId', politicasApp);
app.route('/api/v1/projects/:projectId/documentos-arquivo', documentosArquivoApp);
app.route('/api/v1/projects/:projectId', exportacaoApp);
app.route('/api/v1/requisitos', requisitosApp);
app.route('/api/v1/projects/:projectId', projetoRequisitosApp);
app.route('/api/v1/projects/:projectId/requisitos-situacao', situacaoRequisitosApp);
app.route('/api/v1/projects/:projectId/terceiros', terceirosApp);
app.route('/api/v1/projects/:projectId/homologacoes', homologacoesApp);
app.route('/api/v1/projects/:projectId/importacoes', importacaoApp);
app.route('/api/v1/projects/:projectId/ot', otApp);
// Depois do otApp de propósito: as travas dele (P0-2, escrita só de quem cadastra) valem para as saídas (N4).
app.route('/api/v1/projects/:projectId/ot', otSaidasApp);
// Depois do otApp de propósito: as travas dele (P0-2, escrita só de quem cadastra) valem para o de-para (L4).
app.route('/api/v1/projects/:projectId/ot', otDeparaApp);
app.route('/api/v1/projects/:projectId/encarregado', encarregadoApp);
app.route('/api/v1/projects/:projectId/ponto-de-partida', pontoDePartidaApp);
// Painel de entrada (n.360, n.iso, n.privacy) e a carteira de quem cuida de vários projetos.
app.route('/api/v1/projects/:projectId/painel', painelApp);
app.route('/api/v1/carteira', carteiraApp);
app.route('/api/v1/projects/:projectId/similares', similaresApp);
app.route('/api/v1/projects/:projectId/empresa', empresaApp);
app.route('/api/v1/parametros-legais', parametrosLegaisApp);
app.route('/api/v1/projects/:projectId/titular-pedidos', titularPedidosApp);
app.route('/api/v1/projects/:projectId/titular-portal', titularPortalApp);
app.route('/api/v1/projects/:projectId/titular-canal', titularCanalApp);
app.route('/api/v1/projects/:projectId/incidentes', incidentesApp);
app.route('/api/v1/projects/:projectId/consentimentos', consentimentosApp);

app.route('/api/v1', aiApp);
app.route('/api/v1', governanceApp);
app.route('/api/v1', agentesApp);
app.route('/api/v1', auditorApp);
app.route('/api/v1', platformApp);

/*
 * Contrato da API (item 3.1 do enterprise-grade-plan.md).
 *
 * Montado AQUI, depois do `authMiddleware`, e não junto do `/health`: exige
 * sessão. Um OpenAPI público é o normal em API aberta; esta não é. O documento
 * enumera caminho, método e a forma exata de cada corpo aceito — é mapa de
 * superfície de ataque, e entregá-lo a quem não autenticou não compra nada.
 * Quem consome (o mcp-server-niso) já autentica.
 *
 * `origem` sai da própria requisição para o `servers` não mentir em staging.
 */
app.get('/api/v1/openapi.json', (c) => c.json(documentoOpenApi(new URL(c.req.url).origin)));


app.route('', risks);
app.route('', policies);
app.route('', integrations);

// 7. Static Files Fallback (catch-all — deve ser a última rota).
// Não há `dist/index.html`: a tela de entrada É a landing (login na primeira
// dobra, seções institucionais abaixo — spec 2026-09-29-landing-login-design).
// `/` e rota desconhecida não casam com asset e caem no fallback abaixo, que
// entrega `dist/login.html` pelo caminho `/login` (html_handling do Assets).
// Os módulos do n.360 (`/iso*`, `/privacy*`) também caem aqui, sem rota própria:
// nenhum asset tem esse nome, e o SPA lê o módulo do caminho.
app.get('/*', async (c) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith('/api/')) {
    return c.json({ error: `API route not found: ${path}` }, 404);
  }
  if (path.includes('.') && !path.endsWith('.html')) {
    if (c.env.ASSETS) {
      return await c.env.ASSETS.fetch(c.req.raw);
    }
    return c.text('Not found', 404);
  }
  if (c.env.ASSETS) {
    const res = await c.env.ASSETS.fetch(c.req.raw);
    if (res.status === 404) {
      const fallbackRequest = new Request(new URL('/login', c.req.url).toString());
      return await c.env.ASSETS.fetch(fallbackRequest);
    }
    return res;
  }
  return c.text('Not found', 404);
});

// 8. Handler de erro global: garante corpo JSON consistente em erros não capturados
// e evita vazar detalhes internos ao cliente (o detalhe só é incluído se ENVIRONMENT for EXPLICITAMENTE 'development' ou 'test').
app.onError((err, c) => {
  // Negação de acesso NUNCA é 500. `requireResourceAccess` e
  // `requireProjectAccess` sinalizam por exceção com o prefixo `Forbidden:`, e
  // cada handler traduz isso para 403 no próprio catch — quando tem um. Onde a
  // chamada ficou fora do try (ou não há try algum), a recusa escapava para cá
  // e o cliente recebia 500: contrato errado e, pior, recusa de rotina contando
  // como erro de servidor na taxa de 5xx que a operação monitora. Traduzir aqui
  // fecha a classe inteira, inclusive para o handler que ainda não existe. O
  // prefixo `Forbidden:` (COM os dois-pontos) é string nossa, produzida só
  // pelas duas guardas em helpers.ts — nunca vem do usuário. Casar `Forbidden`
  // sem o separador devolveria ao cliente a mensagem de qualquer Error que
  // começasse com essa palavra.
  if (err instanceof Error && err.message.startsWith('Forbidden:')) {
    return c.json({ error: err.message }, 403);
  }
  // Tudo aqui é defensivo de propósito: um handler de erro que estoura
  // substitui um 500 informativo por um erro sem corpo. O contexto pode estar
  // incompleto justamente porque a falha aconteceu cedo.
  try {
    log('error', {
      msg: 'erro_nao_tratado',
      request_id: (c as any).get?.('requestId'),
      metodo: c.req?.method,
      rota: c.req?.url ? new URL(c.req.url).pathname : undefined,
      ator: (c as any).get?.('user')?.email,
      erro: resumoErro(err),
    });
  } catch {
    console.error('[nISO] erro nao tratado (log estruturado indisponivel):', resumoErro(err));
  }
  const isDevOrTest = c.env?.ENVIRONMENT === 'development' || c.env?.ENVIRONMENT === 'test';
  const detail = isDevOrTest ? (err as Error).message : undefined;
  return c.json({ error: 'Erro interno do servidor', ...(detail ? { detail } : {}) }, 500);
});

/**
 * O worker precisa expor `fetch` E `scheduled`. O default continua sendo o app
 * do Hono — só ganha o `scheduled` por cima.
 *
 * Escrito assim, e não como um objeto novo `{ fetch, scheduled }`, porque o app
 * é importado como default por ~20 arquivos de teste e parte deles usa o helper
 * `.request()` do Hono, que um objeto novo não teria. Trocar o formato do export
 * custaria editar testes que esta mudança não tem motivo para tocar.
 *
 * `scheduled` atende os três crons do bloco `triggers` do `wrangler.jsonc`:
 * 04:10 UTC, a manutenção (`src/manutencao.ts`); 11:00 UTC, os avisos de prazo
 * (`src/services/avisos-prazo.ts`); a cada 15 minutos, a sonda interna
 * (`src/services/sonda.ts`). O `waitUntil` mantém a invocação viva até a
 * rotina terminar — sem ele o runtime pode encerrá-la no meio do DELETE.
 */

const fetchHono = app.fetch.bind(app);

/*
 * OAuth 2.1 do MCP remoto (spec 2026-09-29-receita-agentes-mcp-remoto). O
 * provider serve /oauth/token, /oauth/register e os metadados em
 * /.well-known/oauth-*; /oauth/authorize é nosso (routes/oauth-autorizacao.ts).
 * `resourceMetadata` é obrigatório na versão 1.x da biblioteca: o endereço
 * canônico do recurso é o domínio oficial. Fica no padrão de produção porque o
 * provider nasce antes de existir `env` (staging anuncia o recurso de produção).
 */
const criarProvider = (resource: string) => new OAuthProvider({
  apiRoute: '/mcp',
  apiHandler: { fetch: (req: Request, env: any, ctx: any) => handlerMcp(req, env, ctx, fetchHono) },
  defaultHandler: { fetch: fetchHono as any },
  authorizeEndpoint: '/oauth/authorize',
  tokenEndpoint: '/oauth/token',
  clientRegistrationEndpoint: '/oauth/register',
  scopesSupported: ['niso:consultor'],
  accessTokenTTL: 3600,
  refreshTokenTTL: 30 * 86400,
  resourceMetadata: { resource, resource_name: 'n.360' },
});

/*
 * Dois providers, UM por recurso, sobre o mesmo OAUTH_KV (clientes, grants e tokens são compartilhados). A biblioteca amarra
 * cada token a um recurso só (RFC 8707) e o provider de modo único aceita um recurso só; por isso o despacho é pelo host
 * da requisição: n360 anuncia e valida o recurso novo; qualquer outro host (niso, e os testes) fica no recurso legado,
 * exatamente como era, para os conectores já emitidos não quebrarem. Ver docs/agente/mcp-cobertura-e-migracao.md.
 */
export const provider = criarProvider(RECURSO_MCP);
export const providerLegado = criarProvider(RECURSO_MCP_LEGADO);
const HOST_RECURSO = new URL(RECURSO_MCP).hostname;
/** Escolhe o provider pelo host. `env` é copiado: o provider grava `OAUTH_PROVIDER` nele e o helper é do recurso do provider que o criou. */
export const providerDoHost = (host: string) => (host === HOST_RECURSO ? provider : providerLegado);

/**
 * Decodifica cada trecho `%XX` que for decodificável e deixa o resto como está
 * — nunca lança. Cobre tudo o que o Hono decodifica para rotear (ele usa
 * `decodeURI` trecho a trecho), e um pouco mais (`%2F`), o que só manda ao
 * provider caminhos que ele devolve ao Hono sem efeito.
 */
const decodificarCaminho = (p: string) =>
  p.replace(/(?:%[0-9A-Fa-f]{2})+/g, (m) => {
    try {
      return decodeURIComponent(m);
    } catch {
      return m;
    }
  });

/**
 * Só estes caminhos passam pelo OAuthProvider; o resto segue direto para o
 * Hono. Decide pelo caminho DECODIFICADO: o Hono roteia `/%6Fauth/...` como
 * `/oauth/...`, e esse caminho não pode chegar à tela de autorização por fora
 * do provider.
 */
export const ROTAS_OAUTH = (cru: string) => {
  const p = decodificarCaminho(cru);
  return p === '/mcp' || p.startsWith('/mcp/') || p.startsWith('/oauth/') || p.startsWith('/.well-known/oauth-');
};

export default Object.assign(app, {
  fetch: (req: Request, env: Bindings, ctx: ExecutionContext) => {
    const url = new URL(req.url);
    // 308 preserva método e corpo: POST de webhook, SCIM e token OAuth chegam inteiros.
    const base = appUrl(env);
    const legado = HOSTS_LEGADOS.includes(url.hostname);
    // O host do próprio APP_URL nunca redireciona: com APP_URL no niso (antes da troca ou na volta atrás),
    // `niso/` → `niso/iso` → `niso/iso/iso` viraria laço.
    const prefixo = url.hostname === new URL(base).hostname ? undefined : HOST_DO_MODULO.get(url.hostname) ?? (legado ? '/iso' : undefined);
    if (prefixo) {
      const p = url.pathname;
      // Decodificado, como em ROTAS_OAUTH: o Hono roteia `/%6Fauth/...` como `/oauth/...`, e a exceção vale igual.
      if (!fica(decodificarCaminho(p))) {
        const raiz = p === '/' || p === '/login' || p === '/login.html';
        // `niso/iso/x` vai a `/iso/x`, não a `/iso/iso/x`: o prefixo do módulo já no caminho não se repete.
        const resto = raiz ? '' : p === prefixo || p.startsWith(`${prefixo}/`) ? p.slice(prefixo.length) : p;
        return Response.redirect(`${base}${prefixo}${resto}${url.search}`, 308);
      }
      // Legado: OAuth/MCP vão ao niso, onde o recurso do MCP (e seus metadados) responde; o resto, ao APP_URL.
      if (legado) return Response.redirect(`${ROTAS_OAUTH(p) ? URL_NISO : base}${p}${url.search}`, 308);
      // Domínio de módulo, caminho de exceção: responde no lugar.
    }
    // MCP do agente de coleta do n.ot (L5): só a chave `ot_coleta`, fora do OAuth e do Hono. Está em `fica` (como o /mcp): o domínio de
    // módulo responde no lugar e o host legado redireciona (308) ao APP_URL, acima.
    if (decodificarCaminho(url.pathname) === '/ot-coleta/mcp') return handlerOtColeta(req, env, ctx);
    // Envio da sonda de rede do n.ot: só a credencial `ots_`, fora do /api e do OAuth (em `fica`, como o de cima).
    if (decodificarCaminho(url.pathname) === '/ot-sensor/resumo') return handlerOtSensor(req, env, ctx);
    return ROTAS_OAUTH(url.pathname) ? providerDoHost(url.hostname).fetch(req, { ...env } as any, ctx) : fetchHono(req, env, ctx);
  },
  scheduled: (evento: ScheduledController, env: Bindings, ctx: ExecutionContext) => {
    // ponytail: cron que não é o dos avisos nem o da sonda cai na manutenção, o comportamento de antes destas rotinas.
    ctx.waitUntil(
      evento.cron === CRON_AVISOS ? Promise.allSettled([avisosDePrazo(env, hojeEmSaoPaulo()), avisarSensores(env, new Date()), avisosDeHomologacao(env), reabrirVencidos(env, ctx, new Date()), encerrarObrasVencidas(env, ctx, hojeEmSaoPaulo())])
          .then((rs) => rs.forEach((r, i) => r.status === 'rejected' && console.error(`cron avisos: falha em ${['avisosDePrazo', 'avisarSensores', 'avisosDeHomologacao', 'reabrirVencidos', 'encerrarObrasVencidas'][i]}`, r.reason)))
        : evento.cron === CRON_SONDA ? sondaInterna(env)
        : evento.cron === CRON_SLO ? verificarSlo(env)
        : manutencaoDiaria(env)
    );
  },
});
