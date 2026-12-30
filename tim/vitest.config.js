import { defineConfig, configDefaults } from 'vitest/config'

const GIT_WITHOUT_BACKGROUND_GARBAGE_COLLECTION = {
  GIT_CONFIG_COUNT: '2',
  GIT_CONFIG_KEY_0: 'gc.auto',
  GIT_CONFIG_VALUE_0: '0',
  GIT_CONFIG_KEY_1: 'maintenance.auto',
  GIT_CONFIG_VALUE_1: 'false'
}

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: GIT_WITHOUT_BACKGROUND_GARBAGE_COLLECTION,
    clearMocks: true,
    // Spawning tests need more than the 5s default under parallel load
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // One worker per CPU starves the Ink tests' waits
    maxWorkers: 4,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.js'],
      exclude: [
        ...configDefaults.exclude,
        'coverage',
        'vitest.config.js',
        'eslint.config.js',
        'src/**/*.test.js',
        'src/test-support/**',
        'src/**/__fixtures__/**',
        'src/**/fixtures/**',
        'src/cli.js',
        'src/program.js',
        'src/commands/**'
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80
      }
    }
  }
})
