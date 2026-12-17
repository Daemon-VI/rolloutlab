import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The first run downloads a MongoDB binary, so setup needs a long timeout.
    hookTimeout: 300_000,
    testTimeout: 20_000,
  },
});
