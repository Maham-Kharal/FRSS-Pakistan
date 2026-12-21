import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

// Starts the fake backend in the browser. Requests that are not /api (map tiles, images) pass through untouched.
export const worker = setupWorker(...handlers);
