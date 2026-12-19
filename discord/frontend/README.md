# Discord Login UI — React + Tailwind CSS v4

Interface de autenticação inspirada na tela de login do Discord, construída com foco em **arquitetura de componentes reutilizáveis**, **tipagem estrita com TypeScript** e **configuração CSS-first do Tailwind CSS v4**.

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)

> **Nota:** Adicione aqui um print ou GIF da tela rodando (`![Preview](./docs/preview.png)`).

---

## Decisões de UI/UX e Engenharia

* **Dark Mode em camadas:** Uso de tons de grafite (`#313338` para superfície e `#1E1F22` para inputs) em vez de preto puro, criando hierarquia visual e profundidade.
* **Tailwind CSS v4 (`@theme`):** Paleta customizada declarada diretamente no CSS (`src/index.css`) sem necessidade de `tailwind.config.js`.
* **Componentes desacoplados:** `DiscordLoginCard` e `FormInput` são componentes de apresentação puros; o `App.tsx` atua como orquestrador de estado e autenticação.
* **Acessibilidade e Validação:** Uso de `aria-invalid`, `htmlFor`/`id` vinculados e validação inline sem balões nativos do navegador (`noValidate`).
* **Responsividade intencional:** O bloco de login via QR Code é ocultado automaticamente em telas mobile (`hidden md:flex`).
* **Login por QR Code desacoplado do transporte:** A UI conversa só com `src/services/qrLogin.ts`, que usa a API e o Socket.IO do backend.
* **Um endereço só:** em desenvolvimento o Vite repassa `/api` e `/socket.io` para o backend (`vite.config.ts`), então o navegador fala só com `localhost:5173`. Isso também deixa expor tudo por um único túnel.

---

## Estrutura do Projeto

```text
├── public/                     # Arquivos estáticos
├── src/
│   ├── components/
│   │   ├── DiscordLoginCard.tsx  # Card de login (Formulário + QR Code)
│   │   ├── RegisterCard.tsx      # Card de cadastro
│   │   ├── FormInput.tsx         # Input reutilizável com estados de erro
│   │   ├── QrLoginPanel.tsx      # QR Code da sessão e seus estados
│   │   ├── QrLoginApproval.tsx   # Tela de confirmação (papel do app móvel)
│   │   └── chat/                 # Chat real: canais, mensagens, campo de envio
│   ├── features/
│   │   ├── auth/LoginPage.tsx    # Tela de login e cadastro
│   │   └── chat/                 # Amigos, DMs e servidores de exemplo (ainda mock)
│   ├── hooks/
│   │   ├── useAuth.ts            # Sessão do usuário logado (contexto)
│   │   ├── useChat.ts            # Canais, histórico e mensagens em tempo real
│   │   └── useQrLogin.ts         # Ciclo de vida da sessão de login por QR
│   ├── layouts/RootLayout.tsx    # Barra de servidores à esquerda
│   ├── routes/paths.ts           # Rotas da aplicação
│   ├── services/
│   │   ├── api.ts                # fetch para /api com token e erros
│   │   ├── auth.ts               # Login, cadastro, sessão salva
│   │   ├── chat.ts               # Canais e mensagens
│   │   ├── qrLogin.ts            # Sessões de login por QR
│   │   └── socket.ts             # Conexão Socket.IO e tipos dos eventos
│   ├── App.tsx                   # Sessão do usuário e rotas
│   ├── index.css                 # Importação do Tailwind v4 e tokens @theme
│   └── main.tsx                  # Ponto de entrada da aplicação
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Login por QR Code

1. A tela de login cria uma sessão (válida por **2 minutos**) e exibe a URL dela (`/login?qr=<id>`) como QR Code.
2. Um dispositivo já autenticado abre essa URL: a tela de login passa para **"Confira seu celular!"**.
3. O dispositivo confirma (**Sim, fazer login**) e a tela de login entra na conta, ou recusa (**Cancelar**).

Códigos expirados, já usados ou inexistentes são rejeitados. Depois de expirar ou ser recusado, o botão **Gerar novo código** cria outra sessão.

O "celular" precisa estar logado: quem abre o link do QR sem estar logado vê a tela de login primeiro. Em `npm run dev`, o link **[dev] Simular leitura em nova aba** abaixo do QR abre a tela de confirmação (use outra janela, anônima, logada com outra conta, para ver as duas telas ao mesmo tempo).

A URL do QR usa o endereço em que o site foi aberto, então funciona também pelo túnel.

---

## Chat

Depois de entrar (login, cadastro ou QR), o usuário cai no chat do servidor **typecord** (ícone **TC**): canais de texto na lateral, mensagens com histórico e envio em tempo real.

| Rota | Tela |
| --- | --- |
| `/login` | Login e cadastro |
| `/channels/typecord/<canal>` | Chat real (ex.: `/channels/typecord/geral`); canal que não existe cai no `#geral` |
| `/channels/@me` | Amigos e DMs (ainda mock) |
| `/channels/<servidor>/<canal>` | Servidores de exemplo **RB** e **TS** (ainda mock) |

