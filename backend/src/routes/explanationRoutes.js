const express = require("express");

const {
  runExplanation,
  runScenarioExplanation,
} = require("../controllers/explanationController");

const router = express.Router();

router.post("/run", runExplanation);

router.post("/scenario", runScenarioExplanation);

module.exports = router;