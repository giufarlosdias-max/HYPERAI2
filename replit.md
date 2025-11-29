# AmbnTech HYPERAI - Plataforma SaaS Multi-Tenant

## Visao Geral
AmbnTech HYPERAI e uma plataforma SaaS multi-tenant de gestao empresarial para Super Administradores. 
Slogan: "SUA EMPRESA NA PALMA DA MAO"

**Sistema PRO com Funcionalidades:**
1. **Escritorios** - CRUD completo para gerenciar escritorios virtuais
2. **Minhas Faturas** - Faturas pessoais do Super Admin com PDF e WhatsApp
3. **Grafico de Desenvolvimento** - Visualizacao de vendas mensais
4. **Gerenciamento de Planos** - Planos com precos e periodicidades dinamicas
5. **Sistema de Assinaturas** - Gestao completa de assinaturas de escritorios
6. **PWA/App Android** - Instalacao nativa no celular
7. **Bot WhatsApp** - Comandos automatizados (/faturas, /status, /pdf, /ajuda)
8. **Gateway de Pagamento** - Stripe com PIX, Boleto e Cartao

Construido com React, TypeScript, Express e PostgreSQL.

## Estado Atual
- Plataforma SaaS multi-tenant
- Sistema de planos com periodicidades flexiveis (mensal, trimestral, semestral, anual)
- Gestao de assinaturas com bloqueio/desbloqueio automatico
- Escritorios e Assinaturas unificados - escritorio so existe com assinatura ativa
- Autenticacao local com email/senha (bcrypt)
- Banco de dados PostgreSQL com Drizzle ORM (queries parametrizadas anti-SQL injection)
- Geracao de PDF de faturas com PDFKit
- Notificacoes WhatsApp via Z-API
- Bot WhatsApp com comandos automatizados
- PWA instalavel no Android/iOS (manifest.json, service worker, push notifications)
- Gateway Stripe para pagamentos
- Interface em Portugues Brasileiro
- Graficos de vendas com Recharts
- Header com logo HYPERAI centralizada

## Seguranca Implementada
- **Rate Limiting**: 5 tentativas por 15 minutos em todas as rotas de login
- **Bloqueio de IP**: IPs suspeitos sao bloqueados por 30 minutos apos 10 tentativas
- **Helmet.js**: Headers HTTP de seguranca (HSTS, X-Frame-Options, X-Content-Type-Options)
- **Protecao XSS**: Validacao de inputs contra scripts maliciosos
- **Path Traversal**: Deteccao de tentativas de escapar diretorios
- **Bot Detection**: Bloqueio de scanners maliciosos (sqlmap, nikto, nmap, etc.)
- **Route Probing**: Deteccao de tentativas de acesso a rotas sensiveis (wp-admin, phpmyadmin, .env)
- **CSP**: Content Security Policy estrita em producao
- **Logs de Auditoria**: Registro de todas as atividades suspeitas

## Acesso

### Super Admin (Único Tipo de Usuário)
- Acesso total a todas as funcionalidades
- Menu: Painel, Escritórios, Minhas Faturas, Gráfico
- Dashboard com métricas e gráfico de vendas integrado

## Arquitetura

### Frontend (client/)
- **React + TypeScript** com Vite
- **Tailwind CSS** + **Shadcn UI** para estilização
- **Wouter** para roteamento
- **TanStack Query** para data fetching
- **Recharts** para gráficos

**Páginas Principais:**
- `/` - Dashboard com métricas e gráfico
- `/offices` - Gerenciamento de escritórios
- `/minhas-faturas` - Faturas pessoais do admin
- `/grafico` - Gráfico de desenvolvimento detalhado
- `/login` - Autenticação local
- `/office-login` - Login exclusivo para escritórios
- `/office-panel` - Painel do escritório (clientes, faturas)

### Backend (server/)
- **Express.js** com TypeScript
- **PostgreSQL** com Drizzle ORM
- **PDFKit** para geração de PDF
- **bcryptjs** para hash de senhas

### Database Schema (shared/schema.ts)

**Tabelas Principais:**
- `users` - Usuários do sistema (super admin)
- `offices` - Escritórios gerenciados
  - `ownerName` - Nome do proprietário
  - `ownerDocument` - CPF/CNPJ
  - `ownerWhatsapp` - WhatsApp do proprietário
  - `email` - Email do escritório
  - `password` - Senha (hash bcrypt)
  - `name` - Nome do escritório
- `admin_invoices` - Faturas pessoais do Super Admin
- `admin_invoice_items` - Itens das faturas do admin

**Tabelas Legadas (Preservadas):**
- `buyers` - Compradores de escritórios
- `clients` - Clientes legados
- `invoices` - Faturas de escritórios
- `sessions` - Sessões de autenticação

## Funcionalidades

### 1. Gerenciamento de Escritórios
- CRUD completo com campos simplificados:
  - Nome do Proprietário
  - CPF/CNPJ
  - WhatsApp
  - Email
  - Senha (hash bcrypt)
  - Nome do Escritório
