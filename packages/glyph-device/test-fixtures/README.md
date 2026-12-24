# Synthetic read-only fixtures

The [harness](harness.mjs) checks the digest of [read-client.json](read-client.json) before replaying runtime identity, status, directory and profile reads through fake Web Serial streams. The reference payload contains a 200-byte native body and a 205-byte wrapper. The [session tests](../src/session.test.mjs) also cover malformed responses and unknown formats. The [transport tests](../src/transport.test.mjs) use [protocol vectors](../../glyph-protocol/test-fixtures/wire.json).

After installing dependencies, run the session, transport and protocol tests from the repository root.

```sh
npm run typecheck
npx vitest run packages/glyph-device/src packages/glyph-protocol/src
```

These fixtures exercise reads only. For whole-set uploads, see the [browser transfer tests](../../../apps/web/e2e/profile-ide-guarded-management.spec.ts) and [CLI tests](../../../tools/profile/glyph.test.mjs). Fixture replay requires no USB hardware.
