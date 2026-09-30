# SecureSence

I want your help to build a mobile app. I'll provide the PRD and implementation plan in your knowledge base soon. Right now, do NOT generate any code, files, or create any project. Please wait for my next instructions. Are you ready?

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://securesense.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/01477308-4155-4774-8397-1b47c685bfb7).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Threat-intelligence environment variables (server-only)

Set these as backend secrets. Any missing key marks that provider "unavailable" and scans continue with the others plus local checks.

| Variable | Provider | Used for |
|---|---|---|
| `VIRUSTOTAL_API_KEY` | VirusTotal | URL reputation (engine verdicts) |
| `GOOGLE_SAFE_BROWSING_KEY` | Google Safe Browsing v4 | Malware / phishing URL lists |
| `URLSCAN_API_KEY` | URLScan.io | Past public scans of the domain |
| `ABUSEIPDB_API_KEY` | AbuseIPDB | Reputation of links that use a raw IP address |

Each request has an 8s timeout; HTTP 429 is reported as a rate-limit error. Definitive results are cached in `threat_indicators` for 12 hours.
