/**
 * The one keyboard focus style: a 2px ink outline, offset 2px. Add it to every control.
 * `focus-visible:outline-solid` is needed: in Tailwind 4 `outline-none` also sets
 * `--tw-outline-style: none`, which `outline-2` would otherwise pick up.
 */
export const FOCUS =
  "outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-foreground";
