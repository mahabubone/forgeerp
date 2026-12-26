import '@testing-library/jest-dom/vitest';
// Seed the readable CSRF cookie so API unit tests do not trigger the lazy
// GET /auth/csrf bootstrap on their first unsafe request.
document.cookie = 'forgerp_csrf=abcdefghijklmnop; path=/';

// jsdom does not implement the native dialog top-layer methods used by Dialog.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
