process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/forgerp_test';
