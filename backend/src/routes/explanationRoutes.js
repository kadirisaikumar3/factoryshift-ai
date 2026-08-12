const express = require("express");

const { runExplanation } = require("../controllers/explanationController");

const router = express.Router();

router.post("/run", runExplanation);

module.exports = router;