* **Enter** envia, **Shift+Enter** quebra a linha.
* O botão **+** ao lado de "Canais de texto" cria um canal, que aparece na hora para todo mundo.
* Canais com mensagens novas ficam em negrito com uma marquinha.
* Se a conexão cair, aparece um aviso e o chat busca o que perdeu quando ela volta.
* No celular, a lista de canais abre no botão ☰.

O login fica salvo no navegador (`localStorage`). Como os tokens do backend ainda ficam em memória, reiniciar o backend desloga todo mundo.

---

## Testando com alguém de outra rede (túnel)

O backend e o site rodam no seu PC. Para alguém de outra rede acessar, crie um túnel público para o Vite com o [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/), que é grátis e não exige conta:

```bash
winget install --id Cloudflare.cloudflared   # uma vez só (ou baixe o .exe no GitHub da Cloudflare)
cloudflared tunnel --url http://localhost:5173
```

Ele mostra um endereço `https://<nomes-aleatórios>.trycloudflare.com`: é só mandar para a outra pessoa. O endereço muda a cada vez que o túnel é aberto e só funciona enquanto o seu PC estiver com o backend, o Vite e o túnel rodando. O `vite.config.ts` já libera os endereços `*.trycloudflare.com`.

---

## Pré-requisitos

* **Node.js** versão `20.x` ou superior
* **npm** `10.x` ou superior (ou `pnpm` / `yarn`)

---

## Como Executar e Compilar

### 1. Clonar o repositório
```bash
git clone [https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git](https://github.com/SEU-USUARIO/SEU-REPOSITORIO.git)
cd SEU-REPOSITORIO
```

### 2. Instalar dependências
```bash
npm install
```

### 3. Rodar em ambiente de desenvolvimento
O backend precisa estar rodando (veja `discord/backend/README.md`; por padrão em `http://localhost:3333`, ou defina `BACKEND_URL`).
```bash
npm run dev
```
Acesse em `http://localhost:5173`.

### 4. Compilar para produção (Build)
Verifica a tipagem TypeScript e gera o bundle otimizado na pasta `dist/`:
```bash
npm run build
```

### 5. Testar a build de produção localmente
```bash
npm run preview
```

---

## DevOps, Fluxo Git e Deploy

### Fluxo de Branches e Commits
O projeto segue **Feature Branch Workflow** com **Conventional Commits**:
* Branch `main` protegida (apenas código estável via Pull Request).
* Novas features em branches `feat/<nome-da-feature>` e correções em `fix/<nome-da-correcao>`.
* Mensagens padronizadas: `feat(auth): ...`, `fix(ui): ...`, `docs(readme): ...`.

### Integração Contínua (CI)
Antes de qualquer merge na `main`, o código deve passar pelas verificações locais ou via GitHub Actions:
```bash
npx tsc --noEmit   # Validação estrita de tipos TypeScript
npm run build      # Garantia de compilação sem erros
```

### Deploy
A aplicação gera arquivos estáticos na pasta `dist/`, pronta para deploy contínuo (CD) em plataformas como **Vercel**, **Netlify** ou **Cloudflare Pages**:
* **Build Command:** `npm run build`
* **Output Directory:** `dist`

---

## Licença

Este projeto está sob a licença MIT.