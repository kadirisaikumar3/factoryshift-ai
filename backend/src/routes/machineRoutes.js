const express = require("express");

const { getAllMachines } = require("../controllers/machineController");

const router = express.Router();

router.get("/", getAllMachines);

module.exports = router;
