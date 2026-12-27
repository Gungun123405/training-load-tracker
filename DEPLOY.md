# Deploying to AWS (one EC2 server running Docker Compose)

The whole app (MongoDB, API, web app) runs on a single small virtual server using the same
`docker-compose.yml` you use locally. This is the simplest way to put it online and it shows
real DevOps skills. It is free only while your AWS credits last, see "Cost" below.

## Cost: read this first

- **Account created on or after 15 July 2025 (and never had an AWS account before):** you get a
  free plan with sign-up credits (about $100, plus up to $100 more for completing getting-started
  activities). It lasts up to 6 months or until the credits are used, whichever comes first. The
  free-plan eligible instance types for these accounts are t3.micro, t3.small, t4g.micro,
  t4g.small, c7i-flex.large and m7i-flex.large.
- **Account created before 15 July 2025, less than 12 months old:** the older 12-month free tier
  applies (t2.micro or t3.micro).
- **An older account, or you have had one before:** there is no free tier. A server costs real
  money, so use one of the free alternatives at the end of this file instead.
- Public IPv4 addresses, including an Elastic IP, are billed by the hour. Credits cover them,
  but they are not free forever.
- Check the current numbers on the AWS Free Tier page before you start, because plans change.

**Always:** set a budget alert on day one (step 2), and delete everything when you are done
(step 14).

## Before you start (on your computer)

1. `npm test` passes in `server/` and in `client/`.
2. Everything is committed and pushed, and the branch you want to deploy is merged into `main`.
3. `git ls-files` shows no `.env` file.

## 1. Create the AWS account

1. Sign up at aws.amazon.com. You need an email address, a phone number and a payment card.
2. Choose the **Free plan** when asked.
3. Sign in to the console, open your account menu, then **Security credentials**, and turn on
   **multi-factor authentication** for the root user.

## 2. Add a budget alert

1. In the console search bar, type **Budgets** and open **AWS Budgets**.
2. **Create budget**, then choose the **Zero spend budget** template (or a monthly cost budget of
   a few dollars).
3. Enter your email address and create it. You will get an email if spending appears.

## 3. Pick a region

Top right of the console, choose a region near you, for example **Asia Pacific (Mumbai)**.
Use the same region for everything below.

## 4. Launch the server

EC2, then **Launch instance**.

| Setting | Value |
|---|---|
| Name | `training-load-tracker` |
| Image (AMI) | **Ubuntu Server 24.04 LTS** (marked Free tier eligible) |
| Instance type | **t3.small** (2 GB memory). t3.micro (1 GB) works but is tight when building, see step 8 |
| Key pair | **Create new key pair**, type ED25519 or RSA, format `.pem`. The file downloads once. Keep it safe |
| Network settings | **Create security group**. Allow **SSH** from **My IP**, allow **HTTP** from anywhere, allow **HTTPS** from anywhere |
| Storage | 20 GiB **gp3** |

Click **Launch instance**. Do not open port 5000 or 27017. The database and the API are not
meant to be reachable from the internet.

## 5. Give the server a fixed address

Without this, the public IP changes every time you stop and start the instance.

1. EC2, then **Elastic IPs**, then **Allocate Elastic IP address**, then **Allocate**.
2. Select it, then **Actions**, then **Associate Elastic IP address**, choose your instance,
   and **Associate**.
3. Note the address. Below it is written `YOUR_IP`.

## 6. Connect to the server

On Windows, in PowerShell (replace the path and the address):

```powershell
icacls "C:\path\to\your-key.pem" /inheritance:r
icacls "C:\path\to\your-key.pem" /grant:r "$($env:USERNAME):(R)"
ssh -i "C:\path\to\your-key.pem" ubuntu@YOUR_IP
```

The `icacls` lines stop SSH complaining that the key file is too open. Type `yes` when asked
about the host. If you later cannot connect, your own IP address probably changed. Edit the SSH
rule of the security group (EC2, then Security Groups, then Inbound rules) to **My IP** again.

## 7. Install Docker (run on the server)

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
```

Then log out and back in so the group change applies:

```bash
exit
```

Reconnect with the same `ssh` command, then check:

```bash
docker --version
docker compose version
```

## 8. Optional: add swap (only for t3.micro, or if a build fails with "Killed")

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

## 9. Get the code and configure it

```bash
git clone https://github.com/Gungun123405/training-load-tracker.git
cd training-load-tracker
cp .env.example .env
nano .env
```

In the editor, set these lines (create them if they are commented out):

```
JWT_SECRET=<paste the output of:  openssl rand -hex 32>
CLIENT_PORT=80
```

Run `openssl rand -hex 32` in another terminal tab, or before opening nano, to get the secret.
Save with `Ctrl+O`, Enter, and leave with `Ctrl+X`.

## 10. Start it

```bash
docker compose up -d --build
```

The first build takes a few minutes. Then:

```bash
docker compose ps          # all three should say running (the server shows "healthy" once ready)
docker compose logs -f server   # Ctrl+C to stop watching
```

## 11. Test it

In your browser:

- `http://YOUR_IP/` is the app. Register an account.
- `http://YOUR_IP/docs` is the API documentation.

