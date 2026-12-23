import express, { type Request, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import Logger from "./middleware/log.js";
import morgan from "morgan";
import indexRouter from "./routes/index.js";
import { startKeepAliveJob } from "./jobs/keepAlive.js";

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(helmet());
app.use(express.json());
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  })
);
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: "Too many requests from this IP, please try again after 1 hour.",
  })
);
app.use(Logger.logRequest);
app.use(
  morgan("combined", {
    stream: {
      write: (message) => Logger.logger.info(message.trim()),
    },
  })
);
app.use("/api/v1", indexRouter);

app.get("/", (req: Request, res: Response) => {
  res.send("VocalHive  API is running");
});

// above the "Route not found" handler
app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({ status: "ok", uptime: Math.round(process.uptime()) });
});

app.use((req: Request, res: Response) => {
  res.status(404).json({
    status: 404,
    success: false,
    message: "Route not found",
  });
});

app.listen(port, () => {
  console.log(`server running at http://localhost:${port}`);
  startKeepAliveJob();
});
