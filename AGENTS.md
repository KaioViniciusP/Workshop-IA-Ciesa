# AGENTS.md

Guia para agentes de IA que trabalham neste repositório. Leia antes de alterar código.

## Visão geral

**Ingressa** é uma plataforma de eventos e inscrições inspirada no Sympla, para eventos
presenciais, oficinas acadêmicas e comunitárias. Interface em português do Brasil,
usada por organizadores e participantes.

O projeto é intencionalmente minimalista: **Node.js puro, sem dependências externas,
SQLite nativo e SPA em JavaScript/CSS puros**.

## Comandos

```bash
npm start      # inicia o servidor em http://127.0.0.1:3000
npm run dev    # mesma coisa com node --watch
```

- Requisito: **Node.js >= 22.5** (usa `node:sqlite`).
- **Não há `npm install`**, bundler, TypeScript ou suíte de testes.
- Variáveis de ambiente opcionais: `PORT` (padrão 3000), `HOST` (padrão 127.0.0.1),
  `DB_PATH` (padrão `./data.sqlite`).
- Para resetar os dados: pare o servidor e apague `data.sqlite`, `data.sqlite-wal`
  e `data.sqlite-shm`. O schema e o seed rodam automaticamente na inicialização.

## Arquitetura

```
server.js                 servidor HTTP nativo + arquivos estáticos + SPA fallback
db.js                     shim de compatibilidade para imports antigos
src/
  data/                   persistência SQLite
    database.js           conexão, PRAGMAs, schema (CREATE TABLE IF NOT EXISTS), seed
    users-repository.js
    sessions-repository.js
    events-repository.js
    registrations-repository.js
  services/               regras de negócio
    auth-service.js       cadastro, login, sessão
    cep-service.js        consulta BrasilAPI
    event-service.js      CRUD de eventos, lotes e status
    registration-service.js  inscrições, cancelamento, check-in, CSV
    crypto.js             scrypt, códigos de inscrição
    http-error.js
  http/
    api.js                roteamento manual da API
    request.js            cookies, JSON body (limite 1 MB), parse de id
    response.js           sendJson / sendError
public/
  index.html, styles.css, app.js
  js/api-client.js, state.js, ui.js, format.js, cep-field.js, event-form.js
  js/views/               auth, home, event, manage, my-events, tickets
```

Regra de ouro: **manter a separação dados / regras de negócio / interface**.
Não coloque SQL em `services/` nem regra de negócio em `http/`.

## Convenções de código

- ESM (`import`/`export`), `async/await`, funções nomeadas exportadas; sem classes.
- Nomes de arquivos, variáveis e funções em **inglês**; textos de UI e mensagens em **pt-BR**.
- Não adicionar dependências externas sem justificativa forte e explícita.
- Manter o estilo do código ao redor; não reformatar arquivos inteiros.
- Tratamento de erro na API: lançar `new HttpError(status, mensagem)` (mensagens pt-BR,
  voltadas ao usuário) e deixar `server.js`/`handleApi` responder. Erros inesperados
  viram 500 com `"Erro interno do servidor."`.
- Não registrar dados pessoais em logs.

## Banco de dados (SQLite)

- Tabelas: `users`, `sessions`, `events`, `ticket_types`, `registrations`.
- `PRAGMA journal_mode = WAL` e `PRAGMA foreign_keys = ON`.
- Preços em **centavos** (`price_cents`, `total_price`) — nunca usar float para dinheiro.
- Datas como strings ISO; defaults `datetime('now')`.
- Repositórios usam prepared statements (`db.prepare(...).get/run/all`) e convertem
  `lastInsertRowid` para `Number`.
- Escritas que precisam ser atômicas usam `withTransaction(fn)` (BEGIN/COMMIT/ROLLBACK).
- **Não há ORM**. Migrações são feitas em `src/data/database.js` com
  `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS`; mudanças de schema em
  banco existente exigem `ALTER TABLE` idempotente ou estratégia explícita.
- `sold` em `ticket_types` é controlado na mesma transação da inscrição.

## Regras de negócio que não podem quebrar

- **Vagas**: criação/cancelamento de inscrição ajusta `sold` atomicamente.
- **Evento esgotado**: quando `sold` atinge `quantity` em todos os lotes, o status vira
  `esgotado`; ao liberar vaga, volta para `published`.
- **Edição de evento**: só o organizador edita; lote com vendas não pode ficar abaixo do
  vendido; lote com inscrições (mesmo canceladas) não pode ser removido; máximo 10 lotes.
- **Mensagens de erro fazem parte do contrato** e não devem ser alteradas sem necessidade:
  - `A data de início deve ser futura.`
  - `A capacidade de cada lote deve ser maior que zero.`
  - `este email ja esta inscrito`
