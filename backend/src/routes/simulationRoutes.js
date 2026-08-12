const express = require("express");

const { runFactorySimulation } = require("../controllers/simulationController");

const router = express.Router();

router.post("/run", runFactorySimulation);

module.exports = router;
