# AmbnTech HYPERAI - Plataforma SaaS de Gestão Empresarial Multi-Tenant

## Visão Geral
AmbnTech HYPERAI é uma plataforma SaaS multi-tenant completa para gestão empresarial com controle de acesso baseado em funções. Slogan: "SUA EMPRESA NA PALMA DA MÃO". Arquitetura suporta: Super Admin gerenciando Escritórios (clientes), cada Escritório gerenciando Compradores e faturas. Construído com React, TypeScript, Express e PostgreSQL.

## Estado Atual
- Implementação multi-tenant completa com três tipos de função: Super Admin, Usuário de Escritório, Usuário Legado
- Controle de acesso baseado em funções com componentes RoleGuard
- **Autenticação Dual**: Suporte a login local (email/senha) e Replit Auth (OIDC)
- Banco de dados PostgreSQL para armazenamento persistente
- Planos de assinatura em níveis com limites de uso
- Geração de PDF de faturas com templates personalizáveis
- Relatórios avançados e análises com visualização de dados
- Infraestrutura de notificação por e-mail (implementação stub)
- **Interface completamente traduzida para Português Brasileiro**

## User Roles

### Super Admin
- **ACESSO TOTAL IRRESTRITO** a todas as rotas e funcionalidades do sistema
- Menu lateral completo: Painel, Escritórios, Clientes, Compradores, Todas as Faturas, Relatórios, Configurações
- Pode gerenciar todos os Escritórios (clientes)
- Dashboard mostra métricas de todo o sistema
- Bypass automático de todas as verificações de função (RoleGuard)

### Office User
- Belongs to a specific Office
- Access to: /buyers, /invoices, /reports, /settings
- Dashboard shows office-specific metrics with monthly sales chart
- Cannot access /offices (super admin only)

### Legacy User (Backward Compatible)
- Original user model without office association
- Access to: /clients, /invoices, /plans
- Cannot access /offices, /buyers, /reports, /settings

## Architecture

### Frontend (client/)
- **React + TypeScript** with Vite
- **Tailwind CSS** + **Shadcn UI** for styling
- **Wouter** for routing
- **TanStack Query** for data fetching
- **Recharts** for data visualization
- Key pages:
  - Landing page (unauthenticated)
  - Admin Dashboard (super admin)
  - Office Dashboard (office users)
  - Legacy Dashboard (legacy users)
  - Offices management (super admin)
  - Client Users management - `/offices/:officeId/users` (super admin)
  - Buyers management (office users)
  - Clients management (legacy users)
  - Invoices management (role-specific views)
  - Reports & Analytics page (super admin + office users)
  - Settings page (super admin + office users)
  - Plans/Pricing (legacy users)

### Backend (server/)
- **Express.js** with TypeScript
- **Replit Auth** (OIDC) with role mapping
- **PostgreSQL** with Drizzle ORM
- **PDFKit** for invoice PDF generation
- API endpoints under `/api/`
- Role-based middleware (isSuperAdmin, isOfficeUser)
- Email service (stub implementation ready for integration)

### Database Schema (shared/schema.ts)
- `users` - User accounts with role, officeId, plan information
- `offices` - Client organizations managed by super admin
- `buyers` - Clients of each office
- `clients` - Legacy client records (backward compatibility)
- `client_users` - Office-scoped client users with local auth (name, email, password, role, isActive, lastLoginAt)
- `invoices` - Invoice records linked to buyers/clients
- `invoice_items` - Line items for invoices
- `office_settings` - Per-office configuration (includes logoUrl, primaryColor, footerText)
- `system_settings` - System-wide configuration (email notifications, webhook settings)
- `webhook_logs` - Webhook event logs with status, payload, and response data
- `reports` - Generated report records
- `plans` - Subscription plan definitions
- `sessions` - Session storage for auth

## Key Features

1. **Multi-Tenant Architecture**: Super Admin → Offices → Buyers → Invoices hierarchy
2. **Role-Based Access Control**: RoleGuard components with AccessDenied fallback
3. **Autenticação Dual**: 
   - Login local com email/senha (bcrypt para hash de senhas)
   - Replit Auth (OIDC) com mapeamento de funções
   - Página de login em `/login` com formulário de credenciais
4. **Dashboard Analytics**: Monthly sales charts, key metrics per role
5. **Office Management**: CRUD for offices (super admin)
6. **Buyer/Client Management**: CRUD for buyers (office) or clients (legacy)
7. **Invoice Management**: Role-specific views with PDF generation & download
8. **PDF Generation**: Customizable invoice PDFs with office branding, logo, colors
9. **Reports & Analytics**: 
   - Revenue trend charts (12-month view)
   - Invoice status breakdown (pie chart)
   - Monthly revenue breakdown (stacked bar chart)
   - Top clients by revenue table
   - Generate/export reports