- **Check-in**: apenas organizador do evento; operação reversível.
- **CSV**: manter o formato de `sendCsv` em `src/http/api.js` — BOM UTF-8 (`\uFEFF`),
  separador vírgula, linhas terminadas em `\r\n`, campos entre aspas duplas escapadas,
  e header `Content-Disposition` com o nome `participantes-evento-<id>.csv`.
- **CEP**: falha da BrasilAPI ou CEP inválido exibe aviso amigável **sem apagar**
  os campos já preenchidos.

## Autenticação e segurança

- Sessão via cookie `session` com `HttpOnly; SameSite=Lax; Max-Age=2592000` (30 dias).
- Token de sessão aleatório (`crypto.randomBytes(24)`) persistido em `sessions`.
- Senhas com `scrypt` + salt aleatório e comparação com `timingSafeEqual`.
- Códigos de inscrição únicos no formato `IGR-XXXX-XXXX`.
- Rotas autenticadas usam `requireAuth(req)`; autorização de organizador é verificada
  no service correspondente — não confie apenas no frontend.
- **Não exponha `password_hash`** em respostas; use sempre `publicUser`.
- Validação de entrada no service; limite de body é 1 MB.

## Endpoints

`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`,
`/api/cep`, `/api/events` (GET/POST), `/api/events/:id` (GET/PUT),
`/api/events/:id/status`, `/api/events/:id/registrations`,
`/api/events/:id/registrations.csv`, `/api/registrations` (GET/POST),
`/api/registrations/:id/cancel`, `/api/registrations/:id/checkin`.

Ao adicionar rota, registre-a em `src/http/api.js` e documente no `README.md`.

## Privacidade e LGPD

O sistema trata dados pessoais (nome, e-mail, hash de senha, token de sessão, histórico
de inscrições) e opera no Brasil. Mudanças que alterem coleta, uso, retenção, exposição
ou compartilhamento de dados pessoais devem vir com análise de impacto e, quando
aplicável, atualização da política de privacidade.

## Skills de agente

Skills do projeto ficam em `.agents/skills/` e são rastreadas em `skills-lock.json`
(instaladas com `npx skills add <repo> --skill <nome>`).

- **using-superpowers** (obrigatória): antes de responder ou agir, verificar se alguma
  skill se aplica e carregá-la; anunciar "Using [skill] to [purpose]" e seguir a skill.
- **openspec-***: fluxo de planejamento e mudanças (ver seção acima).
- **git-commit**: usar ao criar commits (Conventional Commits).
- **caveman**: voz opcional e concisa para o chat. Ativa com `/caveman` ou "modo caveman"
  e desativa com "modo normal"; não é o padrão do projeto. Nunca aplicar essa voz a
  código, comentários, commits, docs ou mensagens persistidas.

Precedência: instruções do usuário e deste `AGENTS.md` > skills > comportamento padrão.

## Fluxo de trabalho e validação

Este projeto usa **OpenSpec** (`openspec/`) para planejar mudanças e o arquivo
`openspec/config.yaml` como fonte de contexto. Para mudanças não triviais:

1. Proponha a mudança no OpenSpec antes de implementar.
2. Implemente em tarefas pequenas.
3. Valide manualmente com `npm start`.

Checklist mínimo de regressão após qualquer mudança:

- [ ] Login, cadastro, logout e `/api/auth/me`
- [ ] Home: busca e filtros
- [ ] Criar e editar evento (incluindo validações de data, capacidade e lotes)
- [ ] Inscrever-se, cancelar inscrição (participante e organizador)
- [ ] Check-in e desfazer check-in
- [ ] Cancelar/reativar evento e status `esgotado`
- [ ] Exportação CSV
- [ ] Busca de CEP (sucesso, CEP inválido e falha da BrasilAPI)

## Commits

- **Toda alteração importante deve ser commitada** ao final da tarefa, sem esperar o
  usuário pedir. Alteração importante inclui código, schema, rotas, regras de negócio,
  configuração, documentação e skills.
- Agrupar em commits pequenos e lógicos, um assunto por commit, no formato
  **Conventional Commits** (skill `git-commit`).
- Antes de commitar: revisar `git status`, garantir que não há segredos, banco local
  (`data.sqlite*`), logs ou arquivos temporários no stage.
- Não commitar mudanças triviais ou puramente temporárias, e respeitar quando o
  usuário pedir explicitamente para não commitar.
- Não fazer `push` sem pedido explícito do usuário.
- Mudanças não triviais devem passar pelo OpenSpec e pela validação manual antes do commit.

## O que evitar

- Não trocar a stack, adicionar framework, ORM ou processo de build sem decisão registrada.
- Não usar `npm install` para resolver algo que `node:*` já resolve.
- Não quebrar o contrato dos endpoints nem as mensagens de erro listadas acima.
- Não commitar `data.sqlite`/`-wal`/`-shm`.
- Não editar `db.js` para duplicar lógica; ele só reexporta.
