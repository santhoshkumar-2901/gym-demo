# Gym win-back app: build guide for Antigravity

## 1. The idea
**"See who's about to quit, bring them back, and see the rupees you recovered."**

Loop: QR check-in → app flags people who are slipping → owner sends a WhatsApp message → app records who returned and paid.

Screens in version 1:
1. Landing page with a demo request form
2. Login
3. Owner: today's list (main screen), members, plans and payments, recovered money
4. Trainer: today's list for assigned members, notes
5. Member (phone): QR check-in, streak, plan expiry

Not in version 1: face attendance, AI plans, workouts, leaderboards, payment gateway.

### Rules of the loop
- **Slipping:** active plan and no visit for 7 days, or under half the usual weekly visits
- **Expiring:** plan ends within 7 days
- **Lapsed:** plan ended within the last 30 days
- **Came back:** checks in within 7 days of a message
- **Recovered money:** payment within 14 days of a message. This shows timing, not proof the message caused it, so label it "paid after follow-up"

These numbers are starting guesses. Make them settings and tune them with a real gym.

## 2. The look
Black, deep red, off-white. Huge condensed headlines, athletes cut out over the type, black-and-white photos, lots of space.

| Token | Hex | Use |
|---|---|---|
| ink | #000000 | dark backgrounds |
| red | #C8102E | actions, key numbers |
| blood | #8E0B1F | hover, depth |
| bone | #F4F2F0 | light backgrounds |
| white | #FFFFFF | cards, text on red |
| ash | #6E6A68 | secondary text on light |

Fonts: Barlow Condensed 800 for headlines, Barlow for the rest. Sharp 2px corners.
Landing and login are loud. Dashboards are calm and quick to scan.

### Inspiration (mood only: do not copy artwork, logos or people)
Fighting energy, red on black:
![BJJ](inspo/1-bjj.jpeg)
Curves and product blocks:
![Moviny](inspo/2-moviny.jpeg)
Giant type behind athletes, the strongest reference for the hero:
![Sports](inspo/3-sports.jpeg)
One strong object per screen:
![Still](inspo/4-still.jpeg)
![Bold](inspo/5-bold.jpeg)
Clean light layouts, good for dashboards:
![Grid](inspo/6-grid.jpeg)
Depth and lighting only. Its purple is not used:
![Purple](inspo/7-purple.jpeg)

## 3. Languages and tools
| Need | Choice | Why |
|---|---|---|
| Language | TypeScript (plus HTML, CSS, SQL basics) | One language front and back; catches mistakes early |
| Frontend | React + Vite + Tailwind | Fast and common; weaker SEO than Next.js |
| Backend | Node + Express + Zod | Simple, but you must build auth carefully |
| Database | PostgreSQL + Prisma | Members and payments are relational data |
| Install | Node.js LTS, Git, PostgreSQL (local or hosted), Antigravity | |

## 4. Data and safety
Tables: gyms, users (owner, trainer, member), plans, memberships, payments, attendance, follow_ups (member, reason, message, sent_at), notes. All except gyms carry `gym_id`.

- Money in integer paise; timezone Asia/Kolkata
- Trainers see only assigned members and no payments; members see only themselves
- Passwords hashed with Argon2; httpOnly session cookies with CSRF protection
- QR holds a signed token that changes every 30-60 seconds; member must be logged in
- WhatsApp is a prefilled `wa.me` link that a person sends
- Get member consent for messages and data; let them opt out

## 5. From zero in Antigravity
1. Install Antigravity, Node.js LTS and Git. Sign in.
2. Make an empty folder `gym-winback`, copy this file and the `inspo` folder into it, and open it.
3. Use **Planning mode** and keep approval on for terminal commands.
4. Send the prompts below one at a time. Read each plan before approving.
5. After each phase, test it yourself, then commit with Git.

**Prompt 0: rules**
> Read GYM-GUIDE.md and look at every image in inspo/. Create AGENTS.md with the stack, design tokens, safety rules, "build one phase at a time", and "explain trade-offs briefly". Write no app code.

**Prompt 1: design first**
> /plan Build only the landing page with placeholder images. Match the mood of inspo/3-sports and inspo/4-still without copying them. Headline overlaps an athlete cut-out. One button: Book a demo. Check phone and desktop in the browser and show screenshots.

**Prompt 2: foundation**
> /plan Database, login, three roles, gym_id isolation. Include tests proving gym A cannot read gym B.

**Prompt 3: members and money**
> /plan Members, CSV import, plans, memberships, manual payments.

**Prompt 4: check-in**
> /plan Rotating QR check-in and attendance history.

**Prompt 5: the win-back loop**
> /plan Today's list using section 1 rules, WhatsApp links, follow-up log, "paid after follow-up" total. Test each rule with sample data.

**Prompt 6: review**
> Act as a strict reviewer. Find security holes, broken phone layouts, low contrast and missing empty or error states. List them before fixing.

**Prompt 7: launch**
> /plan Deploy with HTTPS and daily backups. Explain the hosting options and costs first.

## 6. Getting the premium feel
- Real, high-resolution photos (your pilot gym, with consent, or licensed stock). This matters most.
- Reject the first draft if it looks like a template. Say what is wrong: "headline bigger", "more empty space", "remove the card shadows".
- Keep one hero effect. Too much animation feels cheap.
- Never accept fake stats or testimonials.
