---
# Roadmap & Futuro do App

A visão do projeto é evoluir de um chat em tempo real funcional para uma plataforma completa de comunidades, mantendo alta disponibilidade e arquitetura escalável.

---

## Fase 1 — Fundação & Produção (Atual)
- [x] Arquitetura modular em Fastify + TypeScript + Socket.IO
- [x] Autenticação tradicional e login via QR Code em tempo real
- [x] Chat em tempo real persistido em MySQL
- [x] Deploy em container Docker no Render + MySQL gerenciado (Aiven com SSL)
- [x] Observabilidade em produção com Pino + Axiom

---

## Fase 2 — Experiência de Comunidade (Próximos Passos)
- [ ] **Servidores (Guilds) e Categorias:** Criação de servidores, convites por link e organização de canais por categoria.
- [ ] **Sistema de Cargos e Permissões (RBAC):** Controle granular (Admin, Moderador, Membro) por servidor e por canal.
- [ ] **Presença em Tempo Real:** Status online, ausente, ocupado, invisível e indicador de *"digitando..."*.
- [ ] **Mensagens Diretas (DMs):** Conversas privadas 1-para-1 e grupos fechados.
- [ ] **Upload de Mídia:** Envio de imagens, arquivos e avatares integrados a Object Storage (S3 / Cloudflare R2).

---

## Fase 3 — Comunicação Rica & Escala
- [ ] **Canais de Voz e Vídeo (WebRTC):** Salas de áudio, compartilhamento de tela e chamadas em grupo.
- [ ] **Escalabilidade Horizontal de WebSockets:** Adição de **Redis Adapter** no Socket.IO para suportar múltiplas instâncias do backend simultaneamente.
- [ ] **Migrations Automatizadas & CI/CD:** Pipeline no GitHub Actions rodando lint, testes, build Docker e migrations de banco automaticamente antes do deploy.
- [ ] **Busca Full-Text e Paginação Cursor-Based:** Histórico infinito de mensagens com baixa latência.
- [ ] **Notificações Push & Menções (`@usuario`):** Alertas em tempo real e contadores de mensagens não lidas.