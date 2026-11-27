# Ingressa — plataforma de eventos e inscrições

Sistema completo inspirado no Sympla para **cadastrar, editar, divulgar e gerenciar eventos**, com inscrições online e preenchimento de endereço por CEP. Feito com Node.js puro (sem dependências externas), SQLite nativo (`node:sqlite`) e uma SPA em JavaScript/CSS.

## Como executar

Requisito: **Node.js 22.5 ou superior** (testado no Node 26). Não é necessário `npm install`.

```bash
npm start
```

Acesse **http://127.0.0.1:3000**.

Para reiniciar com os dados de exemplo originais, pare o servidor e apague o arquivo `data.sqlite` (e seus arquivos `-wal`/`-shm`, se existirem).

## Contas de demonstração

Todas com a senha `senha123`:

| E-mail | Nome | Perfil |
| --- | --- | --- |
| `ana@exemplo.com` | Ana Martins | Organizadora de 2 eventos |
| `bruno@exemplo.com` | Bruno Costa | Organizador + participante |
| `carla@exemplo.com` | Carla Souza | Organizadora + participante |
| `diego@exemplo.com` | Diego Alves | Participante |

Também é possível criar uma conta nova pela tela **Criar conta**.

## Funcionalidades

### Visitante
- Listagem de eventos em destaque com foto, data, local, categoria e preço inicial.
- Busca por nome/descrição/local/cidade e filtro por categoria.
- Página de detalhe com descrição, data, endereço, organizador e lotes de ingressos.
- Cadastro de usuário e login com sessão via cookie.
- Inscrição escolhendo lote e quantidade, com código único gerado automaticamente.
- Tela "Meus ingressos" com código, status e opção de cancelar.

### Organizador
- Criar e **editar eventos** com até 10 lotes de ingressos (nome, preço e quantidade).
- **Preenchimento automático de endereço pelo CEP** via BrasilAPI, com avisos amigáveis em caso de CEP inválido ou falha no serviço.
- Painel "Meus eventos" com resumo de vendas.
- Gerenciamento do evento: **lista de inscrições**, check-in/desfazer check-in, **cancelamento de inscrições**, receita e exportação CSV.
- Cancelar ou reativar o evento e copiar o link de divulgação.

### Regras da edição
- Apenas o organizador pode editar o evento.
- Lotes com vendas podem ter nome e preço alterados; a quantidade **não pode ficar abaixo dos ingressos já vendidos**.
- Lotes com inscrições (inclusive canceladas) não podem ser removidos.
- É possível adicionar novos lotes até o limite de 10.

### Regras de negócio
- **Data inválida:** não é possível cadastrar um evento que começa no passado (por exemplo, `01/01/2022`); o aviso exibido é `A data de início deve ser futura.`
- **Capacidade inválida:** cada lote precisa ter capacidade maior que zero; o aviso exibido é `A capacidade de cada lote deve ser maior que zero.`
- **E-mail duplicado:** ao tentar criar uma conta com um e-mail já cadastrado, o bloqueio usa a mensagem exata `este email ja esta inscrito`.
- **Evento esgotado:** quando todas as vagas são vendidas, o status muda automaticamente para `esgotado`, o evento continua visível na listagem e o botão de inscrição fica desabilitado. Se uma inscrição for cancelada e vagas voltarem, o status retorna para `published`.

## Estrutura

O código está separado em camadas:

```
.
├── db.js                      # compatibilidade com imports antigos
├── server.js                  # servidor HTTP + arquivos estáticos
├── src/
│   ├── data/                  # persistência (SQLite, schema, seed e consultas)
│   │   ├── database.js
│   │   ├── users-repository.js
│   │   ├── sessions-repository.js
│   │   ├── events-repository.js
│   │   └── registrations-repository.js
│   ├── services/              # regras de negócio
│   │   ├── crypto.js
│   │   ├── http-error.js
│   │   ├── auth-service.js
│   │   ├── cep-service.js
│   │   ├── event-service.js
│   │   └── registration-service.js
│   └── http/                  # rotas e serialização das respostas
│       ├── api.js
│       ├── request.js
│       └── response.js
├── public/
│   ├── index.html             # shell da SPA
│   ├── styles.css
│   ├── app.js                 # bootstrap, roteador e ações globais
│   └── js/
│       ├── api-client.js
│       ├── format.js
│       ├── state.js
│       ├── ui.js
│       ├── cep-field.js
│       ├── event-form.js      # formulário compartilhado de criar/editar
│       └── views/             # telas da interface
├── package.json
└── data.sqlite                # banco criado automaticamente na primeira execução
```

