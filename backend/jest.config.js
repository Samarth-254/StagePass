/** @type {import('jest').Config} */
const sharedConfig = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
  setupFiles: ['<rootDir>/tests/setup.ts'],
  clearMocks: true,
};

module.exports = {
  testTimeout: 30000,
  globalSetup: '<rootDir>/tests/globalSetup.ts',
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/**/index.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  projects: [
    {
      ...sharedConfig,
      displayName: 'unit',
      testMatch: ['<rootDir>/tests/unit/**/*.test.ts'],
    },
    {
      ...sharedConfig,
      displayName: 'integration',
      testMatch: ['<rootDir>/tests/integration/**/*.test.ts'],
    },
    {
      ...sharedConfig,
      displayName: 'stress',
      testMatch: ['<rootDir>/tests/stress/**/*.test.ts'],
    },
    {
      ...sharedConfig,
      displayName: 'security',
      testMatch: ['<rootDir>/tests/security/**/*.test.ts'],
    },
  ],
};
