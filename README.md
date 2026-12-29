# Homeroom

A teacher’s book: the register, the marks, the homework, and a page for each family.

**Live:** https://homeroom-ten.vercel.app

## What it does

- The day as a timetable, homework that is due, and who has been away often
- A register where everyone is here until marked otherwise, saved in one go, for any day
- A gradebook to type into like a spreadsheet: Enter goes to the next student, averages follow
- Classes started by pasting a list of names
- A page for each family, opened with a link: marks, attendance and homework of their own child
- A demo to try without an account

## How it is built

- Angular 22 without zones: standalone components, signals, `resource`, signal forms
- Supabase for accounts and data. The key in `environment.ts` is the project's public one, made to be seen: Row Level Security is what protects the data.
- Angular CDK for dialogs and menus, Tailwind CSS 4, Transloco in English and Arabic, light and dark

## Run it

```bash
pnpm install
pnpm dev
```

Put your Supabase project's URL and publishable key in `src/environments`. Run `supabase/migrations` on the project, add the `homeroom` schema under **Settings → Data API → Exposed schemas**, and turn on **Authentication → Sign In / Up → Allow anonymous sign-ins** for the demo.

`pnpm check` runs the formatting, lint, tests and the build.

Typefaces: Patrick Hand, Lexend, Vazirmatn, and Aref Ruqaa for the teacher’s Arabic hand.
