# DARE Frontend — Deployment Guide

This address is retained for existing links. The maintained [frontend deployment guide](docs/how-to/deploy.md) contains current build, hosting and verification instructions. For GT-DARE-specific release and operations guidance, see [GT documentation](docs/gt-documentation.md) and the GT deployment repository referenced there.

## GT homepage behavior

The GT frontend routes signed-out and inactive users to sign-in, active users who have not completed onboarding to onboarding, and active users who have completed onboarding to their dashboard. These routes remain subject to the account checks in the application. GT's runtime proxy, HTTPS and ports are managed in the GT deployment repository, not by this frontend guide.

## Prerequisites

See [prerequisites](docs/how-to/deploy.md#prerequisites).

## 1. Configure environment

See [production checklist and static hosting](docs/how-to/deploy.md#production-checklist), including the build-time `VITE_*` configuration.

## 2. Build

See [static host](docs/how-to/deploy.md#static-host).

## 3. Serve `dist/`

See [static host](docs/how-to/deploy.md#static-host) and [Docker and Nginx](docs/how-to/deploy.md#docker-and-nginx).

## 4. CORS and CSRF

See the [production checklist](docs/how-to/deploy.md#production-checklist) and [Socket.IO](docs/how-to/deploy.md#socketio).

## Verifying the deployment

See [verification](docs/how-to/deploy.md#verify). GT operators should also follow the GT-specific release checklist.

## Upgrading

See [upgrade](docs/how-to/deploy.md#upgrade). GT production follows the GT deployment repository's release and rollback instructions.

## Appendix: Nginx & Docker

See [Docker and Nginx](docs/how-to/deploy.md#docker-and-nginx).

## Troubleshooting

See [troubleshooting](docs/how-to/deploy.md#troubleshooting) and the GT deployment repository's operator guidance.