- Tabela com status ativo/inativo
- Busca por nome, email ou proprietário

### 2. Minhas Faturas (Admin Invoices)
- CRUD completo para faturas pessoais
- Campos: cliente, descrição, valor, data de vencimento, status
- Itens de fatura com quantidade e preço
- Botão "Salvar + Enviar WhatsApp"
- Download de PDF
- Status: pendente, enviada, paga, cancelada

### 3. Gráfico de Desenvolvimento
- Gráfico de área com vendas mensais (12 meses)
- Cards de resumo: Total, Média, Mês Atual
- Gráfico de barras comparativo
- Formatação em Real (R$)

## API Endpoints

### Autenticação
- `POST /api/auth/login` - Login local (email/senha)
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Usuário atual

### Escritórios
- `GET /api/offices` - Lista escritórios
- `POST /api/offices` - Cria escritório (hash senha automático)
- `PATCH /api/offices/:id` - Atualiza escritório
- `DELETE /api/offices/:id` - Remove escritório
- `POST /api/offices/:id/enter` - Super Admin entra no escritório (personificação)
- `POST /api/offices/exit` - Sai da personificação e volta ao painel admin

### Painel do Escritório
- `POST /api/office/login` - Login do escritório (email/senha)
- `GET /api/office/me` - Dados do escritório atual
- `GET /api/buyers` - Lista clientes do escritório
- `POST /api/buyers` - Cria cliente
- `PATCH /api/buyers/:id` - Atualiza cliente
- `DELETE /api/buyers/:id` - Remove cliente
- `GET /api/invoices` - Lista faturas do escritório
- `POST /api/invoices` - Cria fatura
- `GET /api/dashboard/office-stats` - Estatísticas do escritório

### Faturas do Admin
- `GET /api/admin-invoices` - Lista faturas
- `GET /api/admin-invoices/:id` - Detalhes da fatura
- `POST /api/admin-invoices` - Cria fatura
- `PATCH /api/admin-invoices/:id` - Atualiza fatura
- `DELETE /api/admin-invoices/:id` - Remove fatura
- `GET /api/admin-invoices/:id/pdf` - Download PDF
- `POST /api/admin-invoices/:id/send-whatsapp` - Enviar via WhatsApp
- `GET /api/admin-invoices-next-number` - Próximo número
- `GET /api/admin-invoices-monthly-sales` - Vendas mensais (12 meses)

### Dashboard
- `GET /api/dashboard/admin-stats` - Métricas do sistema

## Desenvolvimento

### Comandos
- `npm run dev` - Inicia servidor de desenvolvimento
- `npm run db:push` - Aplica mudanças no banco
- `npm run build` - Build para produção

### Variáveis de Ambiente
- `DATABASE_URL` - String de conexão PostgreSQL
- `SESSION_SECRET` - Chave para criptografia de sessão
- `ZAPI_INSTANCE_ID` - ID da instância Z-API
- `ZAPI_TOKEN` - Token Z-API
- `ZAPI_CLIENT_TOKEN` - Token de segurança Z-API

## Super Admin Inicial
- **Nome**: Giufarlos Dias
- **Email**: giufarlosdias@hotmail.com
- **Telefone**: 38988289588
- **Senha**: Hyperai@123

## Preferências de Design
- Fonte Inter para UI
- JetBrains Mono para números
- Cor primária: Laranja (#FF6600)
- Cor secundária: Preto/Grafite
- Suporte a modo escuro
- Interface em Português Brasileiro

## Mudanças Recentes
- **Sistema de Escritórios Virtuais** - Login independente para cada escritório
- **Botão ABRIR** na lista de escritórios - Super Admin entra em qualquer escritório sem senha
- **Painel do Escritório** - Gerenciamento de clientes e faturas por escritório
- **Personificação de Escritórios** - Super Admin visualiza escritório como se fosse proprietário
- **Sistema simplificado para Super Admin apenas**
- **3 telas principais**: Escritórios, Minhas Faturas, Gráfico
- **Campos de proprietário adicionados ao offices**: ownerName, ownerDocument, ownerWhatsapp
- **Tabela admin_invoices criada** para faturas pessoais do admin
- **Dashboard integrado** com gráfico de vendas
- **Formulário de escritório simplificado** com 6 campos
- **Hash de senha automático** ao criar/atualizar escritórios
- **Rotas legacy preservadas** para compatibilidade

## Arquivos Importantes
- `shared/schema.ts` - Schema do banco de dados
- `server/storage.ts` - Camada de acesso a dados
- `server/routes.ts` - Endpoints da API
- `client/src/App.tsx` - Roteamento principal
- `client/src/components/app-sidebar.tsx` - Menu lateral
- `client/src/pages/offices.tsx` - Página de escritórios
- `client/src/pages/admin-invoices.tsx` - Página de faturas
- `client/src/pages/sales-chart.tsx` - Página de gráficos
- `client/src/pages/admin-dashboard.tsx` - Dashboard principal
- `client/src/pages/office-login.tsx` - Login do escritório
- `client/src/pages/office-panel.tsx` - Painel do escritório
