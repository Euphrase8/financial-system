# SSH and remote development

## When
Connecting to an authorized server, or preparing a development machine.

## Rules
- Ed25519 keys with a passphrase, one per person and device. Private keys never leave the
  device and are never read, printed or copied by an agent.
- Verify host key fingerprints through a trusted channel. Never disable `StrictHostKeyChecking`.
- Named non-root users with limited `sudo`. Disable password and root login after key
  access is proven in a second session.
- Prefer a VPN or private network for administration. Deploy keys are separate and restricted.
- Use `ProxyJump` for bastions, not agent forwarding.
- Read-only commands first. Anything that changes a server needs authorization.

## Host entry
```
Host app-staging
  HostName staging.example.com
  User deploy
  IdentityFile ~/.ssh/id_ed25519_staging
  IdentitiesOnly yes
```

## Workflow
1. Confirm the host, environment and permitted actions.
2. Let the user create the key: `ssh-keygen -t ed25519 -a 100`. Install only the public half.
3. Add the host entry and verify the fingerprint on first connection.
4. For database access, tunnel: `ssh -N -L 5433:127.0.0.1:5432 app-staging`.
5. New computer: install Git, Go, Node and Docker, clone, copy `.env.example`, run the setup
   commands in the README, and install this system.
6. Record who has access, and remove keys when people or devices leave.

## Output
A working named host and setup another authorized person can repeat.

## Checklist
- [ ] A second session works before SSH settings are tightened
- [ ] Production has a distinct name and key
- [ ] No host secrets are in the repository

## Avoid
- Editing code directly in production
- Shared accounts or keys
