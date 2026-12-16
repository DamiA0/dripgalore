import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Start every test with an empty page and an empty basket in storage
afterEach(() => {
  cleanup();
  localStorage.clear();
});
