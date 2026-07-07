# Security Policy

## Supported Versions

We support the latest version on the `main` branch. Security updates are backported to the latest minor release when practical.

## Reporting a Vulnerability

If you discover a security vulnerability, please email us at [contact@thoughtfulapp.co](mailto:contact@thoughtfulapp.co) with:

- A description of the vulnerability
- Steps to reproduce it
- The affected component(s)
- Any suggested mitigation

We will respond within 48 hours and work with you to validate and fix the issue before public disclosure.

## Security Design

- **User API keys**: BYO-AI keys are stored in browser localStorage and sent directly to AI providers from the browser. TACo's server does not store or log these keys.
- **Server-side proxy**: The optional AI proxy forwards the user's `Authorization` header to the provider but does not persist it.
- **Auth tokens**: Session tokens are stored in localStorage. The hosted backend uses httpOnly cookies where possible.
- **Data**: Local-first data lives in the browser's IndexedDB. Sync data is encrypted in transit.

## Responsible Disclosure

We ask that you:

- Do not exploit the vulnerability beyond what is necessary to confirm it.
- Do not access or modify other users' data.
- Do not publicly disclose the issue until we have released a fix.

## Acknowledgments

We will credit reporters who responsibly disclose vulnerabilities (with your permission).
