# SALVO — PlayFab deployment package

This package retains the v52 shared C++/WASM simulation and Rust/SQLite services. It adds PlayFab Multiplayer Servers (MPS) allocation and GSDK lifecycle support, a TLS session gateway, reproducible Linux images, persistent backend deployment, backups, and client reliability fixes. No cloud resources are created by building or testing it.

## Architecture

```
Browser (HTTPS/WSS)
  -> Caddy on your persistent backend host (public TCP 443)
     -> Rust services and per-session gateway (private TCP 8080)
        -> TLS at allocated PlayFab IP/port (certificate checked for matches.example.com)
           -> Caddy inside match container (TCP 7778, named port game)
              -> native match server (loopback TCP 7777)
                 -> HTTPS backend for signed results, progression, script saves, heartbeats
```

Host the services/web containers on a rented Linux cloud VM with a persistent local disk. No physical server is required. Start in the SAME Azure region as the match build: the gateway adds a network hop and should not route a distant region through one central location. Multiple regional gateways and a shared backend architecture are a future scaling task. The current SQLite backend is one replica on local persistent storage; do not mount the same SQLite database into competing service replicas or place it on an unreliable network filesystem.

The browser's default services URL is its HTTPS origin. Existing saved settings still win; downloadable/file and HTTP development use localhost by default. Existing local process hosting remains `SALVO_HOSTING=local` (the default).

## Build (Linux x64)

Requires Docker with BuildKit. Run from the project root:

```sh
docker build -f deploy/Dockerfile.toolchain -t salvo-toolchain .
docker build -f deploy/Dockerfile --target match -t salvo-match:playfab .
docker build -f deploy/Dockerfile --target services -t salvo-services:playfab .
docker build -f deploy/Dockerfile --target web -t salvo-web:playfab .
```

The toolchain uses Ubuntu 24.04, clang 18 and Rust 1.88.0. Runtime images use Ubuntu 24.04 and Caddy 2.10.2. The official C++ GSDK is vendored at commit `673f068f079591a820d0720048c6b4b77824825f`; its license and provenance are in `server/vendor/gsdk`. Cargo.lock pins Rust dependencies. OS package patch versions can advance; use image digests/your registry policy for stricter release reproducibility.

For a corporate build proxy, pass its trusted CA as a BuildKit secret, rather than disabling certificate checks or adding it to runtime images:

```sh
docker build --secret id=build_ca,src=/path/to/trusted-ca-bundle.pem -f deploy/Dockerfile --target services -t salvo-services:playfab .
```

The game image compiles the content contract, WebAssembly simulation and PlayFab match server from the same copied source tree, then creates the standalone and hosted clients. It does not import a prebuilt `sim.wasm`. Authored models, menu artwork, animation data and licensed fonts are retained; generated material caches are validated and refreshed by the content compiler.

For a native build, install clang, lld, Python 3 and libcurl development headers, then run:

```sh
python3 tools/compile_content.py
sh build.sh
SALVO_PLAYFAB=1 sh server/build.sh
python3 make.py
python3 tools/build_web.py
```

Omit `SALVO_PLAYFAB=1` for a local-only match binary. Both simulations use the same `sim.cpp` and floating-point contract. To check the Docker input list without building an image, use `python3 tools/check_deploy_inputs.py --output /tmp/salvo-deploy-check`; it copies only the game stage's declared inputs, applies `.dockerignore`, and runs that stage's build commands in the new directory.

## Your configuration (required before deployment)

