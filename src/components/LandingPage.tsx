import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  ChefHat,
  CreditCard,
  Mail,
  MapPin,
  Menu,
  Phone,
  ReceiptText,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { AuthMode } from './AuthModal';

interface LandingPageProps {
  onOpenAuth: (mode: AuthMode, planHint?: string) => void;
}

const PRICING_PLANS = [
  {
    name: 'Starter Café',
    audience: 'For single-counter cafés & takeaway kiosks',
    price: 'Rs. 4,500',
    cadence: 'per month',
    highlighted: false,
    limits: [
      '1 POS counter register',
      '1 Kitchen Display screen',
      'Menu & PKR billing with SST receipts',
      'Daily & monthly sales reports',
      'Up to 4 staff PIN accounts',
    ],
  },
  {
    name: 'Full-Service Dining',
    audience: 'For dine-in restaurants, grills & family halls',
    price: 'Rs. 9,500',
    cadence: 'per month',
    highlighted: true,
    limits: [
      'Unlimited dine-in table mapping',
      'Up to 3 POS registers & 2 KDS screens',
      'Recipe-linked ingredient stock deduction',
      'Cash, Card, Easypaisa & JazzCash tracking',
      'Expense ledger & net profit reporting',
    ],
  },
  {
    name: 'Multi-Branch Group',
    audience: 'For growing hospitality brands across cities',
    price: 'Rs. 19,500',
    cadence: 'per month',
    highlighted: false,
    limits: [
      'Up to 5 branch locations included',
      'Branch-level SRB tax & receipt headers',
      'Role-based access across Admin, Cashier, Waiter & Kitchen',
      'CSV financial exports & inventory alerts',
      'Priority onboarding & staff training',
    ],
  },
];

