# TaskFlow REST API — Setup Guide

## 1. Push these files to your repo

Copy every file in this bundle into your `RestApiproj` repo (or a fresh repo),
keeping the folder structure (`.github/workflows/ci-cd.yml`, `k8s/`, etc.),
then:

```bash
git checkout -b feature/dockerize-and-cicd
git add .
git commit -m "Add Express REST API, Docker, and CI/CD pipeline"
git push origin feature/dockerize-and-cicd
```

Open a Pull Request into `main` on GitHub.

## 2. Watch the PR checks run

Opening the PR triggers the `test` job (lint + Jest) automatically — **no
Docker Desktop needed, this runs on GitHub's cloud runners.** Check the
"Checks" tab on the PR. It should go green in under a minute.

## 3. One-time repo setting for GHCR push permission

Before merging, go to:
`Repo → Settings → Actions → General → Workflow permissions`
→ select **"Read and write permissions"** → Save.

(This lets the built-in `GITHUB_TOKEN` push Docker images to
`ghcr.io` — no extra secrets to create.)

## 4. Merge the PR

Merging into `main` triggers the `build-and-push` job, which builds the
Docker image and pushes it to:

```
ghcr.io/<your-github-username>/<repo-name>:latest
ghcr.io/<your-github-username>/<repo-name>:<commit-sha>
```

Check progress under the repo's **Actions** tab. You'll see the pushed
package under your GitHub profile's **Packages** tab once it succeeds.

## 5. Make the package public (needed for minikube to pull it)

GHCR packages are private by default. Go to your profile → **Packages** →
click the package → **Package settings** → **Change visibility** → Public.
(Otherwise minikube will get a 403 pulling the image, and you'd need an
`imagePullSecret` instead — public is faster for a class deadline.)

## 6. (Optional) Deploy to Minikube

Your Docker Desktop crash doesn't block this — Minikube ships its own
Docker/container runtime, it doesn't depend on Docker Desktop being up.

```bash
minikube start

# Edit k8s/deployment.yaml first: replace
#   image: ghcr.io/OWNER/REPO:latest
# with your real lowercase owner/repo, e.g.:
#   image: ghcr.io/divathiru/restapiproj:latest

kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml

kubectl get pods            # wait for STATUS Running
minikube service taskflow-api-service --url
```

That last command prints a URL — test it:

```bash
curl <printed-url>/health
curl <printed-url>/api/tasks
```

## About secrets

- **GHCR path (default in this repo):** no manual secrets needed —
  `GITHUB_TOKEN` is auto-provided by GitHub Actions per run.
- **DockerHub path (alternative):** if you'd rather push to DockerHub,
  there's a disabled `build-and-push-dockerhub` job in
  `.github/workflows/ci-cd.yml`. To use it: add repo secrets
  `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` (Settings → Secrets and
  variables → Actions → New repository secret), then in the workflow file
  delete/disable the GHCR job and flip `if: false` to `if: true` (and remove
  the `if` line) on the DockerHub job.
- **App env vars:** the app currently only reads `PORT`. If you add real env
  vars (DB URL, API keys, etc.) later, put them in GitHub Actions secrets
  and reference them as `${{ secrets.YOUR_SECRET }}` in the workflow — never
  commit them to the repo or Dockerfile.

## What's actually in this bundle

- `server.js` — real Express REST API (CRUD on `/api/tasks`, `/health`)
- `package.json`, `.eslintrc.json`, `__tests__/api.test.js` — lint + tests
- `Dockerfile`, `.dockerignore` — container build (non-root, healthcheck)
- `.github/workflows/ci-cd.yml` — PR lint/test + main-branch build/push
- `k8s/deployment.yaml`, `k8s/service.yaml` — optional Minikube deploy

Note: your original `api.js`/`app.js`/`index.html` were a browser-only
simulated API (localStorage, no server) — they can't be containerized as-is,
so this is a fresh, minimal real server covering the same "TaskFlow tasks"
concept. Your original frontend files are untouched; you can point them at
this new API later if you want them talking to a real backend.
