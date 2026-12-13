# Kubernetes deployment

This directory deploys the vessel tracking demo to the single-node k3s cluster on Kudamono. It is deliberately separate from the Docker Compose deployment, including its PostgreSQL database and persistent storage.

The initial Kubernetes app is exposed on NodePort `30517`, so it can run alongside the Compose app on port `5173`. Cloudflare Tunnel is intentionally not included yet; add it only after the Kubernetes deployment has been tested locally.

## Resources

The manifests create:

- the `vessels` namespace;
- a PostgreSQL/PostGIS StatefulSet with a 20 GiB local-path PVC;
- a migration Job that applies the SQL files in `deck-gl-api/migrations`;
- TypeScript API, Go API and app Deployments;
- internal PostgreSQL and API Services;
- an app NodePort Service on port `30517`;
- an optional Traefik Ingress.

The images use `imagePullPolicy: Never`. They must therefore be built with Docker and imported into k3s's containerd image store before the workloads are deployed.

## 1. Build and import the images

From the repository root on Kudamono, run the helper script:

```bash
./kubernetes/docker-build-and-k3s-import.sh
```

The script builds the four images with Docker Compose, saves them to a temporary archive, imports the archive into k3s's containerd image store, and removes the archive when finished.

Verify that k3s can see them:

```bash
sudo k3s ctr images list | grep deck-gl
```

The migration Job uses the public `postgres:18-bookworm` image, which k3s will pull automatically.

## 2. Create the namespace and database Secret

```bash
kubectl apply -f kubernetes/namespace.yaml
cp kubernetes/postgres.env.example kubernetes/postgres.env
```

Edit `kubernetes/postgres.env` and replace the example passwords. Set `POSTGRES_USER_RO=webro` and choose a `POSTGRES_PASSWORD_RO` for the role created in step 4. The file is ignored by Git. Create or update the Kubernetes Secret:

```bash
./kubernetes/kubectl-create-secret.sh
```

The script checks that the namespace and required values exist, rejects the example passwords, restricts the local file permissions, and creates or updates `postgres-credentials` without printing its contents. A different env-file path can optionally be passed as its first argument.

Kubernetes Secrets are only base64-encoded by default, not encrypted. Treat cluster and host access as privileged.

## 3. Set up and migrate PostgreSQL

Run the database setup helper:

```bash
./kubernetes/kubectl-setup-db.sh
```

The script:

- packages the SQL files in `deck-gl-api/migrations` into the `deck-gl-migrations` ConfigMap;
- creates the PostgreSQL Service, PVC and StatefulSet;
- waits for PostgreSQL to become ready;
- recreates the migration Job and waits for it to complete;
- prints the migration log and current Pod/PVC state.

The PVC is separate from the Docker named volume. Deleting the PostgreSQL Pod or StatefulSet does not delete the PVC. Deleting the PVC can permanently delete the Kubernetes database because the `local-path` StorageClass has a `Delete` reclaim policy.

The migration Job records applied filenames in `public.schema_migration`. Run the same helper again after adding migration files; previously applied files will be skipped:

Before applying migration 022 to an existing database, stop the AIS collector. The migration clears existing capture
datasets, voyages, position reports and encounter results. Rebuild and roll out the API and app after applying it.

```bash
./kubernetes/kubectl-setup-db.sh
```

## 4. Start the API and app

After the migrations, make sure `kubernetes/postgres.env` has the Go API's read-only credentials.

```bash
POSTGRES_USER_RO=webro
POSTGRES_PASSWORD_RO=your-webro-password
```

Create or update the database login, refresh the shared Secret, and deploy.

```bash
./kubernetes/db-create-user-ro.sh
./kubernetes/kubectl-create-secret.sh
./kubernetes/kubectl-deploy-api-app.sh
```

The role helper reads both values from `postgres.env`, sets the role's password, and grants read access to the statistics tables. If you change the password later, rerun both helpers and restart `deployment/go-api` so the pod reads the new password.

The helper verifies that PostgreSQL is ready and the migrations completed, deploys both APIs and the app, and waits for their rollouts. When adding Go to an existing cluster, restart the existing app once after the helper completes so it loads the new Nginx route:

```bash
kubectl rollout restart deployment/app -n vessels
kubectl rollout status deployment/app -n vessels
curl -fsS http://kudamono.local:30517/api/dataset-stats
```

Open the Kubernetes deployment on the local network:

```text
http://kudamono.local:30517/
```

The Compose deployment remains available separately at:

```text
http://kudamono.local:5173/
```

## 5. Populate the separate database

The Kubernetes PostgreSQL Service is not exposed outside the cluster. Temporarily forward it to a different local port on Kudamono:

```bash
./kubernetes/kubectl-port-forward.sh
```

Leave that command running. In another terminal, configure an ingestion tool's `DATABASE_URL` to use `127.0.0.1:5434`, then run it normally. This keeps the Kubernetes and Compose datasets independent.

Port `5434` is used by default. Pass another local port as the first argument if needed, for example `./kubernetes/kubectl-port-forward.sh 5435`.

## Optional Traefik Ingress

The NodePort is sufficient for initial testing. To experiment with Traefik, first arrange for `vessels-k8s.kudamono.local` to resolve to Kudamono's LAN address, then apply:

```bash
kubectl apply -f kubernetes/app/ingress.yaml
kubectl get ingress --namespace vessels
```

The app will then be available through Traefik at `http://vessels-k8s.kudamono.local/`. The NodePort can remain in place during testing.

## Updating the application

After changing the API or app, rebuild and re-import the images, then recreate the Pods:

```bash
./kubernetes/docker-build-and-k3s-import.sh
kubectl rollout restart deployment/api deployment/go-api deployment/app --namespace vessels
kubectl rollout status deployment/api --namespace vessels
kubectl rollout status deployment/go-api --namespace vessels
kubectl rollout status deployment/app --namespace vessels
```

To deploy the three app and API images from GHCR, give the helper the full commit tag from a successful **Publish ARM64 images** run. This skips the local build and import for those images.

```bash
./kubernetes/kubectl-deploy-api-app.sh FULL_COMMIT_TAG
```

The helper uses the same tag for `app`, `api`, and `go-api` and waits for each rollout. For private packages, first create a `ghcr-pull` image pull Secret in the `vessels` namespace. PostgreSQL keeps its existing image and storage.

## Useful administration commands

```bash
kubectl get all,pvc --namespace vessels
kubectl get events --namespace vessels --sort-by=.lastTimestamp
kubectl logs deployment/api --namespace vessels
kubectl logs deployment/app --namespace vessels
kubectl logs statefulset/postgres --namespace vessels
kubectl describe pod --namespace vessels <pod-name>
kubectl top pod --namespace vessels
```

Test the API without exposing it permanently:

```bash
kubectl port-forward service/api 3002:3001 --namespace vessels
curl http://127.0.0.1:3002/health
```

## Stopping and rollback

Stop the Kubernetes workloads without deleting their definitions or PostgreSQL data:

```bash
kubectl scale deployment/api deployment/go-api deployment/app --replicas=0 --namespace vessels
kubectl scale statefulset/postgres --replicas=0 --namespace vessels
```

Start them again:

```bash
kubectl scale statefulset/postgres --replicas=1 --namespace vessels
kubectl scale deployment/api deployment/go-api deployment/app --replicas=1 --namespace vessels
```

Do not delete the `vessels` namespace or `postgres-data` PVC unless the Kubernetes database can be discarded. Keep Docker Compose running until the Kubernetes deployment and a separate Cloudflare Tunnel cutover have been verified.
