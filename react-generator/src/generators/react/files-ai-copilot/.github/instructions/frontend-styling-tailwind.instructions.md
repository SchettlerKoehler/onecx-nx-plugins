---
applyTo: "**/*.tsx, **/*.css"
---
## FRONTEND

### Guidelines for STYLING

#### TAILWIND

- Use Tailwind utility classes for layout, spacing, and responsive behavior instead of bespoke CSS when possible
- Leverage Tailwind's flex/grid utilities (e.g., `flex`, `gap-2`, `grid`, `col-span-6`) for structure and alignment
- Keep custom CSS minimal and focused on component-specific visuals that Tailwind cannot express
- Use Tailwind's spacing scale consistently (`p-`, `m-`, `gap-`) to avoid arbitrary pixel values
- Apply responsive prefixes (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`) for adaptive layouts
- Define custom design tokens in an `@theme` block in `src/styles.css`
- Prefer `@apply` in component CSS only for repeated utility combinations – avoid overusing it
