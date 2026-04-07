# Security Policy

## Supported Versions

This repository currently supports security fixes on the latest default branch.

## Reporting a Vulnerability

Please do not open a public GitHub issue for security-sensitive problems.

Instead:

1. Describe the issue, impact, and reproduction steps.
2. Include whether the vulnerability affects secrets, authentication, prompt injection safety, or customer data handling.
3. Share the report privately with the repository owner through GitHub private vulnerability reporting if enabled, or by direct private contact.

When reporting, do not include live secrets such as:

- `NVIDIA_NIM_API_KEY`
- customer data
- private support documents

## Basic Repository Safety Rules

- Never commit `.env` files.
- Rotate any key immediately if it is exposed in Git history, logs, screenshots, or pull requests.
- Keep dependencies updated through Dependabot and CI.
- Require pull request review before merging changes to the default branch.
