
import express from "express";
import handler from "./api/interactions.js";

const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.status(200).send("Ziko Script Bot is running!");
});

app.post(
  "/",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    console.log("Discord interaction received");

    try {
      await handler(req, res);
    } catch (error) {
      console.error("Interaction error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          error: "Internal server error"
        });
      }
    }
  }
);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Ziko Bot listening on port ${PORT}`);
});
