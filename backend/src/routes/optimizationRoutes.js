const express = require("express");

const {
  runFactoryOptimization,
} = require("../controllers/optimizationController");

const router = express.Router();

router.post("/run", runFactoryOptimization);

module.exports = router;
