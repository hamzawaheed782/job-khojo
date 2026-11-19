# Design System

Overall feel: **minimalist and professional**. Lots of white space, flat surfaces, thin borders, one accent color, restrained motion.

## Color tokens
| token | hex | use |
|---|---|---|
| `--color-primary` | #086582 | buttons, links, active states, match ring |
| `--color-secondary` | #A8C9D5 | secondary accents, ring for lower matches, subtle highlights |
| `--color-bg` | #FFFFFF | page background |
| `--color-bg-alt` | #F4F9FC | panels, list hover, selected job row |
| `--color-text` | #252525 | primary text |
| `--color-text-muted` | #858585 | secondary text, placeholders |
| `--color-border` | #E1E6EA | borders, dividers, ring track |
| `--color-error` | #B42318 | form errors only (addition, needs human approval) |
| `--color-success` | #067647 | success toasts only (addition, needs human approval) |

Define them as CSS variables and map them in the Tailwind theme (`primary`, `secondary`, `bg-alt`, `muted`, `border`). Do not use other colors, gradients or heavy shadows.

## Typography and spacing
- Font: Inter (system sans-serif fallback). Sizes: 12, 14, 16, 20, 24, 32. Weights 400, 500, 600.
- 4-pt spacing scale. Radius 8 px (inputs, buttons), 12 px (cards). Max content width 1200 px.

## Motion (Framer Motion + CSS)
- Duration 200 to 300 ms, easing `cubic-bezier(0.22, 1, 0.36, 1)`.
- Use: page fade/slide-in (8 px), list item stagger (30 ms), detail panel cross-fade, button hover/press, match ring fill (0 to value, 600 ms), toast in/out.
- Respect `prefers-reduced-motion` (disable movement, keep opacity).
- Never block interaction while animating.

## Components
- **Button:** primary (filled #086582, white text), secondary (white, 1 px border), text button. Focus ring 2 px primary at 40% opacity.
- **Input:** 40 px height, 1 px border, primary border on focus, error text below in `--color-error`.
- **MatchRing:** SVG circle, track `--color-border`, stroke `--color-primary` for 60% and above, `--color-secondary` for 35 to 59%, percentage centered. Sizes 44 px (list), 72 px (detail).
- **JobRow:** title (16/600), company and location (14, muted), ring on the right, applied check badge. Selected row uses `--color-bg-alt` and a 2 px primary left border.
- **Top bar:** app name left, account menu (avatar/initials) right with dropdown (Edit resume, Download my data, Delete account, Log out).
- **Toasts, skeleton loaders, empty states** for every list and form.

## Pages
- **Login** (see `docs/reference/loginpage.webp`): centered card; "Continue with Google" button; divider "or"; email and password form; sign-in / register toggle below. Follow the reference's layout and spacing but use this palette.
- **Onboarding:** two large option cards (Upload resume, Fill manually). Upload shows a drop zone with progress and a privacy note ("Your resume text is processed by an AI service to extract details. The PDF is not stored.").
- **Resume review/edit:** sectioned form (Personal, Summary, Skills as chips, Education, Experience, Projects, Certifications, Links). Mandatory fields marked; optional collapsed by default.
- **Jobs** (see `docs/reference/jobsearch.png`): two panes. Left (about 380 px): filter tabs All / Applied / Remaining, scrollable list of JobRows. Right: detail with header, ring, matched and missing skill chips, AI description, Apply button (opens new tab), "Mark as applied" checkbox.
- **Mobile:** single column. List screen, tap opens detail screen with a back button.
- States: loading (skeletons), "Finding your matches" (progress copy), no matches, API error with retry.
