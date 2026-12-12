/// <reference types="vitest/jsdom" />

import "@testing-library/jest-dom";

// Use browser storage even when Node also defines a localStorage global.
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: jsdom.window.localStorage,
});