1. Enable MPS for your PlayFab title and obtain its title ID and developer secret key. Keep that key ONLY on the backend host. The match image does not need it.
2. Set up a domain such as `play.example.com` pointing at the backend host. Allow TCP 80/443 (and optionally UDP 443). Caddy obtains and renews the browser-facing certificate. Do not publish backend port 8080.
3. Obtain a certificate and key with SAN `matches.example.com`, export a PFX containing its chain and key, and upload it as a PlayFab game certificate. The gateway validates this hostname while connecting directly to the allocated IP, so a separate DNS record for every match is unnecessary. Renew/redeploy the certificate before expiry. For an internal CA, mount its PEM into services and set `SALVO_MATCH_CA_BUNDLE`; verification remains enabled.
4. Generate one strong shared SALVO secret (at least 16 characters; 32 random bytes recommended). Upload it with PlayFab's UploadSecret API as `SALVO_SECRET`. Reference it in the build. MPS delivers `PF_MPS_SECRET_SALVO_SECRET`; the entrypoint maps it into the native process environment. Put the SAME value in the backend's secret file. Rotating it requires coordinating services and match builds and invalidates old session tokens.
5. Upload the match image to the PlayFab container registry and create a **CustomLinux** build using `deploy/playfab-build.example.json`, replacing image/certificate/domain values. Start with one process per VM, one standby server and a maximum of four. Standby capacity is billable. Port must be named **game**, TCP **7778**. Do not expose raw port 7777. Set `SALVO_SERVICES_URL` in build metadata to your backend's HTTPS origin. Certificate alias must be `salvo-match`.
6. Record the new build UUID. On the backend host copy `deploy/.env.example` to `deploy/.env` and fill in the title, build, regions, domain and certificate hostname.
7. Create `deploy/secrets/salvo_secret`, `deploy/secrets/admin_key` and `deploy/secrets/playfab_key` with the shared SALVO secret, a separate random admin key, and the PlayFab developer secret. These are runtime files, not image layers. Compose mounts these files read-only into services, which runs as UID 10001. For local Compose file mounts, use mode 0700 on the `secrets` directory and mode 0444 on its files (or give UID 10001 ownership/read access); mode 0600 owned by a different UID will not be readable inside the container. The protected parent directory prevents other host users from opening the files. Never put any of these values into the HTML or commit them.
8. Start the persistent backend: `docker compose --env-file deploy/.env -f deploy/compose.yaml up -d`.

The example API build body is a template, not a pre-created build. The gateway/backend must be reachable before allocating a session. PlayFab application credentials, registry, domain, certificate, quotas and VM availability have not been supplied or validated by this package.

## Allocation and lifecycle behavior

The existing `/v1/matchmake`, private-match and party flows use PlayFab when `SALVO_HOSTING=playfab`. The backend exchanges its secret key for a short-lived title entity token, then calls RequestMultiplayerServer with a UUID session ID, ordered regions, and a versioned JSON SessionCookie. Retries reuse the same ID. Cookies contain only map/mode, ranked flag, private code, a bundled modifier ID and public gateway URL; no secret keys or arbitrary executable scripts.

GSDK starts in standby. On allocation the native server validates the cookie, applies settings and compiles the bundled modifier before accepting gameplay. Ranked retains its existing playlist/4v4 rules. The backend waits for the allocated server's status endpoint over verified TLS before returning a WSS URL. The gateway routes only sessions returned by the allocator, never arbitrary client-provided upstream URLs. Native authentication/private-code checks still run inside the match process.

Connection identity, active health and shutdown are reported through GSDK. A stalled active tick loop fails the GSDK health check. Empty allocated servers exit after five minutes; the services idle sweeper also requests PlayFab shutdown. Script saves and already queued service posts are drained on native shutdown (up to 11 seconds). An unfinished match is not invented as a completed ranked result.

Session routes are atomically persisted to `/data/playfab-routes.json`; on a backend restart the service restores routing while signed heartbeats refresh the match registry. Restarting services deliberately does not terminate allocated PlayFab sessions. Backend restarts still disconnect active gateway sockets; the existing client reconnect mechanism must reconnect. This is not a zero-downtime clustered gateway.

The default `SALVO_MAX_SESSIONS=4` bounds allocation count. Also configure limits in PlayFab: application limits alone are not a cloud billing control. If allocation remains ambiguous after retry, no success is returned; an empty allocated process eventually exits. Permanent API failure leaves its route available for retry rather than pretending shutdown succeeded.

## TLS and certificate inputs

