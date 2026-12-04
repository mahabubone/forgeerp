import '@testing-library/jest-dom/vitest';
// Seed the readable CSRF cookie so API unit tests do not trigger the lazy
// GET /auth/csrf bootstrap on their first unsafe request.
document.cookie = 'forgerp_csrf=abcdefghijklmnop; path=/';
