import { setupServer } from 'msw/node'

/** Fake backend. It has no default answers: each test states what the server replies. */
export const server = setupServer()