The match supervisor reads `GSDK_CONFIG_FILE`, starts TLS ingress before GSDK readiness, and supervises both processes. It accepts the `gameCertificates["salvo-match"]` PFX path and `certificateFolder` from PlayFab. A password-protected PFX may use `SALVO_TLS_PFX_PASSWORD` / `_FILE` / `PF_MPS_SECRET_SALVO_TLS_PFX_PASSWORD`. Add that secret reference to the build if needed. Explicit `SALVO_TLS_PFX_FILE`, or `SALVO_TLS_CERT_FILE` plus `SALVO_TLS_KEY_FILE`, support alternate local deployment.

All remote match-service requests use libcurl with peer/hostname verification, HTTP(S)-only protocols, no redirects, timeouts and a bounded response. `SALVO_CA_BUNDLE` allows an additional trusted native-side CA bundle. No insecure TLS switch exists. The browser-to-gateway and gateway-to-match links both use TLS. Replay URLs follow the same route and are limited to 64 MiB per download.

## Persistent data and backups

Compose's `salvo_data` volume contains the SQLite database and route registry. Removing match containers must not remove this volume. Back up with:

```sh
docker compose --env-file deploy/.env -f deploy/compose.yaml exec services python3 /app/backup.py
```

This uses SQLite's online backup API, not a live copy of the main database without its WAL. Copy `/data/backups` to separate durable storage on a schedule and test restoration. For a restore, stop services first, restore `salvo.db` and the matching routes file, remove stale WAL/SHM files only while the database is closed, then restart. Parties and the live lobby registry are in-memory; party recreation after a backend restart remains necessary. Keep the same SALVO secret to preserve token verification.

## Acceptance tests

Local tests do not require PlayFab credentials:

- `node tests_syntax.mjs` and `node test_client_reliability.cjs`
- `node test_verse.mjs`
- `node server/test_server.mjs`
- `node server/test_https.mjs`
- `node server/test_playfab.mjs` (a real compiled GSDK communicating with a local VM-agent emulator)
- `python3 deploy/test_match_container.py` (the built match image, actual PFX asset and MPS secret injection)
- `python3 deploy/test_services_container.py` (non-root service, readable modifiers, mounted secret, restart persistence and backup)
- `python3 deploy/test_web_container.py` (served artifact and API proxy routing)
- `SCRIPT=server/scripts/fortress.svs MAP=4 node server/test_script_online.mjs` (repeat with MAP=2)
- `cd services && cargo test --release`
- `node server/test_e2e.mjs` (several minutes; account rate-limit boundaries are intentional)

Rust tests exercise PlayFab HTTP contracts with a mock API, allocated settings, capacity limits, persisted routes, certificate rejection, actual gateway WebSocket/replay handlers and shutdown. `test_browser.py` uses Playwright and Chromium with the source directory served on localhost:8766. It verifies standards mode, startup and deployment, not sustained GPU performance.

Before calling this cloud-production ready, run PlayFab LocalMultiplayerAgent with the built match image and your certificate, then a real allocation with two browsers. Verify cross-region RTT, cold/warm allocation, disconnect/rejoin, replay download, TLS renewal, backend restart, service outage, shutdown, and actual VM match capacity. The local emulator is useful coverage, not proof of Azure deployment.

## Official references

- https://github.com/PlayFab/gsdk/tree/673f068f079591a820d0720048c6b4b77824825f/cpp
- https://learn.microsoft.com/rest/api/playfab/multiplayer/multiplayerserver/requestmultiplayerserver
- https://learn.microsoft.com/rest/api/playfab/multiplayer/multiplayerserver/shutdownmultiplayerserver
- https://learn.microsoft.com/rest/api/playfab/authentication/authentication/getentitytoken
- https://learn.microsoft.com/rest/api/playfab/multiplayer/multiplayerserver/createbuildwithcustomcontainer
- https://learn.microsoft.com/gaming/playfab/multiplayer/servers/manage-secrets
- https://github.com/PlayFab/API_Specs/blob/master/Swagger/PlayFab/Multiplayer.swagger.json
- https://developer.mozilla.org/en-US/docs/Glossary/Doctype

Internal web-to-services proxy traffic explicitly uses Caddy `network_proxy none` so host HTTP proxy settings cannot intercept it. Reference: https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#the-http-transport
