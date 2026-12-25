
import { Router } from "express";
import storiesRouter from "./stories.js";
import scenesRouter from "./scenes.js";
import choicesRouter from "./choices.js";
import playsRouter from "./plays.js";

const router = Router();

router.use("/stories", storiesRouter);
router.use("/scenes", scenesRouter);
router.use("/choices", choicesRouter);
router.use("/plays", playsRouter);

export default router;