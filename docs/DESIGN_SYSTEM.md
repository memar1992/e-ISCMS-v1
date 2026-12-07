# Design system

Use the supplied light design tokens in the classroom workspace. The page and clean surfaces use Snow (`#FFFEFB`). Warm Snow (`#F8F4F0`) and Warm Mist (`#ECEAE3`) distinguish the sidebar, table headers, and inset controls. Warm Charcoal (`#201515`) carries the main text. Vivid Orange (`#FF4F00`) marks primary actions and the e-ISCMS brand. Vivid Blue (`#4285F4`) supports score charts and keyboard highlights.

Primary buttons use Snow labels on a deeper orange (`#D24304`) for readable contrast. Buttons and badges are pill-shaped. Cards use 12 px corners and hairline borders. Keep the primary teacher action beside the relevant list or record, and pair status colors with text.

Inter is bundled locally. The display stack uses an installed Degular Display face when available, with Inter as the fallback. The editorial stack uses an installed Serrif face when available, with Georgia as the fallback. No commercial font files are included. [Inter source and license](https://github.com/rsms/inter) · [Degular licensing](https://ohnotype.co/fonts/degular)

Date-and-time fields open a calendar in the school's time zone. Teachers can browse months and enter hours, minutes, and seconds, or use the current time. Calendar changes take effect after Apply.

Desktop navigation uses a grouped sidebar, with a menu at narrower widths. Tables preserve their headers and can scroll horizontally. Use visible focus, associated form labels, inline error messages, calm loading states and brief press feedback. Respect reduced motion and keep keyboard actions immediate. Desktop and 390 px Chromium layouts were checked. Build the primitives with Tailwind utilities and shadcn/ui component sources with Radix dialog behavior, Tailwind tokens and Lucide icons. Native select controls preserve keyboard and touch behavior.