10. **Invoice Templates**: Customizable via Settings (logo, brand color, footer text, payment terms)
11. **Notificações WhatsApp (Z-API)**: 
    - Integração completa com Z-API para envio de mensagens WhatsApp
    - Notificação de fatura criada para o comprador
    - Lembretes de vencimento automáticos
    - Avisos de faturas em atraso
    - Confirmação de pagamento recebido
    - Alertas de limite do plano para admins
    - Botão de teste de conexão nas configurações
12. **Settings**: Office branding (logo upload), email notifications, GA4 integration
13. **Plan Limits**: Starter (50/mo), Professional (200/mo), Enterprise (unlimited)
14. **Usage Tracking**: Monthly invoice count enforcement
15. **Webhook Integrations**: 
    - POST /webhook/invoice-created - Triggered when new invoice created
    - POST /webhook/invoice-status - Triggered when invoice status changes
    - POST /webhook/invoice-overdue - Triggered when invoice becomes overdue
    - Configurable via Settings (Super Admin)
    - Forwards events to Make.com for external automation
    - All webhook events logged in webhook_logs table
16. **Gerenciamento de Usuários do Cliente**: 
    - Super Admin pode gerenciar usuários de cada escritório via `/offices/:officeId/users`
    - CRUD completo para usuários do cliente (criar, editar, resetar senha, ativar/desativar, excluir)
    - Dois papéis: client_admin (Administrador) e client_user (Usuário)
    - Login exclusivo via `/api/auth/login-client`
    - Rastreamento de último login e status de ativação

## Component Structure

### Role Guards (client/src/components/)
- `role-guard.tsx` - Generic role-based access wrapper
- `access-denied.tsx` - Unauthorized access fallback page

### Pages with Role Branching
- `invoices.tsx` - SuperAdminInvoicesView, OfficeInvoicesView, LegacyInvoicesView
- `reports.tsx` - Analytics dashboard with Recharts visualizations
- Dashboard router selects AdminDashboard, OfficeDashboard, or Dashboard

### Services (server/)
- `pdfService.ts` - Invoice PDF generation with pdfkit
- `whatsappService.ts` - Notificações WhatsApp via Z-API

## API Endpoints

### Autenticação
- `POST /api/auth/login` - Login local (email/senha)
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Usuário atual (suporta auth local e OIDC)
- `GET /api/auth/user` - Usuário atual (OIDC apenas)
- `POST /api/auth/make-superadmin` - Promover usuário a Super Admin

### Invoices
- `GET /api/invoices` - List invoices (role-filtered)
- `POST /api/invoices` - Create invoice
- `PATCH /api/invoices/:id` - Update invoice
- `DELETE /api/invoices/:id` - Delete invoice
- `GET /api/invoices/:id/pdf` - Download invoice PDF
- `POST /api/invoices/:id/send` - Mark invoice as sent

### Analytics
- `GET /api/analytics` - Get analytics data (revenue trends, buyer activity, status breakdown)

### Notificações WhatsApp
- `GET /api/notifications/status` - Status do serviço WhatsApp (Z-API)
- `POST /api/notifications/send-reminder` - Enviar lembrete de pagamento via WhatsApp
- `POST /api/notifications/test-whatsapp` - Testar conexão WhatsApp (Super Admin)

### Usuários do Cliente (Client Users)
- `GET /api/client-users?officeId=X` - Lista usuários de um escritório (Super Admin ou Office User)
- `GET /api/client-users/:id?officeId=X` - Busca usuário específico
- `POST /api/client-users?officeId=X` - Cria novo usuário do cliente
- `PATCH /api/client-users/:id?officeId=X` - Atualiza usuário do cliente
- `POST /api/client-users/:id/reset-password?officeId=X` - Reseta senha do usuário
- `DELETE /api/client-users/:id?officeId=X` - Remove usuário do cliente
- `POST /api/auth/login-client` - Login exclusivo para usuários do cliente (email/senha)
- `GET /api/auth/client-me` - Dados do usuário do cliente autenticado

### Webhooks
- `POST /webhook/invoice-created` - Receive invoice created events (payload: eventType, invoiceId, buyerName, buyerPhone, total, dueDate, status)
- `POST /webhook/invoice-status` - Receive invoice status change events (payload: eventType, invoiceId, buyerName, buyerPhone, oldStatus, newStatus, total, dueDate)
- `POST /webhook/invoice-overdue` - Receive invoice overdue events (payload: eventType, invoiceId, buyerName, buyerPhone, total, dueDate, daysLate)
- `GET /api/webhook-logs` - Get webhook logs (Super Admin only)

## Development

### Commands
- `npm run dev` - Start development server
- `npm run db:push` - Push database schema changes
- `npm run build` - Build for production

### Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `SESSION_SECRET` - Session encryption key
- `REPL_ID` - Replit app identifier (auto-set)
- `ISSUER_URL` - OIDC issuer (defaults to Replit)
- `ZAPI_INSTANCE_ID` - ID da instância Z-API para WhatsApp
- `ZAPI_TOKEN` - Token de autenticação da instância Z-API
- `ZAPI_CLIENT_TOKEN` - Token de segurança da conta Z-API (Client-Token header)

## Preferências do Usuário
- Design profissional e limpo seguindo convenções de software contábil
- Fonte Inter para UI, JetBrains Mono para números
- Esquema de cores com laranja (#FF6600) como cor primária, preto/grafite como secundário
- Suporte a modo escuro
- Interface em Português Brasileiro

## Páginas Traduzidas (PT-BR)
- Landing page com slogan "SUA EMPRESA NA PALMA DA MÃO"
- **Página de Login** (`/login`) - Formulário de autenticação local
- Página 404 (Não Encontrada)
- Página de Acesso Negado
- Sidebar de navegação completa
- Dashboard do Admin (Super Admin)
- Dashboard do Escritório (Usuário de Escritório)
- Dashboard Legado
- Página de Escritórios
- Página de Compradores
- Página de Clientes
- Página de Faturas (3 visualizações)
- Página de Relatórios e Análises
- Página de Configurações
- Página de Planos e Preços

## Melhorias Futuras (Pendentes)
- **Integração Stripe**: Processamento de pagamentos e gestão de assinaturas
- **Lembretes Automáticos**: Job agendado para lembretes automáticos baseados em vencimentos
- **Assistente IA**: Assistente inteligente para suporte ao usuário
- **Portal do Cliente**: Portal de autoatendimento para clientes
- **Financeiro Simples**: Módulo de gestão financeira básica

## Super Admin Inicial
O super admin inicial do sistema é:
- **Nome**: Giufarlos Dias
- **Email**: giufarlosdias@hotmail.com
- **Telefone**: 38988289588
- **Senha**: Hyperai@123 (hash bcrypt armazenado)

### Criando Novos Usuários Locais
Para criar um novo usuário com senha local, use o seguinte SQL:
```sql
INSERT INTO users (email, password, first_name, last_name, phone, role)
VALUES (
  'email@exemplo.com',
  -- Hash gerado com: bcrypt.hashSync('senha', 10)
  '$2b$10$HASH_DA_SENHA',
  'Nome',
  'Sobrenome',
  '11999999999',
  'superadmin' -- ou 'office'
);
```

## Mudanças Recentes
- **Super Admin com ACESSO TOTAL IRRESTRITO**: RoleGuard atualizado para bypass automático de todas verificações para super_admin
- **Menu lateral expandido para Super Admin**: Acesso a Painel, Escritórios, Clientes, Compradores, Todas as Faturas, Relatórios, Configurações
- **Mensagens de erro traduzidas para PT-BR**: 40+ mensagens de erro da API traduzidas para Português Brasileiro
- **getAllBuyers() adicionado ao storage**: Super Admin pode ver todos compradores de todos escritórios
- **Banco de dados limpo para produção**: Removidos todos dados de teste, mantido apenas super_admin inicial
- **Notificações WhatsApp via Z-API implementadas**: Substituiu completamente as notificações por email
- **whatsappService.ts criado**: Integração completa com Z-API para envio de mensagens
- **Campos adminPhone e whatsappNotificationsEnabled** adicionados ao schema system_settings
- **Página de configurações atualizada**: Gerenciamento de notificações WhatsApp e telefone do admin
- **Botão "Testar WhatsApp"** para validar conexão com Z-API
- **Sistema de autenticação dual implementado**: Login local (email/senha) + Replit Auth (OIDC)
- **Página de login criada** (`/login`) com formulário de credenciais
- **Super Admin criado**: Giufarlos Dias (giufarlosdias@hotmail.com)
- **Campos password e phone adicionados** ao schema de usuários
- Tradução completa da interface para Português Brasileiro
- Rebranding para AmbnTech HYPERAI com nova identidade visual
- Geração de PDF de faturas com pdfkit (templates personalizáveis)
- Página de Relatórios e Análises com Recharts
- Endpoint de analytics com tendências de receita, atividade de compradores, breakdown de status
- Botão "Enviar Lembrete" para faturas pendentes/atrasadas
- Upload de logo e armazenamento nas configurações do escritório
- Campo logoUrl adicionado ao schema office_settings
- Ramificação de três vias na página de faturas
- Sistema de integração webhook com três tipos de eventos
- Tabela webhook_logs para rastreamento de eventos
- UI de configurações de webhook na página de Settings do admin
- Webhooks encaminham para Make.com para automação externa
