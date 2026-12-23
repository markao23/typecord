# Guia de Contribuição, Commits  & Pull Requests  

Swguimos padroẽs  de engenharia voltados a um historico limpo, rastreabilidade 

## 1. Fluxo de branches

Nunca faça commits diretos na banch `main`. Crie sempre uma branch descritiva a partir da main pra commitar

* `feat/<nome-da-feature>` — Nova funcionalidade (ex.: `feat/voice-channels`)
* `fix/<nome-do-bug>` — Correção de bug (ex.: `fix/mysql-ssl-handshake`)
* `chore/<tarefa>` — Infra, Docker, CI/CD, dependências (ex.: `chore/docker-render-setup`)
* `docs/<assunto>` — Alterações exclusivas de documentação (ex.: `docs/devops-guide`)
* `refactor/<escopo>` — Refatoração sem mudança de comportamento (ex.: `refactor/chat-repository`)

## Padrão de Commits (conventional Commits)

todos commits tem que seguir esse padrão 

```text
<tipo>(<escopo>): <descrição breve da implementação>

```

| Tipo | Quando usar | Exemplo |
| :--  | :--         | :--     |
| feat | Nova funcionalidade   | feat(logging): integrate Axiom Pino transport |
| fix  | Correção de bug       | fix(health): remove duplicate /api prefix |
| reafctor | Refatoração de codigo | refactor(auth): extract token resolver helper |
| chore | Build, Docker, Deps, configs | chore(docker): configure prodution Dockerfile |
| docs | Documentação | docs(readme): add docs directory index |
| test | Adição ou ajuste de testes | test(chat): add in-memory repository unit tests |
| perf | malhoria e perfomance | perf(db): enable keep-alive on MySQL pool

# 3. Como abrir um Pull Request (PR)

## o que foi feito ?
Descreva a forma clara e objetiva da mundaça realizada 

## Tipo de Mudança
- [] Nova funcionalidade (`feat`)
- [] Correção de bugs (`fix`)
- [] Infra / DevOps (`chore`)
- [] Documentação (`docs`)

## Como testar? 
1. Passo 1 ...
2. Passo 2 ...
3. Resultado esperado: ...

## Checklist
- [ ] `npm run build` executado sem erros
- [ ] Variáveis de ambiente novas documentadas em `docs/devops.md`
- [ ] Logs sensíveis (senhas/tokens) não são expostos