Browsers will show "Not secure" on plain http. That is expected until you add HTTPS (step 13),
and it is why you should only put fictional data on it.

## 12. Add demo data (run on your own computer, in PowerShell)

This creates a demo user with fictional sessions, with dates counted back from today so the
dashboard always looks alive. Replace `YOUR_IP`.

```powershell
$base = "http://YOUR_IP"
$email = "demo@example.com"
$password = "DemoPass123"

Invoke-RestMethod -Method Post -Uri "$base/api/auth/register" -ContentType "application/json" `
  -Body (@{ name = "Demo Athlete"; email = $email; password = $password; timezone = "Asia/Kolkata" } | ConvertTo-Json) | Out-Null
$login = Invoke-RestMethod -Method Post -Uri "$base/api/auth/login" -ContentType "application/json" `
  -Body (@{ email = $email; password = $password } | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.token)" }

# days ago, sport, minutes, RPE
$plan = @(
  @(32,"football",60,6), @(29,"gym",50,6), @(26,"football",60,6), @(24,"gym",45,6),
  @(22,"run",40,5), @(19,"football",70,6), @(17,"gym",50,6), @(15,"run",45,5),
  @(12,"football",60,7), @(10,"gym",50,6), @(8,"run",50,6), @(5,"football",70,6),
  @(3,"gym",60,6), @(2,"football",80,7), @(1,"run",40,4)
)
foreach ($p in $plan) {
  $body = @{ date = (Get-Date).AddDays(-$p[0]).ToString("yyyy-MM-dd"); sport = $p[1]; durationMinutes = $p[2]; rpe = $p[3] } | ConvertTo-Json
  Invoke-RestMethod -Method Post -Uri "$base/api/logs" -Headers $headers -ContentType "application/json" -Body $body | Out-Null
}
"Done: log in as $email"
```

Run it once. If your computer's date is in a different time zone from the one you registered,
change `timezone` to match it, or a session may be rejected as "in the future".

## 13. Optional but recommended: HTTPS

You need a domain name that points at `YOUR_IP`. A free subdomain from a service such as
DuckDNS works (check that the service is still running), or use a domain you own. Create an
**A record** for the name pointing at `YOUR_IP`, and wait a few minutes for it to spread.

On the server, in the project folder:

```bash
nano .env
```

Add the line `DOMAIN=your-name.example.com`, save, then:

```bash
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build
```

Caddy gets a free certificate automatically (this needs ports 80 and 443 open, which you did in
step 4). Open `https://your-name.example.com`. From now on, always start the app with the two
`-f` flags.

## 14. Updating, backups and cleaning up

**Update the app after you push changes:**

```bash
cd training-load-tracker
git pull
docker compose up -d --build        # add the -f flags from step 13 if you use HTTPS
```

**Back up the database (optional):**

```bash
docker compose exec -T mongo mongodump --archive --db trainingtracker > backup.archive
```

**Save credits:** in the console you can **Stop** the instance when you are not using it. The
data stays on the disk, and the Elastic IP is still billed while it exists.

**Delete everything when you are done**, in this order:

1. EC2, **Instances**, select it, **Instance state**, **Terminate instance**.
2. EC2, **Elastic IPs**, select it, **Actions**, **Release Elastic IP addresses**.
3. EC2, **Volumes**: make sure no volume is left. Security groups cost nothing.
4. Check **Billing** a day later to confirm nothing is still running.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| `ssh` says "Permission denied (publickey)" | Wrong key file, or user is not `ubuntu` |
| `ssh` hangs or times out | Your IP changed: edit the SSH rule in the security group |
| `docker: permission denied` | Log out and back in after `usermod` (step 7) |
| The build says "Killed" | Out of memory: add swap (step 8) or use t3.small |
| Browser cannot reach `http://YOUR_IP` | Security group lacks the HTTP rule, or `CLIENT_PORT=80` is missing in `.env` |
| Page loads but login fails with 500 | `docker compose logs server`: check that Mongo is healthy and `JWT_SECRET` is set |
| "Too many requests" while testing | The rate limiter (20 login or register attempts per 15 minutes per address). Wait |
| Caddy cannot get a certificate | The domain does not point at `YOUR_IP` yet, or port 80 or 443 is closed |

## If AWS is not free for you

- **Oracle Cloud Always Free:** a small virtual machine that is meant to stay free, which
  makes it a good fit for a long-running demo. Check its current limits and availability. The
  same Docker steps apply, using the Ubuntu image. Since you have done the OCI Foundations
  path, it also fits your learning.
- **Run it locally and show it:** the Docker setup already works on your computer, and a good
  screen recording can stand in for a live link.