## Principais endpoints da API

| Método | Rota | Descrição |
| --- | --- | --- |
| POST | `/api/auth/register` | Criar conta |
| POST | `/api/auth/login` | Entrar |
| POST | `/api/auth/logout` | Sair |
| GET | `/api/auth/me` | Usuário da sessão |
| GET | `/api/cep?cep=01001000` | Consultar endereço na BrasilAPI |
| GET | `/api/events` | Listar eventos (`q`, `category`, `city`, `mine=1`) |
| POST | `/api/events` | Criar evento (autenticado) |
| GET | `/api/events/:id` | Detalhar evento |
| PUT | `/api/events/:id` | Editar evento (organizador) |
| PATCH | `/api/events/:id/status` | Cancelar/reativar (organizador) |
| GET | `/api/events/:id/registrations` | Participantes (organizador) |
| GET | `/api/events/:id/registrations.csv` | Exportar participantes em CSV |
| GET/POST | `/api/registrations` | Minhas inscrições / criar inscrição |
| POST | `/api/registrations/:id/cancel` | Cancelar inscrição (participante ou organizador) |
| POST | `/api/registrations/:id/checkin` | Check-in (organizador) |

## Como testar o que foi adicionado

1. Inicie com `npm start` e abra `http://127.0.0.1:3000`.

2. **Edição de evento**
   - Entre como `ana@exemplo.com` / `senha123`.
   - Em **Meus eventos**, clique em **Editar** (ou em **Editar evento** na página do evento / no gerenciamento).
   - Altere título, descrição, data ou endereço; aumente a quantidade de um lote; adicione um lote novo e salve.
   - Confira a alteração na página pública e no painel **Gerenciar**.
   - Tente reduzir a quantidade de um lote abaixo dos vendidos ou remover um lote com inscrições: o sistema avisa e não salva.

3. **Lista de inscrições e cancelamento pelo organizador**
   - Como Ana, abra **Gerenciar** em "Festival Sonhos de Verão".
   - A lista mostra os participantes; clique em **Cancelar inscrição** em uma linha confirmada e confirme.
   - O status muda para "Cancelada", as vagas voltam para o lote e o CSV é atualizado.
   - O participante vê a inscrição cancelada em **Meus ingressos**.

4. **CEP → endereço**
   - No formulário de criação ou edição, digite `01001000` e clique em **Buscar endereço** (ou apenas saia do campo).
   - Endereço, cidade e estado são preenchidos; complete o número manualmente.
   - Teste `123`: aparece aviso de CEP inválido. Com a BrasilAPI indisponível, aparece aviso de falha sem apagar os campos já preenchidos.

5. **Regras de negócio**
   - No formulário de criação, coloque uma data passada (por exemplo, `01/01/2022`): o salvamento é bloqueado com o aviso `A data de início deve ser futura.`
   - Coloque `0` na quantidade de um lote: o salvamento é bloqueado com `A capacidade de cada lote deve ser maior que zero.`
   - Tente se cadastrar com `ana@exemplo.com`: aparece `este email ja esta inscrito`.
   - Crie um evento com um lote de 1 vaga e faça uma inscrição: a página do evento passa a mostrar `Esgotado`, o status vira `esgotado` na API e o botão de inscrição aparece desabilitado para outros usuários. Cancelar a inscrição libera a vaga e o evento volta a aceitar inscrições.

6. **Regressão**
   - Repita busca/filtros da home, criação de evento, inscrição, cancelamento pelo participante, check-in/desfazer, cancelar/reativar evento, exportação CSV, login/cadastro/logout.

## Observações

- Os preços são armazenados em centavos para evitar arredondamentos.
- As inscrições são gravadas em transação, com controle atômico de vagas disponíveis.
- As senhas são armazenadas com `scrypt` e salt aleatório.
- A sessão continua em cookie `HttpOnly` com `SameSite=Lax`.
- Os dados ficam no arquivo local `data.sqlite`; não é necessário instalar banco de dados.
