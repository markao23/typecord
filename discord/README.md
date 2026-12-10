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

---

## Estrutura do Projeto

```text
├── public/                     # Arquivos estáticos
├── src/
│   ├── components/
│   │   ├── DiscordLoginCard.tsx  # Card de login (Formulário + QR Code)
│   │   └── FormInput.tsx         # Input reutilizável com estados de erro
│   ├── App.tsx                   # Gerenciamento de estado e fluxo de login
│   ├── index.css                 # Importação do Tailwind v4 e tokens @theme
│   └── main.tsx                  # Ponto de entrada da aplicação
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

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