# Deployment & Operations Guide (Phase 7)

## 1. Hosting Options & Estimated Monthly Costs
| Option | Stack | Est. Monthly Cost | Best For |
|---|---|---|---|
| **Single VPS (Recommended v1)** | Hetzner CX22 / DigitalOcean Droplet (2 vCPU, 4 GB RAM) + Caddy (auto HTTPS) + Docker Compose (App + PostgreSQL) | ~₹550–₹1,000/mo (\$6–\$12) | Pilot gyms (1–50 gyms), predictable cost, full control |
| **Managed PaaS** | Render / Railway (Node web service + Managed PostgreSQL) | ~₹1,600–₹2,500/mo (\$19–\$30) | Zero server maintenance, automatic TLS & managed DB backups |

## 2. Production Environment Variables
Set these in your production environment (never commit `.env`):
- `NODE_ENV=production`
- `PORT=5000`
- `DATABASE_URL=postgresql://...`
- `SESSION_SECRET` (64+ random hex chars)
- `QR_MASTER_SECRET` (64+ random hex chars)
- `CLIENT_ORIGIN=https://app.yourdomain.com`

## 3. HTTPS & Reverse Proxy (Caddy)
Caddy automatically provisions and renews Let's Encrypt TLS certificates:
```caddyfile
app.yourdomain.com {
    reverse_proxy app:5000
}
```
Serve the built `client/dist` static bundle from Express (or Nginx/Caddy) under the same origin so `httpOnly` + `SameSite=Lax` + `Secure` cookies work without cross-site cookie issues.

## 4. Daily Automated PostgreSQL Backups
Run daily at 02:30 IST via cron (`crontab -e`):
```bash
30 2 * * * pg_dump -Fc "$DATABASE_URL" > /var/backups/retain/gym_winback_$(date +\%F).dump && find /var/backups/retain -name "*.dump" -mtime +14 -delete
```
Test restore monthly with `pg_restore --clean --if-exists -d "$DATABASE_URL" <dump-file>`.
