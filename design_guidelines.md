# Design Guidelines: Accounting SaaS Platform

## Design Approach

**Selected Approach:** Design System - Professional SaaS Application

**Rationale:** This is a utility-focused productivity tool for accountants requiring data clarity, efficiency, and professional credibility. Drawing inspiration from modern SaaS platforms like Linear, Notion, and enterprise accounting software (QuickBooks, FreshBooks) that prioritize clean data presentation and workflow efficiency.

**Core Principles:**
- Data clarity over decoration
- Consistent, predictable interactions
- Professional credibility through restraint
- Efficient information hierarchy

---

## Typography

**Font System:**
- Primary: Inter (Google Fonts) - clean, professional, excellent readability for data
- Monospace: JetBrains Mono - for invoice numbers, amounts, dates

**Hierarchy:**
- Page Titles: text-3xl font-semibold
- Section Headers: text-xl font-semibold
- Card Titles: text-lg font-medium
- Body Text: text-base font-normal
- Labels: text-sm font-medium
- Helper Text: text-sm
- Table Headers: text-xs font-semibold uppercase tracking-wide
- Numerical Data: text-base font-mono

---

## Layout System

**Spacing Units:** Use Tailwind units of 2, 4, 6, 8, 12, 16, 24
- Component padding: p-6, p-8
- Section spacing: space-y-6, space-y-8
- Card gaps: gap-4, gap-6
- Form field spacing: space-y-4
- Table cell padding: px-6 py-4

**Grid Structure:**
- Dashboard: 3-column grid (lg:grid-cols-3) for metric cards
- Main content: max-w-7xl mx-auto px-6
- Forms: max-w-2xl for optimal input width
- Tables: w-full with horizontal scroll on mobile

---

## Component Library

### Navigation
**Sidebar Navigation:**
- Fixed left sidebar (w-64) with logo at top
- Navigation items with icon + label layout
- Active state with subtle background treatment
- Collapsible on mobile to hamburger menu

**Top Bar:**
- User profile dropdown (right-aligned)
- Plan badge showing current tier and usage
- Notifications icon (if needed)

### Dashboard Components

**Metric Cards:**
- Grid of 3 cards showing: Total Clients, Invoices This Month, Plan Usage
- Each card: p-6, rounded-lg border
- Large number display (text-3xl font-bold)
- Label below (text-sm)
- Icon in top-right corner

**Recent Activity Table:**
- Striped rows for readability
- Sticky header on scroll
- Actions column (right-aligned) with icon buttons
- Status badges (rounded-full px-3 py-1 text-xs font-medium)

### Data Tables

**Structure:**
- Responsive tables with horizontal scroll
- Fixed-width first column for names/IDs
- Right-aligned numerical columns
- Hover state on rows
- Selection checkboxes (left column) for bulk actions
- Pagination controls at bottom (showing "1-10 of 45")

**Table Features:**
- Search bar above table (w-full max-w-md)
- Filter dropdowns for status, date range
- Sort indicators in headers (↑↓ icons)
- Empty state with illustration + CTA when no data

### Forms

**Client/Invoice Registration:**
- Two-column layout on desktop (md:grid-cols-2)
- Single column on mobile
- Input fields: p-3 rounded-md border
- Labels above inputs (text-sm font-medium mb-2)
- Required field indicators (asterisk)
- Error states with text-sm message below input
- Submit button: full-width on mobile, right-aligned on desktop

**Form Controls:**
- Text inputs: Standard height (h-11)
- Select dropdowns: Native with custom styling
- Date pickers: Native input type="date"
- Currency inputs: $ prefix, right-aligned text
- Validation: Inline error messages in red
- Success states: Checkmark icon + message

### Plan Limits UI

**Usage Indicator:**
- Progress bar showing invoice count vs limit
- Text below: "42 of 50 invoices used this month"
- Warning state at 80% usage
- Blocked state at 100% with upgrade CTA

**Plan Selection/Upgrade:**
- Three-column pricing cards (Starter, Professional, Enterprise)
- Current plan highlighted with badge
- Feature comparison table below cards
- Prominent upgrade buttons

### Modals & Overlays

**Modal Structure:**
- Centered overlay with backdrop blur
- max-w-2xl width
- Header with title + close button (X)
- Content area with p-6
- Footer with action buttons (Cancel left, Primary right)

**Confirmation Dialogs:**
- Smaller max-w-md
- Icon at top (warning for delete actions)
- Clear message text
- Two-button layout (Cancel, Confirm)

### Buttons & Actions

**Button Hierarchy:**
- Primary: Solid fill, font-medium
- Secondary: Border only
- Tertiary/Ghost: No border, hover background
- Danger: Use for destructive actions
- Icon buttons: Square (h-10 w-10), centered icon

**Button Sizes:**
- Default: px-4 py-2 text-sm
- Large: px-6 py-3 text-base
- Small: px-3 py-1.5 text-xs

### Status & Feedback

**Status Badges:**
- Paid: Solid background, rounded-full
- Pending: Border style
- Overdue: Solid with warning treatment
- Size: px-3 py-1 text-xs font-medium

**Toast Notifications:**
- Top-right positioning
- Auto-dismiss after 5s
- Icon + message + close button
- Success, error, warning, info variants

---

## Responsive Behavior

**Breakpoints:**
- Mobile: < 768px (single column, hamburger nav)
- Tablet: 768px - 1024px (2-column grids)
- Desktop: > 1024px (full layout with sidebar)

**Mobile Optimizations:**
- Sidebar converts to bottom navigation or hamburger
- Tables scroll horizontally, key columns sticky
- Forms stack to single column
- Metric cards stack vertically
- Touch-friendly button sizes (min-h-12)

---

## Animations

**Minimal, Purposeful Motion:**
- Modal entrance: Fade + slight scale (duration-200)
- Dropdown menus: Fade + slide down (duration-150)
- Toast notifications: Slide in from right
- NO scroll animations or parallax
- NO complex page transitions
- Hover states: Instant background transitions

---

## Accessibility

- All form inputs have associated labels
- Keyboard navigation support (tab order, focus rings)
- Focus visible states for all interactive elements
- ARIA labels for icon-only buttons
- Sufficient contrast ratios (meet WCAG AA)
- Error messages linked to inputs with aria-describedby

---

## Professional Accounting Aesthetic

- Clean, spacious layouts with breathing room
- Data-first presentation - tables and numbers are heroes
- Trust signals: Professional typography, consistent spacing
- No decorative elements - everything serves a function
- Clear visual hierarchy guides attention to critical data
- Dashboard feels calm and organized, not overwhelming