# AccountPro - Accounting SaaS Platform

## Overview
AccountPro is a comprehensive SaaS platform for accountants with client management, invoice tracking, and subscription-based plan limits. Built with React, TypeScript, Express, and PostgreSQL.

## Current State
- Full MVP implementation with authentication, dashboard, clients, invoices, and plans
- Replit Auth integration for secure user authentication
- PostgreSQL database for persistent storage
- Tiered subscription plans with usage limits

## Architecture

### Frontend (client/)
- **React + TypeScript** with Vite
- **Tailwind CSS** + **Shadcn UI** for styling
- **Wouter** for routing
- **TanStack Query** for data fetching
- Key pages:
  - Landing page (unauthenticated)
  - Dashboard with metrics
  - Clients management
  - Invoices management
  - Plans/Pricing

### Backend (server/)
- **Express.js** with TypeScript
- **Replit Auth** (OIDC) for authentication
- **PostgreSQL** with Drizzle ORM
- API endpoints under `/api/`

### Database Schema (shared/schema.ts)
- `users` - User accounts with plan information
- `clients` - Client records per user
- `invoices` - Invoice records linked to clients
- `plans` - Subscription plan definitions
- `sessions` - Session storage for auth

## Key Features
1. **Authentication**: Login with Google, GitHub, email via Replit Auth
2. **Dashboard**: Overview metrics (clients, invoices, revenue)
3. **Client Management**: Full CRUD operations
4. **Invoice Management**: Create, edit, delete invoices with status tracking
5. **Plan Limits**: Starter (50/mo), Professional (200/mo), Enterprise (unlimited)
6. **Usage Tracking**: Monthly invoice count enforcement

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
- Initial MVP implementation
- Database schema with users, clients, invoices, plans tables
- Full authentication flow with Replit Auth
- Dashboard with real-time stats
- Client and invoice CRUD operations
- Plan limits and usage tracking