function ShowcasePhoto({
  src,
  alt,
  caption,
  className = '',
}: {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 via-slate-100 to-teal-50 p-6 text-center ${className}`}
      >
        <ChefHat className="mb-2 h-8 w-8 text-teal-700" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
      {caption && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
          <div className="absolute right-4 bottom-3.5 left-4 text-xs font-medium text-white">
            {caption}
          </div>
        </>
      )}
    </div>
  );
}

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: [Brand title] — [4 nav links] — [Sign In + Get Started] */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Dastarkhwan POS
          </a>

          <nav
            aria-label="Primary landing navigation"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a
              href="#features"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#benefits"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Benefits
            </a>
            <a
              href="#pricing"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#contact"
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-3 shrink-0 md:flex">
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-slate-200 p-2 text-slate-700 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>
                Features
              </a>
              <a href="#benefits" onClick={() => setMobileMenuOpen(false)}>
                Benefits
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>
                Pricing
              </a>
              <a href="#contact" onClick={() => setMobileMenuOpen(false)}>
                Contact
              </a>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('signin');
                }}
                className="rounded-lg border border-slate-200 py-2 text-xs font-semibold text-slate-800"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('signup');
                }}
                className="rounded-lg bg-teal-700 py-2 text-xs font-semibold text-white"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="top" className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wide text-teal-800">
                Built for Pakistani Restaurants, Grills &amp; Cafés
              </p>
              <h1 className="mt-3 max-w-2xl font-display text-[clamp(2.25rem,4vw,3.4rem)] leading-[1.1] font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Run your dining floor, kitchen, and accounts in one system.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
                Dastarkhwan POS connects counter billing, dine-in table service,
                live Kitchen Display screens, recipe-based ingredient deduction,
                and PKR profit reporting inside a fast workspace for your team.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Instant setup · Includes preloaded Karahi, Biryani, BBQ &amp;
                Fast-Food catalog in PKR
              </p>
            </div>

            <div className="lg:col-span-6">
              <ShowcasePhoto
                src="/src/assets/images/hero_restaurant_interior_1796990010255.jpg"
                alt="Modern Pakistani grill restaurant interior with counter POS and open kitchen"
                caption="Synced counter checkout, dining tables, and live open-kitchen dispatch"
                className="aspect-[16/10] w-full rounded-xl border border-slate-200 lg:h-full lg:min-h-[360px]"
              />
            </div>
          </div>

          {/* 4-column summary strip below hero */}
          <div className="mt-12 grid grid-cols-2 gap-4 border-t border-slate-200 pt-8 md:grid-cols-4">
            <div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                6 Modules
              </div>
              <div className="mt-1 text-xs text-slate-600">
                POS, KDS, Billing, Menu, Stock &amp; Analytics
              </div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                PKR &amp; SST
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Thermal receipts with configurable tax rates
              </div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                4 Staff Roles
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Admin, Cashier, Floor Waiter &amp; Kitchen Staff
              </div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                Auto-Deduct
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Ingredients update per sold or completed order
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Bento Grid */}
      <section
        id="features"
        className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-20"
      >
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
            Every station connected from first order to closing register
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Designed around real Pakistani restaurant workflows so cashiers,
            waiters, and chefs stay aligned without paper slips or spreadsheet
            reconciliation.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1 - wide */}
          <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white md:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>01. POS Counter &amp; Order Management</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                  Fast dine-in table mapping and takeaway ticketing
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Browse categories, assign active tables (T-01 to T-12), add
                  kitchen notes like spice level, apply fixed or percentage
                  discounts, and send tickets straight to the kitchen.
                </p>
              </div>
              <ShowcasePhoto
                src="/src/assets/images/menu_mutton_karahi_1796989384967.jpg"
                alt="Peshawari Mutton Karahi served with garlic naan"
                className="aspect-[4/3] w-full sm:h-full"
              />
            </div>
          </div>

          {/* Card 2 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                <ChefHat className="h-4 w-4" aria-hidden="true" />
                <span>02. Kitchen Display (KDS)</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                Live preparation queue with elapsed timers
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Chefs see incoming orders, preparation times, and special
                instructions, advancing tickets from New to Preparing, Ready,
                and Completed.
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-3 font-mono text-xs text-slate-500">
              Syncs status immediately to Floor &amp; Cashier
            </div>
          </div>

          {/* Card 3 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                <Boxes className="h-4 w-4" aria-hidden="true" />
                <span>03. Recipe Inventory Control</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                Automatic stock deduction per dish sold
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Link every menu item to exact ingredient quantities (mutton,
                basmati rice, cooking oil, cheese) and get low-stock alerts
                before rush hour runs dry.
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-3 font-mono text-xs text-slate-500">
              Supports kg, liters, pieces &amp; bunches
            </div>
          </div>

          {/* Card 4 - wide */}
          <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white md:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <ShowcasePhoto
                src="/src/assets/images/menu_bbq_platter_1796989388468.jpg"
                alt="Pakistani charcoal BBQ platter with seekh kabab and malai boti"
                className="aspect-[4/3] w-full sm:h-full"
              />
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  <span>04. Billing, Payments &amp; Receipts</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                  Cash, Card, Easypaisa &amp; JazzCash settlement
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Calculate cash change automatically, adjust table discounts or
                  SST rates before closing, and print clean 80mm thermal
                  receipts with your SRB registration number.
                </p>
              </div>
            </div>
          </div>

          {/* Card 5 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                <span>05. Reports &amp; Profit Ledger</span>
              </div>
              <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                Daily revenue, expenses &amp; best-sellers
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Track daily and monthly sales against raw material purchases,
                gas utilities, and daily wages to see true net operating profit
                with one-click CSV export.
              </p>
            </div>
          </div>

          {/* Card 6 - wide */}
          <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white md:col-span-2">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>06. Isolated Multi-Tenant Workspaces</span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
                  Dedicated workspace &amp; multi-branch structure
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Every registered restaurant account gets its own isolated
                  database for menus, orders, inventory, staff PINs, and
                  financial records, ready to scale across multiple branches.
                </p>
              </div>
              <ShowcasePhoto
                src="/src/assets/images/menu_sindhi_biryani_1796989386070.jpg"
                alt="Traditional Sindhi chicken biryani in copper handi"
                className="aspect-[4/3] w-full sm:h-full"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section
        id="benefits"
        className="border-y border-slate-200 bg-white py-16 lg:py-20"
      >
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                Practical control for owners managing busy shifts
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Whether you operate a high-volume biryani house or a family
                karahi &amp; BBQ hall, every control solves a daily floor leak.
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800"
              >
                Create Your Restaurant Account
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Eliminate lost KOT slips
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Waiters send table orders directly to the kitchen screen with
                  special instructions attached, reducing wrong dishes and table
                  delays.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Catch stock shrinkage early
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Compare theoretical ingredient deductions from sold dishes
                  against physical pantry counts to spot wastage or unrecorded
                  portions.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Reconcile digital wallets in seconds
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Separate Cash, Card, Easypaisa, JazzCash, and Raast bank
                  transfers automatically in your end-of-day settlement report.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Role-restricted staff screens
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Cashiers handle billing, waiters manage tables, chefs run KDS,
                  and only owners see profit margins and expense ledgers.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section
        id="pricing"
        className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-20"
      >
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
            Transparent monthly plans in PKR
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Start with a preconfigured restaurant workspace today and scale
            registers or branches whenever your dining room grows.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-xl border bg-white p-6 ${
                plan.highlighted
                  ? 'border-teal-700 ring-1 ring-teal-700'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {plan.name}
                  </h3>
                  {plan.highlighted && (
                    <span className="text-xs font-semibold text-teal-800">
                      Most Popular
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">{plan.audience}</p>

                <div className="mt-5 flex items-baseline gap-1.5 border-b border-slate-100 pb-5">
                  <span className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-500">{plan.cadence}</span>
                </div>

                <ul className="mt-5 space-y-2.5 text-xs text-slate-700">
                  {plan.limits.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700"
                        aria-hidden="true"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onOpenAuth('signup', plan.name)}
                className={`mt-7 w-full rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                  plan.highlighted
                    ? 'bg-teal-700 text-white hover:bg-teal-800'
                    : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                Get Started with {plan.name}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer
        id="contact"
        className="border-t border-slate-200 bg-white py-12 text-xs text-slate-600"
      >
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="font-display text-base font-bold text-slate-900">
              Dastarkhwan POS
            </div>
            <p className="mt-2 max-w-md leading-relaxed text-slate-500">
              Built for Pakistani hospitality teams to unify counter sales,
              kitchen display dispatching, recipe inventory control, and branch
              profit reporting.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 font-medium text-slate-700">
              <a
                href="https://www.linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-teal-700"
              >
                LinkedIn
              </a>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-teal-700"
              >
                X (Twitter)
              </a>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-teal-700"
              >
                Instagram
              </a>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-teal-700"
              >
                Facebook
              </a>
            </div>
          </div>

          <div>
            <div className="font-semibold text-slate-900">Platform</div>
            <ul className="mt-3 space-y-2">
              <li>
                <a href="#features" className="hover:text-slate-900">
                  POS &amp; Kitchen Display
                </a>
              </li>
              <li>
                <a href="#benefits" className="hover:text-slate-900">
                  Owner Benefits
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-slate-900">
                  Subscription Plans
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="hover:text-slate-900"
                >
                  Customer Sign In
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="font-semibold text-slate-900">Contact</div>
            <ul className="mt-3 space-y-2 text-slate-500">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>Auto Bhan Road, Latifabad Unit 3, Hyderabad, Sindh</span>
              </li>
              <li className="flex items-center gap-2 font-mono">
                <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>+92 22 3821490</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>hello@dastarkhwanpos.pk</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-[1200px] flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 pt-6 text-[11px] text-slate-400 sm:px-6">
          <span>
            &copy; {new Date().getFullYear()} Dastarkhwan POS. All rights
            reserved.
          </span>
          <span>Hyderabad · Karachi · Lahore</span>
        </div>
      </footer>
    </div>
  );
}
