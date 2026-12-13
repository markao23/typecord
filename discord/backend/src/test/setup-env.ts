/**
 * Carregado antes dos testes (`npm test`). O env.ts exige as variáveis do banco,
 * mas os testes não conectam no MySQL (usam usuários em memória): estes valores
 * só existem para a validação passar. Variáveis já definidas não são alteradas.
 */
process.env.NODE_ENV ??= "test";
process.env.DB_USER ??= "test";
process.env.DB_NAME ??= "test";
