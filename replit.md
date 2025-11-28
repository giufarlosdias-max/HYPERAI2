# AccountPro - Multi-Tenant Accounting SaaS Platform

## Overview
AccountPro is a comprehensive multi-tenant SaaS platform for accountants with role-based access control. Architecture supports: Super Admin managing Offices (clients), each Office managing Buyers and invoices. Built with React, TypeScript, Express, and PostgreSQL.

## Current State
- Full multi-tenant implementation with three role types: Super Admin, Office User, Legacy User
- Role-based access control with RoleGuard components
- Replit Auth integration with OIDC role mapping
- PostgreSQL database for persistent storage
- Tiered subscription plans with usage limits

## User Roles

### Super Admin
- Manages all Offices (clients)
- Access to: /offices, /reports, /settings, /invoices (read-only)
- Dashboard shows system-wide metrics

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
  - Buyers management (office users)
  - Clients management (legacy users)
  - Invoices management (role-specific views)
  - Reports page (super admin + office users)
  - Settings page (super admin + office users)
  - Plans/Pricing (legacy users)

### Backend (server/)
- **Express.js** with TypeScript
- **Replit Auth** (OIDC) with role mapping
- **PostgreSQL** with Drizzle ORM
- API endpoints under `/api/`
- Role-based middleware (isSuperAdmin, isOfficeUser)

### Database Schema (shared/schema.ts)
- `users` - User accounts with role, officeId, plan information
- `offices` - Client organizations managed by super admin
- `buyers` - Clients of each office
- `clients` - Legacy client records (backward compatibility)
- `invoices` - Invoice records linked to buyers/clients
- `invoice_items` - Line items for invoices
- `office_settings` - Per-office configuration
- `system_settings` - System-wide configuration
- `reports` - Generated report records
- `plans` - Subscription plan definitions
- `sessions` - Session storage for auth

## Key Features

1. **Multi-Tenant Architecture**: Super Admin → Offices → Buyers → Invoices hierarchy
2. **Role-Based Access Control**: RoleGuard components with AccessDenied fallback
3. **Authentication**: Replit Auth (OIDC) with role claim parsing
4. **Dashboard Analytics**: Monthly sales charts, key metrics per role
5. **Office Management**: CRUD for offices (super admin)
6. **Buyer/Client Management**: CRUD for buyers (office) or clients (legacy)
7. **Invoice Management**: Role-specific views, send/PDF stubs
8. **Reports**: Generate/view/delete reports with file stubs
9. **Settings**: Office branding (logo upload), email notifications, GA4 integration
10. **Plan Limits**: Starter (50/mo), Professional (200/mo), Enterprise (unlimited)
11. **Usage Tracking**: Monthly invoice count enforcement

## Component Structure

### Role Guards (client/src/components/)
- `role-guard.tsx` - Generic role-based access wrapper
- `access-denied.tsx` - Unauthorized access fallback page

### Pages with Role Branching
- `invoices.tsx` - SuperAdminInvoicesView, OfficeInvoicesView, LegacyInvoicesView
- Dashboard router selects AdminDashboard, OfficeDashboard, or Dashboard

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

## User Preferences
- Professional, clean design following accounting software conventions
- Inter font for UI, JetBrains Mono for numbers
- Blue primary color scheme
- Dark mode support

## Recent Changes
- Implemented multi-tenant architecture with Offices/Buyers
- Added role-based access control with RoleGuard components
- Fixed routing to use unconditional routes with role guards (not conditional JSX)
- Added monthly sales chart to office dashboard
- Added logo upload UI to settings
- Created AccessDenied component for unauthorized access
- Updated OIDC auth to read roles from claims
- Three-way role branching in invoices page
- End-to-end tested all three user flows
