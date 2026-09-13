import { createDummyStore } from "./dummy.js";

const useDummy = process.env.USE_DUMMY_DATA !== "false";

export async function createStore() {
  if (useDummy) {
    return createDummyStore();
  }

  const { createPrismaStore } = await import("./prisma.js");
  return createPrismaStore();
}
