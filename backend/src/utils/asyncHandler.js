export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function prismaErrorHandler(err, _req, res, _next) {
  if (err?.code === "P2002") {
    return res.status(409).json({ message: "That value is already in use", error: err.meta?.target });
  }
  if (err?.code === "P2025") {
    return res.status(404).json({ message: "Record not found" });
  }
  if (err?.name === "PrismaClientInitializationError" || err?.code === "P1001" || err?.code === "P1013") {
    return res.status(503).json({ message: "Database is unavailable. Check DATABASE_URL." });
  }
  console.error(err);
  return res.status(err.status || 500).json({
    message: err.message || "Database request failed",
  });
}
